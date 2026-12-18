
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import { authenticateAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

function profileResponse(admin) {
  return {
    id: admin._id.toString(),
    fullName: admin.fullName,
    email: admin.email,
    role: admin.role,
    mustChangePassword: admin.mustChangePassword,
  };
}

export async function GET(request) {
  try {
    const auth = await authenticateAdmin(request);

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const admin = await Admin.findById(auth.admin._id).select(
      "fullName email role mustChangePassword"
    );

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator account not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      profile: profileResponse(admin),
    });
  } catch (error) {
    console.error("Load admin profile error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load your profile." },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await authenticateAdmin(request);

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

    await connectDB();

    const existingAdmin = await Admin.findOne({
      email,
      _id: { $ne: auth.admin._id },
    }).select("_id");

    if (existingAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: "That email address is already used by another administrator.",
        },
        { status: 409 }
      );
    }

    const admin = await Admin.findByIdAndUpdate(
      auth.admin._id,
      {
        $set: {
          fullName,
          email,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("fullName email role mustChangePassword");

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Administrator account not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Your profile has been updated successfully.",
      profile: profileResponse(admin),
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

    console.error("Update admin profile error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to update your profile." },
      { status: 500 }
    );
  }
}
