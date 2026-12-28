import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";

import transporter from "@/lib/mailer";

// Register referenced Mongoose models.
import "@/models/Subject";
import "@/models/Class";

const SESSION_TIMEOUT_MS = 45 * 1000;

// --------------------------------------------------
// RESPONSE HELPERS
// --------------------------------------------------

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

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.substring(7);
}

// --------------------------------------------------
// HTML EMAIL SECURITY
// --------------------------------------------------

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };

      return entities[character];
    }
  );
}



// --------------------------------------------------
// DETERMINISTIC RANDOM GENERATOR
// --------------------------------------------------

function createRandomGenerator(seed) {
  let value = 2166136261;

  for (let i = 0; i < seed.length; i++) {
    value ^= seed.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }

  return function random() {
    value += 0x6D2B79F5;

    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleArray(items, seed) {
  const result = [...items];
  const random = createRandomGenerator(seed);

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

// --------------------------------------------------
// MATCH COMMON ENTRANCE SUBJECT SECTIONS
// --------------------------------------------------

function matchesSection(question, section) {
  const questionSubject = String(
    question.subject?._id || question.subject
  );

  const sectionSubject = String(
    section.subject?._id || section.subject
  );

  if (questionSubject !== sectionSubject) {
    return false;
  }

  const questionClasses = (question.classes || []).map(
    (item) => String(item?._id || item)
  );

  const sectionClasses = (section.classes || []).map(
    (item) => String(item?._id || item)
  );

  if (
    !questionClasses.some((id) =>
      sectionClasses.includes(id)
    )
  ) {
    return false;
  }

  const sessions = section.questionSourceSessions || [];

  if (!sessions.includes(question.sourceSession)) {
    return false;
  }

  if (!section.useAllTopics) {
    const topics = section.topics || [];

    if (!topics.includes(question.topic)) {
      return false;
    }
  }

  return true;
}

// --------------------------------------------------
// RECONSTRUCT THE SAME QUESTIONS
// --------------------------------------------------

function selectQuestions(examination, attemptId) {
  const pool = examination.questionSnapshot || [];

  if (!pool.length) {
    throw new Error(
      "This examination has no published question snapshot."
    );
  }

  const selected = [];

  if (examination.category === "COMMON_ENTRANCE") {
    const sections = examination.subjectSections || [];

    if (sections.length < 2) {
      throw new Error(
        "The Common Entrance examination has invalid subject sections."
      );
    }

    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];

      const eligible = pool.filter((question) =>
        matchesSection(question, section)
      );

      const requiredCount =
        Number(section.questionCount) || 0;

      if (
        requiredCount < 1 ||
        eligible.length < requiredCount
      ) {
        throw new Error(
          "There are not enough published questions for one of the subject sections."
        );
      }

      const sectionQuestions = shuffleArray(
        eligible,
        `${attemptId}-section-${i}`
      ).slice(0, requiredCount);

      selected.push(...sectionQuestions);
    }
  } else {
    const eligible = pool.filter((question) => {
      const questionSubject = String(
        question.subject?._id || question.subject
      );

      const examSubject = String(
        examination.subject?._id || examination.subject
      );

      const questionClasses = (question.classes || []).map(
        (item) => String(item?._id || item)
      );

      const examClasses = (examination.classes || []).map(
        (item) => String(item?._id || item)
      );

      const matchesClass = questionClasses.some((id) =>
        examClasses.includes(id)
      );

      const matchesSession = (
        examination.questionSourceSessions || []
      ).includes(question.sourceSession);

      const matchesTopic =
        examination.useAllTopics ||
        (examination.topics || []).includes(question.topic);

      return (
        questionSubject === examSubject &&
        matchesClass &&
        matchesSession &&
        matchesTopic
      );
    });

    const requiredCount =
      Number(examination.questionCount) || 0;

    if (
      requiredCount < 1 ||
      eligible.length < requiredCount
    ) {
      throw new Error(
        "There are not enough published questions for this examination."
      );
    }

    selected.push(
      ...shuffleArray(
        eligible,
        `${attemptId}-school-questions`
      ).slice(0, requiredCount)
    );
  }

  const configuredCount =
    Number(examination.questionCount) || 0;

  if (selected.length !== configuredCount) {
    throw new Error(
      "The selected question count does not match the examination configuration."
    );
  }

  return examination.shuffleQuestions
    ? shuffleArray(selected, `${attemptId}-question-order`)
    : selected;
}

// --------------------------------------------------
// RECREATE SHUFFLED OPTIONS
// --------------------------------------------------

function prepareQuestion(
  question,
  index,
  attemptId,
  shuffleOptions
) {
  const prepared = {
    ...question,
    questionNumber: index + 1,
  };

  if (
    !shuffleOptions ||
    !Array.isArray(prepared.options) ||
    prepared.options.length < 2
  ) {
    return prepared;
  }

  const originalOptions = [...prepared.options];

  const questionIdentity =
    prepared.originalQuestionId ||
    `${prepared.sourceSession}-${prepared.topic}-${index}`;

  const shuffledOptions = shuffleArray(
    originalOptions,
    `${attemptId}-${questionIdentity}-options`
  );

  const labelMap = new Map();

  prepared.options = shuffledOptions.map(
    (option, optionIndex) => {
      const newLabel = String.fromCharCode(65 + optionIndex);

      labelMap.set(option.label, newLabel);

      return {
        ...option,
        label: newLabel,
      };
    }
  );

  if (labelMap.has(prepared.correctAnswer)) {
    prepared.correctAnswer = labelMap.get(
      prepared.correctAnswer
    );
  }

  if (Array.isArray(prepared.acceptedAnswers)) {
    prepared.acceptedAnswers =
      prepared.acceptedAnswers.map(
        (answer) => labelMap.get(answer) || answer
      );
  }

  return prepared;
}

// --------------------------------------------------
// ANSWER HELPERS
// --------------------------------------------------

function normalizeText(value, caseSensitive = false) {
  let result = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");

  if (!caseSensitive) {
    result = result.toLowerCase();
  }

  return result;
}

function hasStudentAnswer(answer) {
  if (
    answer === undefined ||
    answer === null ||
    answer === ""
  ) {
    return false;
  }

  if (Array.isArray(answer)) {
    return answer.length > 0;
  }

  return true;
}

function compareMultipleResponses(studentAnswer, correctAnswer) {
  if (
    !Array.isArray(studentAnswer) ||
    !Array.isArray(correctAnswer)
  ) {
    return false;
  }

  const studentValues = studentAnswer
    .map((item) => String(item).trim().toUpperCase())
    .sort();

  const correctValues = correctAnswer
    .map((item) => String(item).trim().toUpperCase())
    .sort();

  return (
    studentValues.length === correctValues.length &&
    studentValues.every(
      (value, index) => value === correctValues[index]
    )
  );
}

// --------------------------------------------------
// TRUE / FALSE NORMALIZATION
// --------------------------------------------------

function normalizeTrueFalseValue(value, question) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();

  if (normalized === "true" || normalized === "false") {
    return normalized;
  }

  if (
    !Array.isArray(question.options) ||
    question.options.length === 0
  ) {
    if (normalized === "a") return "true";
    if (normalized === "b") return "false";
  }

  return normalized;
}

