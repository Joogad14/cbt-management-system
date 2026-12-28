import { NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";

import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";
import Student from "@/models/Student";
import Subject from "@/models/Subject";
import ClassModel from "@/models/Class";

import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"];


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

function errorResponse(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

async function authorize(request) {
  const result = await requireAdminPermission(
    request,
    "results"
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


export async function GET(request) {
  try {
    const auth = await authorize(request);

    if (auth.response) {
      return auth.response;
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const category = normalizeCategory(
      searchParams.get("category")
    );

    const session = cleanString(
      searchParams.get("session")
    );

    const term = cleanString(
      searchParams.get("term")
    );


const classId = cleanString(
  searchParams.get("classId")
);

const subjectId = cleanString(
  searchParams.get("subjectId")
);

const search = cleanString(
  searchParams.get("search")
);


    if (!VALID_CATEGORIES.includes(category)) {
      return errorResponse("Invalid examination category.");
    }


const mode = cleanString(searchParams.get("mode"));

if (mode === "filters") {
  const optionFilter = { category };

  if (session) {
    optionFilter.examinationSession = session;
  }

  const [
    sessions,
    terms,
    classes,
    subjects,
  ] = await Promise.all([
    Examination.distinct("examinationSession", { category }),

    category === "SCHOOL_STUDENTS"
      ? Examination.distinct(
          "examinationTerm",
          optionFilter
        )
      : Promise.resolve([]),

    ClassModel.find({
      category,
      isActive: true,
    })
      .select("_id name code")
      .sort({ name: 1 })
      .lean(),

    Subject.find({
      category,
      isActive: true,
    })
      .select("_id name code classes")
      .sort({ name: 1 })
      .lean(),
  ]);

  const termOrder = [
    "FIRST_TERM",
    "SECOND_TERM",
    "THIRD_TERM",
    "SUMMER_TERM",
  ];

  sessions.sort((a, b) => b.localeCompare(a));

  terms.sort(
    (a, b) => termOrder.indexOf(a) - termOrder.indexOf(b)
  );

  return NextResponse.json({
    success: true,
    filters: {
      sessions,
      terms,
      classes,
      subjects,
    },
  });
}

    if (!session) {
      return errorResponse("Examination session is required.");
    }

    if (category === "SCHOOL_STUDENTS" && !term) {
      return errorResponse(
        "Examination term is required for School Students."
      );
    }

    // Find examinations matching the selected filters.
    const examinationFilter = {
      category,
      examinationSession: session,
    };

    if (category === "SCHOOL_STUDENTS") {
      examinationFilter.examinationTerm = term;
    }

    // Separate filter for class and subject statistics.
// It deliberately excludes the selected subject filter.
const statisticsExaminationFilter = {
  category,
  examinationSession: session,
};

if (category === "SCHOOL_STUDENTS") {
  statisticsExaminationFilter.examinationTerm = term;
}



if (classId && !validObjectId(classId)) {
  return errorResponse("Invalid class selected.");
}

if (subjectId && !validObjectId(subjectId)) {
  return errorResponse("Invalid subject selected.");
}

if (category === "SCHOOL_STUDENTS") {
  if (classId) {
    examinationFilter.classes = classId;
  }

  if (subjectId) {
    examinationFilter.subject = subjectId;
  }
} else {
  if (classId && subjectId) {
    examinationFilter.subjectSections = {
      $elemMatch: {
        subject: subjectId,
        classes: classId,
      },
    };
  } else if (classId) {
    examinationFilter["subjectSections.classes"] = classId;
  } else if (subjectId) {
    examinationFilter["subjectSections.subject"] = subjectId;
  }
}

   let examinations = await Examination.find(
  examinationFilter
)
  .select("_id")
  .lean();

let examinationIds = examinations.map(
  (exam) => exam._id
);

// Include retake examinations linked to the selected originals.
if (category === "SCHOOL_STUDENTS" && examinationIds.length > 0) {
  const retakeExaminations = await Examination.find({
    category: "SCHOOL_STUDENTS",
    isRetakeExamination: true,
    originalExamination: { $in: examinationIds },
  })
    .select("_id")
    .lean();

  examinationIds = [
    ...new Set([
      ...examinationIds.map(String),
      ...retakeExaminations.map((exam) => String(exam._id)),
    ]),
  ];
}

const statisticsExaminations =
  category === "SCHOOL_STUDENTS"
    ? await Examination.find(statisticsExaminationFilter)
        .select("_id")
        .lean()
    : [];

const statisticsExaminationIds = statisticsExaminations.map(
  (exam) => exam._id
);

if (!examinationIds.length) {
  return NextResponse.json({
    success: true,
    results: [],
    total: 0,
  });
}

// Retrieve all students in the selected category.
const studentFilter = {
  studentType:
    category === "SCHOOL_STUDENTS"
      ? "SCHOOL_STUDENT"
      : "COMMON_ENTRANCE",
};

// Restrict students to the selected class.
if (classId) {
  studentFilter.currentClass = classId;
}

const allMatchingStudents = await Student.find(studentFilter)
  .select("_id")
  .lean();

if (!allMatchingStudents.length) {
  return NextResponse.json({
    success: true,
    results: [],
    total: 0,
  });
}

// Keep the complete student list for class statistics.
const allStudentIds = allMatchingStudents.map(
  (student) => student._id
);

// Apply search only to the displayed results.
const displayStudentFilter = { ...studentFilter };

if (search) {
  const escapedSearch = search.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );

  displayStudentFilter.$or = [
    { fullName: { $regex: escapedSearch, $options: "i" } },
    { studentId: { $regex: escapedSearch, $options: "i" } },
  ];
}

const matchingStudents = await Student.find(displayStudentFilter)
  .select("_id")
  .lean();

const studentIds = matchingStudents.map(
  (student) => student._id
);

if (!studentIds.length) {
  return NextResponse.json({
    success: true,
    results: [],
    total: 0,
  });
}
    // Retrieve submitted attempts and their student/examination details.
   const attempts = await ExaminationAttempt.find(
  {
    examination: { $in: examinationIds },
    student: { $in: allStudentIds },
    status: "SUBMITTED",
  }
)
     
.populate({
  path: "student",
  select:
    "studentId fullName email phone gender studentType currentClass",
  populate: {
    path: "currentClass",
    select: "name code",
  },
})
.populate({
  path: "examination",
  select:
  "category title examinationSession examinationTerm assessmentType assessmentNumber subject classes subjectSections totalPossibleMarks examDate originalExamination",
  populate: [
    {
      path: "subject",
      select: "name code",
    },
    {
      path: "classes",
      select: "name code",
    },
    {
      path: "subjectSections.subject",
      select: "name code",
    },
    {
      path: "subjectSections.classes",
      select: "name code",
    },
  ],
})

      .sort({
        submittedAt: -1,
        _id: -1,
      })
           .lean();

           // Retrieve attempts across all subjects for accurate statistics.
const statisticsAttempts =
  category === "SCHOOL_STUDENTS" &&
  statisticsExaminationIds.length > 0
    ? await ExaminationAttempt.find({
        examination: { $in: statisticsExaminationIds },
        student: { $in: allStudentIds },
        status: "SUBMITTED",
      })
        .populate({
          path: "student",
          select: "studentId fullName currentClass",
          populate: {
            path: "currentClass",
            select: "name code",
          },
        })
        .populate({
        path: "examination",
        select: "subject originalExamination",
        populate: {
          path: "subject",
          select: "name code",
        },
      })
        .sort({
          submittedAt: -1,
          _id: -1,
        })
        .lean()
    : [];

// Keep only searched students for the results displayed on the page.
const displayStudentIds = new Set(
  studentIds.map((id) => String(id))
);

const displayAttempts = attempts.filter((attempt) =>
  displayStudentIds.has(String(attempt.student?._id))
);

// Group displayed submitted attempts by examination and student.
const groupedAttempts = new Map();

for (const attempt of displayAttempts) {
  if (!attempt.examination || !attempt.student) {
    continue;
  }

  const originalExaminationId =
  category === "SCHOOL_STUDENTS" &&
  attempt.examination.originalExamination
    ? String(attempt.examination.originalExamination)
    : String(attempt.examination._id);

const key =
  category === "COMMON_ENTRANCE"
    ? String(attempt.student._id)
    : `${originalExaminationId}_${attempt.student._id}`;

  if (!groupedAttempts.has(key)) {
    groupedAttempts.set(key, []);
  }

  groupedAttempts.get(key).push(attempt);
}

// The latest attempt is the official result.
// Preserve all previous attempts for historical review.
const results = Array.from(groupedAttempts.values()).map(
  (studentAttempts) => ({
    ...studentAttempts[0],

    attemptHistory: studentAttempts.map((attempt) => ({
      _id: attempt._id,
      attemptNumber: attempt.attemptNumber,
      status: attempt.status,
      score: attempt.score,
      totalPossibleMarks: attempt.totalPossibleMarks,
      percentage: attempt.percentage,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      reviewSnapshot: attempt.reviewSnapshot || [],
    })),
  })
);

// Calculate class and subject averages using all students,
// independently of the search filter.
let classStatistics = [];

if (category === "SCHOOL_STUDENTS") {
  const officialAttempts = new Map();

  // Keep only the latest submitted attempt per student/examination.
  for (const attempt of statisticsAttempts) {
    if (!attempt.examination || !attempt.student) continue;

    const originalExaminationId =
  category === "SCHOOL_STUDENTS" &&
  attempt.examination.originalExamination
    ? String(attempt.examination.originalExamination)
    : String(attempt.examination._id);

const key = `${originalExaminationId}_${attempt.student._id}`;

    if (!officialAttempts.has(key)) {
      officialAttempts.set(key, attempt);
    }
  }

  const classTotals = new Map();
  const subjectTotals = new Map();

  for (const attempt of officialAttempts.values()) {
    const student = attempt.student;
    const examination = attempt.examination;

    const currentClass = student.currentClass;
    const subject = examination.subject;

    if (!currentClass?._id || !subject?._id) continue;

    const score = Number(attempt.score) || 0;
    const totalMarks = Number(attempt.totalPossibleMarks) || 0;

    if (totalMarks <= 0) continue;

    const percentage =
      Number.isFinite(Number(attempt.percentage))
        ? Number(attempt.percentage)
        : (score / totalMarks) * 100;

    const classKey = String(currentClass._id);
    const subjectKey = String(subject._id);
    const studentKey = String(student._id);

    // Class totals.
    if (!classTotals.has(classKey)) {
      classTotals.set(classKey, {
        classId: classKey,
        className: currentClass.name,
        students: new Map(),
      });
    }

    const classData = classTotals.get(classKey);

    if (!classData.students.has(studentKey)) {
      classData.students.set(studentKey, []);
    }

    classData.students.get(studentKey).push(percentage);

    // Subject totals.
    const subjectGroupKey = `${classKey}_${subjectKey}`;

    if (!subjectTotals.has(subjectGroupKey)) {
      subjectTotals.set(subjectGroupKey, {
        subjectId: subjectKey,
        subjectName: subject.name,
        classId: classKey,
        students: new Map(),
      });
    }

    const subjectData = subjectTotals.get(subjectGroupKey);

    if (!subjectData.students.has(studentKey)) {
      subjectData.students.set(studentKey, []);
    }

    subjectData.students.get(studentKey).push(percentage);
  }

  classStatistics = Array.from(classTotals.values()).map(
    (classData) => {
      const studentAverages = Array.from(
        classData.students.values()
      ).map(
        (scores) =>
          scores.reduce((sum, value) => sum + value, 0) /
          scores.length
      );

      const subjectAverages = Array.from(
        subjectTotals.values()
      )
        .filter(
          (subject) => subject.classId === classData.classId
        )
        .map((subject) => {
          const averages = Array.from(
            subject.students.values()
          ).map(
            (scores) =>
              scores.reduce((sum, value) => sum + value, 0) /
              scores.length
          );

          return {
            subjectId: subject.subjectId,
            subjectName: subject.subjectName,
            average:
              averages.length > 0
                ? averages.reduce((sum, value) => sum + value, 0) /
                  averages.length
                : 0,
            studentCount: averages.length,
          };
        });

      return {
        classId: classData.classId,
        className: classData.className,
        classAverage:
          studentAverages.length > 0
            ? studentAverages.reduce((sum, value) => sum + value, 0) /
              studentAverages.length
            : 0,
        studentCount: studentAverages.length,
        subjectAverages,
      };
    }
  );
}

    return NextResponse.json({
  success: true,
  results,
  total: results.length,
  classStatistics,
});
  } catch (error) {
    console.error("Admin results GET error:", error);

    return errorResponse(
      "Unable to retrieve examination results.",
      500
    );
  }
}


