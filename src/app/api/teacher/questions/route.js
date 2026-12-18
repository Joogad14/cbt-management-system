
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import Subject from "@/models/Subject";
import ClassModel from "@/models/Class";
import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";

const VALID_CATEGORIES = ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"];

const VALID_QUESTION_TYPES = [
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_IN_THE_GAP",
  "FILL_GAP",
  "SHORT_ANSWER",
  "ESSAY",
  "MATCHING",
  "MULTIPLE_RESPONSE",
];

const VALID_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];
const VALID_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE"];
const VALID_ALIGNMENTS = ["LEFT", "CENTER", "RIGHT"];

const MAX_IMAGE_SIZE = 500 * 1024;
const MAX_DOCX_SIZE = 500 * 1024;

function cleanString(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function isValidObjectId(value) {
  return mongoose.Types.ObjectId.isValid(String(value || ""));
}

function normalizeCategory(value) {
  return cleanString(value).toUpperCase();
}

function normalizeQuestionType(value) {
  const type = cleanString(value).toUpperCase();
  return type === "FILL_IN_THE_GAP" ? "FILL_GAP" : type;
}

function normalizeDifficulty(value) {
  return cleanString(value).toUpperCase();
}

function normalizeStatus(value) {
  return cleanString(value).toUpperCase();
}

function normalizeAcceptedAnswers(value) {
  if (!Array.isArray(value)) return [];

  return value.map(cleanString).filter(Boolean);
}

function normalizeClassIds(value) {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value.map(cleanString).filter(Boolean)
    ),
  ];
}

function normalizeOptions(value) {
  if (!Array.isArray(value)) return [];

  return value.map((option, index) => {
    const imageSource =
      option?.image && typeof option.image === "object"
        ? option.image
        : {};

    const imageUrl = cleanString(
      imageSource.url || option?.imageUrl
    );

    const width = Number(
      imageSource.width ?? option?.imageWidth
    );

    const height = Number(
      imageSource.height ?? option?.imageHeight
    );

    const size = Number(
      imageSource.size ?? option?.imageSize
    );

    const alignment = cleanString(
      imageSource.alignment || option?.imageAlignment
    ).toUpperCase();

    return {
      label:
        cleanString(option?.label).toUpperCase() ||
        String.fromCharCode(65 + index),

      // Preserve the original rich-text/equation content.
      content:
        typeof option?.content === "string"
          ? option.content
          : "",

      ...(imageUrl
        ? {
            image: {
              url: imageUrl,
              alt: cleanString(
                imageSource.alt || option?.imageAlt
              ),
              width:
                Number.isFinite(width) && width > 0
                  ? width
                  : null,
              height:
                Number.isFinite(height) && height > 0
                  ? height
                  : null,
              alignment: VALID_ALIGNMENTS.includes(alignment)
                ? alignment
                : "LEFT",
              size:
                Number.isFinite(size) && size > 0
                  ? size
                  : null,
            },
          }
        : {}),
    };
  });
}

