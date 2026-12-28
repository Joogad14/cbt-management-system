
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";

import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";
import Student from "@/models/Student";

// Register referenced Mongoose models.
import "@/models/Subject";
import "@/models/Class";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

const VALID_TERMS = [
  "FIRST_TERM",
  "SECOND_TERM",
  "THIRD_TERM",
  "SUMMER_TERM",
];

// --------------------------------------------------
// RESPONSE HELPERS
// --------------------------------------------------

function jsonResponse(body, status = 200) {
  return NextResponse.json(body, { status });
}

function getId(value) {
  if (!value) return "";

  return String(value._id || value);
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

function getNumber(value) {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function roundNumber(value) {
  return Number(getNumber(value).toFixed(2));
}

function getAssessmentLabel(examination) {
  const type = examination.assessmentType;

  if (type === "QUIZ") {
    return `Quiz ${examination.assessmentNumber || 1}`;
  }

  if (type === "TEST") {
    return `Test ${examination.assessmentNumber || 1}`;
  }

  if (type === "NORMAL_EXAMINATION") {
    return "Examination";
  }

  if (type === "MOCK_EXAMINATION") {
    return "Mock Examination";
  }

  return examination.title || "Assessment";
}

function getAssessmentSortOrder(examination) {
  const typeOrder = {
    QUIZ: 1,
    TEST: 2,
    NORMAL_EXAMINATION: 3,
    MOCK_EXAMINATION: 4,
  };

  return (
    (typeOrder[examination.assessmentType] || 99) * 1000 +
    getNumber(examination.assessmentNumber)
  );
}

function isLatestAttempt(newAttempt, oldAttempt) {
  const newDate = new Date(
    newAttempt.submittedAt || newAttempt.createdAt || 0
  ).getTime();

  const oldDate = new Date(
    oldAttempt.submittedAt || oldAttempt.createdAt || 0
  ).getTime();

  if (newDate !== oldDate) {
    return newDate > oldDate;
  }

  return (
    String(newAttempt._id).localeCompare(
      String(oldAttempt._id)
    ) > 0
  );
}

// --------------------------------------------------
// ASSIGNMENT HELPERS
// --------------------------------------------------

function hasAssignment(assignments, classId, subjectId, category) {
  return assignments.some(
    (assignment) =>
      assignment.category === category &&
      getId(assignment.class) === String(classId) &&
      getId(assignment.subject) === String(subjectId)
  );
}

function getAssignedPairs(assignments, category) {
  return assignments
    .filter(
      (assignment) =>
        assignment.category === category &&
        assignment.class &&
        assignment.subject
    )
    .map((assignment) => ({
      classId: getId(assignment.class),
      subjectId: getId(assignment.subject),
      class: assignment.class,
      subject: assignment.subject,
    }));
}

function getSectionForAssignment(
  examination,
  classId,
  subjectId
) {
  return (examination.subjectSections || []).find(
    (section) =>
      getId(section.subject) === String(subjectId) &&
      (section.classes || []).some(
        (classItem) => getId(classItem) === String(classId)
      )
  );
}

// --------------------------------------------------
// RESULT HELPERS
// --------------------------------------------------

function getSubjectSnapshot(snapshot, subjectId) {
  return (snapshot || []).filter(
    (question) => getId(question.subject) === String(subjectId)
  );
}

function calculateSubjectResult(snapshot) {
  let score = 0;
  let totalPossibleMarks = 0;
  let objectiveScore = 0;
  let objectivePossibleMarks = 0;
  let manualReviewCount = 0;
  let correctCount = 0;
  let answeredCount = 0;

  for (const question of snapshot) {
    const marksAvailable = getNumber(question.marksAvailable);
    const marksAwarded = getNumber(question.marksAwarded);

    score += marksAwarded;

    if (question.manualReview) {
      manualReviewCount++;
    } else {
      objectivePossibleMarks += marksAvailable;
      objectiveScore += marksAwarded;
    }

    if (question.isCorrect === true) {
      correctCount++;
    }

    if (question.isAnswered) {
      answeredCount++;
    }

    totalPossibleMarks += marksAvailable;
  }

  const percentageDenominator =
    manualReviewCount > 0
      ? objectivePossibleMarks
      : totalPossibleMarks;

  const percentageNumerator =
    manualReviewCount > 0
      ? objectiveScore
      : score;

  const percentage =
    percentageDenominator > 0
      ? (percentageNumerator / percentageDenominator) * 100
      : 0;

  return {
    score: roundNumber(score),
    totalPossibleMarks: roundNumber(totalPossibleMarks),
    percentage: roundNumber(percentage),
    objectiveScore: roundNumber(objectiveScore),
    objectivePossibleMarks: roundNumber(objectivePossibleMarks),
    manualReviewCount,
    correctCount,
    answeredCount,
    totalQuestions: snapshot.length,
    resultStatus:
      manualReviewCount > 0 ? "PROVISIONAL" : "FINAL",
  };
}


// --------------------------------------------------
// LEGACY COMMON ENTRANCE ATTEMPT RECONSTRUCTION
// --------------------------------------------------

function legacyCreateRandomGenerator(seed) {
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

function legacyShuffleArray(items, seed) {
  const result = [...items];
  const random = legacyCreateRandomGenerator(seed);

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));

    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

function legacyMatchesSection(question, section) {
  const questionSubject = getId(question.subject);
  const sectionSubject = getId(section.subject);

  if (questionSubject !== sectionSubject) {
    return false;
  }

  const questionClasses = (question.classes || []).map(getId);
  const sectionClasses = (section.classes || []).map(getId);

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

function legacySelectQuestions(examination, attemptId) {
  const pool = examination.questionSnapshot || [];

  if (!pool.length) {
    throw new Error(
      "The examination has no question snapshot for legacy reconstruction."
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
        legacyMatchesSection(question, section)
      );

      const requiredCount =
        Number(section.questionCount) || 0;

      if (
        requiredCount < 1 ||
        eligible.length < requiredCount
      ) {
        throw new Error(
          "Unable to reconstruct a Common Entrance subject section."
        );
      }

      const sectionQuestions = legacyShuffleArray(
        eligible,
        `${attemptId}-section-${i}`
      ).slice(0, requiredCount);

      selected.push(...sectionQuestions);
    }
  } else {
    throw new Error(
      "Legacy reconstruction is only supported for Common Entrance."
    );
  }

  const configuredCount =
    Number(examination.questionCount) || 0;

  if (selected.length !== configuredCount) {
    throw new Error(
      "The reconstructed question count does not match the examination."
    );
  }

  return examination.shuffleQuestions
    ? legacyShuffleArray(
        selected,
        `${attemptId}-question-order`
      )
    : selected;
}

function legacyPrepareQuestion(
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

  const shuffledOptions = legacyShuffleArray(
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

function legacyNormalizeText(value, caseSensitive = false) {
  let result = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");

  if (!caseSensitive) {
    result = result.toLowerCase();
  }

  return result;
}

function legacyHasStudentAnswer(answer) {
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

function legacyCompareMultipleResponses(
  studentAnswer,
  correctAnswer
) {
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

function legacyNormalizeTrueFalseValue(value, question) {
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

function legacyMarkQuestion(question, studentAnswer) {
  const questionType = question.questionType;
  const marks = Number(question.marks) || 0;

  if (
    questionType === "ESSAY" ||
    questionType === "MATCHING"
  ) {
    return {
      correct: false,
      marksAwarded: 0,
      manualReview: legacyHasStudentAnswer(studentAnswer),
      objective: false,
    };
  }

  if (!legacyHasStudentAnswer(studentAnswer)) {
    return {
      correct: false,
      marksAwarded: 0,
      manualReview: false,
      objective: true,
    };
  }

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

  if (questionType === "TRUE_FALSE") {
    const acceptedAnswers =
      Array.isArray(question.acceptedAnswers) &&
      question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : [question.correctAnswer];

    const studentValue = legacyNormalizeTrueFalseValue(
      studentAnswer,
      question
    );

    const isCorrect = acceptedAnswers.some(
      (answer) =>
        legacyNormalizeTrueFalseValue(answer, question) ===
        studentValue
    );

    return {
      correct: isCorrect,
      marksAwarded: isCorrect ? marks : 0,
      manualReview: false,
      objective: true,
    };
  }

  if (questionType === "MULTIPLE_RESPONSE") {
    const correctAnswers =
      Array.isArray(question.acceptedAnswers) &&
      question.acceptedAnswers.length > 0
        ? question.acceptedAnswers
        : Array.isArray(question.correctAnswer)
          ? question.correctAnswer
          : [];

    const isCorrect = legacyCompareMultipleResponses(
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

  if (
    questionType === "FILL_GAP" ||
    questionType === "SHORT_ANSWER"
  ) {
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

    const normalizedStudentAnswer = legacyNormalizeText(
      studentAnswer,
      question.caseSensitive
    );

    const isCorrect = validAnswers.some(
      (answer) =>
        normalizedStudentAnswer ===
        legacyNormalizeText(
          answer,
          question.caseSensitive
        )
    );

    return {
      correct: isCorrect,
      marksAwarded: isCorrect ? marks : 0,
      manualReview: false,
      objective: true,
    };
  }

  return {
    correct: false,
    marksAwarded: 0,
    manualReview: legacyHasStudentAnswer(studentAnswer),
    objective: false,
  };
}

function reconstructLegacyReviewSnapshot(
  examination,
  attempt
) {
  const attemptId = String(attempt._id);

  const selectedQuestions = legacySelectQuestions(
    examination,
    attemptId
  );

  const preparedQuestions = selectedQuestions.map(
    (question, index) =>
      legacyPrepareQuestion(
        question,
        index,
        attemptId,
        examination.shuffleOptions
      )
  );

  const savedAnswers = new Map();

  for (const item of attempt.answers || []) {
    savedAnswers.set(
      Number(item.questionNumber),
      item.answer
    );
  }

  return preparedQuestions.map((question, index) => {
    const questionNumber = index + 1;

    const studentAnswer = savedAnswers.get(questionNumber);

    const marks = Number(question.marks) || 0;

    const result = legacyMarkQuestion(
      question,
      studentAnswer
    );

    const isAnswered = legacyHasStudentAnswer(studentAnswer);

    return {
      questionNumber,

      originalQuestionId:
        question.originalQuestionId || null,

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
    };
  });
}

function formatAttempt(attempt, snapshot, resultValues = null) {
  const calculated = resultValues || {
    score: attempt.score,
    totalPossibleMarks: attempt.totalPossibleMarks,
    percentage: attempt.percentage,
  };

  return {
    _id: attempt._id,
    examination: attempt.examination,
    student: attempt.student,

    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,

    score: calculated.score,
    totalPossibleMarks: calculated.totalPossibleMarks,
    percentage: calculated.percentage,

    reviewSnapshot: snapshot,

    ...(resultValues || {}),
  };
}

// --------------------------------------------------
// EXAMINATION ASSIGNMENT MATCHING
// --------------------------------------------------

function schoolExaminationMatchesAssignment(
  examination,
  assignment
) {
  return (
    getId(examination.subject) === assignment.subjectId &&
    (examination.classes || []).some(
      (classItem) => getId(classItem) === assignment.classId
    )
  );
}

function commonEntranceExaminationMatchesAssignment(
  examination,
  assignment
) {
  return Boolean(
    getSectionForAssignment(
      examination,
      assignment.classId,
      assignment.subjectId
    )
  );
}

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

async function authenticateTeacher(request) {
  if (!process.env.JWT_SECRET) {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Authentication is not configured.",
        },
        500
      ),
    };
  }

  const token = getToken(request);

  if (!token) {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Authentication required.",
        },
        401
      ),
    };
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Invalid or expired authentication token.",
        },
        401
      ),
    };
  }

  if (
    decoded?.role !== "TEACHER" ||
    !isValidId(decoded.id)
  ) {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Invalid teacher authentication.",
        },
        401
      ),
    };
  }

  const teacher = await Teacher.findById(decoded.id).select(
    "_id teacherId fullName email isActive isActivated"
  );

  if (!teacher) {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Teacher account not found.",
        },
        404
      ),
    };
  }

  if (!teacher.isActive || !teacher.isActivated) {
    return {
      error: jsonResponse(
        {
          success: false,
          message: "Your teacher account is inactive.",
        },
        403
      ),
    };
  }

  const assignments = await TeacherAssignment.find({
    teacher: teacher._id,
    isActive: true,
  })
    .populate("class", "name code category")
    .populate("subject", "name code category")
    .lean();

  return {
    teacher,
    assignments: assignments.filter(
      (assignment) => assignment.class && assignment.subject
    ),
  };
}

