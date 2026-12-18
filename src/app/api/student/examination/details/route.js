
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import ClassModel from "@/models/Class";
import Subject from "@/models/Subject";
import Examination from "@/models/Examination";

// Validate MongoDB ObjectId format without relying on Mongoose.
function isValidObjectId(id) {
  return typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);
}

function getStudentToken(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.substring(7);
}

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

function isWithinAccessWindow(examination) {
  const now = Date.now();
  const start = new Date(examination.availabilityStart).getTime();
  const end = new Date(examination.availabilityEnd).getTime();

  return (
    ["PUBLISHED", "IN_PROGRESS"].includes(examination.status) &&
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    now >= start &&
    now < end
  );
}

export async function GET(request) {
  try {
    // 1. Check JWT configuration.
    if (!process.env.JWT_SECRET) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication is not configured.",
        },
        { status: 500 }
      );
    }

    // 2. Get student authentication token.
    const token = getStudentToken(request);

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Please log in again.",
        },
        { status: 401 }
      );
    }

    // 3. Verify student token.
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Your login session has expired.",
        },
        { status: 401 }
      );
    }

    // 4. Validate token information.
    if (
      decoded.role !== "STUDENT" ||
      !isValidObjectId(decoded.id) ||
      !isValidObjectId(decoded.examinationId)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student session.",
        },
        { status: 401 }
      );
    }

    // 5. Connect to MongoDB.
    await connectDB();

    // 6. Find active student and populate current class.
    const student = await Student.findOne({
      _id: decoded.id,
      studentId: decoded.studentId,
      studentType: decoded.studentType,
      status: "ACTIVE",
    }).populate("currentClass", "name title");

    if (!student) {
      return NextResponse.json(
        {
          success: false,
          message: "Your student account is unavailable.",
        },
        { status: 403 }
      );
    }

    // 7. Find examination and populate related models.
    const examination = await Examination.findOne({
      _id: decoded.examinationId,
      category:
        student.studentType === "COMMON_ENTRANCE"
          ? "COMMON_ENTRANCE"
          : "SCHOOL_STUDENTS",
    })
      .populate("subject", "name title")
      .populate("classes", "name title")
      .lean();

    if (!examination) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected examination was not found.",
        },
        { status: 404 }
      );
    }

    // 8. Check examination availability.
    if (!isWithinAccessWindow(examination)) {
      return NextResponse.json(
        {
          success: false,
          message: "This examination is not currently available.",
        },
        { status: 403 }
      );
    }

    // 9. Confirm student's class eligibility.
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
          message:
            "Your current class is not eligible for this examination. Please contact your school administrator.",
        },
        { status: 403 }
      );
    }

    // 10. Return student and examination information.
    return NextResponse.json({
      success: true,

      student: {
        studentId: student.studentId,
        fullName: student.fullName,
        studentType: student.studentType,

        currentClass:
          student.currentClass?.name ||
          student.currentClass?.title ||
          "Not assigned",
      },

      examination: {
        _id: String(examination._id),
        title: examination.title,
        description: examination.description || "",
        category: examination.category,
       examinationSession: examination.examinationSession,

examinationTerm:
  examination.category === "SCHOOL_STUDENTS"
    ? examination.examinationTerm
    : null,

assessmentType:
  examination.category === "SCHOOL_STUDENTS"
    ? examination.assessmentType
    : null,

assessmentNumber:
  examination.category === "SCHOOL_STUDENTS"
    ? examination.assessmentNumber
    : null,

subject:
  examination.subject?.name ||
  examination.subject?.title ||
  (examination.category === "COMMON_ENTRANCE"
    ? "Combined examination"
    : ""),

        classes: (examination.classes || []).map(
          (item) => item.name || item.title
        ),

        questionCount: examination.questionCount || 0,
        durationMinutes: examination.durationMinutes,
        availabilityStart: examination.availabilityStart,
        availabilityEnd: examination.availabilityEnd,
        closingBehavior: examination.closingBehavior,
      },
    });
  } catch (error) {
    console.error("Student examination details error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load examination details.",
      },
      { status: 500 }
    );
  }
}
