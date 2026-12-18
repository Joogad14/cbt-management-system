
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
        {
          success: false,
          message:
            "Your teacher account is inactive. Please contact the school administrator.",
        },
        { status: 403 }
      );
    }

    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      isActive: true,
    })
      .populate("subject", "name code")
      .populate("class", "name code category")
      .sort({ createdAt: -1 })
      .lean();

    // Group assignments by subject so that a subject assigned
    // across multiple classes appears only once.
    const subjectMap = new Map();

    for (const assignment of assignments) {
      const assignedSubject = assignment.subject;
      const assignedClass = assignment.class;

      if (!assignedSubject?._id) continue;

      const subjectId = assignedSubject._id.toString();

      if (!subjectMap.has(subjectId)) {
        subjectMap.set(subjectId, {
          _id: subjectId,
          name: assignedSubject.name,
          code: assignedSubject.code || "",
          classes: [],
          categories: [],
        });
      }

      const subjectEntry = subjectMap.get(subjectId);

      if (assignedClass?._id) {
        const classId = assignedClass._id.toString();

        if (!subjectEntry.classes.some((item) => item._id === classId)) {
          subjectEntry.classes.push({
            _id: classId,
            name: assignedClass.name,
            code: assignedClass.code || "",
            category: assignedClass.category || "",
          });
        }

        if (
          assignedClass.category &&
          !subjectEntry.categories.includes(assignedClass.category)
        ) {
          subjectEntry.categories.push(assignedClass.category);
        }
      }
    }

    const subjects = Array.from(subjectMap.values())
      .map((subject) => ({
        ...subject,
        classes: subject.classes.sort((a, b) =>
          (a.name || "").localeCompare(b.name || "")
        ),
      }))
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    return NextResponse.json({
      success: true,
      message: "Assigned subjects fetched successfully.",
      teacher: {
        id: teacher._id.toString(),
        fullName: teacher.fullName,
        email: teacher.email,
      },
      subjects,
      totalSubjects: subjects.length,
    });
  } catch (error) {
    console.error("Teacher assigned subjects API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch your assigned subjects. Please try again.",
      },
      { status: 500 }
    );
  }
}
