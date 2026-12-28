
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";
import ClassModel from "@/models/Class";
import Subject from "@/models/Subject";
import TeacherAssignment from "@/models/TeacherAssignment";
import Question from "@/models/Question";
import Examination from "@/models/Examination";
import ExaminationAttempt from "@/models/ExaminationAttempt";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";

const NIGERIA_TIME_ZONE = "Africa/Lagos";

function getClassLevel(classItem) {
  const values = [classItem?.name, classItem?.code].filter(Boolean);

  for (const value of values) {
    const normalized = value.toUpperCase().replace(/[\s_-]+/g, "");

    // Examples: JSS1ABC -> JSS1, SSS2A -> SSS2,
    // PRIMARY3A -> PRIMARY3, BASIC4A -> BASIC4.
    const match = normalized.match(
      /^(PRIMARY|JUNIORSECONDARY|SENIORSECONDARY|JSS|SSS|BASIC|PRY|JS|SS)([1-6])/
    );

    if (match) {
      const prefix = match[1];
      const number = match[2];

      if (prefix === "JUNIORSECONDARY") return `JSS${number}`;
      if (prefix === "SENIORSECONDARY") return `SSS${number}`;
      if (prefix === "PRY") return `PRIMARY${number}`;
      if (prefix === "JS") return `JSS${number}`;
      if (prefix === "SS") return `SSS${number}`;

      return `${prefix}${number}`;
    }
  }

  return null;
}

function formatUpcomingExamination(exam) {
  const classes = Array.isArray(exam.classes) ? exam.classes : [];

  const classNames = classes
    .map((classItem) =>
      classItem?.name ||
      classItem?.className ||
      classItem?.level ||
      classItem?.code
    )
    .filter(Boolean);

  const uniqueClassNames = [...new Set(classNames)];

  return {
    _id: exam._id,
    title: exam.title || "Untitled examination",
    subject:
      exam.subject?.name ||
      (exam.category === "COMMON_ENTRANCE"
        ? "Common Entrance"
        : "Subject not specified"),
    subjectName:
      exam.subject?.name ||
      (exam.category === "COMMON_ENTRANCE"
        ? "Common Entrance"
        : "Subject not specified"),
    className:
      uniqueClassNames.length > 0
        ? uniqueClassNames.join(", ")
        : "All applicable classes",
    startDate: exam.examDate || exam.availabilityStart,
    availabilityStart: exam.availabilityStart,
    availabilityEnd: exam.availabilityEnd,
    timeZone: exam.timeZone || NIGERIA_TIME_ZONE,
    durationMinutes: exam.durationMinutes || 0,
    status: exam.status,
    category: exam.category,
  };
}

export async function GET(request) {
  try {
    // 1. Get authentication token
    const authHeader = request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required.",
        },
        { status: 401 }
      );
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication token is missing.",
        },
        { status: 401 }
      );
    }

    // 2. Verify JWT
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired authentication token.",
        },
        { status: 401 }
      );
    }

    if (!decoded?.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid authentication token.",
        },
        { status: 401 }
      );
    }

    // 3. Connect to MongoDB
    await connectDB();

    // 4. Find logged-in teacher
    const teacher = await Teacher.findById(decoded.id).select(
      "_id teacherId fullName email phone isActive isActivated createdAt"
    );

    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher account not found.",
        },
        { status: 404 }
      );
    }

    // 5. Check teacher account status
    if (!teacher.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Your teacher account is inactive.",
        },
        { status: 403 }
      );
    }

    // 6. Get active teacher assignments
    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      isActive: true,
    })
      .populate("class", "name code category")
      .populate("subject", "name code category")
      .sort({ createdAt: -1 })
      .lean();

      // Categories the teacher is actively assigned to.
const assignedCategories = [
  ...new Set(
    assignments
      .map((assignment) => assignment.category)
      .filter((category) =>
        ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(category)
      )
  ),
];

    // 7. Collect unique classes, subjects, and class levels
    const classIds = new Set();
    const subjectIds = new Set();
    const classLevels = new Set();

    assignments.forEach((assignment) => {
      if (assignment.class?._id) {
        classIds.add(assignment.class._id.toString());

        const level = getClassLevel(assignment.class);

        if (level) {
          classLevels.add(level);
        }
      }

      if (assignment.subject?._id) {
        subjectIds.add(assignment.subject._id.toString());
      }
    });

    const assignedClassIds = [...classIds];
    const assignedSubjectIds = [...subjectIds];
    const assignedLevels = [...classLevels];

    // Count submitted results available to this teacher.
let resultsCount = 0;

