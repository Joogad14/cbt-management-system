
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Student from "@/models/Student";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";

const SESSION_TIMEOUT_MS = 45 * 1000;

function jsonResponse(body, status = 200) {
  return NextResponse.json(body, { status });
}

function isValidId(value) {
  return (
    typeof value === "string" &&
    /^[a-fA-F0-9]{24}$/.test(value)
  );
}

function getAnswerToken(request) {
  const authorization = request.headers.get("authorization");

  return authorization?.startsWith("Bearer ")
    ? authorization.substring(7)
    : null;
}

function isValidAnswer(answer) {
  if (typeof answer === "string") {
    return answer.length <= 10000;
  }

  if (Array.isArray(answer)) {
    return (
      answer.length <= 100 &&
      answer.every(
        (item) =>
          typeof item === "string" &&
          item.length <= 1000
      )
    );
  }

  if (
    answer &&
    typeof answer === "object" &&
    !Array.isArray(answer)
  ) {
    try {
      return JSON.stringify(answer).length <= 10000;
    } catch {
      return false;
    }
  }

  return false;
}

export async function PUT(request) {
  try {
    if (!process.env.JWT_SECRET) {
      return jsonResponse(
        {
          success: false,
          message: "Authentication is not configured.",
        },
        500
      );
    }

    const token = getAnswerToken(request);

    if (!token) {
      return jsonResponse(
        {
          success: false,
          message: "Your examination session is missing.",
        },
        401
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Your examination session has expired.",
        },
        401
      );
    }

    if (
      decoded.role !== "STUDENT" ||
      decoded.purpose !== "EXAM_ACCESS" ||
      !isValidId(decoded.id) ||
      !isValidId(decoded.examinationId) ||
      !isValidId(decoded.attemptId)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid examination session.",
        },
        401
      );
    }

    const body = await request.json();

    const questionNumber = Number(body.questionNumber);
    const answer = body.answer;
    const sessionId = body.sessionId;

    if (
      !Number.isInteger(questionNumber) ||
      questionNumber < 1 ||
      !isValidAnswer(answer) ||
      typeof sessionId !== "string" ||
      !sessionId.trim()
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "A valid question number, answer, and examination session are required.",
        },
        400
      );
    }

    await connectDB();

    const student = await Student.findOne({
      _id: decoded.id,
      studentId: decoded.studentId,
      status: "ACTIVE",
    }).select("_id");

    if (!student) {
      return jsonResponse(
        {
          success: false,
          message: "Your student account is unavailable.",
        },
        403
      );
    }

    const examination = await Examination.findById(
      decoded.examinationId
    ).select(
      "status availabilityEnd durationMinutes closingBehavior questionCount subjectSections category"
    );

    if (!examination) {
      return jsonResponse(
        {
          success: false,
          message: "The examination could not be found.",
        },
        404
      );
    }

    const attempt = await ExaminationAttempt.findOne({
      _id: decoded.attemptId,
      examination: examination._id,
      student: student._id,
    }).select(
      "status remainingSeconds isPaused lastHeartbeatAt activeSessionId"
    );

    if (!attempt) {
      return jsonResponse(
        {
          success: false,
          message: "The examination attempt could not be found.",
        },
        404
      );
    }

    if (attempt.status !== "IN_PROGRESS") {
      return jsonResponse(
        {
          success: false,
          message: "This examination has already been submitted.",
        },
        403
      );
    }

    if (
      !["PUBLISHED", "IN_PROGRESS"].includes(
        examination.status
      )
    ) {
      return jsonResponse(
        {
          success: false,
          message: "This examination is no longer available.",
        },
        403
      );
    }

    const now = new Date();

    if (now >= new Date(examination.availabilityEnd)) {
      return jsonResponse(
        {
          success: false,
          code: "ACCESS_WINDOW_CLOSED",
          message:
            "The examination access window has closed.",
        },
        403
      );
    }

    // Confirm that this device still owns the active session.
    if (
      attempt.isPaused ||
      !attempt.activeSessionId ||
      attempt.activeSessionId !== sessionId
    ) {
      return jsonResponse(
        {
          success: false,
          code: "SESSION_REPLACED",
          message:
            "Your examination session is no longer active. Please resume your examination.",
        },
        403
      );
    }

    if (
      attempt.remainingSeconds === null ||
      attempt.remainingSeconds === undefined ||
      !attempt.lastHeartbeatAt
    ) {
      return jsonResponse(
        {
          success: false,
          code: "SESSION_EXPIRED",
          message:
            "Your examination timer could not be verified. Please resume your examination.",
        },
        403
      );
    }

    const heartbeatAge =
      now.getTime() -
      new Date(attempt.lastHeartbeatAt).getTime();

    if (
      !Number.isFinite(heartbeatAge) ||
      heartbeatAge < 0 ||
      heartbeatAge >= SESSION_TIMEOUT_MS
    ) {
      return jsonResponse(
        {
          success: false,
          code: "SESSION_EXPIRED",
          message:
            "Your examination session has expired. Please resume your examination.",
        },
        403
      );
    }

    const elapsedSeconds = Math.floor(
      heartbeatAge / 1000
    );

    const remainingSeconds = Math.max(
      0,
      Number(attempt.remainingSeconds) - elapsedSeconds
    );

    if (remainingSeconds <= 0) {
      return jsonResponse(
        {
          success: false,
          code: "TIME_EXPIRED",
          message: "The examination time has expired.",
        },
        403
      );
    }

    const configuredQuestionCount =
      examination.category === "COMMON_ENTRANCE"
        ? (examination.subjectSections || []).reduce(
            (total, section) =>
              total + (Number(section.questionCount) || 0),
            0
          )
        : Number(examination.questionCount) || 0;

    if (questionNumber > configuredQuestionCount) {
      return jsonResponse(
        {
          success: false,
          message: "The requested question does not exist.",
        },
        400
      );
    }

    const answerRecord = {
      questionNumber,
      answer,
      savedAt: now,
    };

    /*
     * ATOMIC ANSWER UPDATE
     *
     * Replace the previous answer for this question number
     * and preserve answers to all other questions.
     *
     * The active session conditions are checked again inside
     * the database update so a replaced or paused session
     * cannot save an answer.
     *
     * $literal protects submitted answer values that may
     * contain strings beginning with "$".
     */

    const updateResult =
      await ExaminationAttempt.collection.updateOne(
        {
          _id: attempt._id,
          examination: examination._id,
          student: student._id,
          status: "IN_PROGRESS",
          isPaused: { $ne: true },
          activeSessionId: sessionId,
        },
        [
          {
            $set: {
              answers: {
                $concatArrays: [
                  {
                    $filter: {
                      input: {
                        $ifNull: ["$answers", []],
                      },
                      as: "savedAnswer",
                      cond: {
                        $ne: [
                          "$$savedAnswer.questionNumber",
                          questionNumber,
                        ],
                      },
                    },
                  },
                  {
                    $literal: [answerRecord],
                  },
                ],
              },
            },
          },
        ]
      );

    if (updateResult.matchedCount !== 1) {
      return jsonResponse(
        {
          success: false,
          code: "SESSION_REPLACED",
          message:
            "Your examination session is no longer active. Please resume your examination.",
        },
        403
      );
    }

    return jsonResponse({
      success: true,
      message: "Answer saved successfully.",
      questionNumber,
      savedAt: answerRecord.savedAt,
      remainingSeconds,
    });
  } catch (error) {
    console.error("SAVE EXAMINATION ANSWER ERROR:", error);

    return jsonResponse(
      {
        success: false,
        message:
          error.message || "Unable to save your answer.",
      },
      500
    );
  }
}