// --------------------------------------------------
// MARK QUESTIONS
// --------------------------------------------------

function markQuestion(question, studentAnswer) {
  const questionType = question.questionType;

  const marks = Number(question.marks) || 0;

  // ESSAY AND MATCHING
  if (
    questionType === "ESSAY" ||
    questionType === "MATCHING"
  ) {
    return {
      correct: false,
      marksAwarded: 0,
      manualReview: hasStudentAnswer(studentAnswer),
      objective: false,
    };
  }

  // UNANSWERED OBJECTIVE QUESTION
  if (!hasStudentAnswer(studentAnswer)) {
    return {
      correct: false,
      marksAwarded: 0,
      manualReview: false,
      objective: true,
    };
  }

  // MULTIPLE CHOICE
  if (questionType === "MULTIPLE_CHOICE") {
    const acceptedAnswers =
      Array.isArray(question.acceptedAnswers) &&
      question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : [question.correctAnswer];

    const studentValue = String(studentAnswer).trim();

    const isCorrect = acceptedAnswers.some(
      (answer) =>
        String(answer).trim() === studentValue
    );

    return {
      correct: isCorrect,
      marksAwarded: isCorrect ? marks : 0,
      manualReview: false,
      objective: true,
    };
  }

  // TRUE / FALSE
  if (questionType === "TRUE_FALSE") {
    const acceptedAnswers =
      Array.isArray(question.acceptedAnswers) &&
      question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : [question.correctAnswer];

    const studentValue = normalizeTrueFalseValue(
      studentAnswer,
      question
    );

    const isCorrect = acceptedAnswers.some(
      (answer) =>
        normalizeTrueFalseValue(answer, question) ===
        studentValue
    );

    return {
      correct: isCorrect,
      marksAwarded: isCorrect ? marks : 0,
      manualReview: false,
      objective: true,
    };
  }

  // MULTIPLE RESPONSE
  if (questionType === "MULTIPLE_RESPONSE") {
    const correctAnswers =
      Array.isArray(question.acceptedAnswers) &&
      question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : Array.isArray(question.correctAnswer)
        ? question.correctAnswer
        : [];

    const isCorrect = compareMultipleResponses(
      studentAnswer,
      correctAnswers
    );

    return {
      correct: isCorrect,
      marksAwarded: isCorrect ? marks : 0,
      manualReview: false,
      objective: true,
    };
  }

 // FILL IN THE GAP AND SHORT ANSWER
if (
  questionType === "FILL_GAP" ||
  questionType === "SHORT_ANSWER"
) {
  // Check both the primary correct answer and all accepted answers.
  const validAnswers = [
    question.correctAnswer,
    ...(Array.isArray(question.acceptedAnswers)
      ? question.acceptedAnswers
      : []),
  ].filter(
    (answer) =>
      answer !== undefined &&
      answer !== null &&
      String(answer).trim() !== ""
  );

  const normalizedStudentAnswer = normalizeText(
    studentAnswer,
    question.caseSensitive
  );

  const isCorrect = validAnswers.some(
    (answer) =>
      normalizedStudentAnswer ===
      normalizeText(answer, question.caseSensitive)
  );

  return {
    correct: isCorrect,
    marksAwarded: isCorrect ? marks : 0,
    manualReview: false,
    objective: true,
  };
}

  // OTHER UNSUPPORTED QUESTION TYPES
  return {
    correct: false,
    marksAwarded: 0,
    manualReview: hasStudentAnswer(studentAnswer),
    objective: false,
  };
}

