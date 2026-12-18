import mongoose from "mongoose";
import { NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import Examination from "@/models/Examination";
import Question from "@/models/Question";
import Subject from "@/models/Subject";
import ClassModel from "@/models/Class";
import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

function cleanString(value) {
  return value === undefined || value === null
    ? ""
    : String(value).trim();
}

function normalizeCategory(value) {
  return cleanString(value).toUpperCase();
}

function validObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function normalizeIds(values) {
  if (!Array.isArray(values)) return [];

  return [
    ...new Set(
      values.map(cleanString).filter(Boolean)
    ),
  ];
}

function errorResponse(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

async function authorize(request) {
  const result = await requireAdminPermission(
    request,
    "examinations"
  );

  if (!result.success) {
    return {
      response: errorResponse(
        result.message || "Unauthorized.",
        result.status || 401
      ),
    };
  }

  return { admin: result.admin };
}

/* =========================================================
   GET

   1. List examinations.
   2. Load subjects and classes for a category.
   3. Load source sessions and topics for a question pool.
========================================================= */


function normalizeQuestionSnapshot(question) {
  const normalizeImage = (image = {}) => ({
    url: image.url || image.imageUrl || "",
    alt: image.alt || image.imageAlt || "",
    width: image.width ?? image.imageWidth ?? null,
    height: image.height ?? image.imageHeight ?? null,
    alignment: ["LEFT", "CENTER", "RIGHT"].includes(
      image.alignment?.toUpperCase?.()
    )
      ? image.alignment.toUpperCase()
      : "LEFT",
    size: image.size ?? null,
  });

  return {
    originalQuestionId: question._id,
    sourceSession: question.session,
    subject: question.subject,
    classes: question.classes || [],
    topic: question.topic || "",
    questionType: question.questionType,
    difficulty: question.difficulty || "MEDIUM",
    marks: Number(question.marks) || 1,
    content: question.content || "",
    contentFormat: question.contentFormat || "RICH_TEXT",
    images: (question.images || []).map(normalizeImage),
    options: (question.options || []).map((option) => ({
      label: option.label,
      content: option.content || "",
      image: normalizeImage(option.image || option),
    })),
    correctAnswer: question.correctAnswer || "",
    acceptedAnswers: question.acceptedAnswers || [],
    caseSensitive: Boolean(question.caseSensitive),
    explanation: question.explanation || "",
  };
}

function getEligibleQuestionFilter({
  category,
  subject,
  classes,
  sessions,
  topics,
  useAllTopics,
}) {
  const filter = {
    category,
    subject,
    classes: { $in: classes },
    session: { $in: sessions },
    status: "ACTIVE",
  };

  if (!useAllTopics) {
    filter.topic = { $in: topics };
  }

  return filter;
}

function shuffleArray(items) {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export async function GET(request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;

    await connectDB();

    const { searchParams } = new URL(request.url);

    const category = normalizeCategory(
      searchParams.get("category")
    );

    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse("Select a valid examination category.");
    }

    const mode = cleanString(searchParams.get("mode"));

    /* -----------------------------------------------------
   RETAKE EXAMINATION OPTIONS
----------------------------------------------------- */

if (mode === "retake-options") {
  if (category !== "SCHOOL_STUDENTS") {
    return errorResponse(
      "Retake examinations are only available for School Students."
    );
  }

  const examinations = await Examination.find({
    category: "SCHOOL_STUDENTS",
    status: {
      $in: [
        "PUBLISHED",
        "IN_PROGRESS",
        "COMPLETED",
        "CLOSED",
      ],
    },
    isRetakeExamination: { $ne: true },
  })
    .select(
      "_id title examinationSession examinationTerm assessmentType assessmentNumber subject classes status examDate"
    )
    .populate("subject", "name code")
    .populate("classes", "name code")
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({
    success: true,
    examinations,
  });
}

    /* -----------------------------------------------------
       FORM METADATA AND ELIGIBLE QUESTION POOL
    ----------------------------------------------------- */

    if (mode === "options") {
      const subjectId = cleanString(
        searchParams.get("subject")
      );

      const classIds = normalizeIds(
        searchParams.getAll("classId")
      );

      const sourceSessions = normalizeIds(
        searchParams.getAll("sourceSession")
      );
      const selectedTopics = normalizeIds(
  searchParams.getAll("topic")
);

const useAllTopics =
  searchParams.get("useAllTopics") !== "false";

      const subjectFilter = {
        category,
        isActive: true,
      };

      const classFilter = {
        category,
        isActive: true,
      };

      const [subjects, classes] = await Promise.all([
        Subject.find(subjectFilter)
          .select("_id name code category classes")
          .sort({ name: 1 })
          .lean(),

        ClassModel.find(classFilter)
          .select("_id name code category")
          .sort({ name: 1 })
          .lean(),
      ]);

      if (!subjectId) {
        return NextResponse.json({
          success: true,
          subjects,
          classes,
          sourceSessions: [],
          topics: [],
          eligibleQuestionCount: 0,
          eligibleQuestions: [],
        });
      }

      if (!validObjectId(subjectId)) {
        return errorResponse("Invalid subject selected.");
      }

      const subject = subjects.find(
        (item) => String(item._id) === subjectId
      );

      if (!subject) {
        return errorResponse(
          "The subject does not belong to this category or is inactive."
        );
      }

      if (
        classIds.some((id) => !validObjectId(id))
      ) {
        return errorResponse("One or more class IDs are invalid.");
      }

      const selectedClasses = classes.filter(
        (item) => classIds.includes(String(item._id))
      );

      if (selectedClasses.length !== classIds.length) {
        return errorResponse(
          "One or more selected classes are inactive or belong to another category."
        );
      }

      if (
        Array.isArray(subject.classes) &&
        subject.classes.length > 0
      ) {
        const assignedIds = subject.classes.map(String);

        if (
          classIds.some((id) => !assignedIds.includes(id))
        ) {
          return errorResponse(
            "One or more selected classes are not assigned to this subject."
          );
        }
      }

      /*
       * A question is eligible when it matches the selected
       * category and subject, is ACTIVE, and is assigned to
       * at least one selected class.
       */
      const questionFilter = {
        category,
        subject: subjectId,
        status: "ACTIVE",
      };

      if (classIds.length) {
        questionFilter.classes = { $in: classIds };
      }

      const questions = await Question.find(questionFilter)
        .select(
          "_id session subject classes topic marks questionType difficulty"
        )
        .populate("classes", "name code")
        .lean();

      const sourceSessionSet = new Set(
        questions.map((question) => question.session).filter(Boolean)
      );

      const availableSourceSessions = [
        ...sourceSessionSet,
      ].sort((a, b) => b.localeCompare(a));

      const sessionFilteredQuestions = sourceSessions.length
        ? questions.filter((question) =>
            sourceSessions.includes(question.session)
          )
        : questions;

      const topicSet = new Set(
        sessionFilteredQuestions
          .map((question) => cleanString(question.topic))
          .filter(Boolean)
      );

      const topics = [...topicSet].sort((a, b) =>
        a.localeCompare(b)
      );

      const eligibleQuestions =
  classIds.length > 0 && sourceSessions.length > 0
    ? await Question.find(
        getEligibleQuestionFilter({
          category,
          subject: subjectId,
          classes: classIds,
          sessions: sourceSessions,
          topics: selectedTopics,
          useAllTopics,
        })
      )
        .select(
          "_id session subject classes topic marks questionType difficulty"
        )
        .lean()
    : [];

return NextResponse.json({
  success: true,
  subjects,
  classes,
  sourceSessions: availableSourceSessions,
  topics,
  eligibleQuestionCount: eligibleQuestions.length,
  eligibleQuestions: eligibleQuestions.map((question) => ({
    id: String(question._id),
    session: question.session,
    topic: question.topic || "",
    marks: question.marks,
    questionType: question.questionType,
    difficulty: question.difficulty,
  })),
});
    }

    /* -----------------------------------------------------
   EXAMINATION LIST
   Automatically update scheduled examination statuses.
----------------------------------------------------- */

const now = new Date();

// Published examinations become IN_PROGRESS when their
// availability window opens.
await Examination.updateMany(
  {
    category,
    status: "PUBLISHED",
    availabilityStart: { $lte: now },
    availabilityEnd: { $gt: now },
  },
  {
    $set: {
      status: "IN_PROGRESS",
    },
  }
);

// Active examinations become COMPLETED when their
// availability window ends.
await Examination.updateMany(
  {
    category,
    status: { $in: ["PUBLISHED", "IN_PROGRESS"] },
    availabilityEnd: { $lte: now },
  },
  {
    $set: {
      status: "COMPLETED",
      closedAt: now,
    },
  }
);

const filter = { category };

    const session = cleanString(
      searchParams.get("session")
    );

    const status = cleanString(
      searchParams.get("status")
    ).toUpperCase();

    const subjectId = cleanString(
      searchParams.get("subject")
    );

    const classId = cleanString(
      searchParams.get("classId")
    );

    const search = cleanString(
      searchParams.get("search")
    );

    if (session) {
      filter.examinationSession = session;
    }

    if (
      status &&
      [
        "DRAFT",
        "PUBLISHED",
        "IN_PROGRESS",
        "COMPLETED",
        "CLOSED",
        "CANCELLED",
      ].includes(status)
    ) {
      filter.status = status;
    }

    if (subjectId && validObjectId(subjectId)) {
      filter.subject = subjectId;
    }

    if (classId && validObjectId(classId)) {
      filter.classes = classId;
    }

    if (search) {
      filter.title = {
        $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    const examinations = await Examination.find(filter)
  .populate("subject", "name code category")
  .populate("classes", "name code category")
  .populate("subjectSections.subject", "name code category")
  .populate("subjectSections.classes", "name code category")
  .sort({ examDate: -1, createdAt: -1 })
  .lean();

    const [
      totalExaminations,
      published,
      upcoming,
      completed,
    ] = await Promise.all([
      Examination.countDocuments({ category }),

      Examination.countDocuments({
        category,
        status: "PUBLISHED",
      }),

      Examination.countDocuments({
        category,
        status: "PUBLISHED",
        examDate: { $gte: new Date() },
      }),

      Examination.countDocuments({
        category,
        status: "COMPLETED",
      }),
    ]);

    return NextResponse.json({
      success: true,
      examinations,
      stats: {
        totalExaminations,
        published,
        upcoming,
        completed,
      },
    });
  } catch (error) {
    console.error("GET EXAMINATIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load examinations.",
      },
      { status: 500 }
    );
  }
}


/* =========================================================
   POST — CREATE A DRAFT EXAMINATION
========================================================= */

export async function POST(request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;

    await connectDB();

    const admin = auth.admin;
    const body = await request.json();
    const category = normalizeCategory(body.category);

    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse("Select a valid examination category.");
    }

    const title = cleanString(body.title);
    const examinationSession = cleanString(
      body.examinationSession
    );
    const questionCount = Number(body.questionCount);
    const durationMinutes = Number(body.durationMinutes);

   const examinationTerm = cleanString(
  body.examinationTerm
).toUpperCase();

const assessmentType = cleanString(
  body.assessmentType
).toUpperCase();

const assessmentNumber = Number(
  body.assessmentNumber ?? 1
);

if (category === "SCHOOL_STUDENTS") {
  const VALID_TERMS = [
    "FIRST_TERM",
    "SECOND_TERM",
    "THIRD_TERM",
    "SUMMER_TERM",
  ];

  const VALID_ASSESSMENT_TYPES = [
    "TEST",
    "QUIZ",
    "NORMAL_EXAMINATION",
    "MOCK_EXAMINATION",
  ];

  if (!VALID_TERMS.includes(examinationTerm)) {
    return errorResponse("Select a valid academic term.");
  }

  if (!VALID_ASSESSMENT_TYPES.includes(assessmentType)) {
    return errorResponse("Select a valid assessment type.");
  }

  if (
    ["TEST", "QUIZ"].includes(assessmentType) &&
    (!Number.isInteger(assessmentNumber) ||
      assessmentNumber < 1)
  ) {
    return errorResponse(
      "Assessment number must be a positive whole number."
    );
  }

  if (
    ["NORMAL_EXAMINATION", "MOCK_EXAMINATION"].includes(
      assessmentType
    ) &&
    assessmentNumber !== 1
  ) {
    return errorResponse(
      "Normal examinations and mock examinations must use assessment number 1."
    );
  }
}

    if (!title || !examinationSession) {
      return errorResponse(
        "Examination title and examination session are required."
      );
    }

    if (
      !Number.isInteger(questionCount) ||
      questionCount < 1
    ) {
      return errorResponse(
        "Question count must be a positive whole number."
      );
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1
    ) {
      return errorResponse(
        "Duration must be a positive whole number of minutes."
      );
    }

    /* -----------------------------------------------------
       VALIDATE SCHEDULE
    ----------------------------------------------------- */

    const examDate = new Date(body.examDate);
    const availabilityStart = new Date(body.availabilityStart);
    const availabilityEnd = new Date(body.availabilityEnd);

    if (
      !body.examDate ||
      !body.availabilityStart ||
      !body.availabilityEnd ||
      Number.isNaN(examDate.getTime()) ||
      Number.isNaN(availabilityStart.getTime()) ||
      Number.isNaN(availabilityEnd.getTime())
    ) {
      return errorResponse(
        "Enter a valid examination date, opening time, and closing time."
      );
    }

    if (availabilityEnd <= availabilityStart) {
      return errorResponse(
        "Closing time must be later than opening time."
      );
    }

    const lagosDate = (date) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(date);

    if (
      lagosDate(examDate) !== lagosDate(availabilityStart) ||
      lagosDate(examDate) !== lagosDate(availabilityEnd)
    ) {
      return errorResponse(
        "The examination date and availability window must be on the same day."
      );
    }

    if (availabilityEnd <= new Date()) {
      return errorResponse(
        "The examination closing time must be in the future."
      );
    }

    const closingBehavior =
      body.closingBehavior === "FINISH_DURATION"
        ? "FINISH_DURATION"
        : "HARD_CLOSE";

    const shuffleQuestions = body.shuffleQuestions !== false;
    const shuffleOptions = body.shuffleOptions !== false;

    const useAllTopics = body.useAllTopics !== false;
    /* -----------------------------------------------------
   RETAKE EXAMINATION VALIDATION
----------------------------------------------------- */

const isRetakeExamination =
  category === "SCHOOL_STUDENTS" &&
  body.isRetakeExamination === true;

let originalExamination = null;

if (
  category === "COMMON_ENTRANCE" &&
  body.isRetakeExamination === true
) {
  return errorResponse(
    "Separate retake examinations are only available for School Students."
  );
}

if (isRetakeExamination) {
  const originalExaminationId = cleanString(
    body.originalExamination
  );

  if (!validObjectId(originalExaminationId)) {
    return errorResponse(
      "Select the original examination for this retake."
    );
  }

  originalExamination = await Examination.findOne({
    _id: originalExaminationId,
    category: "SCHOOL_STUDENTS",
    isRetakeExamination: { $ne: true },
    status: {
      $in: [
        "PUBLISHED",
        "IN_PROGRESS",
        "COMPLETED",
        "CLOSED",
      ],
    },
  }).lean();

  if (!originalExamination) {
    return errorResponse(
      "The selected original examination is invalid."
    );
  }
}

    /* -----------------------------------------------------
       SCHOOL STUDENTS — SINGLE SUBJECT
    ----------------------------------------------------- */

    if (category === "SCHOOL_STUDENTS") {
      const subjectId = cleanString(body.subject);
      const classIds = normalizeIds(body.classes);
      const sessions = normalizeIds(
        body.questionSourceSessions
      );
      const topics = normalizeIds(body.topics);

      if (!validObjectId(subjectId)) {
        return errorResponse("Select a valid subject.");
      }
      if (isRetakeExamination) {
  const originalSubjectId = String(
    originalExamination.subject
  );

  const originalClassIds =
    originalExamination.classes.map(String);

  if (subjectId !== originalSubjectId) {
    return errorResponse(
      "A retake examination must use the same subject as the original examination."
    );
  }

  if (
    classIds.some(
      (id) => !originalClassIds.includes(id)
    )
  ) {
    return errorResponse(
      "All selected classes must belong to the original examination."
    );
  }
}

      if (
        !classIds.length ||
        classIds.some((id) => !validObjectId(id))
      ) {
        return errorResponse(
          "Select at least one valid class."
        );
      }

      if (!sessions.length) {
        return errorResponse(
          "Select at least one question-source session."
        );
      }

      if (!useAllTopics && !topics.length) {
        return errorResponse(
          "Select at least one topic or choose to use all topics."
        );
      }

      const subject = await Subject.findOne({
        _id: subjectId,
        category,
        isActive: true,
      }).lean();

      if (!subject) {
        return errorResponse(
          "The selected subject is inactive or belongs to another category."
        );
      }

      const classes = await ClassModel.find({
        _id: { $in: classIds },
        category,
        isActive: true,
      }).lean();

      if (classes.length !== classIds.length) {
        return errorResponse(
          "One or more selected classes are inactive or belong to another category."
        );
      }

      if (
        Array.isArray(subject.classes) &&
        subject.classes.length > 0
      ) {
        const assignedIds = subject.classes.map(String);

        if (
          classIds.some((id) => !assignedIds.includes(id))
        ) {
          return errorResponse(
            "One or more selected classes are not assigned to this subject."
          );
        }
      }

      const eligibleCount = await Question.countDocuments(
        getEligibleQuestionFilter({
          category,
          subject: subjectId,
          classes: classIds,
          sessions,
          topics,
          useAllTopics,
        })
      );

      if (eligibleCount < questionCount) {
        return errorResponse(
          `Only ${eligibleCount} eligible active questions are available. You requested ${questionCount}.`
        );
      }

      const examination = await Examination.create({
        category,
        title,
        description: cleanString(body.description),
        examinationSession,
        examinationTerm,
        assessmentType,
        assessmentNumber,
        isRetakeExamination,
        originalExamination: originalExamination?._id || null,
        subject: subjectId,
        classes: classIds,
        questionSourceSessions: sessions,
        topics: useAllTopics ? [] : topics,
        useAllTopics,
        questionCount,
        examDate,
        availabilityStart,
        availabilityEnd,
        timeZone: "Africa/Lagos",
        durationMinutes,
        closingBehavior,
        shuffleQuestions,
        shuffleOptions,
        subjectSections: [],
        questionSnapshot: [],
        totalPossibleMarks: 0,
        status: "DRAFT",
        createdBy: admin._id,
        updatedBy: admin._id,
      });

      return NextResponse.json(
        {
          success: true,
          message: "Draft examination created successfully.",
          examination,
          eligibleQuestionCount: eligibleCount,
        },
        { status: 201 }
      );
    }

    /* -----------------------------------------------------
       COMMON ENTRANCE — MULTIPLE SUBJECT SECTIONS
    ----------------------------------------------------- */

    const sections = Array.isArray(body.subjectSections)
      ? body.subjectSections
      : [];

    if (sections.length < 2) {
      return errorResponse(
        "A Common Entrance examination must contain at least two subject sections."
      );
    }

    const normalizedSections = [];
    const seenSubjects = new Set();
    let calculatedQuestionCount = 0;

    for (const section of sections) {
      const subjectId = cleanString(section.subject);
      const classIds = normalizeIds(section.classes);
      const sessions = normalizeIds(
        section.questionSourceSessions
      );
      const topics = normalizeIds(section.topics);
      const sectionUseAllTopics =
        section.useAllTopics !== false;
      const sectionQuestionCount = Number(
        section.questionCount
      );

      if (!validObjectId(subjectId)) {
        return errorResponse(
          "Each Common Entrance section must have a valid subject."
        );
      }

      if (seenSubjects.has(subjectId)) {
        return errorResponse(
          "Each subject can appear only once in the Common Entrance examination."
        );
      }

      seenSubjects.add(subjectId);

      if (
        !classIds.length ||
        classIds.some((id) => !validObjectId(id))
      ) {
        return errorResponse(
          "Each subject section must have at least one valid class."
        );
      }

      if (!sessions.length) {
        return errorResponse(
          "Select at least one question-source session for every subject."
        );
      }

      if (
        !Number.isInteger(sectionQuestionCount) ||
        sectionQuestionCount < 1
      ) {
        return errorResponse(
          "Every subject section must have a positive whole-number question count."
        );
      }

      if (
        !sectionUseAllTopics &&
        !topics.length
      ) {
        return errorResponse(
          "Select topics or choose to use all topics for every subject section."
        );
      }

      const subject = await Subject.findOne({
        _id: subjectId,
        category: "COMMON_ENTRANCE",
        isActive: true,
      }).lean();

      if (!subject) {
        return errorResponse(
          "A selected subject is inactive or does not belong to Common Entrance."
        );
      }

      const classes = await ClassModel.find({
        _id: { $in: classIds },
        category: "COMMON_ENTRANCE",
        isActive: true,
      }).lean();

      if (classes.length !== classIds.length) {
        return errorResponse(
          "A subject section contains an inactive class or a class from another category."
        );
      }

      if (
        Array.isArray(subject.classes) &&
        subject.classes.length > 0
      ) {
        const assignedIds = subject.classes.map(String);

        if (
          classIds.some((id) => !assignedIds.includes(id))
        ) {
          return errorResponse(
            `One or more selected classes are not assigned to ${subject.name}.`
          );
        }
      }

      const eligibleCount = await Question.countDocuments(
        getEligibleQuestionFilter({
          category: "COMMON_ENTRANCE",
          subject: subjectId,
          classes: classIds,
          sessions,
          topics,
          useAllTopics: sectionUseAllTopics,
        })
      );

      if (eligibleCount < sectionQuestionCount) {
        return errorResponse(
          `${subject.name} has ${eligibleCount} eligible active questions, but ${sectionQuestionCount} are required.`
        );
      }

      calculatedQuestionCount += sectionQuestionCount;

      normalizedSections.push({
        subject: subjectId,
        classes: classIds,
        questionSourceSessions: sessions,
        topics: sectionUseAllTopics ? [] : topics,
        useAllTopics: sectionUseAllTopics,
        questionCount: sectionQuestionCount,
        totalPossibleMarks: 0,
      });
    }

    if (calculatedQuestionCount !== questionCount) {
      return errorResponse(
        `The total question count must equal the sum of the subject sections (${calculatedQuestionCount}).`
      );
    }

    const allClassIds = [
      ...new Set(
        normalizedSections.flatMap((section) =>
          section.classes.map(String)
        )
      ),
    ];

    const examination = await Examination.create({
  category,
  title,
  description: cleanString(body.description),
  examinationSession,


      // Legacy single-subject fields are not used for
      // combined Common Entrance examinations.
      subject: null,
      classes: allClassIds,
      questionSourceSessions: [],
      topics: [],
      useAllTopics: true,

      questionCount: calculatedQuestionCount,
      subjectSections: normalizedSections,

      examDate,
      availabilityStart,
      availabilityEnd,
      timeZone: "Africa/Lagos",
      durationMinutes,
      closingBehavior,
      shuffleQuestions,
      shuffleOptions,

      questionSnapshot: [],
      totalPossibleMarks: 0,
      status: "DRAFT",
      createdBy: admin._id,
      updatedBy: admin._id,
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Common Entrance draft examination created successfully.",
        examination,
        totalQuestionCount: calculatedQuestionCount,
        subjectCount: normalizedSections.length,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE EXAMINATION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message || "Unable to create the examination.",
      },
      { status: 500 }
    );
  }
}