// --------------------------------------------------
// FILTER DATA
// --------------------------------------------------

async function getFilterData({
  category,
  assignments,
  session,
}) {
  const pairs = getAssignedPairs(assignments, category);

  const assignedClassIds = [
    ...new Set(pairs.map((item) => item.classId)),
  ];

  const assignedSubjectIds = [
    ...new Set(pairs.map((item) => item.subjectId)),
  ];

  let examinations = [];

  if (pairs.length > 0) {
    examinations = await Examination.find({
      category,
      ...(session ? { examinationSession: session } : {}),
      status: { $ne: "CANCELLED" },
    })
      .select(
        "category examinationSession examinationTerm subject classes subjectSections assessmentType assessmentNumber"
      )
      .populate("subject", "name code")
      .populate("classes", "name code")
      .populate("subjectSections.subject", "name code")
      .populate("subjectSections.classes", "name code")
      .lean();
  }

  examinations = examinations.filter((examination) =>
    pairs.some((assignment) =>
      category === "SCHOOL_STUDENTS"
        ? schoolExaminationMatchesAssignment(
            examination,
            assignment
          )
        : commonEntranceExaminationMatchesAssignment(
            examination,
            assignment
          )
    )
  );

  const sessions = [
    ...new Set(
      examinations
        .map((examination) => examination.examinationSession)
        .filter(Boolean)
    ),
  ].sort((a, b) => b.localeCompare(a));

  const terms = [
    ...new Set(
      examinations
        .map((examination) => examination.examinationTerm)
        .filter(Boolean)
    ),
  ].sort();

  const classes = pairs
    .filter((pair) => assignedClassIds.includes(pair.classId))
    .map((pair) => pair.class)
    .filter(
      (classItem, index, array) =>
        array.findIndex(
          (item) => getId(item) === getId(classItem)
        ) === index
    );

  const subjects = pairs
    .filter((pair) => assignedSubjectIds.includes(pair.subjectId))
    .map((pair) => pair.subject)
    .filter(
      (subject, index, array) =>
        array.findIndex(
          (item) => getId(item) === getId(subject)
        ) === index
    );

  return {
    sessions,
    terms:
      category === "SCHOOL_STUDENTS"
        ? terms.length > 0
          ? terms
          : VALID_TERMS
        : [],
    classes,
    subjects,
  };
}

