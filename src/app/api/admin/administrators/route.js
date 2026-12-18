import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import transporter from "@/lib/mailer";

/* =========================================================
   AUTHENTICATE ADMIN
========================================================= */

async function authenticateAdmin(request) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return {
      error: "Unauthorized",
      status: 401,
    };
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    await connectDB();

    const admin = await Admin.findOne({
      _id: decoded.id,
      isActive: true,
    });

    if (!admin) {
      return {
        error: "Administrator account not found or inactive.",
        status: 401,
      };
    }

    return {
      admin,
    };
  } catch (error) {
    console.error("Admin authentication error:", error);

    return {
      error: "Invalid or expired authentication token.",
      status: 401,
    };
  }
}

/* =========================================================
   CHECK SUPER ADMIN
========================================================= */

async function requireSuperAdmin(request) {
  const auth = await authenticateAdmin(request);

  if (auth.error) {
    return auth;
  }

  if (auth.admin.role !== "SUPER_ADMIN") {
    return {
      error:
        "Only a Super Admin can manage administrators.",
      status: 403,
    };
  }

  return auth;
}

/* =========================================================
   GET ADMINISTRATORS
========================================================= */

export async function GET(request) {
  try {
    const auth = await authenticateAdmin(request);

    if (auth.error) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(
      request.url
    );

    const search =
      searchParams.get("search")?.trim() || "";

    const status =
      searchParams.get("status") || "all";

    const query = {};

    /* Search */

    if (search) {
      query.$or = [
        {
          fullName: {
            $regex: search,
            $options: "i",
          },
        },
        {
          email: {
            $regex: search,
            $options: "i",
          },
        },
        {
          role: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    /* Status */

    if (status === "active") {
      query.isActive = true;
    }

    if (status === "inactive") {
      query.isActive = false;
    }

    const administrators = await Admin.find(query)
      .select(
        "-password -resetPasswordToken -resetPasswordExpires"
      )
      .populate(
        "createdBy",
        "fullName email role"
      )
      .sort({
        createdAt: -1,
      })
      .lean();

    return NextResponse.json({
  success: true,
  administrators,
  currentAdmin: {
    id: auth.admin._id.toString(),
    fullName: auth.admin.fullName,
    email: auth.admin.email,
    role: auth.admin.role,
  },
});
  } catch (error) {
    console.error(
      "Get administrators error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to load administrators.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   CREATE ADMINISTRATOR
========================================================= */

export async function POST(request) {
  try {
    const auth = await requireSuperAdmin(request);

    if (auth.error) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      fullName,
      email,
      role,
      isActive,
    } = body;

    if (!fullName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator full name is required.",
        },
        { status: 400 }
      );
    }

    if (!email?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator email is required.",
        },
        { status: 400 }
      );
    }

    const allowedRoles = [
      "SUPER_ADMIN",
      "EXAMINATION_ADMIN",
      "CONTENT_ADMIN",
    ];

    if (!allowedRoles.includes(role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid administrator role.",
        },
        { status: 400 }
      );
    }

    /* Check duplicate email */

    const existingAdmin = await Admin.findOne({
      email: email.trim().toLowerCase(),
    });

    if (existingAdmin) {
      return NextResponse.json(
        {
          success: false,
          message:
            "An administrator with this email already exists.",
        },
        { status: 409 }
      );
    }

    /*
     * Generate a random temporary password.
     *
     * It is never sent to the administrator.
     * The administrator will create their own password
     * using the secure reset link.
     */

    const temporaryPassword =
      crypto.randomBytes(32).toString("hex");

    const hashedTemporaryPassword =
      await bcrypt.hash(
        temporaryPassword,
        12
      );

    /* Generate secure reset token */

    const resetToken =
      crypto.randomBytes(32).toString("hex");

    const hashedResetToken =
      crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    const resetTokenExpires =
      new Date(Date.now() + 30 * 60 * 1000);

    const administrator = await Admin.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      password: hashedTemporaryPassword,
      role,
      isActive:
        typeof isActive === "boolean"
          ? isActive
          : true,
      mustChangePassword: true,
      resetPasswordToken:
        hashedResetToken,
      resetPasswordExpires:
        resetTokenExpires,
      createdBy: auth.admin._id,
    });

    /* Create password setup link */

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const resetLink =
      `${appUrl}/admin/reset-password?token=${resetToken}`;

    /* Send email */

    try {
      await transporter.sendMail({
        from: `"St. Peter Catholic College" <${process.env.SMTP_USER}>`,
        to: administrator.email,

        subject:
          "Set Up Your St. Peter Catholic College Administrator Account",

        html: `
          <div style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;">
            <div style="max-width:620px;margin:30px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,0.08);">

              <div style="background:#680000;padding:28px;text-align:center;color:#ffffff;">
                <h1 style="margin:0;font-size:24px;">
                  ST. PETER CATHOLIC COLLEGE
                </h1>

                <p style="margin:8px 0 0;font-size:13px;">
                  For Faith • Knowledge • Service
                </p>
              </div>

              <div style="padding:35px 30px;">

                <h2 style="margin:0 0 15px;color:#333333;">
                  Welcome, ${administrator.fullName}
                </h2>

                <p style="color:#555555;line-height:1.7;">
                  A new administrator account has been created
                  for you at St. Peter Catholic College.
                </p>

                <div style="background:#f9f1f1;border-left:4px solid #a90000;padding:16px;margin:22px 0;">

                  <p style="margin:0 0 8px;color:#555555;">
                    <strong>Email:</strong>
                    ${administrator.email}
                  </p>

                  <p style="margin:0;color:#555555;">
                    <strong>Role:</strong>
                    ${administrator.role
                      .replaceAll("_", " ")}
                  </p>

                </div>

                <p style="color:#555555;line-height:1.7;">
                  Before you can use your account, you need to
                  create your own password.
                </p>

                <div style="text-align:center;margin:30px 0;">

                  <a
                    href="${resetLink}"
                    style="display:inline-block;background:#a90000;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:7px;font-weight:bold;"
                  >
                    Set My Password
                  </a>

                </div>

                <p style="font-size:13px;color:#777777;line-height:1.6;">
                  This secure link will expire in 30 minutes.
                  If you did not expect this account, please
                  contact the school administration.
                </p>

              </div>

              <div style="background:#f7f7f7;padding:18px;text-align:center;color:#888888;font-size:12px;">
                St. Peter Catholic College<br/>
                Opposite Government College, Apata, Ibadan, Oyo State, Nigeria
              </div>

            </div>
          </div>
        `,
      });
    } catch (emailError) {
      console.error(
        "Administrator email error:",
        emailError
      );

      await Admin.findByIdAndDelete(
        administrator._id
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator was not created because the activation email could not be sent.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Administrator created successfully. Password setup instructions have been sent to the email address.",
        administrator: {
          id: administrator._id,
          fullName: administrator.fullName,
          email: administrator.email,
          role: administrator.role,
          isActive: administrator.isActive,
          isActivated: false,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Create administrator error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to create administrator.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   UPDATE ADMINISTRATOR
========================================================= */

export async function PUT(request) {
  try {
    const auth = await requireSuperAdmin(request);

    if (auth.error) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      id,
      fullName,
      email,
      role,
      isActive,
    } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator ID is required.",
        },
        { status: 400 }
      );
    }

    const administrator =
      await Admin.findById(id);

    if (!administrator) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator not found.",
        },
        { status: 404 }
      );
    }

    /*
     * Prevent a Super Admin from accidentally
     * changing their own role.
     */

    if (
      administrator._id.toString() ===
      auth.admin._id.toString()
    ) {
      if (
        role &&
        role !== administrator.role
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "You cannot change your own administrator role.",
          },
          { status: 403 }
        );
      }

      if (
        typeof isActive === "boolean" &&
        isActive === false
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "You cannot deactivate your own administrator account.",
          },
          { status: 403 }
        );
      }
    }

    if (fullName?.trim()) {
      administrator.fullName =
        fullName.trim();
    }

    if (email?.trim()) {
      const normalizedEmail =
        email.trim().toLowerCase();

      const duplicate =
        await Admin.findOne({
          email: normalizedEmail,
          _id: {
            $ne: administrator._id,
          },
        });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Another administrator already uses this email.",
          },
          { status: 409 }
        );
      }

      administrator.email =
        normalizedEmail;
    }

    if (role) {
      const allowedRoles = [
        "SUPER_ADMIN",
        "EXAMINATION_ADMIN",
        "CONTENT_ADMIN",
      ];

      if (!allowedRoles.includes(role)) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Invalid administrator role.",
          },
          { status: 400 }
        );
      }

      administrator.role = role;
    }

    if (typeof isActive === "boolean") {
      administrator.isActive =
        isActive;
    }

    await administrator.save();

    return NextResponse.json({
      success: true,
      message:
        "Administrator updated successfully.",
      administrator: {
        id: administrator._id,
        fullName:
          administrator.fullName,
        email:
          administrator.email,
        role:
          administrator.role,
        isActive:
          administrator.isActive,
        mustChangePassword:
          administrator.mustChangePassword,
      },
    });
  } catch (error) {
    console.error(
      "Update administrator error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to update administrator.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   DELETE ADMINISTRATOR
========================================================= */

export async function DELETE(request) {
  try {
    const auth = await requireSuperAdmin(request);

    if (auth.error) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const { searchParams } =
      new URL(request.url);

    const id =
      searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator ID is required.",
        },
        { status: 400 }
      );
    }

    if (
      id.toString() ===
      auth.admin._id.toString()
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You cannot delete your own administrator account.",
        },
        { status: 403 }
      );
    }

    const administrator =
      await Admin.findById(id);

    if (!administrator) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator not found.",
        },
        { status: 404 }
      );
    }

    await Admin.findByIdAndDelete(id);

    return NextResponse.json({
      success: true,
      message:
        "Administrator deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Delete administrator error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to delete administrator.",
      },
      { status: 500 }
    );
  }
}