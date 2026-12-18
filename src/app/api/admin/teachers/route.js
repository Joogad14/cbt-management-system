import crypto from "crypto";
import { NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import Teacher from "@/models/Teacher";
import transporter from "@/lib/mailer";

/*
 * Verify administrator authentication
 */
async function authenticateAdmin(request) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return null;
    }

    const token = authHeader.split(" ")[1];

    const jwt = await import("jsonwebtoken");

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const admin = await Admin.findOne({
      _id: decoded.id,
      isActive: true,
    }).select("-password");

    return admin || null;
  } catch (error) {
    return null;
  }
}

/*
 * Generate the next Teacher ID
 *
 * Format:
 * SPCC/TCH/0001
 * SPCC/TCH/0002
 * SPCC/TCH/0003
 */
async function generateTeacherId() {
  const lastTeacher = await Teacher.findOne({})
    .sort({ createdAt: -1 })
    .select("teacherId");

  if (!lastTeacher || !lastTeacher.teacherId) {
    return "SPCC/TCH/0001";
  }

  const match = lastTeacher.teacherId.match(/(\d+)$/);

  if (!match) {
    return "SPCC/TCH/0001";
  }

  const lastNumber = parseInt(match[1], 10);
  const nextNumber = lastNumber + 1;

  return `SPCC/TCH/${String(nextNumber).padStart(4, "0")}`;
}

/*
 * GET
 *
 * Get all teachers.
 */
export async function GET(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "all";

    const query = {};

    /*
     * Search by:
     * - Teacher ID
     * - Full Name
     * - Email
     * - Phone
     */
    if (search) {
      query.$or = [
        {
          teacherId: {
            $regex: search,
            $options: "i",
          },
        },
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
          phone: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    /*
     * Filter by account status
     */
    if (status === "active") {
      query.isActive = true;
    }

    if (status === "inactive") {
      query.isActive = false;
    }

    const teachers = await Teacher.find(query)
      .select("-password -activationToken -resetPasswordToken")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        teachers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get teachers error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load teachers.",
      },
      { status: 500 }
    );
  }
}

/*
 * POST
 *
 * Create a new teacher account.
 */
