import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import connectToDatabase from "@/lib/mongodb";
import Admin from "@/models/Admin";

export async function POST(request) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { fullName, email, password } = body;

    if (!fullName || !email || !password) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name, email and password are required",
        },
        { status: 400 }
      );
    }

    // Check if an admin already exists
    const existingAdmin = await Admin.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: "An admin with this email already exists",
        },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create Super Admin
    const admin = await Admin.create({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: "SUPER_ADMIN",
      mustChangePassword: false,
      isActive: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Super Admin created successfully",
        admin: {
          id: admin._id,
          fullName: admin.fullName,
          email: admin.email,
          role: admin.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin setup error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create Super Admin",
        error: error.message,
      },
      { status: 500 }
    );
  }
}