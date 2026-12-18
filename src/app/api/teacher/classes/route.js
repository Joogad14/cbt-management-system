
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";
import "@/models/Class";
import "@/models/Subject";

export async function GET(request) {
  try {
    await connectDB();

    const authHeader = request.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : null;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return NextResponse.json(
        { success: false, message: "Your session has expired. Please log in again." },
        { status: 401 }
      );
    }

    const teacher = await Teacher.findById(decoded.id).select(
      "_id fullName email isActive"
    );

    if (!teacher) {
      return NextResponse.json(
        { success: false, message: "Teacher account not found." },
        { status: 404 }
      );
    }

    if (!teacher.isActive) {
      return NextResponse.json(
        { success: false, message: "Your teacher account is inactive. Please contact the school administrator." },
        { status: 403 }
      );
    }

    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      isActive: true,
    })
      .populate("class", "name code category description")
      .populate("subject", "name code")
      .sort({ createdAt: -1 })
      .lean();

    // Show each class only once, even if the teacher teaches
    // multiple subjects in that class.
    const classMap = new Map();

    for (const assignment of assignments) {
      const assignedClass = assignment.class;

      if (!assignedClass?._id) continue;

      const classId = assignedClass._id.toString();

      if (!classMap.has(classId)) {
        classMap.set(classId, {
          _id: classId,
          name: assignedClass.name,
          code: assignedClass.code,
          category: assignedClass.category,
          description: assignedClass.description || "",
          subjects: [],
        });
      }

      const classEntry = classMap.get(classId);
      const assignedSubject = assignment.subject;

      if (
        assignedSubject?._id &&
        !classEntry.subjects.some(
          (subject) => subject._id === assignedSubject._id.toString()
        )
      ) {
        classEntry.subjects.push({
          _id: assignedSubject._id.toString(),
          name: assignedSubject.name,
          code: assignedSubject.code,
        });
      }
    }

    const classes = Array.from(classMap.values()).sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );

    return NextResponse.json({
      success: true,
      message: "Assigned classes fetched successfully.",
      teacher: {
        id: teacher._id.toString(),
        fullName: teacher.fullName,
        email: teacher.email,
      },
      classes,
      totalClasses: classes.length,
    });
  } catch (error) {
    console.error("Teacher classes API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch your assigned classes. Please try again.",
      },
      { status: 500 }
    );
  }
}
