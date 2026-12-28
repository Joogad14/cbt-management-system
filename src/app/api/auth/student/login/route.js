
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import Examination from "@/models/Examination";
import ExaminationCredential from "@/models/ExaminationCredential";
import CommonEntranceCredential from "@/models/CommonEntranceCredential";
import ClassModel from "@/models/Class";

function getEligibleClassIds(examination) {
  const ids = [
    ...(examination.classes || []),
    ...(examination.subjectSections || []).flatMap(
      (section) => section.classes || []
    ),
  ];

  return [
    ...new Set(
      ids
        .filter(Boolean)
        .map((item) => String(item._id || item))
    ),
  ];
}

export async function GET(request) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const studentType = searchParams.get("studentType");

    if (!["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(studentType)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student category.",
        },
        { status: 400 }
      );
    }

    const category =
      studentType === "COMMON_ENTRANCE"
        ? "COMMON_ENTRANCE"
        : "SCHOOL_STUDENTS";

    const examinations = await Examination.find({
      category,
      status: {
        $in: ["PUBLISHED", "IN_PROGRESS"],
      },
    })
      .select(
        "title examinationSession examinationTerm assessmentType assessmentNumber category availabilityStart availabilityEnd durationMinutes"
        )
      .sort({ availabilityStart: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      examinations,
    });
  } catch (error) {
    console.error("Fetch student examinations error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load examinations.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await connectDB();

    const body = await request.json();

    const {
      studentType,
      studentId,
      password,
      examinationId,
    } = body;

    // 1. Validate required fields
    if (!studentType || !studentId || !password || !examinationId) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide all required login details.",
        },
        { status: 400 }
      );
    }

    const normalizedStudentId = studentId.trim().toUpperCase();
    const normalizedType = studentType.trim().toUpperCase();

    if (
      !["SCHOOL_STUDENT", "SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(
        normalizedType
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student category.",
        },
        { status: 400 }
      );
    }

    const isCommonEntrance = normalizedType === "COMMON_ENTRANCE";

    const studentCategory = isCommonEntrance
      ? "COMMON_ENTRANCE"
      : "SCHOOL_STUDENT";

    const examinationCategory = isCommonEntrance
      ? "COMMON_ENTRANCE"
      : "SCHOOL_STUDENTS";

    // 2. Find the student
    const student = await Student.findOne({
      studentId: normalizedStudentId,
      studentType: studentCategory,
    }).populate("currentClass", "name");

    if (!student || student.status !== "ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student ID or password.",
        },
        { status: 401 }
      );
    }

    // 3. Find the selected examination
const examination = await Examination.findOne({
  _id: examinationId,
  category: examinationCategory,
});

if (!examination) {
  return NextResponse.json(
    {
      success: false,
      message: "The selected examination could not be found.",
    },
    { status: 404 }
  );
}

// 3A. Check student's class eligibility
const eligibleClassIds = getEligibleClassIds(examination);

const studentClassId = student.currentClass
  ? String(student.currentClass._id)
  : null;

if (
  !studentClassId ||
  !eligibleClassIds.includes(studentClassId)
) {
  return NextResponse.json(
    {
      success: false,
      code: "CLASS_NOT_ELIGIBLE",
      message:
        "Your current class is not eligible for this examination. Please contact your school administrator.",
    },
    { status: 403 }
  );
}

    // 4. Check examination status
    if (!["PUBLISHED", "IN_PROGRESS"].includes(examination.status)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This examination is currently unavailable. Please contact your school administrator.",
        },
        { status: 403 }
      );
    }

    // 5. Check examination availability window
    const now = new Date();

    if (now < examination.availabilityStart) {
      return NextResponse.json(
        {
          success: false,
          code: "EXAM_NOT_STARTED",
          message:
            "This examination has not started yet. Please return at the scheduled time or contact your school administrator.",
          availabilityStart: examination.availabilityStart,
        },
        { status: 403 }
      );
    }

    if (now > examination.availabilityEnd) {
      return NextResponse.json(
        {
          success: false,
          code: "EXAM_ENDED",
          message:
            "The examination availability period has ended. Please contact your school administrator.",
          availabilityEnd: examination.availabilityEnd,
        },
        { status: 403 }
      );
    }

    // 6. Verify the appropriate examination credential
    let credential;
    let passwordMatches = false;

    if (isCommonEntrance) {
      credential = await CommonEntranceCredential.findOne({
        candidate: student._id,
      }).select("+passwordHash");

      if (credential) {
        passwordMatches = await bcrypt.compare(
          password,
          credential.passwordHash
        );
      }
    } else {
      credential = await ExaminationCredential.findOne({
        examination: examination._id,
        student: student._id,
        category: "SCHOOL_STUDENTS",
        isActive: true,
      }).select("+passwordHash");

      if (credential) {
        passwordMatches = await bcrypt.compare(
          password,
          credential.passwordHash
        );
      }
    }

    if (!credential || !passwordMatches) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student ID or examination password.",
        },
        { status: 401 }
      );
    }

    // 7. Confirm JWT configuration
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");

      return NextResponse.json(
        {
          success: false,
          message: "Authentication service is not properly configured.",
        },
        { status: 500 }
      );
    }

    // 8. Generate student authentication token
    const token = jwt.sign(
      {
        id: student._id.toString(),
        studentId: student.studentId,
        studentType: student.studentType,
        role: "STUDENT",
        examinationId: examination._id.toString(),
      },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    // 9. Return authenticated student information
    return NextResponse.json(
      {
        success: true,
        message: "Login successful.",
        token,
        student: {
          _id: student._id,
          studentId: student.studentId,
          fullName: student.fullName,
          email: student.email,
          studentType: student.studentType,
          currentClass: student.currentClass,
        },
        examination: {
  _id: examination._id,
  title: examination.title,
  category: examination.category,
  examinationSession: examination.examinationSession,
  examinationTerm: examination.examinationTerm,
  assessmentType: examination.assessmentType,
  assessmentNumber: examination.assessmentNumber,
  durationMinutes: examination.durationMinutes,
  availabilityStart: examination.availabilityStart,
  availabilityEnd: examination.availabilityEnd,
},
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Student login error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "An unexpected error occurred during login.",
      },
      { status: 500 }
    );
  }
}