// --------------------------------------------------
// COMMON ENTRANCE RESULT EMAIL
// --------------------------------------------------

async function sendCommonEntranceResultEmail({
  student,
  examination,
  result,
}) {
  const parentEmail = student.parentGuardianEmail
    ?.trim()
    .toLowerCase();

  if (!parentEmail) {
    return {
      sent: false,
      reason: "NO_PARENT_EMAIL",
      message:
        "No parent or guardian email address is registered for this student.",
    };
  }

  const appName = "St. Peter Catholic College";

  const studentName = escapeHtml(student.fullName);
  const parentName = escapeHtml(
    student.parentGuardianName || "Parent/Guardian"
  );

  const examTitle = escapeHtml(examination.title);

  const studentId = escapeHtml(student.studentId);

  const correctAnswers = result.correctAnswers;
  const totalQuestions = result.totalQuestions;

  const score = result.score;
  const totalMarks = result.totalPossibleMarks;
  const percentage = result.percentage;

  const submittedDate = new Date(
    result.submittedAt
  ).toLocaleString("en-NG", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });

  const subject =
    `Common Entrance Examination Result | ${examination.title}`;

  const text = `
ST. PETER CATHOLIC COLLEGE
COMMON ENTRANCE EXAMINATION RESULT

Dear ${student.parentGuardianName || "Parent/Guardian"},

The Common Entrance Examination result for your child has been released.

STUDENT DETAILS

Student Name: ${student.fullName}
Registration ID: ${student.studentId}

EXAMINATION DETAILS

Examination: ${examination.title}
Correct Questions: ${correctAnswers}/${totalQuestions}
Score: ${score}/${totalMarks}
Percentage: ${percentage}%

Submission Date: ${submittedDate}

RESULT STATUS: FINAL

Thank you for choosing St. Peter Catholic College.

For Faith • Knowledge • Service

St. Peter Catholic College
Opposite Government College, Apata,
Ibadan, Oyo State, Nigeria

This is an automated message. Please do not reply.
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <title>Common Entrance Examination Result</title>
</head>

<body style="
  margin:0;
  padding:0;
  background:#f4f5f7;
  font-family:Arial,Helvetica,sans-serif;
  color:#1f2937;
">

  <table
    role="presentation"
    width="100%"
    cellpadding="0"
    cellspacing="0"
    border="0"
    style="background:#f4f5f7;padding:35px 12px;"
  >
    <tr>
      <td align="center">

        <table
          role="presentation"
          width="600"
          cellpadding="0"
          cellspacing="0"
          border="0"
          style="
            width:100%;
            max-width:600px;
            background:#ffffff;
            border-radius:12px;
            overflow:hidden;
          "
        >

          <tr>
            <td align="center" style="
              background:#680000;
              padding:30px 20px;
              color:#ffffff;
            ">
              <div style="
                font-size:22px;
                font-weight:bold;
              ">
                St. Peter Catholic College
              </div>

              <div style="
                font-size:13px;
                color:#f7dddd;
                margin-top:7px;
              ">
                Common Entrance Examination
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:35px 30px;">

              <h1 style="
                margin:0 0 12px;
                text-align:center;
                font-size:23px;
                color:#1f2937;
              ">
                Examination Result
              </h1>

              <p style="
                text-align:center;
                color:#6b7280;
                font-size:14px;
                line-height:1.7;
                margin:0 0 28px;
              ">
                Your child's examination result has been released.
              </p>

              <p style="
                font-size:14px;
                line-height:1.7;
                color:#374151;
              ">
                Dear ${parentName},
              </p>

              <p style="
                font-size:14px;
                line-height:1.7;
                color:#4b5563;
              ">
                We are pleased to share the Common Entrance
                Examination result for
                <strong>${studentName}</strong>.
              </p>

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  background:#fafafa;
                  border:1px solid #e5e7eb;
                  border-radius:9px;
                  margin:24px 0;
                "
              >
                <tr>
                  <td style="padding:18px 20px;">

                    <div style="
                      font-size:12px;
                      font-weight:bold;
                      color:#6b7280;
                      text-transform:uppercase;
                      margin-bottom:13px;
                    ">
                      Student Information
                    </div>

                    <div style="
                      font-size:14px;
                      line-height:2;
                      color:#374151;
                    ">
                      <strong>Name:</strong> ${studentName}<br />
                      <strong>Registration ID:</strong> ${studentId}
                    </div>

                  </td>
                </tr>
              </table>

              <div style="
                font-size:13px;
                font-weight:bold;
                color:#6b7280;
                text-transform:uppercase;
                margin-bottom:12px;
              ">
                Examination Summary
              </div>

              <p style="
                margin:0 0 17px;
                color:#374151;
                font-size:14px;
                line-height:1.7;
              ">
                <strong>Examination:</strong> ${examTitle}
              </p>

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  border-collapse:collapse;
                  margin-bottom:20px;
                "
              >
                <tr>
                  <td style="
                    padding:13px;
                    border:1px solid #e5e7eb;
                    color:#6b7280;
                    font-size:13px;
                  ">
                    Correct Questions
                  </td>

                  <td align="right" style="
                    padding:13px;
                    border:1px solid #e5e7eb;
                    font-weight:bold;
                    font-size:14px;
                    color:#374151;
                  ">
                    ${correctAnswers}/${totalQuestions}
                  </td>
                </tr>

                <tr>
                  <td style="
                    padding:13px;
                    border:1px solid #e5e7eb;
                    color:#6b7280;
                    font-size:13px;
                  ">
                    Score
                  </td>

                  <td align="right" style="
                    padding:13px;
                    border:1px solid #e5e7eb;
                    font-weight:bold;
                    font-size:14px;
                    color:#374151;
                  ">
                    ${score}/${totalMarks}
                  </td>
                </tr>
              </table>

              <div style="
                background:#fff1f1;
                border:1px solid #f1d1d1;
                border-radius:10px;
                padding:22px;
                text-align:center;
                margin:20px 0;
              ">
                <div style="
                  color:#680000;
                  font-size:12px;
                  font-weight:bold;
                  text-transform:uppercase;
                ">
                  Final Percentage
                </div>

                <div style="
                  color:#a90000;
                  font-size:36px;
                  font-weight:bold;
                  margin-top:8px;
                ">
                  ${percentage}%
                </div>
              </div>

              <div style="
                background:#edf8f0;
                border:1px solid #cce8d3;
                border-radius:8px;
                padding:14px 16px;
                color:#216b38;
                font-size:13px;
                line-height:1.6;
              ">
                <strong>Result Status: FINAL</strong><br />
                All examination questions have been marked.
              </div>

              <p style="
                margin:25px 0 0;
                color:#6b7280;
                font-size:13px;
                line-height:1.7;
              ">
                Submission Date: ${escapeHtml(submittedDate)}
              </p>

              <p style="
                margin:20px 0 0;
                color:#4b5563;
                font-size:14px;
                line-height:1.7;
              ">
                Thank you for choosing St. Peter Catholic College.
              </p>

            </td>
          </tr>

          <tr>
            <td align="center" style="
              background:#f8f8f8;
              border-top:1px solid #eeeeee;
              padding:25px 20px;
            ">
              <div style="
                color:#680000;
                font-size:14px;
                font-weight:bold;
              ">
                St. Peter Catholic College
              </div>

              <div style="
                color:#777777;
                font-size:12px;
                line-height:1.7;
                margin-top:8px;
              ">
                For Faith •  Knowledge •  Service<br />
                Opposite Government College, Apata,<br />
                Ibadan, Oyo State, Nigeria
              </div>

              <div style="
                color:#aaaaaa;
                font-size:11px;
                margin-top:14px;
              ">
                This is an automated message. Please do not reply.
              </div>
            </td>
          </tr>

        </table>

        <div style="
          margin-top:17px;
          color:#9ca3af;
          font-size:11px;
          text-align:center;
        ">
          © ${new Date().getFullYear()} St. Peter Catholic College.
          All rights reserved.
        </div>

      </td>
    </tr>
  </table>

</body>
</html>
  `;

  await transporter.sendMail({
    from: `"${appName}" <${process.env.SMTP_USER}>`,
    to: parentEmail,
    subject,
    text,
    html,
  });

  return {
    sent: true,
    reason: null,
    message: "Result email sent successfully.",
  };
}

