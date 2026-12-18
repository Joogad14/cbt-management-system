
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

import connectDB from "@/lib/mongodb";

import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";
import Question from "@/models/Question";
import Subject from "@/models/Subject";
import ClassModel from "@/models/Class";

import {
  parseQuestionDocx,
  MAX_DOCX_SIZE,
} from "@/lib/questionDocxParser";

export const runtime = "nodejs";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

const VALID_TYPES = [
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_GAP",
  "SHORT_ANSWER",
  "ESSAY",
  "MATCHING",
  "MULTIPLE_RESPONSE",
];

const VALID_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];

function clean(value = "") {
  return String(value ?? "").trim();
}

function normalizeCategory(value = "") {
  return clean(value).toUpperCase();
}

function normalizeType(value = "") {
  const type = clean(value).toUpperCase();

  if (
    [
      "FILL_IN_THE_GAP",
      "FILL IN THE GAP",
      "FILL-GAP",
    ].includes(type)
  ) {
    return "FILL_GAP";
  }

  return type;
}

function normalizeDifficulty(value = "") {
  return clean(value).toUpperCase();
}

function normalizeClassName(value = "") {
  return clean(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function getQuestionNumber(question, index) {
  return question?.number ?? index + 1;
}

/* -------------------------------------------------------
   TEACHER AUTHENTICATION
------------------------------------------------------- */

async function authenticateTeacher(request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    return {
      success: false,
      status: 401,
      message: "Please log in as a teacher to import questions.",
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

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded?.id) {
      return {
        success: false,
        status: 401,
        message: "Invalid teacher session. Please log in again.",
      };
    }

    const teacher = await Teacher.findById(decoded.id);

    if (!teacher) {
      return {
        success: false,
        status: 401,
        message: "Teacher account was not found.",
      };
    }

    if (teacher.isActive === false) {
      return {
        success: false,
        status: 403,
        message: "Your teacher account is inactive.",
      };
    }

    return { success: true, teacher };
  } catch {
    return {
      success: false,
      status: 401,
      message: "Your session is invalid or has expired. Please log in again.",
    };
  }
}

/* -------------------------------------------------------
   DATABASE RESOLUTION
------------------------------------------------------- */

async function resolveSubject(subjectValue, category) {
  const name = clean(subjectValue);

  if (!name) return null;

  const subjects = await Subject.find({
    category,
    isActive: true,
  }).lean();

  return (
    subjects.find(
      (subject) =>
        clean(subject.name).toLowerCase() === name.toLowerCase()
    ) || null
  );
}

async function resolveClasses(classNames, category) {
  if (!Array.isArray(classNames) || classNames.length === 0) {
    return [];
  }

  const allClasses = await ClassModel.find({
    category,
    isActive: true,
  }).lean();

  return classNames.map((className) => {
    const normalized = normalizeClassName(className);

    return allClasses.find(
      (item) => normalizeClassName(item.name) === normalized
    ) || null;
  });
}

/* -------------------------------------------------------
   QUESTION VALIDATION
------------------------------------------------------- */

async function validateQuestionForDatabase({
  question,
  category,
  teacherId,
}) {
  const errors = [];

  const session = clean(question.session);
  const content = clean(question.content);
  const questionType = normalizeType(question.questionType);
  const difficulty = normalizeDifficulty(question.difficulty);
  const marks = Number(question.marks);

  if (!session) {
    errors.push("Session is required.");
  }

  if (!content) {
    errors.push("Question content is required.");
  }

  if (!Number.isFinite(marks) || marks < 1) {
    errors.push("Marks must be a number greater than or equal to 1.");
  }

  if (!VALID_TYPES.includes(questionType)) {
    errors.push(`Unsupported question type: "${question.questionType}".`);
  }

  if (!VALID_DIFFICULTIES.includes(difficulty)) {
    errors.push(`Unsupported difficulty: "${question.difficulty}".`);
  }

  const subject = await resolveSubject(question.subject, category);

  if (!subject) {
    errors.push(
      `Subject "${clean(question.subject) || "(missing)"}" was not found or is inactive in this category.`
    );
  }

  const requestedClassNames = Array.isArray(question.classes)
    ? question.classes
    : [];

  if (requestedClassNames.length === 0) {
    errors.push("At least one class is required.");
  }

  const resolvedClasses = await resolveClasses(
    requestedClassNames,
    category
  );

  const classes = resolvedClasses.filter(Boolean);

  const missingClasses = requestedClassNames.filter(
    (_, index) => !resolvedClasses[index]
  );

  if (missingClasses.length) {
    errors.push(
      `Class(es) not found or inactive: ${missingClasses.join(", ")}.`
    );
  }

  if (subject && classes.length) {
    if (
      Array.isArray(subject.classes) &&
      subject.classes.length > 0
    ) {
      const allowedClassIds = new Set(
        subject.classes.map((id) => String(id))
      );

      const invalidSubjectClasses = classes.filter(
        (item) => !allowedClassIds.has(String(item._id))
      );

      if (invalidSubjectClasses.length) {
        errors.push(
          `These classes are not assigned to subject "${subject.name}": ${invalidSubjectClasses
            .map((item) => item.name)
            .join(", ")}.`
        );
      }
    }

    /*
     * Every class must be assigned to this teacher for
     * the selected subject and category.
     */
    if (subject && classes.length === requestedClassNames.length) {
      const assignments = await TeacherAssignment.find({
        teacher: teacherId,
        subject: subject._id,
        category,
        isActive: true,
        class: { $in: classes.map((item) => item._id) },
      })
        .select("class")
        .lean();

      const assignedClassIds = new Set(
        assignments.map((assignment) => String(assignment.class))
      );

      const unassignedClasses = classes.filter(
        (item) => !assignedClassIds.has(String(item._id))
      );

      if (unassignedClasses.length) {
        errors.push(
          `You are not assigned to this subject for: ${unassignedClasses
            .map((item) => item.name)
            .join(", ")}.`
        );
      }
    }
  }

  const options = Array.isArray(question.options)
    ? question.options
    : [];

  const acceptedAnswers = Array.isArray(question.acceptedAnswers)
    ? question.acceptedAnswers.map(clean).filter(Boolean)
    : [];

  const correctAnswer = clean(question.correctAnswer).toUpperCase();

  if (questionType === "MULTIPLE_CHOICE") {
    const labels = options.map((option) =>
      clean(option.label).toUpperCase()
    );

    if (labels.length < 2) {
      errors.push("Multiple-choice questions require at least two options.");
    }

    if (new Set(labels).size !== labels.length) {
      errors.push("Multiple-choice option labels must be unique.");
    }

    if (
      options.some(
        (option) =>
          !["A", "B", "C", "D"].includes(
            clean(option.label).toUpperCase()
          ) || !clean(option.content)
      )
    ) {
      errors.push("Each multiple-choice option needs a valid label and content.");
    }

    if (!["A", "B", "C", "D"].includes(correctAnswer)) {
      errors.push("The correct answer must be A, B, C, or D.");
    } else if (!labels.includes(correctAnswer)) {
      errors.push(
        `The correct answer "${correctAnswer}" does not match any imported option.`
      );
    }
  }

  if (questionType === "TRUE_FALSE") {
    if (!["TRUE", "FALSE"].includes(correctAnswer)) {
      errors.push('True/False questions require "TRUE" or "FALSE" as the correct answer.');
    }
  }

  if (questionType === "FILL_GAP" && acceptedAnswers.length === 0) {
    errors.push("Fill-in-the-gap questions require at least one accepted answer.");
  }

  return {
    errors,
    subject,
    classes,
    normalized: {
      session,
      content,
      questionType,
      difficulty,
      marks,
      options,
      acceptedAnswers,
      correctAnswer,
    },
  };
}

/* -------------------------------------------------------
   VALIDATE ALL PARSED QUESTIONS
------------------------------------------------------- */

async function validateParsedQuestions({
  parsedQuestions,
  category,
  teacherId,
}) {
  const preparedQuestions = [];
  const invalidQuestions = [];

  for (let index = 0; index < parsedQuestions.length; index += 1) {
    const question = parsedQuestions[index];
    const questionNumber = getQuestionNumber(question, index);

    try {
      const result = await validateQuestionForDatabase({
        question,
        category,
        teacherId,
      });

      if (result.errors.length) {
        invalidQuestions.push({
          questionNumber,
          errors: result.errors,
        });
        continue;
      }

      const {
        session,
        content,
        questionType,
        difficulty,
        marks,
        options,
        acceptedAnswers,
        correctAnswer,
      } = result.normalized;

      preparedQuestions.push({
        category,
        session,
        subject: result.subject._id,
        classes: result.classes.map((item) => item._id),

        level: clean(question.level),
        topic: clean(question.topic),

        questionType,
        difficulty,
        marks,
        content,
        contentFormat: "RICH_TEXT",

        options: options.map((option) => ({
          label: clean(option.label).toUpperCase(),
          content: clean(option.content),
          ...(option.image
            ? {
                image: {
                  url: clean(option.image.url),
                  alt: clean(option.image.alt),
                  width: option.image.width ?? null,
                  height: option.image.height ?? null,
                  alignment: option.image.alignment || "LEFT",
                  size: option.image.size ?? null,
                },
              }
            : {}),
        })),

        images: Array.isArray(question.images)
          ? question.images
          : [],

        acceptedAnswers,
        correctAnswer:
          questionType === "FILL_GAP" ? "" : correctAnswer,

        caseSensitive: Boolean(question.caseSensitive),
        explanation: clean(question.explanation),

        status: "DRAFT",
        source: "DOCX",

        importInfo: {
          fileName: "",
          fileSize: null,
          importBatchId: "",
        },

        createdBy: teacherId,
        createdByModel: "Teacher",
        updatedBy: null,
        updatedByModel: null,
      });
    } catch (error) {
      console.error(
        `Question ${questionNumber} validation failed:`,
        error
      );

      invalidQuestions.push({
        questionNumber,
        errors: ["An unexpected error occurred while validating this question."],
      });
    }
  }

  return {
    preparedQuestions,
    invalidQuestions,
  };
}

/* -------------------------------------------------------
   POST: PREVIEW OR COMMIT
------------------------------------------------------- */

export async function POST(request) {
  try {
    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const formData = await request.formData();
    const file = formData.get("file");
    const mode = clean(formData.get("mode") || "preview").toLowerCase();
    const category = normalizeCategory(formData.get("category"));

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid question category is required.",
        },
        { status: 400 }
      );
    }

    if (!["preview", "commit"].includes(mode)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid import mode. Use preview or commit.",
        },
        { status: 400 }
      );
    }

    if (!file || typeof file === "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a Word document.",
        },
        { status: 400 }
      );
    }

    const fileName = clean(file.name);

    if (!fileName.toLowerCase().endsWith(".docx")) {
      return NextResponse.json(
        {
          success: false,
          message: "Only .docx Word documents are supported.",
        },
        { status: 400 }
      );
    }

    if (!file.size) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected Word document is empty.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_DOCX_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "The Word document exceeds the 500 KB limit.",
          maxSizeKB: 500,
          actualSizeKB: Number((file.size / 1024).toFixed(2)),
        },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    let parsed;

    try {
      parsed = await parseQuestionDocx(buffer);
    } catch (error) {
      return NextResponse.json(
        {
          success: false,
          message: error?.message || "Unable to read the Word document.",
        },
        { status: 400 }
      );
    }

    const parsedQuestions = Array.isArray(parsed?.questions)
      ? parsed.questions
      : [];

    const parserInvalidQuestions = Array.isArray(parsed?.invalidQuestions)
      ? parsed.invalidQuestions
      : [];

    if (parsedQuestions.length === 0) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          message: "No importable questions were found in this document.",
          questions: [],
          invalidQuestions: parserInvalidQuestions,
          warnings: parsed?.warnings || [],
        },
        { status: 400 }
      );
    }

    const validation = await validateParsedQuestions({
      parsedQuestions,
      category,
      teacherId: auth.teacher._id,
    });

    const invalidQuestions = [
      ...parserInvalidQuestions,
      ...validation.invalidQuestions,
    ];

    const valid =
      parsed.valid === true &&
      parserInvalidQuestions.length === 0 &&
      invalidQuestions.length === 0 &&
      validation.preparedQuestions.length === parsedQuestions.length;

    if (mode === "preview") {
      return NextResponse.json({
        success: true,
        mode: "preview",
        valid,

        file: {
          name: fileName,
          size: file.size,
          sizeKB: Number((file.size / 1024).toFixed(2)),
        },

        totalQuestions: parsedQuestions.length,
        questions: parsedQuestions,
        validation: parsed.validation || null,
        invalidQuestions,

        databaseValidation: invalidQuestions,

        embeddedImages: parsed.embeddedImages || [],
        warnings: parsed.warnings || [],
      });
    }

    if (!valid) {
      return NextResponse.json(
        {
          success: false,
          valid: false,
          mode: "commit",
          message:
            "The Word document contains validation errors. Correct them before importing.",
          validation: parsed.validation || null,
          invalidQuestions,
          databaseValidation: invalidQuestions,
          questions: parsedQuestions,
          warnings: parsed.warnings || [],
        },
        { status: 400 }
      );
    }

    /*
     * Validate the document again at commit time rather than
     * trusting a previous preview request.
     */
    const importBatchId = randomUUID();

    const questionsToInsert = validation.preparedQuestions.map(
      (question) => ({
        ...question,
        importInfo: {
          fileName,
          fileSize: file.size,
          importBatchId,
        },
      })
    );

    const created = await Question.insertMany(questionsToInsert, {
      ordered: true,
    });

    return NextResponse.json(
      {
        success: true,
        valid: true,
        mode: "commit",
        message: `${created.length} question(s) imported successfully.`,
        count: created.length,
        insertedCount: created.length,
        questions: created,
        importBatchId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("TEACHER QUESTION DOCX IMPORT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to import the Word document.",
      },
      { status: 500 }
    );
  }
}
