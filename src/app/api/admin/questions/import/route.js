import { NextResponse } from "next/server";

import { requireAdminPermission } from "@/lib/adminAuth";
import connectDB from "@/lib/mongodb";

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

const VALID_DIFFICULTIES = [
  "EASY",
  "MEDIUM",
  "HARD",
];

/* ============================================================
   HELPERS
   ============================================================ */

function clean(value = "") {
  return String(value).trim();
}

function normalizeCategory(value = "") {
  return clean(value).toUpperCase();
}

function normalizeType(value = "") {
  const type = clean(value).toUpperCase();

  /*
   * Support both the old frontend/parser spelling and
   * the current database spelling.
   */
  if (
    type === "FILL_IN_THE_GAP" ||
    type === "FILL IN THE GAP" ||
    type === "FILL-GAP"
  ) {
    return "FILL_GAP";
  }

  return type;
}

function normalizeDifficulty(value = "") {
  return clean(value).toUpperCase();
}

/*
 * Used for matching Word class names against database classes.
 *
 * Examples that will match:
 *
 * JSS1A
 * JSS 1A
 * J.S.S 1A
 * J.S.S. 1A
 *
 * Database can still display the official:
 *
 * J.S.S. 1A
 */
function normalizeClassName(value = "") {
  return String(value)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/* ============================================================
   SUBJECT RESOLUTION
   ============================================================ */

async function resolveSubject(subjectValue, category) {
  const subjectName = clean(subjectValue);

  if (!subjectName) {
    return null;
  }

  const subjects = await Subject.find({
    category,
    isActive: true,
  }).lean();

  const normalizedInput = subjectName
    .trim()
    .toLowerCase();

  return (
    subjects.find(
      (subject) =>
        String(subject.name)
          .trim()
          .toLowerCase() === normalizedInput
    ) || null
  );
}

/* ============================================================
   CLASS RESOLUTION
   ============================================================ */

async function resolveClasses(classNames, category) {
  if (!Array.isArray(classNames) || !classNames.length) {
    return [];
  }

  const allClasses = await ClassModel.find({
    category,
    isActive: true,
  }).lean();

  const results = [];

  for (const className of classNames) {
    const normalizedInput =
      normalizeClassName(className);

    const classItem = allClasses.find(
      (item) =>
        normalizeClassName(item.name) ===
        normalizedInput
    );

    if (classItem) {
      results.push(classItem);
    }
  }

  return results;
}

/* ============================================================
   VALIDATE QUESTION AGAINST DATABASE
   ============================================================ */

async function validateQuestionForDatabase(
  question,
  category
) {
  const errors = [];

  const subject = await resolveSubject(
    question.subject,
    category
  );

  if (!subject) {
    errors.push(
      `Subject "${question.subject}" was not found in ${category}.`
    );
  }

  const classes = await resolveClasses(
    question.classes,
    category
  );

  if (
    !Array.isArray(question.classes) ||
    classes.length !== question.classes.length
  ) {
    const foundNames = classes.map((item) =>
      normalizeClassName(item.name)
    );

    const missing = (
      Array.isArray(question.classes)
        ? question.classes
        : []
    ).filter(
      (name) =>
        !foundNames.includes(
          normalizeClassName(name)
        )
    );

    if (missing.length) {
      errors.push(
        `Class(es) not found: ${missing.join(", ")}`
      );
    }
  }

  /*
   * Make sure the selected classes are actually
   * assigned to the selected subject.
   */
  if (
    subject &&
    Array.isArray(subject.classes) &&
    subject.classes.length
  ) {
    const allowedClassIds =
      subject.classes.map((id) =>
        String(id)
      );

    const invalidClasses = classes.filter(
      (classItem) =>
        !allowedClassIds.includes(
          String(classItem._id)
        )
    );

    if (invalidClasses.length) {
      errors.push(
        `One or more classes are not assigned to subject "${subject.name}".`
      );
    }
  }

  return {
    errors,
    subject,
    classes,
  };
}

/* ============================================================
   BUILD DATABASE QUESTIONS
   ============================================================ */

async function buildDatabaseQuestions(
  parsedQuestions,
  category,
  adminId
) {
  const prepared = [];

  for (
    let index = 0;
    index < parsedQuestions.length;
    index += 1
  ) {
    const question =
      parsedQuestions[index];

    /* ========================================================
       Validate subject and classes
       ======================================================== */

    const validation =
      await validateQuestionForDatabase(
        question,
        category
      );

    if (validation.errors.length) {
      return {
        success: false,
        index,
        errors: validation.errors,
      };
    }

    /* ========================================================
       Validate question type
       ======================================================== */

    const questionType =
      normalizeType(
        question.questionType
      );

    if (
      !VALID_TYPES.includes(
        questionType
      )
    ) {
      return {
        success: false,
        index,
        errors: [
          `Invalid question type for question ${question.number}.`,
        ],
      };
    }

    /* ========================================================
       Validate difficulty
       ======================================================== */

    const difficulty =
      normalizeDifficulty(
        question.difficulty
      );

    if (
      !VALID_DIFFICULTIES.includes(
        difficulty
      )
    ) {
      return {
        success: false,
        index,
        errors: [
          `Invalid difficulty for question ${question.number}.`,
        ],
      };
    }

    /* ========================================================
       Validate category
       ======================================================== */

    if (
      !VALID_CATEGORIES.includes(
        category
      )
    ) {
      return {
        success: false,
        index,
        errors: [
          "Invalid question category.",
        ],
      };
    }

    /* ========================================================
       Prepare question for MongoDB
       ======================================================== */

    prepared.push({
      category,

      session: clean(
        question.session
      ),

      subject:
        validation.subject._id,

      classes:
        validation.classes.map(
          (item) => item._id
        ),

      level: "",

      topic: clean(
        question.topic
      ),

      questionType,

      difficulty,

      marks: Number(
        question.marks
      ),

      content:
        question.content || "",

      /*
       * Current Question model only accepts RICH_TEXT.
       */
      contentFormat: "RICH_TEXT",

      options:
        question.options || [],

      images:
        question.images || [],

      acceptedAnswers:
        question.acceptedAnswers || [],

      /*
       * Fill in the Gap does not use correctAnswer.
       * Its answers are stored in acceptedAnswers.
       */
      correctAnswer:
        questionType === "FILL_GAP"
          ? ""
          : clean(
              question.correctAnswer
            ).toUpperCase(),

      caseSensitive:
        Boolean(
          question.caseSensitive
        ),

      explanation:
        clean(
          question.explanation
        ),

      /*
       * Imported questions start as DRAFT.
       */
      status: "DRAFT",

      /*
       * This question came from Word/DOCX import.
       */
      source: "DOCX",

      createdBy: adminId,
    });
  }

  return {
    success: true,
    questions: prepared,
  };
}

/* ============================================================
   POST
   mode=preview
      -> parse and validate only

   mode=commit
      -> parse, validate and save
   ============================================================ */

export async function POST(request) {
  try {
    /* ========================================================
       1. AUTHENTICATE ADMIN
       ======================================================== */

    const authResult =
      await requireAdminPermission(
        request,
        "questions"
      );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            authResult.message,
        },
        {
          status:
            authResult.status || 401,
        }
      );
    }

    const admin =
      authResult.admin;

    /* ========================================================
       2. CONNECT DATABASE
       ======================================================== */

    await connectDB();

    /* ========================================================
       3. READ FORM DATA
       ======================================================== */

    const formData =
      await request.formData();

    const file =
      formData.get("file");

    const mode =
      clean(
        formData.get("mode") ||
          "preview"
      ).toLowerCase();

    const category =
      normalizeCategory(
        formData.get("category")
      );

    /* ========================================================
       4. VALIDATE CATEGORY
       ======================================================== */

    if (
      !VALID_CATEGORIES.includes(
        category
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A valid question category is required.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       5. VALIDATE FILE
       ======================================================== */

    if (
      !file ||
      typeof file === "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Please select a Word document.",
        },
        { status: 400 }
      );
    }

    const fileName =
      String(
        file.name || ""
      ).toLowerCase();

    if (
      !fileName.endsWith(".docx")
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Only .docx Word documents are supported.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected Word document is empty.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       6. CHECK WORD FILE SIZE
       ======================================================== */

    if (
      file.size > MAX_DOCX_SIZE
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The Word document exceeds the 500 KB limit.",

          maxSizeKB: 500,

          actualSizeKB: Number(
            (
              file.size / 1024
            ).toFixed(2)
          ),
        },
        { status: 413 }
      );
    }

    /* ========================================================
       7. CONVERT FILE TO BUFFER
       ======================================================== */

    const arrayBuffer =
      await file.arrayBuffer();

    const buffer =
      Buffer.from(arrayBuffer);

    /* ========================================================
       8. PARSE WORD DOCUMENT
       ======================================================== */

    let parsed;

    try {
      parsed =
        await parseQuestionDocx(
          buffer
        );
    } catch (error) {
      return NextResponse.json(
        {
          success: false,
          message:
            error.message ||
            "Unable to read the Word document.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       9. VALIDATE QUESTIONS AGAINST DATABASE
       ======================================================== */

    const databaseValidation =
      await buildDatabaseQuestions(
        parsed.questions,
        category,
        admin._id
      );

    /* ========================================================
       10. PREPARE INVALID QUESTION LIST
       ======================================================== */

    const invalidQuestions = [
      ...(parsed.invalidQuestions || []),
    ];

    if (
      !databaseValidation.success
    ) {
      invalidQuestions.push({
        questionNumber:
          parsed.questions[
            databaseValidation.index
          ]?.number ||
          databaseValidation.index + 1,

        errors:
          databaseValidation.errors,
      });
    }

    /* ========================================================
       11. PREVIEW
       ======================================================== */

    if (mode === "preview") {
      return NextResponse.json({
        success: true,

        mode: "preview",

        valid:
          parsed.valid &&
          databaseValidation.success,

        file: {
          name: file.name,

          size: file.size,

          sizeKB: Number(
            (
              file.size / 1024
            ).toFixed(2)
          ),
        },

        totalQuestions:
          parsed.questions.length,

        questions:
          parsed.questions,

        validation:
          parsed.validation,

        invalidQuestions,

        databaseValidation:
          databaseValidation.success
            ? []
            : [
                {
                  questionIndex:
                    databaseValidation.index,

                  errors:
                    databaseValidation.errors,
                },
              ],

        embeddedImages:
          parsed.embeddedImages,

        warnings:
          parsed.warnings,
      });
    }

    /* ========================================================
       12. VALIDATE IMPORT MODE
       ======================================================== */

    if (mode !== "commit") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid import mode. Use preview or commit.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       13. STOP IMPORT IF VALIDATION FAILED
       ======================================================== */

    if (
      !parsed.valid ||
      !databaseValidation.success
    ) {
      return NextResponse.json(
        {
          success: false,

          message:
            "The Word document contains validation errors. Correct them before importing.",

          validation:
            parsed.validation,

          invalidQuestions,

          databaseValidation:
            databaseValidation.success
              ? []
              : [
                  {
                    questionIndex:
                      databaseValidation.index,

                    errors:
                      databaseValidation.errors,
                  },
                ],
        },
        { status: 400 }
      );
    }

    /* ========================================================
       14. SAVE QUESTIONS
       ======================================================== */

    const created =
      await Question.insertMany(
        databaseValidation.questions,
        {
          ordered: true,
        }
      );

    /* ========================================================
       15. SUCCESS RESPONSE
       ======================================================== */

    return NextResponse.json(
      {
        success: true,

        mode: "commit",

        message:
          `${created.length} question(s) imported successfully.`,

        count:
          created.length,

        insertedCount:
          created.length,

        questions:
          created,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "QUESTION DOCX IMPORT ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,

        message:
          "Unable to import the Word document.",
      },
      { status: 500 }
    );
  }
}