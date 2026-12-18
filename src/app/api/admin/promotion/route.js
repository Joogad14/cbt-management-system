import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Student from "@/models/Student";
import ClassModel from "@/models/Class";
import { requireAdminPermission } from "@/lib/adminAuth";

/* =========================================================
   CLASS PROGRESSION
========================================================= */

const normalizeClassName = (name = "") => {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
};

const CLASS_PROGRESSION = {
  JSS1A: "JSS2A",
  JSS1B: "JSS2B",
  JSS1C: "JSS2C",

  JSS2A: "JSS3A",
  JSS2B: "JSS3B",
  JSS2C: "JSS3C",

  JSS3A: "SSS1ART",
  JSS3B: "SSS1COMMERCIAL",
  JSS3C: "SSS1SCIENCE",

  SSS1ART: "SSS2ART",
  SSS1COMMERCIAL: "SSS2COMMERCIAL",
  SSS1SCIENCE: "SSS2SCIENCE",

  SSS2ART: "SSS3ART",
  SSS2COMMERCIAL: "SSS3COMMERCIAL",
  SSS2SCIENCE: "SSS3SCIENCE",
};

/* =========================================================
   GET PROMOTION HISTORY
========================================================= */

export async function GET(request) {
  try {
    await requireAdminPermission(request, "students");

    await connectDB();

    const { searchParams } = new URL(request.url);

    const studentId = searchParams.get("studentId");

    const query = {
      studentType: "SCHOOL_STUDENT",
    };

    if (studentId) {
      query.studentId = studentId;
    }

    const students = await Student.find(query)
      .populate("currentClass", "name code category")
      .populate(
        "promotionHistory.fromClass",
        "name code category"
      )
      .populate(
        "promotionHistory.toClass",
        "name code category"
      )
      .populate(
        "promotionHistory.promotedBy",
        "fullName email role"
      )
      .sort({ updatedAt: -1 })
      .lean();

    const history = [];

    students.forEach((student) => {
      if (!student.promotionHistory?.length) return;

      student.promotionHistory.forEach((promotion) => {
        history.push({
          _id: promotion._id,
          student: {
            _id: student._id,
            studentId: student.studentId,
            fullName: student.fullName,
          },
          fromClass: promotion.fromClass,
          toClass: promotion.toClass,
          promotedAt: promotion.promotedAt,
          promotedBy: promotion.promotedBy,
        });
      });
    });

    history.sort(
      (a, b) =>
        new Date(b.promotedAt).getTime() -
        new Date(a.promotedAt).getTime()
    );

    return NextResponse.json({
      success: true,
      history,
      count: history.length,
    });
  } catch (error) {
    console.error("GET promotion history error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message || "Unable to load promotion history.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   POST PROMOTION
========================================================= */

export async function POST(request) {
  try {
    const authResult = await requireAdminPermission(
  request,
  "students"
);

const admin = authResult.admin;

    console.log(
  "PROMOTION ADMIN DEBUG:",
  admin
);

console.log(
  "PROMOTION ADMIN ID:",
  admin?._id
);

console.log(
  "PROMOTION ADMIN ID STRING:",
  admin?.id
);

    await connectDB();

    const body = await request.json();

    const studentIds = Array.isArray(body.studentIds)
      ? body.studentIds
      : [];

    const destinationClassId = body.destinationClassId;

    /* -------------------------------------------------------
       BASIC VALIDATION
    ------------------------------------------------------- */

    if (!studentIds.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select at least one student.",
        },
        { status: 400 }
      );
    }

    if (!destinationClassId) {
      return NextResponse.json(
        {
          success: false,
          message: "Destination class is required.",
        },
        { status: 400 }
      );
    }

    /* -------------------------------------------------------
       GET DESTINATION CLASS
    ------------------------------------------------------- */

    const destinationClass = await ClassModel.findOne({
      _id: destinationClassId,
      category: "SCHOOL_STUDENTS",
      isActive: true,
    });

    if (!destinationClass) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid destination class. Only active School Student classes are allowed.",
        },
        { status: 400 }
      );
    }

    /* -------------------------------------------------------
       GET STUDENTS
    ------------------------------------------------------- */

    const students = await Student.find({
      _id: { $in: studentIds },
    });

    if (students.length !== studentIds.length) {
      return NextResponse.json(
        {
          success: false,
          message:
            "One or more selected students could not be found.",
        },
        { status: 404 }
      );
    }

    /* -------------------------------------------------------
       VERIFY EVERY STUDENT
    ------------------------------------------------------- */

    for (const student of students) {
      /* Only School Students */

      if (student.studentType !== "SCHOOL_STUDENT") {
        return NextResponse.json(
          {
            success: false,
            message: `${student.fullName} is not a School Student and cannot be promoted here.`,
          },
          { status: 400 }
        );
      }

      /* Student must be active */

      if (student.status !== "ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: `${student.fullName} is not an active student.`,
          },
          { status: 400 }
        );
      }

      /* Student must have a current class */

      if (!student.currentClass) {
        return NextResponse.json(
          {
            success: false,
            message: `${student.fullName} does not have a current class.`,
          },
          { status: 400 }
        );
      }

      /* Verify current class */

      const currentClass = await ClassModel.findOne({
        _id: student.currentClass,
        category: "SCHOOL_STUDENTS",
        isActive: true,
      });

      if (!currentClass) {
        return NextResponse.json(
          {
            success: false,
            message: `${student.fullName} has an invalid School Student class.`,
          },
          { status: 400 }
        );
      }

      /* -----------------------------------------------------
         VERIFY CLASS PROGRESSION
      ----------------------------------------------------- */

      const normalizedCurrentClassName = normalizeClassName(currentClass.name);

const expectedNextClass = CLASS_PROGRESSION[normalizedCurrentClassName];

      if (!expectedNextClass) {
        return NextResponse.json(
          {
            success: false,
            message: `${currentClass.name} is not eligible for promotion.`,
          },
          { status: 400 }
        );
      }

      if (
        normalizeClassName(destinationClass.name) !==
        expectedNextClass
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `${student.fullName} can only be promoted from ${currentClass.name} to ${expectedNextClass}.`,
          },
          { status: 400 }
        );
      }
    }

    /* -------------------------------------------------------
       PERFORM PROMOTION
    ------------------------------------------------------- */

    for (const student of students) {
      const currentClass = await ClassModel.findById(
        student.currentClass
      );

student.promotionHistory.push({
  fromClass: currentClass._id,
  toClass: destinationClass._id,
  promotedAt: new Date(),
  promotedBy: admin._id,
});

      student.currentClass = destinationClass._id;

      await student.save();
    }

    return NextResponse.json({
      success: true,
      message:
        `${students.length} student${students.length === 1 ? "" : "s"} promoted successfully.`,
      promotedCount: students.length,
      destinationClass: {
        _id: destinationClass._id,
        name: destinationClass.name,
        code: destinationClass.code,
      },
    });
  } catch (error) {
    console.error("POST promotion error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message || "Unable to promote students.",
      },
      { status: 500 }
    );
  }
}