export async function POST(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    const fullName = body.fullName?.trim();
    const email = body.email?.trim().toLowerCase();
    const phone = body.phone?.trim() || "";

    /*
     * Validate required fields
     */
    if (!fullName) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher full name is required.",
        },
        { status: 400 }
      );
    }

    if (!email) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher email is required.",
        },
        { status: 400 }
      );
    }

    /*
     * Basic email validation
     */
    const emailRegex =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter a valid email address.",
        },
        { status: 400 }
      );
    }

    /*
     * Check duplicate email
     */
    const existingTeacher = await Teacher.findOne({
      email,
    });

    if (existingTeacher) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A teacher account already exists with this email address.",
        },
        { status: 409 }
      );
    }

    /*
     * Generate unique Teacher ID
     */
    const teacherId = await generateTeacherId();

    /*
     * Generate one-time activation token
     */
    const activationToken = crypto
      .randomBytes(32)
      .toString("hex");

    /*
     * Store only the SHA-256 hash
     * in the database.
     */
    const hashedActivationToken = crypto
      .createHash("sha256")
      .update(activationToken)
      .digest("hex");

    /*
     * Activation link expires after 30 minutes.
     */
    const activationTokenExpires = new Date(
      Date.now() + 30 * 60 * 1000
    );

    /*
     * Create teacher
     */
    const teacher = await Teacher.create({
      teacherId,
      fullName,
      email,
      phone,
      password: null,
      isActivated: false,
      activationToken: hashedActivationToken,
      activationTokenExpires,
      isActive: true,
      createdBy: admin._id,
    });

    /*
     * Build activation URL
     */
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const activationLink =
  `${appUrl}/teacher/reset-password?token=${activationToken}&mode=activate`;

    /*
     * Beautiful Teacher Activation Email
     *
     * IMPORTANT:
     * This uses the same shared transporter that is already
     * working for the Admin password reset system.
     */
    try {
      await transporter.sendMail({
        from: `"St. Peter Catholic College" <${process.env.SMTP_USER}>`,
        to: teacher.email,

        subject:
          "Activate Your Teacher Account | St. Peter Catholic College",

        /*
         * Plain-text fallback
         */
        text: `
ST. PETER CATHOLIC COLLEGE
Teacher Portal

ACTIVATE YOUR TEACHER ACCOUNT

Hello ${teacher.fullName},

Your teacher account has been created successfully.

Teacher ID: ${teacher.teacherId}
Registered Email: ${teacher.email}

To activate your account and create your password, open the link below:

${activationLink}

This activation link will expire in 30 minutes and can only be used once.

IMPORTANT
Your Teacher ID will be used together with your password when signing in to the Teacher Portal.

If you were not expecting this account, please contact the school administration.

SECURITY NOTICE
St. Peter Catholic College will never ask you to send your password or security credentials by email.

----------------------------------------
St. Peter Catholic College
Opposite Government College, Apata,
Ibadan, Oyo State, Nigeria
Teacher Portal
----------------------------------------
        `.trim(),

        /*
         * HTML EMAIL
         */
        html: `
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />

  <meta
    name="color-scheme"
    content="light"
  />

  <meta
    name="supported-color-schemes"
    content="light"
  />

  <title>Activate Teacher Account</title>
</head>

<body
  style="
    margin:0;
    padding:0;
    background-color:#f4f5f7;
    font-family:Arial, Helvetica, sans-serif;
    color:#1f2937;
  "
>

  <!-- Preheader -->
  <div
    style="
      display:none;
      max-height:0;
      overflow:hidden;
      opacity:0;
      color:transparent;
    "
  >
    Your St. Peter Catholic College teacher account is ready.
  </div>

  <!-- Outer container -->
  <table
    role="presentation"
    width="100%"
    cellpadding="0"
    cellspacing="0"
    border="0"
    style="
      width:100%;
      background-color:#f4f5f7;
      margin:0;
      padding:0;
    "
  >

    <tr>

      <td
        align="center"
        style="
          padding:40px 16px;
        "
      >

        <!-- Main card -->
        <table
          role="presentation"
          width="600"
          cellpadding="0"
          cellspacing="0"
          border="0"
          style="
            width:100%;
            max-width:600px;
            background-color:#ffffff;
            border-radius:14px;
            overflow:hidden;
            box-shadow:0 8px 30px rgba(0,0,0,0.08);
          "
        >

          <!-- ===================== -->
          <!-- HEADER -->
          <!-- ===================== -->

          <tr>

            <td
              align="center"
              style="
                background-color:#680000;
                padding:32px 24px 28px;
              "
            >

              <div
                style="
                  color:#ffffff;
                  font-size:22px;
                  font-weight:700;
                  line-height:1.3;
                "
              >
                St. Peter Catholic College
              </div>

              <div
                style="
                  color:#f7dddd;
                  font-size:13px;
                  line-height:1.5;
                  margin-top:7px;
                "
              >
                Teacher Portal
              </div>

            </td>

          </tr>

          <!-- ===================== -->
          <!-- CONTENT -->
          <!-- ===================== -->

          <tr>

            <td
              style="
                padding:38px 42px 34px;
              "
            >

              <!-- Teacher icon -->
              <div
                style="
                  width:58px;
                  height:58px;
                  margin:0 auto 22px;
                  background-color:#fff1f1;
                  border-radius:50%;
                  text-align:center;
                  line-height:58px;
                  font-size:25px;
                "
              >
                👨‍🏫
              </div>

              <!-- Heading -->
              <h1
                style="
                  margin:0;
                  text-align:center;
                  color:#1f2937;
                  font-size:26px;
                  line-height:1.3;
                  font-weight:700;
                "
              >
                Welcome to the Teacher Portal
              </h1>

              <p
                style="
                  margin:12px 0 28px;
                  text-align:center;
                  color:#6b7280;
                  font-size:15px;
                  line-height:1.6;
                "
              >
                Your teacher account has been created successfully.
              </p>

              <!-- Greeting -->
              <p
                style="
                  margin:0 0 16px;
                  color:#374151;
                  font-size:15px;
                  line-height:1.7;
                "
              >
                Hello
                <strong>${teacher.fullName}</strong>,
              </p>

              <p
                style="
                  margin:0 0 24px;
                  color:#4b5563;
                  font-size:15px;
                  line-height:1.7;
                "
              >
                The school administration has created a teacher
                account for you. Before you can sign in, you need
                to activate your account and create your personal
                password.
              </p>

              <!-- ===================== -->
              <!-- ACCOUNT DETAILS -->
              <!-- ===================== -->

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  background-color:#fafafa;
                  border:1px solid #e5e7eb;
                  border-radius:10px;
                  margin-bottom:26px;
                "
              >

                <tr>

                  <td
                    style="
                      padding:18px 20px;
                    "
                  >

                    <div
                      style="
                        color:#6b7280;
                        font-size:12px;
                        font-weight:700;
                        text-transform:uppercase;
                        letter-spacing:0.5px;
                        margin-bottom:12px;
                      "
                    >
                      Your Account Details
                    </div>

                    <div
                      style="
                        color:#374151;
                        font-size:14px;
                        line-height:1.8;
                      "
                    >
                      <strong>Teacher ID:</strong>
                      ${teacher.teacherId}
                      <br />

                      <strong>Email:</strong>
                      ${teacher.email}
                    </div>

                  </td>

                </tr>

              </table>

              <!-- ===================== -->
              <!-- CTA -->
              <!-- ===================== -->

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
              >

                <tr>

                  <td
                    align="center"
                    style="
                      padding:8px 0 28px;
                    "
                  >

                    <a
                      href="${activationLink}"
                      style="
                        display:inline-block;
                        background-color:#a90000;
                        color:#ffffff;
                        text-decoration:none;
                        font-size:15px;
                        font-weight:700;
                        line-height:1;
                        padding:16px 32px;
                        border-radius:8px;
                        border:1px solid #a90000;
                      "
                    >
                      Set My Password
                    </a>

                  </td>

                </tr>

              </table>

              <!-- ===================== -->
              <!-- EXPIRY NOTICE -->
              <!-- ===================== -->

              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  background-color:#fff8e8;
                  border:1px solid #f3dfac;
                  border-radius:8px;
                "
              >

                <tr>

                  <td
                    style="
                      padding:15px 17px;
                    "
                  >

                    <div
                      style="
                        color:#8a5a00;
                        font-size:13px;
                        font-weight:700;
                        margin-bottom:5px;
                      "
                    >
                      ⏱ Activation link expires in 30 minutes
                    </div>

                    <div
                      style="
                        color:#7a5b22;
                        font-size:13px;
                        line-height:1.6;
                      "
                    >
                      For your security, this activation link can
                      only be used once.
                    </div>

                  </td>

                </tr>

              </table>

              <!-- Divider -->
              <div
                style="
                  height:1px;
                  background-color:#e5e7eb;
                  margin:30px 0;
                "
              ></div>

              <!-- Login information -->
              <p
                style="
                  margin:0 0 10px;
                  color:#374151;
                  font-size:14px;
                  font-weight:700;
                  line-height:1.7;
                "
              >
                How you will sign in
              </p>

              <p
                style="
                  margin:0 0 22px;
                  color:#6b7280;
                  font-size:14px;
                  line-height:1.7;
                "
              >
                After activating your account, you will sign in to
                the Teacher Portal using your
                <strong>Teacher ID</strong> and the password you
                create during activation.
              </p>

              <!-- Security notice -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
                style="
                  background-color:#f8fafc;
                  border:1px solid #e5e7eb;
                  border-radius:8px;
                "
              >

                <tr>

                  <td
                    style="
                      padding:17px;
                    "
                  >

                    <div
                      style="
                        color:#374151;
                        font-size:13px;
                        font-weight:700;
                        margin-bottom:6px;
                      "
                    >
                      🛡️ Security Reminder
                    </div>

                    <div
                      style="
                        color:#6b7280;
                        font-size:13px;
                        line-height:1.6;
                      "
                    >
                      St. Peter Catholic College will never ask
                      you to send your password or security
                      credentials by email.
                    </div>

                  </td>

                </tr>

              </table>

              <!-- Fallback link -->
              <p
                style="
                  margin:26px 0 8px;
                  color:#9ca3af;
                  font-size:12px;
                  line-height:1.5;
                "
              >
                If the button above does not work, copy and paste
                this link into your browser:
              </p>

              <p
                style="
                  margin:0;
                  word-break:break-all;
                  color:#8b0000;
                  font-size:12px;
                  line-height:1.6;
                "
              >
                ${activationLink}
              </p>

            </td>

          </tr>

          <!-- ===================== -->
          <!-- FOOTER -->
          <!-- ===================== -->

          <tr>

            <td
              align="center"
              style="
                background-color:#f8f8f8;
                border-top:1px solid #eeeeee;
                padding:25px 24px;
              "
            >

              <div
                style="
                  color:#680000;
                  font-size:14px;
                  font-weight:700;
                  margin-bottom:7px;
                "
              >
                St. Peter Catholic College
              </div>

              <div
                style="
                  color:#777777;
                  font-size:12px;
                  line-height:1.6;
                "
              >
                Opposite Government College, Apata,<br />
                Ibadan, Oyo State, Nigeria
              </div>

              <div
                style="
                  color:#aaaaaa;
                  font-size:11px;
                  margin-top:14px;
                "
              >
                This is an automated message. Please do not reply
                to this email.
              </div>

            </td>

          </tr>

        </table>

        <!-- Bottom text -->
        <div
          style="
            max-width:600px;
            margin:18px auto 0;
            text-align:center;
            color:#9ca3af;
            font-size:11px;
            line-height:1.5;
          "
        >
          © ${new Date().getFullYear()}
          St. Peter Catholic College.
          All rights reserved.
        </div>

      </td>

    </tr>

  </table>

</body>

</html>
        `,
      });
    } catch (emailError) {
      console.error(
        "Teacher activation email error:",
        emailError
      );

      /*
       * If the email could not be sent, remove the teacher
       * so we don't leave an unusable account in the database.
       */
      await Teacher.findByIdAndDelete(teacher._id);

      return NextResponse.json(
        {
          success: false,
          message:
            "Teacher account could not be created because the activation email could not be sent. Please check your email configuration and try again.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Teacher account created successfully and activation email sent.",
        teacher: {
          id: teacher._id,
          teacherId: teacher.teacherId,
          fullName: teacher.fullName,
          email: teacher.email,
          phone: teacher.phone,
          isActivated: teacher.isActivated,
          isActive: teacher.isActive,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create teacher error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to create teacher account.",
      },
      { status: 500 }
    );
  }
}

