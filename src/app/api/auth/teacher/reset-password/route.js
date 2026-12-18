import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";

import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";

export async function POST(request) {
  try {
    const body = await request.json();

    const token = body.token?.trim();
    const newPassword = body.newPassword;

    /* ================================
       BASIC VALIDATION
    ================================= */

    if (!token || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Password reset token and new password are required.",
        },
        { status: 400 }
      );
    }

    /* ================================
       PASSWORD VALIDATION
    ================================= */

    if (newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Password must be at least 8 characters long.",
        },
        { status: 400 }
      );
    }

    if (!/[A-Z]/.test(newPassword)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Password must contain at least one uppercase letter.",
        },
        { status: 400 }
      );
    }

    if (!/[a-z]/.test(newPassword)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Password must contain at least one lowercase letter.",
        },
        { status: 400 }
      );
    }

    if (!/[0-9]/.test(newPassword)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Password must contain at least one number.",
        },
        { status: 400 }
      );
    }

    /* ================================
       HASH THE RESET TOKEN
    ================================= */

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    /* ================================
       CONNECT TO DATABASE
    ================================= */

    await connectDB();

    /* ================================
       FIND TEACHER WITH VALID TOKEN
    ================================= */

    const teacher = await Teacher.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: {
        $gt: new Date(),
      },
    });

    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This password reset link is invalid or has expired. Please request a new reset link.",
        },
        { status: 400 }
      );
    }

    /* ================================
       CHECK ACCOUNT STATUS
    ================================= */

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

    /* ================================
       HASH NEW PASSWORD
    ================================= */

    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    /* ================================
       UPDATE TEACHER ACCOUNT
    ================================= */

    teacher.password = hashedPassword;
    teacher.isActivated = true;

    /*
     * The reset token is single-use.
     * Clear it immediately after a successful reset.
     */
    teacher.resetPasswordToken = null;
    teacher.resetPasswordExpires = null;

    await teacher.save();

    /* ================================
       SUCCESS RESPONSE
    ================================= */

    return NextResponse.json(
      {
        success: true,
        message:
          "Your password has been reset successfully. You can now sign in.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Teacher reset password API error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to reset your password. Please try again.",
      },
      { status: 500 }
    );
  }
}