
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";

const HEARTBEAT_TIMEOUT_SECONDS = 45;
const MAX_UPDATE_RETRIES = 5;

function jsonResponse(body, status = 200) {
  return NextResponse.json(body, { status });
}

function isValidId(value) {
  return (
    typeof value === "string" &&
    /^[a-fA-F0-9]{24}$/.test(value)
  );
}

function getToken(request) {
  const authorization = request.headers.get("authorization");

  return authorization?.startsWith("Bearer ")
    ? authorization.substring(7)
    : null;
}

function getInitialRemainingSeconds(attempt, examination, nowTime = Date.now()) {
  const startedAt = new Date(attempt.startedAt).getTime();

  const durationSeconds =
    (Number(examination.durationMinutes) || 0) * 60;

  if (!Number.isFinite(startedAt) || durationSeconds <= 0) {
    return 0;
  }

  let remaining =
    durationSeconds - (nowTime - startedAt) / 1000;

  if (examination.closingBehavior === "HARD_CLOSE") {
    const availabilityEnd = new Date(
      examination.availabilityEnd
    ).getTime();

    if (Number.isFinite(availabilityEnd)) {
      remaining = Math.min(
        remaining,
        (availabilityEnd - nowTime) / 1000
      );
    }
  }

  return Math.max(0, Math.floor(remaining));
}

function getRunningRemainingSeconds(
  attempt,
  examination,
  nowTime = Date.now()
) {
  if (
    attempt.remainingSeconds === null ||
    attempt.remainingSeconds === undefined
  ) {
    return getInitialRemainingSeconds(
      attempt,
      examination,
      nowTime
    );
  }

  const lastHeartbeat = attempt.lastHeartbeatAt
    ? new Date(attempt.lastHeartbeatAt).getTime()
    : nowTime;

  const elapsedSeconds = Number.isFinite(lastHeartbeat)
    ? (nowTime - lastHeartbeat) / 1000
    : 0;

  let remaining =
    Number(attempt.remainingSeconds) - elapsedSeconds;

  if (examination.closingBehavior === "HARD_CLOSE") {
    const availabilityEnd = new Date(
      examination.availabilityEnd
    ).getTime();

    if (Number.isFinite(availabilityEnd)) {
      remaining = Math.min(
        remaining,
        (availabilityEnd - nowTime) / 1000
      );
    }
  }

  return Math.max(0, Math.floor(remaining));
}

// Build a filter that only matches the exact session state
// that was read. This prevents an older request from
// overwriting a newer request.
function buildAttemptStateFilter(attempt) {
  const filter = {
    _id: attempt._id,
    status: "IN_PROGRESS",
    isPaused: attempt.isPaused,
    activeSessionId: attempt.activeSessionId ?? null,
    lastHeartbeatAt: attempt.lastHeartbeatAt ?? null,
  };

  if (attempt.remainingSeconds === undefined) {
    filter.remainingSeconds = { $exists: false };
  } else {
    filter.remainingSeconds = attempt.remainingSeconds;
  }

  return filter;
}

async function getAttempt(attemptId, examinationId, studentId) {
  return ExaminationAttempt.findOne({
    _id: attemptId,
    examination: examinationId,
    student: studentId,
    status: "IN_PROGRESS",
  }).lean();
}