function normalizeImages(value) {
  if (!Array.isArray(value)) return [];

  return value
    .filter((image) => image && cleanString(image.url))
    .map((image) => {
      const width = Number(image.width);
      const height = Number(image.height);
      const size = Number(
        image.size ??
        (image.sizeKB != null
          ? Number(image.sizeKB) * 1024
          : NaN)
      );

      const alignment = cleanString(image.alignment).toUpperCase();

      return {
        url: cleanString(image.url),
        alt: cleanString(image.alt),
        width:
          Number.isFinite(width) && width > 0
            ? width
            : null,
        height:
          Number.isFinite(height) && height > 0
            ? height
            : null,
        alignment: VALID_ALIGNMENTS.includes(alignment)
          ? alignment
          : "LEFT",
        size:
          Number.isFinite(size) && size > 0
            ? size
            : null,
      };
    });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getId(value) {
  if (!value) return "";

  if (typeof value === "object" && value._id) {
    return String(value._id);
  }

  return String(value);
}

function getAuthToken(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice(7).trim() || null;
}

async function authenticateTeacher(request) {
  const token = getAuthToken(request);

  if (!token) {
    return {
      success: false,
      status: 401,
      message: "Teacher authentication is required.",
    };
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not configured.");

    return {
      success: false,
      status: 500,
      message: "Authentication is not configured correctly.",
    };
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return {
      success: false,
      status: 401,
      message: "Your teacher session is invalid or has expired.",
    };
  }

  if (!decoded?.id || !isValidObjectId(decoded.id)) {
    return {
      success: false,
      status: 401,
      message: "Invalid teacher session.",
    };
  }

  const teacher = await Teacher.findById(decoded.id);

  if (!teacher || !teacher.isActive) {
    return {
      success: false,
      status: 403,
      message: "Your teacher account is inactive or unavailable.",
    };
  }

  return { success: true, teacher };
}

async function getTeacherAssignments(teacherId, category) {
  const filter = {
    teacher: teacherId,
    isActive: true,
  };

  if (category) {
    filter.category = category;
  }

  return TeacherAssignment.find(filter).lean();
}

function buildAssignmentScopes(assignments) {
  return assignments.map((assignment) => ({
    category: assignment.category,
    subject: assignment.subject,
    classes: assignment.class,
  }));
}

function buildScopedQuestionFilter(assignments) {
  return {
    $or: buildAssignmentScopes(assignments),
  };
}

function questionMatchesAssignments(question, assignments) {
  const questionCategory = question.category;
  const questionSubject = getId(question.subject);

  const questionClasses = Array.isArray(question.classes)
    ? question.classes.map(getId)
    : [];

  return assignments.some((assignment) => {
    if (assignment.category !== questionCategory) return false;

    if (getId(assignment.subject) !== questionSubject) {
      return false;
    }

    return questionClasses.includes(getId(assignment.class));
  });
}

function validateQuestionContent({
  questionType,
  options,
  correctAnswer,
  acceptedAnswers,
}) {
  const errors = [];

  if (questionType === "MULTIPLE_CHOICE") {
    const expectedLabels = ["A", "B", "C", "D"];

    if (options.length !== 4) {
      errors.push(
        "Multiple Choice questions must contain exactly four options: A, B, C and D."
      );
    } else {
      for (const label of expectedLabels) {
        const option = options.find(
          (item) => item.label === label
        );

        if (!option) {
          errors.push(`Option ${label} is missing.`);
        } else if (
          !cleanString(option.content) &&
          !cleanString(option.image?.url)
        ) {
          errors.push(
            `Option ${label} must contain text or an image.`
          );
        }
      }

      if (!expectedLabels.includes(correctAnswer)) {
        errors.push(
          "The correct answer must be A, B, C or D."
        );
      }
    }
  }

  if (
    questionType === "TRUE_FALSE" &&
    !["TRUE", "FALSE"].includes(correctAnswer)
  ) {
    errors.push(
      "True/False questions must have TRUE or FALSE as the correct answer."
    );
  }

  if (
    questionType === "FILL_GAP" &&
    !acceptedAnswers.length
  ) {
    errors.push(
      "Fill in the Gap questions must have at least one accepted answer."
    );
  }

  return errors;
}

function validateImageMetadata(images = [], options = []) {
  const errors = [];

  images.forEach((image, index) => {
    if (!image.url) {
      errors.push(`Question image ${index + 1} is missing a URL.`);
    }

    if (
      image.width !== null &&
      (!Number.isFinite(image.width) || image.width <= 0)
    ) {
      errors.push(
        `Question image ${index + 1} has an invalid width.`
      );
    }

    if (
      image.height !== null &&
      (!Number.isFinite(image.height) || image.height <= 0)
    ) {
      errors.push(
        `Question image ${index + 1} has an invalid height.`
      );
    }

    if (image.size !== null && image.size > MAX_IMAGE_SIZE) {
      errors.push(
        `Question image ${index + 1} exceeds the 500 KB limit.`
      );
    }
  });

  options.forEach((option) => {
    if (
      option.image?.size !== null &&
      option.image?.size !== undefined &&
      option.image.size > MAX_IMAGE_SIZE
    ) {
      errors.push(
        `Option ${option.label} image exceeds the 500 KB limit.`
      );
    }
  });

  return errors;
}

async function validateQuestionReferences({
  category,
  subjectId,
  classIds,
}) {
  const subject = await Subject.findOne({
    _id: subjectId,
    category,
    isActive: true,
  }).lean();

  if (!subject) {
    return {
      valid: false,
      message: "Selected subject was not found or is inactive.",
    };
  }

  const classes = await ClassModel.find({
    _id: { $in: classIds },
    category,
    isActive: true,
  }).lean();

  if (classes.length !== classIds.length) {
    return {
      valid: false,
      message:
        "One or more selected classes were not found, are inactive, or belong to another category.",
    };
  }

  if (Array.isArray(subject.classes) && subject.classes.length) {
    const subjectClassIds = subject.classes.map(getId);

    if (
      classIds.some((id) => !subjectClassIds.includes(String(id)))
    ) {
      return {
        valid: false,
        message:
          "One or more selected classes are not assigned to this subject.",
      };
    }
  }

  return { valid: true, subject, classes };
}

function validateAssignments({
  assignments,
  category,
  subjectId,
  classIds,
}) {
  if (!assignments.length) {
    return {
      valid: false,
      message:
        "You have no active teaching assignments for this category.",
    };
  }

  const validClassIds = new Set(
    assignments
      .filter(
        (assignment) =>
          assignment.category === category &&
          getId(assignment.subject) === String(subjectId)
      )
      .map((assignment) => getId(assignment.class))
  );

  const unauthorizedClass = classIds.find(
    (classId) => !validClassIds.has(String(classId))
  );

  if (unauthorizedClass) {
    return {
      valid: false,
      message:
        "You can only manage questions for classes assigned to you for the selected subject and category.",
    };
  }

  return { valid: true };
}

function buildQuestionData(body, teacherId) {
  const category = normalizeCategory(body.category);
  const questionType = normalizeQuestionType(body.questionType);
  const options = normalizeOptions(body.options);
  const images = normalizeImages(body.images);
  const acceptedAnswers = normalizeAcceptedAnswers(
    body.acceptedAnswers
  );

  let correctAnswer = cleanString(body.correctAnswer).toUpperCase();

  if (questionType === "FILL_GAP") {
    if (!acceptedAnswers.length && correctAnswer) {
      acceptedAnswers.push(correctAnswer);
    }

    correctAnswer = acceptedAnswers[0] || null;
  }

  const marks =
    body.marks === undefined ||
    body.marks === null ||
    body.marks === ""
      ? 1
      : Number(body.marks);

  const status = normalizeStatus(body.status || "DRAFT");

  return {
    category,
    session: cleanString(body.session),
    subject: cleanString(body.subject),
    classes: normalizeClassIds(body.classes),
    level: cleanString(body.level),
    topic: cleanString(body.topic),
    questionType,
    difficulty: normalizeDifficulty(body.difficulty),
    marks,
    // Do not parse, escape, or rewrite rich-text or LaTeX content.
    content:
      typeof body.content === "string" ? body.content : "",
    contentFormat:
      cleanString(body.contentFormat).toUpperCase() || "RICH_TEXT",
    options,
    images,
    acceptedAnswers,
    correctAnswer,
    caseSensitive:
      body.caseSensitive === true ||
      body.caseSensitive === "true",
    explanation: cleanString(body.explanation),
    status,
    source: body.source === "DOCX" ? "DOCX" : "MANUAL",
    importInfo:
      body.importInfo && typeof body.importInfo === "object"
        ? {
            fileName: cleanString(body.importInfo.fileName),
            fileSize:
              body.importInfo.fileSize == null ||
              body.importInfo.fileSize === ""
                ? null
                : Number(body.importInfo.fileSize),
            importBatchId: cleanString(
              body.importInfo.importBatchId
            ),
          }
        : undefined,
    createdBy: teacherId,
    createdByModel: "Teacher",
    updatedBy: teacherId,
  };
}

function validateQuestionData(data) {
  const errors = [];

  if (!VALID_CATEGORIES.includes(data.category)) {
    errors.push("Invalid question category.");
  }

  if (!data.session) {
    errors.push("Academic session is required.");
  }

  if (!isValidObjectId(data.subject)) {
    errors.push("A valid subject is required.");
  }

  if (
    !data.classes.length ||
    data.classes.some((id) => !isValidObjectId(id))
  ) {
    errors.push("At least one valid class must be selected.");
  }

  if (!data.content.trim()) {
    errors.push("Question content is required.");
  }

  if (!VALID_QUESTION_TYPES.includes(data.questionType)) {
    errors.push("Invalid question type.");
  }

  if (!VALID_DIFFICULTIES.includes(data.difficulty)) {
    errors.push("Invalid question difficulty.");
  }

  if (!VALID_STATUSES.includes(data.status)) {
    errors.push("Invalid question status.");
  }

  if (!Number.isFinite(data.marks) || data.marks < 1) {
    errors.push("Marks must be at least 1.");
  }

  errors.push(
    ...validateQuestionContent({
      questionType: data.questionType,
      options: data.options,
      correctAnswer: data.correctAnswer,
      acceptedAnswers: data.acceptedAnswers,
    })
  );

  errors.push(
    ...validateImageMetadata(data.images, data.options)
  );

  return errors;
}

function makeCategoryFilter(category) {
  return { category };
}

/* ============================================================
   GET — LIST QUESTIONS, STATS, ASSIGNED SUBJECTS AND CLASSES
   ============================================================ */

export async function GET(request) {
  try {
    await connectDB();

    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const category = normalizeCategory(
      searchParams.get("category")
    );

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A valid category is required: SCHOOL_STUDENTS or COMMON_ENTRANCE.",
        },
        { status: 400 }
      );
    }

    const assignments = await getTeacherAssignments(
      auth.teacher._id,
      category
    );

    if (!assignments.length) {
      return NextResponse.json({
        success: true,
        questions: [],
        subjects: [],
        classes: [],
        stats: {
          totalQuestions: 0,
          activeQuestions: 0,
          draftQuestions: 0,
          inactiveQuestions: 0,
        },
        limits: {
          maxImageSize: MAX_IMAGE_SIZE,
          maxImageSizeKB: 500,
          maxDocxSize: MAX_DOCX_SIZE,
          maxDocxSizeKB: 500,
        },
      });
    }

    const session = cleanString(searchParams.get("session"));
    const subject = cleanString(searchParams.get("subject"));
    const classId = cleanString(searchParams.get("classId"));
    const level = cleanString(searchParams.get("level"));
    const questionType = normalizeQuestionType(
      searchParams.get("questionType")
    );
    const difficulty = normalizeDifficulty(
      searchParams.get("difficulty")
    );
    const status = normalizeStatus(searchParams.get("status"));
    const search = cleanString(searchParams.get("search"));

    if (
      subject &&
      !isValidObjectId(subject)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid subject filter." },
        { status: 400 }
      );
    }

    if (
      classId &&
      !isValidObjectId(classId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid class filter." },
        { status: 400 }
      );
    }

    const assignmentScope = buildScopedQuestionFilter(assignments);

    const filter = {
      $and: [
        assignmentScope,
        makeCategoryFilter(category),
      ],
    };

    if (session) filter.$and.push({ session });

    if (subject) filter.$and.push({ subject });

    if (classId) filter.$and.push({ classes: classId });

    if (level) filter.$and.push({ level });

    if (questionType) {
      if (!VALID_QUESTION_TYPES.includes(questionType)) {
        return NextResponse.json(
          { success: false, message: "Invalid question type filter." },
          { status: 400 }
        );
      }

      filter.$and.push({ questionType });
    }

    if (difficulty) {
      if (!VALID_DIFFICULTIES.includes(difficulty)) {
        return NextResponse.json(
          { success: false, message: "Invalid difficulty filter." },
          { status: 400 }
        );
      }

      filter.$and.push({ difficulty });
    }

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { success: false, message: "Invalid status filter." },
          { status: 400 }
        );
      }

      filter.$and.push({ status });
    }

    if (search) {
      const expression = new RegExp(escapeRegex(search), "i");

      filter.$and.push({
        $or: [
          { content: expression },
          { topic: expression },
          { session: expression },
          { "options.content": expression },
          { explanation: expression },
        ],
      });
    }

    const statsFilter = {
      $and: [
        assignmentScope,
        makeCategoryFilter(category),
      ],
    };

    const [
      questions,
      totalQuestions,
      activeQuestions,
      draftQuestions,
      inactiveQuestions,
    ] = await Promise.all([
      Question.find(filter)
        .populate("subject", "name code category")
        .populate("classes", "name code category")
        .sort({ createdAt: -1 })
        .lean(),

      Question.countDocuments(statsFilter),

      Question.countDocuments({
        ...statsFilter,
        status: "ACTIVE",
      }),

      Question.countDocuments({
        ...statsFilter,
        status: "DRAFT",
      }),

      Question.countDocuments({
        ...statsFilter,
        status: "INACTIVE",
      }),
    ]);

    const subjectIds = [
      ...new Set(assignments.map((item) => getId(item.subject))),
    ];

    const classIds = [
      ...new Set(assignments.map((item) => getId(item.class))),
    ];

    const [subjects, classes] = await Promise.all([
      Subject.find({
        _id: { $in: subjectIds },
        category,
        isActive: true,
      })
        .select("_id name code category classes isActive")
        .sort({ name: 1 })
        .lean(),

      ClassModel.find({
        _id: { $in: classIds },
        category,
        isActive: true,
      })
        .select("_id name code category isActive")
        .sort({ name: 1 })
        .lean(),
    ]);

    const subjectClassMap = subjects.map((subject) => ({
  ...subject,
  assignedClasses: assignments
    .filter(
      (assignment) =>
        getId(assignment.subject) === getId(subject._id) &&
        assignment.category === category
    )
    .map((assignment) => getId(assignment.class)),
}));

    return NextResponse.json({
      success: true,
      questions,
      stats: {
        totalQuestions,
        activeQuestions,
        draftQuestions,
        inactiveQuestions,
      },
      subjects,
      subjects: subjectClassMap,
      classes,
      limits: {
        maxImageSize: MAX_IMAGE_SIZE,
        maxImageSizeKB: 500,
        maxDocxSize: MAX_DOCX_SIZE,
        maxDocxSizeKB: 500,
      },
    });
  } catch (error) {
    console.error("TEACHER GET QUESTIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load questions at the moment.",
      },
      { status: 500 }
    );
  }
}

