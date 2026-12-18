
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";

export const dynamic = "force-dynamic";

function profileResponse(teacher) {
  return {
    id: teacher._id.toString(),
    teacherId: teacher.teacherId,
    fullName: teacher.fullName,
    email: teacher.email,
    phone: teacher.phone || "",
    isActive: teacher.isActive,
    isActivated: teacher.isActivated,
  };
}

async function authenticateTeacher(request) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return {
      success: false,
      status: 401,
      message: "Authentication required.",
    };
  }

  const token = authHeader.slice(7);

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return {
      success: false,
      status: 401,
      message: "Invalid or expired authentication token.",
    };
  }

  if (!decoded?.id) {
    return {
      success: false,
      status: 401,
      message: "Invalid authentication token.",
    };
  }

  await connectDB();

  const teacher = await Teacher.findById(decoded.id).select(
    "_id teacherId fullName email phone isActive isActivated"
  );

  if (!teacher) {
    return {
      success: false,
      status: 401,
      message: "Teacher account not found.",
    };
  }

  if (!teacher.isActive) {
    return {
      success: false,
      status: 403,
      message: "Your teacher account is inactive.",
    };
  }

  return { success: true, teacher };
}

export async function GET(request) {
  try {
    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    return NextResponse.json({
      success: true,
      profile: profileResponse(auth.teacher),
    });
  } catch (error) {
    console.error("Load teacher profile error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load your profile." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await authenticateTeacher(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    const body = await request.json();

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const phone =
      typeof body.phone === "string" ? body.phone.trim() : "";

    if (!fullName || fullName.length > 120) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a name between 1 and 120 characters.",
        },
        { status: 400 }
      );
    }

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { success: false, message: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (phone.length > 30) {
      return NextResponse.json(
        {
          success: false,
          message: "Phone number cannot exceed 30 characters.",
        },
        { status: 400 }
      );
    }

    const existingTeacher = await Teacher.findOne({
      email,
      _id: { $ne: auth.teacher._id },
    }).select("_id");

    if (existingTeacher) {
      return NextResponse.json(
        {
          success: false,
          message: "That email address is already used by another teacher.",
        },
        { status: 409 }
      );
    }

    auth.teacher.fullName = fullName;
    auth.teacher.email = email;
    auth.teacher.phone = phone;

    await auth.teacher.save();

    return NextResponse.json({
      success: true,
      message: "Your profile has been updated successfully.",
      profile: profileResponse(auth.teacher),
    });
  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message: "That email address is already in use.",
        },
        { status: 409 }
      );
    }

    console.error("Update teacher profile error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to update your profile." },
      { status: 500 }
    );
  }
}