export async function POST(request) {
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

    const token = getToken(request);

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

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Invalid session request.",
        },
        400
      );
    }

    const action = body?.action;
    const sessionId = body?.sessionId;

    if (
      !["resume", "heartbeat", "pause"].includes(action) ||
      typeof sessionId !== "string" ||
      sessionId.length < 10 ||
      sessionId.length > 150
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid examination session request.",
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
      "status availabilityStart availabilityEnd durationMinutes closingBehavior"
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

    const now = new Date();
    const nowTime = now.getTime();

    const availabilityStart = new Date(
      examination.availabilityStart
    ).getTime();

    const availabilityEnd = new Date(
      examination.availabilityEnd
    ).getTime();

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

    if (
      !Number.isFinite(availabilityStart) ||
      !Number.isFinite(availabilityEnd) ||
      nowTime < availabilityStart ||
      nowTime >= availabilityEnd
    ) {
      return jsonResponse(
        {
          success: false,
          code: "ACCESS_WINDOW_CLOSED",
          message:
            "The examination access window is no longer open.",
        },
        403
      );
    }

    // --------------------------------------------------
    // RESUME OR CLAIM THE ACTIVE SESSION
    // --------------------------------------------------

    if (action === "resume") {
      for (let retry = 0; retry < MAX_UPDATE_RETRIES; retry++) {
        const attempt = await getAttempt(
          decoded.attemptId,
          examination._id,
          student._id
        );

        if (!attempt) {
          return jsonResponse(
            {
              success: false,
              message:
                "The examination attempt could not be found or is no longer active.",
            },
            404
          );
        }

        const currentTime = Date.now();

        const previousHeartbeat = attempt.lastHeartbeatAt
          ? new Date(attempt.lastHeartbeatAt).getTime()
          : null;

        const heartbeatAgeSeconds =
          previousHeartbeat !== null
            ? (currentTime - previousHeartbeat) / 1000
            : null;

        const anotherSessionIsActive =
          attempt.activeSessionId &&
          attempt.activeSessionId !== sessionId &&
          !attempt.isPaused &&
          heartbeatAgeSeconds !== null &&
          heartbeatAgeSeconds <= HEARTBEAT_TIMEOUT_SECONDS;

        if (anotherSessionIsActive) {
          return jsonResponse(
            {
              success: false,
              code: "SESSION_ACTIVE",
              message:
                "This examination is active on another device. Please close that session or wait for it to disconnect.",
            },
            409
          );
        }

        let remainingSeconds;

        if (attempt.isPaused) {
          remainingSeconds =
            attempt.remainingSeconds !== null &&
            attempt.remainingSeconds !== undefined
              ? Math.max(
                  0,
                  Math.floor(Number(attempt.remainingSeconds))
                )
              : getInitialRemainingSeconds(
                  attempt,
                  examination,
                  currentTime
                );
        } else if (
          previousHeartbeat !== null &&
          heartbeatAgeSeconds !== null &&
          heartbeatAgeSeconds > HEARTBEAT_TIMEOUT_SECONDS
        ) {
          const previousRemaining =
            attempt.remainingSeconds !== null &&
            attempt.remainingSeconds !== undefined
              ? Number(attempt.remainingSeconds)
              : getInitialRemainingSeconds(
                  attempt,
                  examination,
                  currentTime
                );

          // Only charge the 45-second disconnect allowance.
          // Time after that is treated as paused.
          remainingSeconds = Math.max(
            0,
            Math.floor(
              previousRemaining -
                HEARTBEAT_TIMEOUT_SECONDS
            )
          );

          if (examination.closingBehavior === "HARD_CLOSE") {
            remainingSeconds = Math.min(
              remainingSeconds,
              Math.max(
                0,
                Math.floor(
                  (availabilityEnd - currentTime) / 1000
                )
              )
            );
          }
        } else if (
          attempt.activeSessionId === sessionId
        ) {
          remainingSeconds = getRunningRemainingSeconds(
            attempt,
            examination,
            currentTime
          );
        } else if (
          attempt.remainingSeconds !== null &&
          attempt.remainingSeconds !== undefined &&
          previousHeartbeat !== null
        ) {
          remainingSeconds = getRunningRemainingSeconds(
            attempt,
            examination,
            currentTime
          );
        } else {
          remainingSeconds = getInitialRemainingSeconds(
            attempt,
            examination,
            currentTime
          );
        }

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

        const updatedAttempt =
          await ExaminationAttempt.findOneAndUpdate(
            buildAttemptStateFilter(attempt),
            {
              $set: {
                remainingSeconds,
                isPaused: false,
                lastHeartbeatAt: new Date(currentTime),
                activeSessionId: sessionId,
              },
            },
            {
              new: true,
              runValidators: true,
            }
          );

        if (updatedAttempt) {
          return jsonResponse({
            success: true,
            action: "resume",
            remainingSeconds,
            heartbeatIntervalSeconds: 15,
            message: "Examination session resumed successfully.",
          });
        }

        // The session state changed while this request was
        // running. Read it again before trying to claim it.
      }

      return jsonResponse(
        {
          success: false,
          code: "SESSION_CHANGED",
          message:
            "The examination session changed while you were reconnecting. Please try again.",
        },
        409
      );
    }

    // --------------------------------------------------
    // HEARTBEAT
    // --------------------------------------------------

    if (action === "heartbeat") {
      for (let retry = 0; retry < MAX_UPDATE_RETRIES; retry++) {
        const attempt = await getAttempt(
          decoded.attemptId,
          examination._id,
          student._id
        );

        if (!attempt) {
          return jsonResponse(
            {
              success: false,
              message: "This examination attempt is no longer active.",
            },
            403
          );
        }

        if (
          attempt.isPaused ||
          attempt.activeSessionId !== sessionId
        ) {
          return jsonResponse(
            {
              success: false,
              code: "SESSION_REPLACED",
              message:
                "This examination session is no longer active.",
            },
            409
          );
        }

        const currentTime = Date.now();

        const remainingSeconds =
          getRunningRemainingSeconds(
            attempt,
            examination,
            currentTime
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

        const updatedAttempt =
          await ExaminationAttempt.findOneAndUpdate(
            buildAttemptStateFilter(attempt),
            {
              $set: {
                remainingSeconds,
                lastHeartbeatAt: new Date(currentTime),
              },
            },
            {
              new: true,
              runValidators: true,
            }
          );

        if (updatedAttempt) {
          return jsonResponse({
            success: true,
            action: "heartbeat",
            remainingSeconds,
          });
        }

        // Another request updated the same session.
        // Retry using its latest saved state.
      }

      return jsonResponse(
        {
          success: false,
          code: "SESSION_CHANGED",
          message:
            "The examination session changed. Please reconnect.",
        },
        409
      );
    }

    // --------------------------------------------------
    // PAUSE
    // --------------------------------------------------

    if (action === "pause") {
      for (let retry = 0; retry < MAX_UPDATE_RETRIES; retry++) {
        const attempt = await getAttempt(
          decoded.attemptId,
          examination._id,
          student._id
        );

        if (!attempt) {
          return jsonResponse({
            success: true,
            action: "pause",
          });
        }

        // An old browser must never pause a newer browser's
        // active session.
        if (
          attempt.isPaused ||
          attempt.activeSessionId !== sessionId
        ) {
          return jsonResponse({
            success: true,
            action: "pause",
            remainingSeconds: attempt.remainingSeconds,
          });
        }

        const currentTime = Date.now();

        const remainingSeconds =
          getRunningRemainingSeconds(
            attempt,
            examination,
            currentTime
          );

        const updatedAttempt =
          await ExaminationAttempt.findOneAndUpdate(
            buildAttemptStateFilter(attempt),
            {
              $set: {
                remainingSeconds,
                isPaused: true,
                lastHeartbeatAt: new Date(currentTime),
                activeSessionId: null,
              },
            },
            {
              new: true,
              runValidators: true,
            }
          );

        if (updatedAttempt) {
          return jsonResponse({
            success: true,
            action: "pause",
            remainingSeconds,
          });
        }

        // State changed during this request.
        // Recheck ownership before attempting another pause.
      }

      return jsonResponse({
        success: true,
        action: "pause",
      });
    }

    return jsonResponse(
      {
        success: false,
        message: "Unsupported session operation.",
      },
      400
    );
  } catch (error) {
    console.error(
      "EXAMINATION SESSION ERROR:",
      error
    );

    return jsonResponse(
      {
        success: false,
        message:
          error.message ||
          "Unable to manage the examination session.",
      },
      500
    );
  }
}
