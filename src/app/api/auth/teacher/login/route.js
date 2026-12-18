import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";

export async function POST(request) {
  try {
    const body = await request.json();

    const identifier = body.identifier?.trim();
    const password = body.password;

    // Validate input
    if (!identifier || !password) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Please enter your Teacher ID or email and password.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    // Find teacher by Teacher ID OR email
    const teacher = await Teacher.findOne({
      $or: [
        {
          teacherId: identifier.toUpperCase(),
        },
        {
          email: identifier.toLowerCase(),
        },
      ],
    });

    // Teacher not found
    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid Teacher ID/email or password.",
        },
        { status: 401 }
      );
    }

    // Check account status
    if (!teacher.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Your teacher account is currently inactive. Please contact the school administrator.",
        },
        { status: 403 }
      );
    }

    // Check activation
    if (!teacher.isActivated || !teacher.password) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Your teacher account has not been activated yet. Please check your email for the activation link.",
        },
        { status: 403 }
      );
    }

    // Verify password
    const passwordMatch = await bcrypt.compare(
      password,
      teacher.password
    );

    if (!passwordMatch) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid Teacher ID/email or password.",
        },
        { status: 401 }
      );
    }

    // Make sure JWT secret exists
    if (!process.env.JWT_SECRET) {
      console.error(
        "JWT_SECRET is not configured."
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Authentication service is not properly configured.",
        },
        { status: 500 }
      );
    }

    // Generate teacher JWT
    const token = jwt.sign(
      {
        id: teacher._id.toString(),
        teacherId: teacher.teacherId,
        email: teacher.email,
        role: "TEACHER",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d",
      }
    );

    // Return safe teacher information
    return NextResponse.json(
      {
        success: true,
        message: "Login successful.",
        token,
        teacher: {
          id: teacher._id.toString(),
          teacherId: teacher.teacherId,
          fullName: teacher.fullName,
          email: teacher.email,
          phone: teacher.phone,
          isActivated: teacher.isActivated,
          isActive: teacher.isActive,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Teacher login error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to process your login request. Please try again.",
      },
      { status: 500 }
    );
  }
}