if (assignments.length > 0) {
  const activeAssignments = assignments.filter(
    (assignment) =>
      assignment.class?._id &&
      assignment.subject?._id &&
      ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(
        assignment.category
      )
  );

  if (activeAssignments.length > 0) {
    const submittedAttempts = await ExaminationAttempt.find({
      status: "SUBMITTED",
    })
      .populate({
        path: "student",
        select: "_id studentType currentClass status",
      })
      .populate({
        path: "examination",
        select: "_id category subject subjectSections classes",
      })
      .lean();

    const availableResultKeys = new Set();

    for (const attempt of submittedAttempts) {
      const student = attempt.student;
      const examination = attempt.examination;

      if (
        !student ||
        !examination ||
        student.status !== "ACTIVE"
      ) {
        continue;
      }

      for (const assignment of activeAssignments) {
        const classId = assignment.class._id.toString();
        const subjectId = assignment.subject._id.toString();

        if (
          student.currentClass?.toString() !== classId
        ) {
          continue;
        }

        if (
          assignment.category === "SCHOOL_STUDENTS" &&
          (
            student.studentType !== "SCHOOL_STUDENTS" ||
            examination.category !== "SCHOOL_STUDENTS"
          )
        ) {
          continue;
        }

        if (
          assignment.category === "COMMON_ENTRANCE" &&
          (
            student.studentType !== "COMMON_ENTRANCE" ||
            examination.category !== "COMMON_ENTRANCE"
          )
        ) {
          continue;
        }

        let matchesSubject = false;

        if (examination.category === "COMMON_ENTRANCE") {
          matchesSubject = (examination.subjectSections || []).some(
            (section) =>
              section.subject?.toString() === subjectId &&
              (section.classes || []).some(
                (classItem) =>
                  classItem?.toString() === classId
              )
          );
        } else {
          matchesSubject =
            examination.subject?.toString() === subjectId &&
            (examination.classes || []).some(
              (classItem) =>
                classItem?.toString() === classId
            );
        }

        if (!matchesSubject) {
          continue;
        }

        availableResultKeys.add(
          [
            student._id.toString(),
            examination._id.toString(),
            classId,
            subjectId,
          ].join(":")
        );
      }
    }

    resultsCount = availableResultKeys.size;
  }
}

    // 8. Format assignments for the dashboard
    const formattedAssignments = assignments.map((assignment) => ({
      _id: assignment._id,
      category: assignment.category,

      class: assignment.class
        ? {
            _id: assignment.class._id,
            name: assignment.class.name,
            code: assignment.class.code,
            category: assignment.class.category,
          }
        : null,

      subject: assignment.subject
        ? {
            _id: assignment.subject._id,
            name: assignment.subject.name,
            code: assignment.subject.code,
            category: assignment.subject.category,
          }
        : null,

      isActive: assignment.isActive,
      createdAt: assignment.createdAt,
    }));

    // 9. Count relevant active questions across both categories.
    // Questions can match an assigned class directly or its broader level.
    let questionFilter = null;

    if (assignedSubjectIds.length > 0) {
      const matchingQuestionScopes = [];

      if (assignedClassIds.length > 0) {
        matchingQuestionScopes.push({
          classes: { $in: assignedClassIds },
        });
      }

      if (assignedLevels.length > 0) {
        matchingQuestionScopes.push({
          level: { $in: assignedLevels },
        });
      }

      if (matchingQuestionScopes.length > 0) {
        questionFilter = {
          status: "ACTIVE",
          subject: { $in: assignedSubjectIds },
          $or: matchingQuestionScopes,
        };
      }
    }

    const questionCategoryCounts = {
      schoolStudents: 0,
      commonEntrance: 0,
    };

    let totalQuestions = 0;

    if (questionFilter) {
      const [schoolStudentsCount, commonEntranceCount] =
        await Promise.all([
          Question.countDocuments({
            ...questionFilter,
            category: "SCHOOL_STUDENTS",
          }),
          Question.countDocuments({
            ...questionFilter,
            category: "COMMON_ENTRANCE",
          }),
        ]);

      questionCategoryCounts.schoolStudents = schoolStudentsCount;
      questionCategoryCounts.commonEntrance = commonEntranceCount;

      totalQuestions = schoolStudentsCount + commonEntranceCount;
    }

    // 10. Fetch school-wide upcoming examinations.
    // This intentionally does not restrict exams to the logged-in teacher.
    const now = new Date();

    const upcomingExamRecords = await Examination.find({
      status: { $in: ["PUBLISHED", "IN_PROGRESS"] },
      availabilityEnd: { $gte: now },
    })
      .populate("subject", "name")
      .populate("classes", "name className level code")
      .sort({ availabilityStart: 1 })
      .limit(5)
      .lean();

    const upcomingExaminations =
      upcomingExamRecords.map(formatUpcomingExamination);

    // 11. Create recent activities from assignment records
    const recentActivities = assignments.slice(0, 5).map((assignment) => ({
      id: assignment._id,
      type: "assignment",
      title: "Teaching assignment",
      description: `${
        assignment.subject?.name || "Subject"
      } assigned to ${
        assignment.class?.name || "class"
      }.`,
      date: assignment.createdAt,
      createdAt: assignment.createdAt,
    }));

    // 12. Return dashboard data
    return NextResponse.json(
      {
        success: true,

        teacher: {
          id: teacher._id,
          teacherId: teacher.teacherId,
          fullName: teacher.fullName,
          email: teacher.email,
          phone: teacher.phone,
          isActive: teacher.isActive,
          isActivated: teacher.isActivated,
        },

        dashboard: {
          stats: {
          classes: classIds.size,
          subjects: subjectIds.size,
          questions: totalQuestions,
          results: resultsCount,
        },

          questionStats: {
            total: totalQuestions,
            schoolStudents: questionCategoryCounts.schoolStudents,
            commonEntrance: questionCategoryCounts.commonEntrance,
          },

         assignments: formattedAssignments,
        assignedCategories,

        upcomingExaminations,
          recentActivities,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Teacher dashboard error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load teacher dashboard.",
      },
      { status: 500 }
    );
  }
}
