
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

const VALID_QUESTION_TYPES = [
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_GAP",
  "SHORT_ANSWER",
  "ESSAY",
  "MATCHING",
  "MULTIPLE_RESPONSE",
];

const VALID_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];

function cleanString(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

function normalizeUpper(value) {
  return cleanString(value).toUpperCase();
}

function isValidObjectId(value) {
  return /^[a-fA-F0-9]{24}$/.test(String(value || ""));
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeQuestionType(value) {
  const type = normalizeUpper(value);

  // Frontend label -> database enum value.
  if (type === "FILL_IN_THE_GAP") return "FILL_GAP";

  return type;
}

function getToken(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice(7).trim() || null;
}

async function authenticateTeacher(request) {
  const token = getToken(request);

  if (!token) {
    return {
      success: false,
      status: 401,
      message: "Authentication required. Please log in again.",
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
      message: "Your session is invalid or has expired.",
    };
  }

  if (!decoded?.id || !isValidObjectId(decoded.id)) {
    return {
      success: false,
      status: 401,
      message: "Invalid teacher authentication token.",
    };
  }

  const teacher = await Teacher.findById(decoded.id);

  if (!teacher || teacher.isActive !== true) {
    return {
      success: false,
      status: 403,
      message: "Your teacher account is inactive or unavailable.",
    };
  }

  return { success: true, teacher };
}

/**
 * Builds scopes from the teacher's active assignments.
 *
 * A question must belong to an assigned subject and category.
 * Every class attached to that question must also be assigned
 * to this teacher for that subject and category.
 */
function buildAssignmentScopes(assignments) {
  const grouped = new Map();

  for (const assignment of assignments) {
    const category = assignment.category;
    const subjectId = String(assignment.subject?._id || assignment.subject);
    const classId = String(assignment.class?._id || assignment.class);

    if (!category || !subjectId || !classId) continue;

    const key = `${category}:${subjectId}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        category,
        subject: subjectId,
        classIds: new Set(),
      });
    }

    grouped.get(key).classIds.add(classId);
  }

  return [...grouped.values()].map((scope) => {
    const classIds = [...scope.classIds];

    return {
      category: scope.category,
      subject: scope.subject,
      $and: [
        // The question must contain at least one assigned class.
        { classes: { $in: classIds } },

        // It must not contain any class outside the assignment.
        {
          classes: {
            $not: {
              $elemMatch: {
                $nin: classIds,
              },
            },
          },
        },
      ],
    };
  });
}

export async function POST(request) {
  try {
    await connectDB();

    // 1. Authenticate the teacher.
    const authResult = await authenticateTeacher(request);

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        { status: authResult.status }
      );
    }

    const teacher = authResult.teacher;

    // 2. Read and validate the request.
    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    const category = normalizeUpper(body.category);
    const session = cleanString(body.session);
    const subject = cleanString(body.subject);
    const classId = cleanString(body.classId);
    const level = cleanString(body.level);
    const questionType = normalizeQuestionType(body.questionType);
    const difficulty = normalizeUpper(body.difficulty);
    const search = cleanString(body.search);

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid question category is required.",
        },
        { status: 400 }
      );
    }

    if (subject && !isValidObjectId(subject)) {
      return NextResponse.json(
        { success: false, message: "Invalid subject selected." },
        { status: 400 }
      );
    }

    if (classId && !isValidObjectId(classId)) {
      return NextResponse.json(
        { success: false, message: "Invalid class selected." },
        { status: 400 }
      );
    }

    if (
      questionType &&
      !VALID_QUESTION_TYPES.includes(questionType)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid question type selected." },
        { status: 400 }
      );
    }

    if (
      difficulty &&
      !VALID_DIFFICULTIES.includes(difficulty)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid difficulty selected." },
        { status: 400 }
      );
    }

    // 3. Retrieve only this teacher's active assignments.
    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      category,
      isActive: true,
    })
      .select("subject class category")
      .lean();

    if (!assignments.length) {
      return NextResponse.json(
        {
          success: true,
          activatedCount: 0,
          message:
            "You have no active assignments for this examination category.",
        },
        { status: 200 }
      );
    }

    const assignmentScopes = buildAssignmentScopes(assignments);

    if (!assignmentScopes.length) {
      return NextResponse.json(
        {
          success: true,
          activatedCount: 0,
          message: "No valid active assignments were found.",
        },
        { status: 200 }
      );
    }

    // 4. Restrict the query to questions within assignment scope.
    const filter = {
      status: "DRAFT",
      $and: [
        { $or: assignmentScopes },
      ],
    };

    if (subject) {
      filter.$and.push({ subject });
    }

    if (classId) {
      filter.$and.push({ classes: classId });
    }

    if (session) {
      filter.$and.push({ session });
    }

    if (level) {
      filter.$and.push({ level });
    }

    if (questionType) {
      filter.$and.push({ questionType });
    }

    if (difficulty) {
      filter.$and.push({ difficulty });
    }

    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");

      filter.$and.push({
        $or: [
          { content: searchRegex },
          { topic: searchRegex },
          { session: searchRegex },
          { "options.content": searchRegex },
          { explanation: searchRegex },
        ],
      });
    }

    // 5. Find matching draft questions.
    const draftQuestions = await Question.find(filter)
      .select("_id")
      .lean();

    if (!draftQuestions.length) {
      return NextResponse.json(
        {
          success: true,
          activatedCount: 0,
          message: "No draft questions matched the current filters.",
        },
        { status: 200 }
      );
    }

    const questionIds = draftQuestions.map((question) => question._id);

    // 6. Activate only those still in DRAFT status.
    const result = await Question.updateMany(
      {
        _id: { $in: questionIds },
        status: "DRAFT",
      },
      {
        $set: {
          status: "ACTIVE",
          updatedBy: teacher._id,
        },
      }
    );

    const activatedCount = result.modifiedCount ?? 0;

    return NextResponse.json(
      {
        success: true,
        activatedCount,
        message:
          activatedCount === 1
            ? "1 question activated successfully."
            : `${activatedCount} questions activated successfully.`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("TEACHER BULK ACTIVATE QUESTIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to activate draft questions at the moment.",
      },
      { status: 500 }
    );
  }
}
