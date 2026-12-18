
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import Teacher from "@/models/Teacher";
import TeacherAssignment from "@/models/TeacherAssignment";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

export async function GET(request, { params }) {
  try {
    // 1. Authenticate the teacher.
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid or expired session." },
        { status: 401 }
      );
    }

    await connectDB();

    const teacher = await Teacher.findById(decoded.id).select(
      "_id isActive"
    );

    if (!teacher || teacher.isActive === false) {
      return NextResponse.json(
        { success: false, message: "Teacher account is unavailable." },
        { status: 401 }
      );
    }

    // 2. Validate the question ID and category.
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid question ID." },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const category = (
      searchParams.get("category") || ""
    ).trim().toUpperCase();

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid Question Bank category is required.",
        },
        { status: 400 }
      );
    }

    // 3. Load the question.
    const question = await Question.findById(id).lean();

    if (!question) {
      return NextResponse.json(
        { success: false, message: "Question not found." },
        { status: 404 }
      );
    }

    if (question.category !== category) {
      return NextResponse.json(
        {
          success: false,
          message: "This question does not belong to the selected Question Bank.",
        },
        { status: 403 }
      );
    }

    // 4. Verify the teacher has an active assignment
    // for this question's subject and at least one class.
    const questionClasses = (question.classes || []).map(
      (classId) => String(classId?._id || classId)
    );

    const assignments = await TeacherAssignment.find({
      teacher: teacher._id,
      subject: question.subject?._id || question.subject,
      category,
      isActive: true,
    }).select("class");

    const hasAssignment = assignments.some((assignment) =>
      questionClasses.includes(String(assignment.class))
    );

    if (!hasAssignment) {
      return NextResponse.json(
        {
          success: false,
          message: "You are not assigned to the subject and class for this question.",
        },
        { status: 403 }
      );
    }

    // 5. Return the question with its subject and class details.
    const populatedQuestion = await Question.findById(id)
      .populate("subject", "name code category classes isActive")
      .populate("classes", "name code category isActive")
      .lean();

    return NextResponse.json({
      success: true,
      question: populatedQuestion,
    });
  } catch (error) {
    console.error("GET individual teacher question error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve the question.",
      },
      { status: 500 }
    );
  }
}
