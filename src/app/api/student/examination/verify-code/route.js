import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import Examination from "@/models/Examination";
import SecurityCode from "@/models/SecurityCode";
import ExaminationAttempt from "@/models/ExaminationAttempt";
import CommonEntranceAuthorization from "@/models/CommonEntranceAuthorization";

const FINISHED_ATTEMPT_STATUSES = [
  "SUBMITTED",
  "EXPIRED",
  "VOIDED",
];

function jsonResponse(body, status = 200) {
  return NextResponse.json(body, { status });
}

function getStudentToken(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) return null;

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

async function findMatchingSchoolExaminations(examination) {
  const subjectId = examination.subject
    ? String(examination.subject._id || examination.subject)
    : null;

  const session = examination.examinationSession;

  if (!subjectId || !session) {
    return [examination._id];
  }

  const matching = await Examination.find({
    category: "SCHOOL_STUDENTS",
    subject: subjectId,
    examinationSession: session,
  })
    .select("_id")
    .lean();

  return matching.map((item) => item._id);
}

export async function POST(request) {
  try {
    if (!process.env.JWT_SECRET) {
      return jsonResponse(
        { success: false, message: "Authentication is not configured." },
        500
      );
    }

    const token = getStudentToken(request);

    if (!token) {
      return jsonResponse(
        { success: false, message: "Please log in again." },
        401
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return jsonResponse(
        { success: false, message: "Your login session has expired." },
        401
      );
    }

    if (
      decoded.role !== "STUDENT" ||
      !mongoose.isValidObjectId(decoded.id) ||
      !mongoose.isValidObjectId(decoded.examinationId)
    ) {
      return jsonResponse(
        { success: false, message: "Invalid student session." },
        401
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        { success: false, message: "Invalid request body." },
        400
      );
    }

    const code =
      typeof body?.securityCode === "string"
        ? body.securityCode.trim().toUpperCase()
        : "";

    if (!code) {
      return jsonResponse(
        { success: false, message: "Enter the examination security code." },
        400
      );
    }

    await connectDB();

    const student = await Student.findOne({
      _id: decoded.id,
      studentId: decoded.studentId,
      studentType: decoded.studentType,
      status: "ACTIVE",
    });

    if (!student) {
      return jsonResponse(
        { success: false, message: "Your student account is unavailable." },
        403
      );
    }

    const category =
      student.studentType === "COMMON_ENTRANCE"
        ? "COMMON_ENTRANCE"
        : "SCHOOL_STUDENTS";

    const examination = await Examination.findOne({
      _id: decoded.examinationId,
      category,
    });

    if (!examination) {
      return jsonResponse(
        { success: false, message: "The selected examination was not found." },
        404
      );
    }

    if (!isWithinAccessWindow(examination)) {
      return jsonResponse(
        {
          success: false,
          message: "This examination is not currently available.",
        },
        403
      );
    }

    const eligibleClassIds = getEligibleClassIds(examination);
    const studentClassId = student.currentClass
      ? String(student.currentClass)
      : null;

    if (
  !studentClassId ||
  !eligibleClassIds.includes(studentClassId)
) {
  return jsonResponse(
    {
      success: false,
      forceLogout: true,
      message:
        "Your current class is not eligible for this examination. Please contact your school administrator.",
    },
    403
  );
}

    const codeRecord = await SecurityCode.findOne({
      examination: examination._id,
      category,
      isActive: true,
    }).select("+codeHash");

    if (!codeRecord?.codeHash) {
      return jsonResponse(
        {
          success: false,
          message:
            "The examination security code has not been generated or activated. Please contact your administrator.",
        },
        403
      );
    }

    const codeMatches = await bcrypt.compare(
      code,
      codeRecord.codeHash
    );

    if (!codeMatches) {
      return jsonResponse(
        {
          success: false,
          message: "The examination security code is incorrect.",
        },
        401
      );
    }

    let matchingExaminationIds = [examination._id];

if (
  category === "SCHOOL_STUDENTS" &&
  examination.isRetakeExamination !== true
) {
  matchingExaminationIds =
    await findMatchingSchoolExaminations(examination);
}

    const latestAttempt = await ExaminationAttempt.findOne({
      examination: { $in: matchingExaminationIds },
      student: student._id,
    }).sort({ attemptNumber: -1, createdAt: -1 });

    let attempt;

    if (latestAttempt?.status === "IN_PROGRESS") {
      if (
        String(latestAttempt.examination) !==
        String(examination._id)
      ) {
        return jsonResponse(
          {
            success: false,
            message:
              "You already have an examination in progress for this subject and session. Please contact your administrator.",
          },
          409
        );
      }

      // Resume the existing attempt instead of creating a duplicate.
      attempt = latestAttempt;
    } else {
      if (
        latestAttempt &&
        !FINISHED_ATTEMPT_STATUSES.includes(latestAttempt.status)
      ) {
        return jsonResponse(
          {
            success: false,
            message:
              "Your previous examination attempt requires administrator review.",
          },
          409
        );
      }

      let hasPreviousCommonEntranceAttempt = false;

     if (category === "COMMON_ENTRANCE") {
  // Find all Common Entrance examinations.
  const commonEntranceExaminationIds =
    await Examination.distinct("_id", {
      category: "COMMON_ENTRANCE",
    });

  // Check whether this student has completed any Common Entrance examination.
  const previousCommonEntranceAttempt =
    await ExaminationAttempt.findOne({
      examination: { $in: commonEntranceExaminationIds },
      student: student._id,
      status: { $in: FINISHED_ATTEMPT_STATUSES },
    })
      .select("_id")
      .lean();

  // Returning students need authorization for this specific examination.
  if (previousCommonEntranceAttempt) {
    hasPreviousCommonEntranceAttempt = true;
    const authorization =
      await CommonEntranceAuthorization.findOne({
        examination: examination._id,
        candidate: student._id,
        isActive: true,
      })
        .select("_id")
        .lean();

    if (!authorization) {
      return jsonResponse(
        {
          success: false,
          forceLogout: true,
          message:
            "You have previously participated in a Common Entrance examination. You must obtain authorization from the administrator for this examination before you can proceed.",
        },
        403
      );
    }
  }
} else if (latestAttempt && !latestAttempt.retakeAuthorized) {
  // Preserve the existing School Students retake authorization check.
  return jsonResponse(
    {
      success: false,
      message:
        "You have already completed an attempt for this examination. A retake must be authorized by your administrator.",
    },
    403
  );
}

const nextAttemptNumber = latestAttempt
  ? latestAttempt.attemptNumber + 1
  : 1;

try {
  attempt = await ExaminationAttempt.create({
    examination: examination._id,
    student: student._id,
    attemptNumber: nextAttemptNumber,
    status: "IN_PROGRESS",
    startedAt: new Date(),
    totalPossibleMarks: examination.totalPossibleMarks || 0,
    previousAttempt: latestAttempt?._id || null,
  });

  // Consume Common Entrance authorization after successfully creating the attempt.
if (
  category === "COMMON_ENTRANCE" &&
  hasPreviousCommonEntranceAttempt
) {
  const authorizationUsed =
    await CommonEntranceAuthorization.updateOne(
      {
        examination: examination._id,
        candidate: student._id,
        isActive: true,
      },
      {
        $set: {
          isActive: false,
        },
      }
    );

  if (authorizationUsed.modifiedCount !== 1) {
    await ExaminationAttempt.deleteOne({
      _id: attempt._id,
      status: "IN_PROGRESS",
    });

    return jsonResponse(
      {
        success: false,
        message:
          "Your Common Entrance authorization could not be confirmed. Please contact your administrator.",
      },
      409
    );
  }
}

  // Consume the administrator's retake authorization.
  if (latestAttempt?.retakeAuthorized) {
    const authorizationUsed = await ExaminationAttempt.updateOne(
      {
        _id: latestAttempt._id,
        retakeAuthorized: true,
        status: { $in: FINISHED_ATTEMPT_STATUSES },
      },
      {
        $set: {
          retakeAuthorized: false,
        },
      }
    );

    if (authorizationUsed.modifiedCount !== 1) {
      return jsonResponse(
        {
          success: false,
          message:
            "The retake authorization could not be confirmed. Please contact your administrator.",
        },
        409
      );
    }
  }
} catch (error) {
  if (error?.code === 11000) {
    return jsonResponse(
      {
        success: false,
        message:
          "An examination attempt is already being created. Please try again.",
      },
      409
    );
  }

  throw error;
}
 }
    // This separate token proves that the shared code was verified.
    // The ordinary login token alone must not grant access to the CBT.
    const examAccessToken = jwt.sign(
      {
        id: student._id.toString(),
        studentId: student.studentId,
        role: "STUDENT",
        examinationId: examination._id.toString(),
        attemptId: attempt._id.toString(),
        purpose: "EXAM_ACCESS",
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    return jsonResponse({
      success: true,
      message: "Examination security code verified.",
      examAccessToken,
      attempt: {
        _id: String(attempt._id),
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        startedAt: attempt.startedAt,
      },
      examination: {
        _id: String(examination._id),
        title: examination.title,
        durationMinutes: examination.durationMinutes,
      },
    });
  } catch (error) {
    console.error("Student security-code verification error:", error);

    return jsonResponse(
      {
        success: false,
        message: "Unable to verify the examination security code.",
      },
      500
    );
  }
}