/* ============================================================
   POST — CREATE ONE OR MORE QUESTIONS
   ============================================================ */

export async function POST(request) {
  try {
    await connectDB();

    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const incomingQuestions = Array.isArray(body)
      ? body
      : Array.isArray(body?.questions)
        ? body.questions
        : [body];

    if (!incomingQuestions.length) {
      return NextResponse.json(
        { success: false, message: "At least one question is required." },
        { status: 400 }
      );
    }

    if (incomingQuestions.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "You can save a maximum of 500 questions at once.",
        },
        { status: 400 }
      );
    }

    const createdQuestions = [];
    const errors = [];

    for (let index = 0; index < incomingQuestions.length; index++) {
      try {
        const input = incomingQuestions[index];

        if (!input || typeof input !== "object" || Array.isArray(input)) {
          throw new Error("Invalid question data.");
        }

        const data = buildQuestionData(
          input,
          auth.teacher._id
        );

        const validationErrors = validateQuestionData(data);

        if (validationErrors.length) {
          throw new Error(validationErrors.join(" "));
        }

        const assignments = await getTeacherAssignments(
          auth.teacher._id,
          data.category
        );

        const assignmentCheck = validateAssignments({
          assignments,
          category: data.category,
          subjectId: data.subject,
          classIds: data.classes,
        });

        if (!assignmentCheck.valid) {
          throw new Error(assignmentCheck.message);
        }

        const references = await validateQuestionReferences({
          category: data.category,
          subjectId: data.subject,
          classIds: data.classes,
        });

        if (!references.valid) {
          throw new Error(references.message);
        }

        const createdQuestion = await Question.create({
          ...data,
          questionType: data.questionType,
          createdBy: auth.teacher._id,
          createdByModel: "Teacher",
          updatedBy: auth.teacher._id,
        });

        createdQuestions.push(createdQuestion);
      } catch (error) {
        errors.push({
          index: index + 1,
          message: error.message || "Question could not be saved.",
        });
      }
    }

    if (!createdQuestions.length) {
      return NextResponse.json(
        {
          success: false,
          message: "No questions were saved.",
          errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          errors.length > 0
            ? `${createdQuestions.length} question(s) saved successfully. Some questions could not be saved.`
            : `${createdQuestions.length} question(s) saved successfully.`,
        questions: createdQuestions,
        count: createdQuestions.length,
        errors,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("TEACHER POST QUESTIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to save questions.",
      },
      { status: 500 }
    );
  }
}

