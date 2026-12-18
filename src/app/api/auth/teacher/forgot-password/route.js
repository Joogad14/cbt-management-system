import { NextResponse } from "next/server";
import crypto from "crypto";

import connectDB from "@/lib/mongodb";
import Teacher from "@/models/Teacher";
import transporter from "@/lib/mailer";

export async function POST(request) {
  try {
    const body = await request.json();

    const email = body.email?.trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        {
          success: false,
          message: "Please enter your teacher email address.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const teacher = await Teacher.findOne({ email });

    /*
     * Always return the same successful response whether
     * the email exists or not. This prevents revealing
     * whether a teacher account exists.
     */
    if (!teacher) {
      return NextResponse.json(
        {
          success: true,
          message:
            "If a teacher account exists with that email, a password reset link has been sent.",
        },
        { status: 200 }
      );
    }

    if (!teacher.isActive) {
      return NextResponse.json(
        {
          success: true,
          message:
            "If a teacher account exists with that email, a password reset link has been sent.",
        },
        { status: 200 }
      );
    }

    /*
     * Generate a secure random reset token.
     *
     * The raw token is sent through the email.
     * Only the SHA-256 hash is stored in MongoDB.
     */
    const rawToken = crypto.randomBytes(32).toString("hex");

    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    /*
     * Reset link expires after 30 minutes.
     */
    const resetTokenExpires = new Date(
      Date.now() + 30 * 60 * 1000
    );

    teacher.resetPasswordToken = hashedToken;
    teacher.resetPasswordExpires = resetTokenExpires;

    await teacher.save();

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const resetUrl =
      `${appUrl}/teacher/reset-password?token=${rawToken}`;

    try {
      await transporter.sendMail({
        from: `"St. Peter Catholic College" <${process.env.SMTP_USER}>`,
        to: teacher.email,
        subject: "Teacher Password Reset - St. Peter Catholic College",
        text: `
Dear ${teacher.fullName},

We received a request to reset the password for your teacher account at St. Peter Catholic College.

Please use the link below to create a new password:

${resetUrl}

This password reset link will expire in 30 minutes.

If you did not request a password reset, please ignore this email. Your account will remain secure.

Regards,
St. Peter Catholic College
Administration
        `,
        html: `
          <div style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
            <div style="max-width:600px;margin:0 auto;padding:40px 20px;">

              <div style="background:#680000;border-radius:16px 16px 0 0;padding:30px;text-align:center;">
                <h1 style="margin:0;color:#ffffff;font-size:24px;">
                  ST. PETER
                </h1>

                <p style="margin:8px 0 0;color:#fecaca;font-size:13px;font-weight:bold;letter-spacing:2px;">
                  CATHOLIC COLLEGE
                </p>

                <p style="margin:14px 0 0;color:#ffffff;font-size:11px;letter-spacing:2px;">
                  TEACHER PORTAL
                </p>
              </div>

              <div style="background:#ffffff;padding:35px 30px;border-radius:0 0 16px 16px;box-shadow:0 8px 30px rgba(0,0,0,0.08);">

                <h2 style="margin:0;color:#1e293b;font-size:22px;">
                  Reset Your Password
                </h2>

                <p style="margin:20px 0 0;color:#64748b;font-size:14px;line-height:1.7;">
                  Dear ${teacher.fullName},
                </p>

                <p style="margin:14px 0 0;color:#64748b;font-size:14px;line-height:1.7;">
                  We received a request to reset the password for your
                  teacher account at St. Peter Catholic College.
                </p>

                <div style="margin:28px 0;text-align:center;">
                  <a
                    href="${resetUrl}"
                    style="display:inline-block;background:#a90000;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:14px;font-weight:bold;"
                  >
                    Reset My Password
                  </a>
                </div>

                <p style="margin:0;color:#64748b;font-size:13px;line-height:1.6;">
                  This password reset link will expire in
                  <strong>30 minutes</strong>.
                </p>

                <div style="margin-top:25px;padding:16px;background:#fef2f2;border:1px solid #fee2e2;border-radius:10px;">
                  <p style="margin:0;color:#7f1d1d;font-size:12px;line-height:1.6;">
                    If you did not request a password reset,
                    please ignore this email. Your account will remain secure.
                  </p>
                </div>

                <div style="margin-top:30px;padding-top:20px;border-top:1px solid #e2e8f0;">
                  <p style="margin:0;color:#94a3b8;font-size:11px;line-height:1.6;">
                    St. Peter Catholic College<br />
                    Opposite Government College, Apata, Ibadan,<br />
                    Oyo State, Nigeria.
                  </p>

                  <p style="margin:8px 0 0;color:#a90000;font-size:11px;font-style:italic;font-weight:bold;">
                    For Faith • Knowledge • Service
                  </p>
                </div>

              </div>

            </div>
          </div>
        `,
      });
    } catch (emailError) {
      console.error(
        "Teacher password reset email error:",
        emailError
      );

      /*
       * Remove the reset token if the email could not
       * be delivered, so the token cannot be used.
       */
      teacher.resetPasswordToken = null;
      teacher.resetPasswordExpires = null;

      await teacher.save();

      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to send the password reset email. Please try again later.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "If a teacher account exists with that email, a password reset link has been sent.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Teacher forgot password API error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to process your password reset request. Please try again.",
      },
      { status: 500 }
    );
  }
}