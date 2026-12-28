
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Student from "@/models/Student";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";

// Register referenced Mongoose models.
import "@/models/Subject";
import "@/models/Class";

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

// A deterministic random generator.
// The same seed always produces the same sequence.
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

function getEndTime(attempt, examination) {
  const durationEnd = new Date(
    new Date(attempt.startedAt).getTime() +
      Number(examination.durationMinutes) * 60 * 1000
  );

  if (examination.closingBehavior === "HARD_CLOSE") {
    const availabilityEnd = new Date(
      examination.availabilityEnd
    );

    return durationEnd < availabilityEnd
      ? durationEnd
      : availabilityEnd;
  }

  return durationEnd;
}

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

// Shuffle options while preserving the correct answer's label.
function prepareQuestion(question, index, attemptId, shuffleOptions) {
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

  const remappedOptions = shuffledOptions.map(
    (option, optionIndex) => {
      const newLabel = String.fromCharCode(65 + optionIndex);

      labelMap.set(option.label, newLabel);

      return {
        ...option,
        label: newLabel,
      };
    }
  );

  prepared.options = remappedOptions;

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

// Never expose marking information to the student.
function sanitizeQuestion(question, index) {
  const {
    correctAnswer,
    acceptedAnswers,
    caseSensitive,
    explanation,
    originalQuestionId,
    ...safeQuestion
  } = question;

  return {
    ...safeQuestion,
    questionNumber: index + 1,
  };
}

export async function GET(request) {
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
          message:
            "Your examination session is missing. Please verify your access code again.",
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
          message:
            "Your examination session has expired. Please contact your administrator.",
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

    await connectDB();

    const student = await Student.findOne({
      _id: decoded.id,
      studentId: decoded.studentId,
      status: "ACTIVE",
    }).select(
      "_id studentId fullName studentType currentClass"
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
          message:
            "This examination attempt has already been completed.",
        },
        403
      );
    }

    const now = new Date();
    const availabilityEnd = new Date(
      examination.availabilityEnd
    );

    if (now >= availabilityEnd) {
      return jsonResponse(
        {
          success: false,
          code: "EXAM_ENDED",
          message:
            "The examination availability period has ended.",
        },
        403
      );
    }

    const endTime = getEndTime(attempt, examination);

const hasSavedSessionTime =
  attempt.remainingSeconds !== null &&
  attempt.remainingSeconds !== undefined;

if (
  !hasSavedSessionTime &&
  now >= endTime
) {
  return jsonResponse(
    {
      success: false,
      code: "TIME_EXPIRED",
      message: "The examination time has expired.",
    },
    403
  );
}

    // Generate the same paper on every request for this attempt.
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

    const actualTotalMarks = preparedQuestions.reduce(
      (sum, question) =>
        sum + (Number(question.marks) || 0),
      0
    );

    const safeQuestions = preparedQuestions.map(
      (question, index) =>
        sanitizeQuestion(question, index)
    );

    return jsonResponse({
      success: true,
      message: "Examination loaded successfully.",

      student: {
        studentId: student.studentId,
        fullName: student.fullName,
        studentType: student.studentType,
        currentClass: student.currentClass,
      },

      examination: {
        _id: String(examination._id),
        title: examination.title,
        category: examination.category,
        examinationSession:
          examination.examinationSession,
        durationMinutes: examination.durationMinutes,
        closingBehavior: examination.closingBehavior,
        availabilityEnd: examination.availabilityEnd,
        questionCount: safeQuestions.length,
        totalPossibleMarks: actualTotalMarks,
      },

      attempt: {
        _id: String(attempt._id),
        attemptNumber: attempt.attemptNumber,
        startedAt: attempt.startedAt,
        endTime,
        answers: attempt.answers || [],
      },

      questions: safeQuestions,
    });
  } catch (error) {
    console.error(
      "START STUDENT EXAMINATION ERROR:",
      error
    );

    return jsonResponse(
      {
        success: false,
        message:
          error.message ||
          "Unable to load the examination. Please contact your administrator.",
      },
      500
    );
  }
}