/* ============================================================
   PUT — UPDATE A QUESTION
   ============================================================ */

export async function PUT(request) {
  try {
    await connectDB();

    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const questionId = cleanString(searchParams.get("id"));

    if (!isValidObjectId(questionId)) {
      return NextResponse.json(
        { success: false, message: "A valid question ID is required." },
        { status: 400 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid question data." },
        { status: 400 }
      );
    }

    const question = await Question.findById(questionId);

    if (!question) {
      return NextResponse.json(
        { success: false, message: "Question not found." },
        { status: 404 }
      );
    }

    const existingAssignments = await getTeacherAssignments(
      auth.teacher._id,
      question.category
    );

    if (
      !questionMatchesAssignments(
        question,
        existingAssignments
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not assigned to manage this question.",
        },
        { status: 403 }
      );
    }

    const data = buildQuestionData(body, auth.teacher._id);

    if (data.category !== question.category) {
      return NextResponse.json(
        {
          success: false,
          message: "A question's category cannot be changed.",
        },
        { status: 400 }
      );
    }

    const validationErrors = validateQuestionData(data);

    if (validationErrors.length) {
      return NextResponse.json(
        {
          success: false,
          message: validationErrors.join(" "),
        },
        { status: 400 }
      );
    }

    const assignmentCheck = validateAssignments({
      assignments: existingAssignments,
      category: data.category,
      subjectId: data.subject,
      classIds: data.classes,
    });

    if (!assignmentCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          message: assignmentCheck.message,
        },
        { status: 403 }
      );
    }

    const references = await validateQuestionReferences({
      category: data.category,
      subjectId: data.subject,
      classIds: data.classes,
    });

    if (!references.valid) {
      return NextResponse.json(
        {
          success: false,
          message: references.message,
        },
        { status: 400 }
      );
    }

    question.session = data.session;
    question.subject = data.subject;
    question.classes = data.classes;
    question.level = data.level;
    question.topic = data.topic;
    question.questionType = data.questionType;
    question.difficulty = data.difficulty;
    question.marks = data.marks;

    // Preserve rich HTML and LaTeX without rewriting the content.
    question.content = data.content;
    question.contentFormat = data.contentFormat;

    question.options =
      data.questionType === "MULTIPLE_CHOICE"
        ? data.options
        : [];

    question.images = data.images;
    question.acceptedAnswers = data.acceptedAnswers;
    question.correctAnswer = data.correctAnswer;
    question.caseSensitive = data.caseSensitive;
    question.explanation = data.explanation;
    question.status = data.status;
    question.updatedBy = auth.teacher._id;

    if (data.source) question.source = data.source;

    if (data.importInfo) {
      question.importInfo = data.importInfo;
    }

    await question.save();

    return NextResponse.json({
      success: true,
      message: "Question updated successfully.",
      question,
    });
  } catch (error) {
    console.error("TEACHER PUT QUESTION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Unable to update the question.",
      },
      { status: 500 }
    );
  }
}

/* ============================================================
   DELETE — DELETE A QUESTION
   ============================================================ */

export async function DELETE(request) {
  try {
    await connectDB();

    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const questionId = cleanString(searchParams.get("id"));

    if (!isValidObjectId(questionId)) {
      return NextResponse.json(
        { success: false, message: "A valid question ID is required." },
        { status: 400 }
      );
    }

    const question = await Question.findById(questionId);

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found. It may already have been deleted.",
        },
        { status: 404 }
      );
    }

    const assignments = await getTeacherAssignments(
      auth.teacher._id,
      question.category
    );

    if (!questionMatchesAssignments(question, assignments)) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not assigned to manage this question.",
        },
        { status: 403 }
      );
    }

    await Question.deleteOne({ _id: question._id });

    return NextResponse.json({
      success: true,
      message: "Question deleted successfully.",
      questionId: String(question._id),
      category: question.category,
    });
  } catch (error) {
    console.error("TEACHER DELETE QUESTION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete the question at the moment.",
      },
      { status: 500 }
    );
  }
}
