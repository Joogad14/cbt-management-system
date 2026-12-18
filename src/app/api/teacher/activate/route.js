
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

    // 1. Validate required fields
    if (!token || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Activation token and new password are required.",
        },
        { status: 400 }
      );
    }

    // 2. Validate password requirements
    if (typeof newPassword !== "string" || newPassword.length < 8) {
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

    // 3. Hash the activation token
    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    // 4. Connect to MongoDB
    await connectDB();

    // 5. Find a teacher with a valid, unexpired activation token
    const teacher = await Teacher.findOne({
      activationToken: hashedToken,
      activationTokenExpires: {
        $gt: new Date(),
      },
    });

    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This activation link is invalid or has expired. Please contact the school administrator for a new activation link.",
        },
        { status: 400 }
      );
    }

    // 6. Check whether the account is active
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

    // 7. Prevent activation of an already activated account
    if (teacher.isActivated) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher account has already been activated. Please sign in or use the password reset option.",
        },
        { status: 400 }
      );
    }

    // 8. Hash the new password
    const hashedPassword = await bcrypt.hash(
      newPassword,
      12
    );

    // 9. Activate the account and consume the token
    teacher.password = hashedPassword;
    teacher.isActivated = true;
    teacher.activationToken = null;
    teacher.activationTokenExpires = null;

    await teacher.save();

    // 10. Return success
    return NextResponse.json(
      {
        success: true,
        message:
          "Your teacher account has been activated successfully. You can now sign in.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Teacher activation API error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to activate your account. Please try again.",
      },
      { status: 500 }
    );
  }
}
