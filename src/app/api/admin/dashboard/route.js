
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import Examination from "@/models/Examination";
import Question from "@/models/Question";
import "@/models/Subject";
import "@/models/Class";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    await connectDB();

    // 1. Validate authorization header.
    const authHeader = request.headers.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required. Please log in again.",
        },
        { status: 401 }
      );
    }

    const token = authHeader.split(" ")[1];

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing from environment variables.");

      return NextResponse.json(
        {
          success: false,
          message: "Server authentication configuration error.",
        },
        { status: 500 }
      );
    }

    // 2. Verify the admin token.
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Your session has expired. Please log in again.",
        },
        { status: 401 }
      );
    }

    if (!decoded.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid authentication token.",
        },
        { status: 401 }
      );
    }

    // 3. Confirm that the administrator exists and is active.
    const admin = await Admin.findById(decoded.id).select("-password");

    if (!admin || !admin.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Admin account not found or deactivated.",
        },
        { status: 401 }
      );
    }

    const now = new Date();

    // 4. Fetch statistics, upcoming examinations, and recent completions.
    const [
      totalStudents,
      totalTeachers,
      activeExaminations,
      questionBank,
      examinations,
      completedExaminations,
    ] = await Promise.all([
      Student.countDocuments({}),

      Teacher.countDocuments({}),

      Examination.countDocuments({
        status: { $in: ["PUBLISHED", "IN_PROGRESS"] },
        availabilityStart: { $lte: now },
        availabilityEnd: { $gte: now },
      }),

      Question.countDocuments({
        status: "ACTIVE",
      }),

      // Upcoming and currently available examinations.
      Examination.find({
        status: { $in: ["PUBLISHED", "IN_PROGRESS"] },
        availabilityEnd: { $gte: now },
      })
        .populate("subject", "name")
        .populate("classes", "name className level")
        .sort({ availabilityStart: 1 })
        .limit(5)
        .lean(),

      // The three most recently completed examinations.
      Examination.find({
        status: "COMPLETED",
      })
        .populate("subject", "name")
        .populate("classes", "name className level")
        .sort({ closedAt: -1, updatedAt: -1 })
        .limit(3)
        .lean(),
    ]);

    // 5. Format upcoming examination records.
    const upcomingExaminations = examinations.map((exam) => {
      const classes = Array.isArray(exam.classes) ? exam.classes : [];

      const classNames = classes
        .map((item) => {
          if (typeof item === "string") return item;

          return item?.name || item?.className || item?.level || "";
        })
        .filter(Boolean);

      const subjectName =
        exam.subject && typeof exam.subject === "object"
          ? exam.subject.name
          : null;

      return {
        _id: exam._id.toString(),
        title: exam.title,
        name: exam.title,

        subject:
          subjectName ||
          (exam.category === "COMMON_ENTRANCE"
            ? "Common Entrance"
            : "Subject not specified"),

        className: classNames.length
          ? classNames.join(", ")
          : "All applicable classes",

        startDate: exam.examDate || exam.availabilityStart,

        // These are the actual schedule values saved in MongoDB.
        availabilityStart: exam.availabilityStart,
        availabilityEnd: exam.availabilityEnd,
        timeZone: exam.timeZone || "Africa/Lagos",

        durationMinutes: exam.durationMinutes,
        status: exam.status,
        category: exam.category,
      };
    });

    // 6. Format the three most recently completed examinations.
    const recentActivities = completedExaminations.map((exam) => {
      const classes = Array.isArray(exam.classes) ? exam.classes : [];

      const classNames = classes
        .map((item) => {
          if (typeof item === "string") return item;

          return item?.name || item?.className || item?.level || "";
        })
        .filter(Boolean);

      const subjectName =
        exam.subject && typeof exam.subject === "object"
          ? exam.subject.name
          : null;

      return {
        _id: exam._id.toString(),
        title: exam.title,
        subject:
          subjectName ||
          (exam.category === "COMMON_ENTRANCE"
            ? "Common Entrance"
            : "Subject not specified"),

        className: classNames.length
          ? classNames.join(", ")
          : "All applicable classes",

        category: exam.category,
        status: exam.status,
        completedAt: exam.availabilityEnd,
      };
    });

    // 7. Return the dashboard data.
    return NextResponse.json(
      {
        success: true,

        admin: {
          id: admin._id.toString(),
          fullName: admin.fullName,
          email: admin.email,
          role: admin.role,
        },

        statistics: {
          totalStudents,
          totalTeachers,
          activeExaminations,
          questionBank,
        },

        upcomingExaminations,
        recentActivities,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin dashboard API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load dashboard data.",
      },
      { status: 500 }
    );
  }
}
