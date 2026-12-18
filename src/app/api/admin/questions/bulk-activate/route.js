import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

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

const VALID_DIFFICULTIES = [
  "EASY",
  "MEDIUM",
  "HARD",
];

function cleanString(value) {
  if (value === undefined || value === null) {
    return "";
  }

  return String(value).trim();
}

function normalizeUpper(value) {
  return cleanString(value).toUpperCase();
}

function isValidObjectId(value) {
  return /^[a-fA-F0-9]{24}$/.test(
    String(value || "")
  );
}

/* ============================================================
   POST
   Activate matching DRAFT questions in bulk
   ============================================================ */

export async function POST(request) {
  try {
    /* ========================================================
       1. AUTHENTICATE ADMIN
       ======================================================== */

    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        {
          status: authResult.status || 401,
        }
      );
    }

    const admin = authResult.admin;

    /* ========================================================
       2. CONNECT DATABASE
       ======================================================== */

    await connectDB();

    /* ========================================================
       3. READ REQUEST
       ======================================================== */

    const body = await request.json();

    const category = normalizeUpper(body.category);
    const session = cleanString(body.session);
    const subject = cleanString(body.subject);
    const classId = cleanString(body.classId);
    const level = cleanString(body.level);
    const questionType = normalizeUpper(
      body.questionType
    );
    const difficulty = normalizeUpper(
      body.difficulty
    );
    const search = cleanString(body.search);

    /* ========================================================
       4. VALIDATE CATEGORY
       ======================================================== */

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid question category is required.",
        },
        { status: 400 }
      );
    }

    /* ========================================================
       5. BUILD FILTER
       
       IMPORTANT:
       We ALWAYS include status: DRAFT.
       
       This prevents ACTIVE or INACTIVE questions from
       accidentally being changed.
       ======================================================== */

    const filter = {
      category,
      status: "DRAFT",
    };

    if (session) {
      filter.session = session;
    }

    if (subject && isValidObjectId(subject)) {
      filter.subject = subject;
    }

    if (classId && isValidObjectId(classId)) {
      filter.classes = classId;
    }

    if (level) {
      filter.level = level;
    }

    if (
      questionType &&
      VALID_QUESTION_TYPES.includes(questionType)
    ) {
      filter.questionType = questionType;
    }

    if (
      difficulty &&
      VALID_DIFFICULTIES.includes(difficulty)
    ) {
      filter.difficulty = difficulty;
    }

    /* ========================================================
       6. SEARCH FILTER
       ======================================================== */

    if (search) {
      filter.$or = [
        {
          content: {
            $regex: search,
            $options: "i",
          },
        },
        {
          topic: {
            $regex: search,
            $options: "i",
          },
        },
        {
          session: {
            $regex: search,
            $options: "i",
          },
        },
        {
          "options.content": {
            $regex: search,
            $options: "i",
          },
        },
        {
          explanation: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    /* ========================================================
       7. FIND MATCHING DRAFT QUESTIONS
       ======================================================== */

    const draftQuestions = await Question.find(filter)
      .select("_id")
      .lean();

    if (!draftQuestions.length) {
      return NextResponse.json(
        {
          success: true,
          activatedCount: 0,
          message:
            "No draft questions matched the current filters.",
        },
        { status: 200 }
      );
    }

    const questionIds = draftQuestions.map(
      (question) => question._id
    );

    /* ========================================================
       8. ACTIVATE QUESTIONS
       ======================================================== */

    const result = await Question.updateMany(
      {
        _id: {
          $in: questionIds,
        },
        status: "DRAFT",
      },
      {
        $set: {
          status: "ACTIVE",
          updatedBy: admin._id,
        },
      }
    );

    const activatedCount = result.modifiedCount || 0;

    /* ========================================================
       9. SUCCESS
       ======================================================== */

    return NextResponse.json(
      {
        success: true,

        message:
          activatedCount === 1
            ? "1 question activated successfully."
            : `${activatedCount} questions activated successfully.`,

        activatedCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "BULK ACTIVATE QUESTIONS ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to activate draft questions at the moment.",
      },
      { status: 500 }
    );
  }
}