// --------------------------------------------------
// GET TEACHER RESULTS
// --------------------------------------------------

export async function GET(request) {
  try {
    await connectDB();

    const authentication = await authenticateTeacher(request);

    if (authentication.error) {
      return authentication.error;
    }

    const { teacher, assignments } = authentication;

    const { searchParams } = new URL(request.url);

    const category = searchParams.get("category");
    const session = searchParams.get("session") || "";
    const term = searchParams.get("term") || "";
    const classId = searchParams.get("classId") || "";
    const subjectId = searchParams.get("subjectId") || "";
    const search = (searchParams.get("search") || "").trim();
    const mode = searchParams.get("mode") || "results";

    if (!VALID_CATEGORIES.includes(category)) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid results category.",
        },
        400
      );
    }

    if (
      classId &&
      !isValidId(classId)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid class selection.",
        },
        400
      );
    }

    if (
      subjectId &&
      !isValidId(subjectId)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid subject selection.",
        },
        400
      );
    }

    if (
      category === "SCHOOL_STUDENTS" &&
      term &&
      !VALID_TERMS.includes(term)
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid academic term.",
        },
        400
      );
    }

    // --------------------------------------------------
    // VERIFY ASSIGNED FILTER COMBINATIONS
    // --------------------------------------------------

    let permittedAssignments = getAssignedPairs(
      assignments,
      category
    );

    if (classId) {
      permittedAssignments = permittedAssignments.filter(
        (assignment) => assignment.classId === classId
      );
    }

    if (subjectId) {
      permittedAssignments = permittedAssignments.filter(
        (assignment) => assignment.subjectId === subjectId
      );
    }

    if (mode === "filters") {
      const filters = await getFilterData({
        category,
        assignments,
        session,
      });

      const permittedPairs = getAssignedPairs(
        assignments,
        category
      );

      return jsonResponse({
        success: true,
        filters: {
          sessions: filters.sessions,
          terms: filters.terms,
          classes: filters.classes,
          subjects: filters.subjects,
          assignments: permittedPairs.map((assignment) => ({
            classId: assignment.classId,
            subjectId: assignment.subjectId,
          })),
        },
      });
    }

    if (!session) {
      return jsonResponse({
        success: true,
        results: [],
        total: 0,
        classStatistics: null,
      });
    }

    if (
      category === "SCHOOL_STUDENTS" &&
      !term
    ) {
      return jsonResponse({
        success: true,
        results: [],
        total: 0,
        classStatistics: null,
      });
    }

    if (permittedAssignments.length === 0) {
      return jsonResponse({
        success: true,
        results: [],
        total: 0,
        classStatistics: null,
      });
    }

    // --------------------------------------------------
    // FETCH RELEVANT EXAMINATIONS
    // --------------------------------------------------

    const examinationQuery = {
      category,
      examinationSession: session,
      status: { $ne: "CANCELLED" },
    };

    if (category === "SCHOOL_STUDENTS") {
      examinationQuery.examinationTerm = term;
    }

    const examinationRecords = await Examination.find(
      examinationQuery
    )
      .populate("subject", "name code")
      .populate("classes", "name code")
      .populate("subjectSections.subject", "name code")
      .populate("subjectSections.classes", "name code")
      .lean();

    const matchingExaminations = examinationRecords.filter(
      (examination) =>
        permittedAssignments.some((assignment) =>
          category === "SCHOOL_STUDENTS"
            ? schoolExaminationMatchesAssignment(
                examination,
                assignment
              )
            : commonEntranceExaminationMatchesAssignment(
                examination,
                assignment
              )
        )
    );

    if (matchingExaminations.length === 0) {
      return jsonResponse({
        success: true,
        results: [],
        total: 0,
        classStatistics: null,
      });
    }

    const examinationMap = new Map(
      matchingExaminations.map((examination) => [
        getId(examination),
        examination,
      ])
    );

    const examinationIds = matchingExaminations.map(
      (examination) => examination._id
    );

    // --------------------------------------------------
    // FETCH SUBMITTED ATTEMPTS
    // --------------------------------------------------

    const attempts = await ExaminationAttempt.find({
      examination: { $in: examinationIds },
      status: "SUBMITTED",
    })
      .populate({
        path: "student",
        select: "studentId fullName currentClass studentType status",
        populate: {
          path: "currentClass",
          select: "name code",
        },
      })
      .sort({
        submittedAt: -1,
        _id: -1,
      })
      .lean();

    // --------------------------------------------------
    // FILTER STUDENTS BY ASSIGNED CLASS
    // --------------------------------------------------

    const eligibleAttempts = attempts.filter((attempt) => {
      const student = attempt.student;

      if (
        !student ||
        student.status !== "ACTIVE"
      ) {
        return false;
      }

      if (category === "SCHOOL_STUDENTS") {
        if (student.studentType !== "SCHOOL_STUDENT") {
          return false;
        }
      } else if (
        student.studentType !== "COMMON_ENTRANCE"
      ) {
        return false;
      }

      const studentClassId = getId(student.currentClass);

      if (!studentClassId) {
        return false;
      }

      return permittedAssignments.some(
        (assignment) =>
          assignment.classId === studentClassId &&
          (() => {
            const examination = examinationMap.get(
              getId(attempt.examination)
            );

            if (!examination) return false;

            return category === "SCHOOL_STUDENTS"
              ? schoolExaminationMatchesAssignment(
                  examination,
                  assignment
                )
              : commonEntranceExaminationMatchesAssignment(
                  examination,
                  assignment
                );
          })()
      );
    });

    // --------------------------------------------------
    // SEARCH STUDENTS
    // --------------------------------------------------

    const searchedAttempts = search
      ? eligibleAttempts.filter((attempt) => {
          const student = attempt.student;

          const query = search.toLowerCase();

          return (
            student.fullName?.toLowerCase().includes(query) ||
            student.studentId?.toLowerCase().includes(query)
          );
        })
      : eligibleAttempts;

    // --------------------------------------------------
    // SCHOOL STUDENTS
    // LATEST ATTEMPT ACROSS ORIGINAL + RETAKES
    // --------------------------------------------------

    if (category === "SCHOOL_STUDENTS") {
      const latestByAssessmentAndStudent = new Map();

      for (const attempt of searchedAttempts) {
        const examination = examinationMap.get(
          getId(attempt.examination)
        );

        if (!examination) continue;

        const assignment = permittedAssignments.find(
          (item) =>
            item.classId === getId(attempt.student.currentClass) &&
            schoolExaminationMatchesAssignment(
              examination,
              item
            )
        );

        if (!assignment) continue;

        const originalExaminationId =
          examination.isRetakeExamination &&
          examination.originalExamination
            ? getId(examination.originalExamination)
            : getId(examination);

        const key = [
          originalExaminationId,
          getId(attempt.student),
          assignment.classId,
          assignment.subjectId,
        ].join(":");

        const existing = latestByAssessmentAndStudent.get(key);

        if (
          !existing ||
          isLatestAttempt(attempt, existing.attempt)
        ) {
          const originalExamination =
            examinationMap.get(originalExaminationId);

          latestByAssessmentAndStudent.set(key, {
            attempt,
            examination,
            originalExamination:
              originalExamination || examination,
            assignment,
          });
        }
      }

      const results = [];

      for (const item of latestByAssessmentAndStudent.values()) {
        const {
          attempt,
          examination,
          originalExamination,
          assignment,
        } = item;

        const displayExamination = {
          ...originalExamination,
          subject: assignment.subject,
          classes: [assignment.class],
          assessmentLabel: getAssessmentLabel(
            originalExamination
          ),
        };

        const formattedAttempt = formatAttempt(
          attempt,
          attempt.reviewSnapshot || []
        );

        results.push({
          _id: attempt._id,
          attemptId: attempt._id,

          student: attempt.student,
          examination: displayExamination,

          subject: assignment.subject,
          class: assignment.class,

          assessmentType: originalExamination.assessmentType,
          assessmentNumber:
            originalExamination.assessmentNumber,
          assessmentLabel: getAssessmentLabel(
            originalExamination
          ),

          score: attempt.score,
          totalPossibleMarks: attempt.totalPossibleMarks,
          percentage: attempt.percentage,

          attemptNumber: attempt.attemptNumber,
          submittedAt: attempt.submittedAt,
          status: attempt.status,

          reviewSnapshot: attempt.reviewSnapshot || [],

          // Only the official latest attempt is returned.
          attemptHistory: [formattedAttempt],
        });
      }

      results.sort((a, b) => {
        const aOrder = getAssessmentSortOrder(
          a.examination
        );

        const bOrder = getAssessmentSortOrder(
          b.examination
        );

        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }

        return a.student.fullName.localeCompare(
          b.student.fullName
        );
      });

      const studentStatistics = new Map();

      for (const result of results) {
        const studentId = getId(result.student);

        if (!studentStatistics.has(studentId)) {
          studentStatistics.set(studentId, {
            student: result.student,
            totalScore: 0,
            totalPossibleMarks: 0,
            assessments: 0,
          });
        }

        const statistics = studentStatistics.get(studentId);

        statistics.totalScore += getNumber(result.score);
        statistics.totalPossibleMarks += getNumber(
          result.totalPossibleMarks
        );
        statistics.assessments++;
      }

      const classStatistics = [...studentStatistics.values()].map(
        (item) => ({
          student: item.student,
          totalScore: roundNumber(item.totalScore),
          totalPossibleMarks: roundNumber(
            item.totalPossibleMarks
          ),
          percentage:
            item.totalPossibleMarks > 0
              ? roundNumber(
                  (item.totalScore / item.totalPossibleMarks) *
                    100
                )
              : 0,
          assessments: item.assessments,
        })
      );

      return jsonResponse({
        success: true,
        results,
        total: results.length,
        classStatistics,
      });
    }

    // --------------------------------------------------
    // COMMON ENTRANCE
    // SUBJECT-SPECIFIC RESULT PER ASSIGNED CLASS
    // --------------------------------------------------

    const commonEntranceResults = [];

    for (const attempt of searchedAttempts) {
      const examination = examinationMap.get(
        getId(attempt.examination)
      );

      if (!examination) continue;

      const studentClassId = getId(
        attempt.student.currentClass
      );

      let snapshot = attempt.reviewSnapshot || [];

if (
  snapshot.length === 0 &&
  examination.questionSnapshot?.length
) {
  try {
    snapshot = reconstructLegacyReviewSnapshot(
      examination,
      attempt
    );
  } catch (reconstructionError) {
    console.error(
      "LEGACY COMMON ENTRANCE SNAPSHOT RECONSTRUCTION ERROR:",
      {
        attemptId: getId(attempt),
        examinationId: getId(examination),
        message: reconstructionError.message,
      }
    );

    snapshot = [];
  }
}

      for (const assignment of permittedAssignments) {
        if (assignment.classId !== studentClassId) {
          continue;
        }

        const section = getSectionForAssignment(
          examination,
          assignment.classId,
          assignment.subjectId
        );

        if (!section) continue;

        const subjectSnapshot = getSubjectSnapshot(
          snapshot,
          assignment.subjectId
        );

        if (subjectSnapshot.length === 0) {
          continue;
        }

        const resultValues = calculateSubjectResult(
          subjectSnapshot
        );

        const formattedAttempt = formatAttempt(
          attempt,
          subjectSnapshot,
          resultValues
        );

        commonEntranceResults.push({
          _id: `${getId(attempt)}-${assignment.subjectId}`,
          attemptId: attempt._id,

          student: attempt.student,

          examination: {
            ...examination,
            subject: assignment.subject,
            classes: [assignment.class],
            totalPossibleMarks:
              resultValues.totalPossibleMarks,
          },

          subject: assignment.subject,
          class: assignment.class,

          score: resultValues.score,
          totalPossibleMarks:
            resultValues.totalPossibleMarks,
          percentage: resultValues.percentage,

          objectiveScore: resultValues.objectiveScore,
          objectivePossibleMarks:
            resultValues.objectivePossibleMarks,

          manualReviewCount:
            resultValues.manualReviewCount,

          correctCount: resultValues.correctCount,
          answeredCount: resultValues.answeredCount,
          totalQuestions: resultValues.totalQuestions,

          resultStatus: resultValues.resultStatus,

          attemptNumber: attempt.attemptNumber,
          submittedAt: attempt.submittedAt,
          status: attempt.status,

          reviewSnapshot: subjectSnapshot,

          attemptHistory: [formattedAttempt],
        });
      }
    }

    
    // Keep only the latest submitted attempt for each
    // student, assigned class and assigned subject,
    // regardless of which Common Entrance batch was taken.

    const latestCommonEntranceResults = new Map();

    const attemptById = new Map(
      searchedAttempts.map((attempt) => [
        getId(attempt),
        attempt,
      ])
    );

    for (const result of commonEntranceResults) {
      const key = [
        getId(result.student),
        getId(result.class),
        getId(result.subject),
      ].join(":");

      const existing =
        latestCommonEntranceResults.get(key);

      if (!existing) {
        latestCommonEntranceResults.set(key, result);
        continue;
      }

      const newAttempt = attemptById.get(
        getId(result.attemptId)
      );

      const oldAttempt = attemptById.get(
        getId(existing.attemptId)
      );

      if (
        newAttempt &&
        oldAttempt &&
        isLatestAttempt(newAttempt, oldAttempt)
      ) {
        latestCommonEntranceResults.set(key, result);
      }
    }

    const results = [
      ...latestCommonEntranceResults.values(),
    ].sort((a, b) =>
      a.student.fullName.localeCompare(b.student.fullName)
    );


    const classStatistics = results.map((result) => ({
      student: result.student,
      subject: result.subject,
      score: result.score,
      totalPossibleMarks: result.totalPossibleMarks,
      percentage: result.percentage,
      manualReviewCount: result.manualReviewCount,
    }));

    return jsonResponse({
      success: true,
      results,
      total: results.length,
      classStatistics,
    });
  } catch (error) {
    console.error("TEACHER RESULTS API ERROR:", error);

    return jsonResponse(
      {
        success: false,
        message:
          error.message ||
          "Unable to load teacher examination results.",
      },
      500
    );
  }
}