/*
 * PUT
 *
 * Update teacher information.
 */
export async function PUT(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      id,
      fullName,
      email,
      phone,
      isActive,
    } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher ID is required.",
        },
        { status: 400 }
      );
    }

    const teacher = await Teacher.findById(id);

    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher not found.",
        },
        { status: 404 }
      );
    }

    if (fullName !== undefined) {
      if (!fullName.trim()) {
        return NextResponse.json(
          {
            success: false,
            message: "Teacher full name cannot be empty.",
          },
          { status: 400 }
        );
      }

      teacher.fullName = fullName.trim();
    }

    if (email !== undefined) {
      const normalizedEmail =
        email.trim().toLowerCase();

      if (!normalizedEmail) {
        return NextResponse.json(
          {
            success: false,
            message: "Teacher email cannot be empty.",
          },
          { status: 400 }
        );
      }

      const emailRegex =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(normalizedEmail)) {
        return NextResponse.json(
          {
            success: false,
            message: "Please enter a valid email address.",
          },
          { status: 400 }
        );
      }

      const duplicateTeacher =
        await Teacher.findOne({
          email: normalizedEmail,
          _id: { $ne: id },
        });

      if (duplicateTeacher) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Another teacher already uses this email address.",
          },
          { status: 409 }
        );
      }

      teacher.email = normalizedEmail;
    }

    if (phone !== undefined) {
      teacher.phone = phone.trim();
    }

    if (isActive !== undefined) {
      teacher.isActive = Boolean(isActive);
    }

    await teacher.save();

    return NextResponse.json(
      {
        success: true,
        message: "Teacher updated successfully.",
        teacher: {
          id: teacher._id,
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
    console.error("Update teacher error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to update teacher.",
      },
      { status: 500 }
    );
  }
}

/*
 * DELETE
 *
 * Permanently delete a teacher.
 *
 * Once TeacherAssignment is implemented, this route should
 * be protected from deleting teachers who still have
 * assignments.
 */
export async function DELETE(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher ID is required.",
        },
        { status: 400 }
      );
    }

    const teacher = await Teacher.findById(id);

    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher not found.",
        },
        { status: 404 }
      );
    }

    await Teacher.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message: "Teacher deleted successfully.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete teacher error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to delete teacher.",
      },
      { status: 500 }
    );
  }
}