/* =========================================================
   PATCH — EDIT DRAFT OR MANAGE EXAMINATION STATUS
========================================================= */

export async function PATCH(request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;

    await connectDB();

    const admin = auth.admin;
    const body = await request.json();

    const examinationId = cleanString(body.examinationId);
    const action = cleanString(body.action).toLowerCase();
    const category = normalizeCategory(body.category);

    if (!validObjectId(examinationId)) {
      return errorResponse("Invalid examination ID.");
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse("Select a valid examination category.");
    }

    const examination = await Examination.findOne({
      _id: examinationId,
      category,
    });

    if (!examination) {
      return errorResponse("Examination not found.", 404);
    }

    const now = new Date();

    /* -----------------------------------------------------
       EDIT DRAFT
    ----------------------------------------------------- */

    if (action === "update") {
      if (examination.status !== "DRAFT") {
        return errorResponse(
          "Only draft examinations can be edited."
        );
      }

      const title = cleanString(body.title);
      const session = cleanString(body.examinationSession);
      const durationMinutes = Number(body.durationMinutes);
      const questionCount = Number(body.questionCount);
      const examinationTerm = cleanString(
  body.examinationTerm
).toUpperCase();


const assessmentType = cleanString(
  body.assessmentType
).toUpperCase();

const assessmentNumber = Number(
  body.assessmentNumber ?? 1
);

if (category === "SCHOOL_STUDENTS") {
  const VALID_TERMS = [
    "FIRST_TERM",
    "SECOND_TERM",
    "THIRD_TERM",
    "SUMMER_TERM",
  ];

  const VALID_ASSESSMENT_TYPES = [
    "TEST",
    "QUIZ",
    "NORMAL_EXAMINATION",
    "MOCK_EXAMINATION",
  ];

  if (!VALID_TERMS.includes(examinationTerm)) {
    return errorResponse("Select a valid academic term.");
  }

  if (!VALID_ASSESSMENT_TYPES.includes(assessmentType)) {
    return errorResponse("Select a valid assessment type.");
  }

  if (
    ["TEST", "QUIZ"].includes(assessmentType) &&
    (!Number.isInteger(assessmentNumber) ||
      assessmentNumber < 1)
  ) {
    return errorResponse(
      "Assessment number must be a positive whole number."
    );
  }

  if (
    ["NORMAL_EXAMINATION", "MOCK_EXAMINATION"].includes(
      assessmentType
    ) &&
    assessmentNumber !== 1
  ) {
    return errorResponse(
      "Normal examinations and mock examinations must use assessment number 1."
    );
  }
}

      if (!title || !session) {
        return errorResponse(
          "Examination title and session are required."
        );
      }

      if (
        !Number.isInteger(durationMinutes) ||
        durationMinutes < 1
      ) {
        return errorResponse(
          "Duration must be a positive whole number."
        );
      }

      if (
        !Number.isInteger(questionCount) ||
        questionCount < 1
      ) {
        return errorResponse(
          "Question count must be a positive whole number."
        );
      }

      const examDate = new Date(body.examDate);
      const availabilityStart = new Date(body.availabilityStart);
      const availabilityEnd = new Date(body.availabilityEnd);

      if (
        !body.examDate ||
        !body.availabilityStart ||
        !body.availabilityEnd ||
        Number.isNaN(examDate.getTime()) ||
        Number.isNaN(availabilityStart.getTime()) ||
        Number.isNaN(availabilityEnd.getTime())
      ) {
        return errorResponse(
          "Enter a valid examination date and availability window."
        );
      }

      if (availabilityEnd <= availabilityStart) {
        return errorResponse(
          "Closing time must be later than opening time."
        );
      }

      const lagosDate = (date) =>
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Africa/Lagos",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(date);

      if (
        lagosDate(examDate) !== lagosDate(availabilityStart) ||
        lagosDate(examDate) !== lagosDate(availabilityEnd)
      ) {
        return errorResponse(
          "The examination date and availability window must be on the same day."
        );
      }

      const closingBehavior =
        body.closingBehavior === "FINISH_DURATION"
          ? "FINISH_DURATION"
          : "HARD_CLOSE";

      const shuffleQuestions = body.shuffleQuestions !== false;
      const shuffleOptions = body.shuffleOptions !== false;

      if (category === "SCHOOL_STUDENTS") {
        const subjectId = cleanString(body.subject);
        const classIds = normalizeIds(body.classes);
        const sessions = normalizeIds(body.questionSourceSessions);
        const topics = normalizeIds(body.topics);
        const useAllTopics = body.useAllTopics !== false;

        if (
          !validObjectId(subjectId) ||
          !classIds.length ||
          classIds.some((id) => !validObjectId(id)) ||
          !sessions.length
        ) {
          return errorResponse(
            "Select a valid subject, classes, and question-source sessions."
          );
        }

        if (!useAllTopics && !topics.length) {
          return errorResponse(
            "Select topics or choose to use all topics."
          );
        }

        const subject = await Subject.findOne({
          _id: subjectId,
          category,
          isActive: true,
        }).lean();

        if (!subject) {
          return errorResponse(
            "The selected subject is inactive or belongs to another category."
          );
        }

        const classes = await ClassModel.find({
          _id: { $in: classIds },
          category,
          isActive: true,
        }).lean();

        if (classes.length !== classIds.length) {
          return errorResponse(
            "One or more selected classes are invalid."
          );
        }

        if (
          Array.isArray(subject.classes) &&
          subject.classes.length > 0
        ) {
          const assigned = subject.classes.map(String);

          if (classIds.some((id) => !assigned.includes(id))) {
            return errorResponse(
              "One or more classes are not assigned to this subject."
            );
          }
        }

        const eligibleCount = await Question.countDocuments(
          getEligibleQuestionFilter({
            category,
            subject: subjectId,
            classes: classIds,
            sessions,
            topics,
            useAllTopics,
          })
        );

        if (eligibleCount < questionCount) {
          return errorResponse(
            `Only ${eligibleCount} eligible active questions are available; ${questionCount} are required.`
          );
        }

        examination.subject = subjectId;
        examination.classes = classIds;
        examination.questionSourceSessions = sessions;
        examination.topics = useAllTopics ? [] : topics;
        examination.useAllTopics = useAllTopics;
        examination.questionCount = questionCount;
        examination.subjectSections = [];
      } else {
        const sections = Array.isArray(body.subjectSections)
          ? body.subjectSections
          : [];

        if (sections.length < 2) {
          return errorResponse(
            "Common Entrance requires at least two subject sections."
          );
        }

        const normalizedSections = [];
        let totalQuestions = 0;

        for (const section of sections) {
          const subjectId = cleanString(section.subject);
          const classIds = normalizeIds(section.classes);
          const sessions = normalizeIds(
            section.questionSourceSessions
          );
          const topics = normalizeIds(section.topics);
          const useAllTopics = section.useAllTopics !== false;
          const count = Number(section.questionCount);

          if (
            !validObjectId(subjectId) ||
            !classIds.length ||
            classIds.some((id) => !validObjectId(id)) ||
            !sessions.length ||
            !Number.isInteger(count) ||
            count < 1
          ) {
            return errorResponse(
              "Each Common Entrance section requires a valid subject, classes, source sessions, and positive question count."
            );
          }

          if (!useAllTopics && !topics.length) {
            return errorResponse(
              "Each section must select topics or use all topics."
            );
          }

          const subject = await Subject.findOne({
            _id: subjectId,
            category,
            isActive: true,
          }).lean();

          if (!subject) {
            return errorResponse(
              "A selected Common Entrance subject is inactive or invalid."
            );
          }

          const classes = await ClassModel.find({
            _id: { $in: classIds },
            category,
            isActive: true,
          }).lean();

          if (classes.length !== classIds.length) {
            return errorResponse(
              "A section contains invalid or inactive classes."
            );
          }

          if (
            Array.isArray(subject.classes) &&
            subject.classes.length > 0
          ) {
            const assigned = subject.classes.map(String);

            if (classIds.some((id) => !assigned.includes(id))) {
              return errorResponse(
                "A section contains classes not assigned to its subject."
              );
            }
          }

          const eligibleCount = await Question.countDocuments(
            getEligibleQuestionFilter({
              category,
              subject: subjectId,
              classes: classIds,
              sessions,
              topics,
              useAllTopics,
            })
          );

          if (eligibleCount < count) {
            return errorResponse(
              `Subject ${subject.name} has ${eligibleCount} eligible questions, but ${count} are required.`
            );
          }

          totalQuestions += count;

          normalizedSections.push({
            subject: subjectId,
            classes: classIds,
            questionSourceSessions: sessions,
            topics: useAllTopics ? [] : topics,
            useAllTopics,
            questionCount: count,
            totalPossibleMarks: Number(section.totalPossibleMarks) || 0,
          });
        }

        if (totalQuestions !== questionCount) {
          return errorResponse(
            "The examination question count must equal the sum of all subject-section question counts."
          );
        }

        examination.subjectSections = normalizedSections;
        examination.subject = null;
        examination.classes = [
          ...new Set(normalizedSections.flatMap((section) =>
            section.classes.map(String)
          )),
        ];
        examination.questionSourceSessions = [];
        examination.topics = [];
        examination.useAllTopics = true;
        examination.questionCount = totalQuestions;
      }

      examination.title = title;
      examination.description = cleanString(body.description);
      examination.examinationSession = session;
     if (category === "SCHOOL_STUDENTS") {
  examination.examinationTerm = examinationTerm;
  examination.assessmentType = assessmentType;

  examination.assessmentNumber = [
    "TEST",
    "QUIZ",
  ].includes(assessmentType)
    ? assessmentNumber
    : undefined;
} else {
  examination.examinationTerm = undefined;
  examination.assessmentType = undefined;
  examination.assessmentNumber = undefined;
}
      examination.examDate = examDate;
      examination.availabilityStart = availabilityStart;
      examination.availabilityEnd = availabilityEnd;
      examination.durationMinutes = durationMinutes;
      examination.closingBehavior = closingBehavior;
      examination.shuffleQuestions = shuffleQuestions;
      examination.shuffleOptions = shuffleOptions;
      examination.timeZone = "Africa/Lagos";
      examination.updatedBy = admin._id;

      await examination.save();

      return NextResponse.json({
        success: true,
        message: "Draft examination updated successfully.",
        examination,
      });
    }

    /* -----------------------------------------------------
       PUBLISH — FREEZE QUESTION POOL
    ----------------------------------------------------- */

    if (action === "publish") {
      if (examination.status !== "DRAFT") {
        return errorResponse(
          "Only draft examinations can be published."
        );
      }

      if (examination.availabilityEnd <= now) {
        return errorResponse(
          "The closing time has already passed. Reschedule the draft before publishing."
        );
      }

      const configurations =
        examination.category === "COMMON_ENTRANCE"
          ? examination.subjectSections.map((section) => ({
              subject: section.subject,
              classes: section.classes.map(String),
              sessions: section.questionSourceSessions,
              topics: section.topics,
              useAllTopics: section.useAllTopics,
              questionCount: section.questionCount,
            }))
          : [{
              subject: examination.subject,
              classes: examination.classes.map(String),
              sessions: examination.questionSourceSessions,
              topics: examination.topics,
              useAllTopics: examination.useAllTopics,
              questionCount: examination.questionCount,
            }];

      if (
        examination.category === "COMMON_ENTRANCE" &&
        configurations.length < 2
      ) {
        return errorResponse(
          "Configure at least two Common Entrance subject sections before publishing."
        );
      }

      const snapshots = [];

      for (const config of configurations) {
        const questions = await Question.find(
          getEligibleQuestionFilter({
            category: examination.category,
            subject: config.subject,
            classes: config.classes,
            sessions: config.sessions,
            topics: config.topics,
            useAllTopics: config.useAllTopics,
          })
        ).lean();

        if (questions.length < config.questionCount) {
          return errorResponse(
            `The eligible question pool has changed. A section needs ${config.questionCount} questions but only ${questions.length} remain.`
          );
        }

        /*
         * Freeze the eligible pool. Student attempts can
         * select the configured number from this snapshot.
         */
        snapshots.push(
          ...questions.map(normalizeQuestionSnapshot)
        );
      }

      if (!snapshots.length) {
        return errorResponse(
          "No eligible questions were found for publication."
        );
      }

      examination.questionSnapshot = snapshots;
      examination.totalPossibleMarks = snapshots.reduce(
        (sum, question) => sum + (Number(question.marks) || 0),
        0
      );
      examination.status = "PUBLISHED";
      examination.publishedAt = now;
      examination.updatedBy = admin._id;

      await examination.save();

      return NextResponse.json({
        success: true,
        message: "Examination published successfully.",
        examination,
        snapshotQuestionCount: snapshots.length,
      });
    }

    /* -----------------------------------------------------
       CLOSE
    ----------------------------------------------------- */

    if (action === "close") {
      if (
        !["PUBLISHED", "IN_PROGRESS"].includes(examination.status)
      ) {
        return errorResponse(
          "Only published or in-progress examinations can be closed."
        );
      }

      examination.status = "CLOSED";
      examination.closedAt = now;
      examination.updatedBy = admin._id;

      await examination.save();

      return NextResponse.json({
        success: true,
        message: "Examination closed successfully.",
        examination,
      });
    }

    /* -----------------------------------------------------
       CANCEL
    ----------------------------------------------------- */

    if (action === "cancel") {
      if (
        !["DRAFT", "PUBLISHED"].includes(examination.status) ||
        examination.availabilityStart <= now
      ) {
        return errorResponse(
          "This examination can no longer be cancelled using this action."
        );
      }

      const reason = cleanString(body.reason);

      if (!reason) {
        return errorResponse(
          "Provide a reason for cancelling the examination."
        );
      }

      examination.status = "CANCELLED";
      examination.cancellationReason = reason;
      examination.closedAt = now;
      examination.updatedBy = admin._id;

      await examination.save();

      return NextResponse.json({
        success: true,
        message: "Examination cancelled successfully.",
        examination,
      });
    }

    /* -----------------------------------------------------
       RESCHEDULE
    ----------------------------------------------------- */

    if (action === "reschedule") {
      if (
        !["DRAFT", "PUBLISHED"].includes(examination.status) ||
        examination.availabilityStart <= now
      ) {
        return errorResponse(
          "Only examinations that have not started can be rescheduled."
        );
      }

      const examDate = new Date(body.examDate);
      const availabilityStart = new Date(body.availabilityStart);
      const availabilityEnd = new Date(body.availabilityEnd);

      if (
        !body.examDate ||
        !body.availabilityStart ||
        !body.availabilityEnd ||
        Number.isNaN(examDate.getTime()) ||
        Number.isNaN(availabilityStart.getTime()) ||
        Number.isNaN(availabilityEnd.getTime())
      ) {
        return errorResponse("Enter a valid new schedule.");
      }

      if (availabilityEnd <= availabilityStart) {
        return errorResponse(
          "Closing time must be later than opening time."
        );
      }

      const lagosDate = (date) =>
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Africa/Lagos",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(date);

      if (
        lagosDate(examDate) !== lagosDate(availabilityStart) ||
        lagosDate(examDate) !== lagosDate(availabilityEnd)
      ) {
        return errorResponse(
          "The examination date and availability window must be on the same day."
        );
      }

      examination.examDate = examDate;
      examination.availabilityStart = availabilityStart;
      examination.availabilityEnd = availabilityEnd;
      examination.updatedBy = admin._id;

      await examination.save();

      return NextResponse.json({
        success: true,
        message: "Examination rescheduled successfully.",
        examination,
      });
    }

    return errorResponse("Unsupported examination action.");
  } catch (error) {
    console.error("PATCH EXAMINATIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Unable to update examination.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   DELETE — DRAFT EXAMINATIONS ONLY
========================================================= */

export async function DELETE(request) {
  try {
    const auth = await authorize(request);
    if (auth.response) return auth.response;

    await connectDB();

    const { searchParams } = new URL(request.url);

    const examinationId = cleanString(
      searchParams.get("examinationId")
    );

    const category = normalizeCategory(
      searchParams.get("category")
    );

    if (!validObjectId(examinationId)) {
      return errorResponse("Invalid examination ID.");
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse("Select a valid examination category.");
    }

    const examination = await Examination.findOne({
      _id: examinationId,
      category,
    });

    if (!examination) {
      return errorResponse("Examination not found.", 404);
    }

    if (examination.status !== "DRAFT") {
      return errorResponse(
        "Only draft examinations can be deleted."
      );
    }

    await Examination.deleteOne({ _id: examination._id });

    return NextResponse.json({
      success: true,
      message: "Draft examination deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE EXAMINATION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete draft examination.",
      },
      { status: 500 }
    );
  }
}

