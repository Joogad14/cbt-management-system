
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import Question from "@/models/Question";
import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = [
  "SCHOOL_STUDENTS",
  "COMMON_ENTRANCE",
];

export async function GET(request, { params }) {
  try {
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message || "Unauthorized.",
        },
        { status: authResult.status || 401 }
      );
    }

    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid question ID.",
        },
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

    const question = await Question.findById(id)
      .populate("subject", "name code category classes isActive")
      .populate("classes", "name code category isActive")
      .lean();

    if (!question) {
      return NextResponse.json(
        {
          success: false,
          message: "Question not found.",
        },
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

    return NextResponse.json({
      success: true,
      question,
    });
  } catch (error) {
    console.error("GET individual question error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Unable to retrieve the question.",
      },
      { status: 500 }
    );
  }
}