// --------------------------------------------------
// SUBMIT EXAMINATION
// --------------------------------------------------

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
          message: "Invalid examination access session.",
        },
        401
      );
    }

    const body = await request.json();
const sessionId = body.sessionId;

if (
  typeof sessionId !== "string" ||
  !sessionId.trim()
) {
  return jsonResponse(
    {
      success: false,
      message: "Your active examination session is missing.",
    },
    400
  );
}

    await connectDB();

    // VERIFY STUDENT
    const student = await Student.findOne({
      _id: decoded.id,
      studentId: decoded.studentId,
      status: "ACTIVE",
    }).select(
      "_id studentId fullName parentGuardianName parentGuardianEmail"
    );

    if (!student) {
      return jsonResponse(
        {
          success: false,
          message: "Your student account is unavailable.",
        },
        403
      );
    }

    // LOAD EXAMINATION
    const examination = await Examination.findById(
      decoded.examinationId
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

    // LOAD ATTEMPT
    const attempt = await ExaminationAttempt.findOne({
      _id: decoded.attemptId,
      examination: examination._id,
      student: student._id,
    });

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
        409
      );
    }

   // --------------------------------------------------
// VERIFY ACTIVE EXAMINATION SESSION AND TIMER
// --------------------------------------------------

const now = new Date();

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
  !Number.isFinite(Number(attempt.remainingSeconds)) ||
  !attempt.lastHeartbeatAt
) {
  return jsonResponse(
    {
      success: false,
      code: "SESSION_EXPIRED",
      message:
        "Your examination timer could not be verified.",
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

// The server calculates the actual deadline from the
// last heartbeat and the remaining time saved at that point.
const sessionDeadline =
  new Date(attempt.lastHeartbeatAt).getTime() +
  Number(attempt.remainingSeconds) * 1000;

if (!Number.isFinite(sessionDeadline)) {
  return jsonResponse(
    {
      success: false,
      message:
        "The examination deadline could not be determined.",
    },
    400
  );
}

// HARD_CLOSE examinations cannot continue beyond the
// examination access-window closing time.
const endTime =
  examination.closingBehavior === "HARD_CLOSE" &&
  examination.availabilityEnd
    ? Math.min(
        sessionDeadline,
        new Date(examination.availabilityEnd).getTime()
      )
    : sessionDeadline;

if (!Number.isFinite(endTime)) {
  return jsonResponse(
    {
      success: false,
      message:
        "The examination deadline could not be determined.",
    },
    400
  );
}

// Do not reject an automatic submission merely because
// the countdown has reached zero. The active session and
// heartbeat have already been verified above.
const effectiveSubmittedAt =
  now.getTime() > endTime
    ? new Date(endTime)
    : now;

    // RECONSTRUCT THE EXACT PAPER
    const selectedQuestions = selectQuestions(
      examination,
      String(attempt._id)
    );

    const preparedQuestions = selectedQuestions.map(
      (question, index) =>
        prepareQuestion(
          question,
          index,
          String(attempt._id),
          examination.shuffleOptions
        )
    );

    // GET SAVED ANSWERS
    const savedAnswers = new Map();

    for (const item of attempt.answers || []) {
      savedAnswers.set(
        Number(item.questionNumber),
        item.answer
      );
    }

    console.log("SUBMISSION ANSWER DEBUG:", {
  category: examination.category,
  savedAnswers: [...savedAnswers.entries()],
  totalSavedAnswers: savedAnswers.size,
  totalAttemptAnswers: attempt.answers?.length || 0,
});

    // --------------------------------------------------
    // MARK THE EXAMINATION
    // --------------------------------------------------

    let totalScore = 0;
    let totalPossibleMarks = 0;

    let objectiveScore = 0;
    let objectivePossibleMarks = 0;

    let correctCount = 0;
    let answeredCount = 0;

    let manualReviewCount = 0;
    let manualReviewMarks = 0;

    // Stores the exact questions and marking details
// presented to this student's examination attempt.
const reviewSnapshot = [];

    for (
      let index = 0;
      index < preparedQuestions.length;
      index++
    ) {
      const question = preparedQuestions[index];
      const questionNumber = index + 1;

      const studentAnswer = savedAnswers.get(questionNumber);

      const marks = Number(question.marks) || 0;

      totalPossibleMarks += marks;

      if (hasStudentAnswer(studentAnswer)) {
        answeredCount++;
      }

      const result = markQuestion(
        question,
        studentAnswer
      );

      // Preserve the student's exact examination review.
const isAnswered = hasStudentAnswer(studentAnswer);

reviewSnapshot.push({
  questionNumber,

  originalQuestionId: question.originalQuestionId || null,

  subject: question.subject || null,
  sourceSession: question.sourceSession || "",
  topic: question.topic || "",

  questionType: question.questionType,
  difficulty: question.difficulty || "MEDIUM",

  content: question.content || "",
  contentFormat: question.contentFormat || "RICH_TEXT",

  images: question.images || [],
  options: question.options || [],

  correctAnswer: question.correctAnswer ?? "",
  acceptedAnswers: question.acceptedAnswers || [],
  caseSensitive: Boolean(question.caseSensitive),

  explanation: question.explanation || "",

  studentAnswer: studentAnswer ?? null,
  isAnswered,

  isCorrect: result.manualReview
    ? null
    : result.correct,

  marksAvailable: marks,
  marksAwarded: result.marksAwarded,

  objective: result.objective,
  manualReview: result.manualReview,

  markingStatus: result.manualReview
    ? "PENDING"
    : isAnswered
      ? "MARKED"
      : "UNANSWERED",
});

      totalScore += result.marksAwarded;

      if (result.correct) {
        correctCount++;
      }

      if (result.objective) {
        objectivePossibleMarks += marks;
        objectiveScore += result.marksAwarded;
      }

      if (result.manualReview) {
        manualReviewCount++;
        manualReviewMarks += marks;
      }
    }

    totalScore = Number(totalScore.toFixed(2));

    totalPossibleMarks = Number(
      totalPossibleMarks.toFixed(2)
    );

    objectiveScore = Number(objectiveScore.toFixed(2));

    objectivePossibleMarks = Number(
      objectivePossibleMarks.toFixed(2)
    );

    manualReviewMarks = Number(
      manualReviewMarks.toFixed(2)
    );

    const manualReviewRequired = manualReviewCount > 0;

    const resultStatus = manualReviewRequired
      ? "PROVISIONAL"
      : "FINAL";

    // FINAL RESULT PERCENTAGE
    // A provisional result uses objective marks only.
    const percentageDenominator = manualReviewRequired
      ? objectivePossibleMarks
      : totalPossibleMarks;

    const percentageNumerator = manualReviewRequired
      ? objectiveScore
      : totalScore;

    const percentage =
      percentageDenominator > 0
        ? Number(
            (
              (percentageNumerator / percentageDenominator) *
              100
            ).toFixed(2)
          )
        : 0;

    

    // --------------------------------------------------
    // SAVE SUBMISSION ATOMICALLY
    // --------------------------------------------------

    const updatedAttempt =
      await ExaminationAttempt.findOneAndUpdate(
        {
          _id: attempt._id,
          examination: examination._id,
          student: student._id,
          status: "IN_PROGRESS",
          isPaused: { $ne: true },
          activeSessionId: sessionId,
        },
        {
          $set: {
  status: "SUBMITTED",
  submittedAt: effectiveSubmittedAt,
  remainingSeconds: 0,
  isPaused: true,
  activeSessionId: null,
  score: totalScore,
  totalPossibleMarks,
  percentage,

  // Save the complete examination review.
  reviewSnapshot,
},
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!updatedAttempt) {
      return jsonResponse(
        {
          success: false,
          message:
            "This examination has already been submitted.",
        },
        409
      );
    }

    // --------------------------------------------------
    // BUILD RESULT
    // --------------------------------------------------

    const result = {
      attemptId: String(updatedAttempt._id),

      examinationId: String(examination._id),
      examinationTitle: examination.title,
      examinationCategory: examination.category,

      studentId: student.studentId,
      studentName: student.fullName,

      // Overall examination marks
      score: totalScore,
      totalPossibleMarks,

      // Objective marks are used for provisional display
      objectiveScore,
      objectivePossibleMarks,

      percentage,

      totalQuestions: preparedQuestions.length,
      answeredQuestions: answeredCount,
      correctAnswers: correctCount,

      manualReviewCount,
      manualReviewMarks,
      manualReviewRequired,

      resultStatus,

      submittedAt: effectiveSubmittedAt,
      status: updatedAttempt.status,
    };

    // --------------------------------------------------
    // SEND COMMON ENTRANCE RESULT EMAIL
    // --------------------------------------------------

    let emailNotification = {
      attempted: false,
      sent: false,
      reason: "NOT_APPLICABLE",
      message:
        "Email notification is not applicable to this result.",
    };

    if (examination.category === "COMMON_ENTRANCE") {
      if (manualReviewRequired) {
        emailNotification = {
          attempted: false,
          sent: false,
          reason: "AWAITING_MANUAL_MARKING",
          message:
            "The result email will be sent after teacher marking is completed.",
        };
      } else {
        emailNotification.attempted = true;

        try {
          const emailResult =
            await sendCommonEntranceResultEmail({
              student,
              examination,
              result,
            });

          emailNotification = {
            attempted: true,
            ...emailResult,
          };
        } catch (emailError) {
          console.error(
            "COMMON ENTRANCE RESULT EMAIL ERROR:",
            emailError
          );

          emailNotification = {
            attempted: true,
            sent: false,
            reason: "EMAIL_DELIVERY_FAILED",
            message:
              "The examination result was saved, but the parent/guardian email could not be sent.",
          };
        }
      }
    }

    // --------------------------------------------------
    // RESPONSE
    // --------------------------------------------------

    return jsonResponse({
      success: true,

      message: manualReviewRequired
        ? "Your examination has been submitted. Some answers are awaiting teacher marking."
        : "Your examination has been submitted successfully.",

      result,

      emailNotification,
    });
  } catch (error) {
    console.error(
      "SUBMIT STUDENT EXAMINATION ERROR:",
      error
    );

    return jsonResponse(
      {
        success: false,
        message:
          error.message ||
          "Unable to submit your examination. Please try again.",
      },
      500
    );
  }
}