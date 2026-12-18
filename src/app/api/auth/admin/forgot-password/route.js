import crypto from "crypto";
import { NextResponse } from "next/server";

import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import transporter from "@/lib/mailer";

export async function POST(request) {
  try {
    await connectDB();

    const { email } = await request.json();

    /*
     * Always return the same response whether the email exists or not.
     * This prevents users from discovering registered administrator
     * email addresses.
     */
    const successResponse = {
      success: true,
      message:
        "If an administrator account exists with that email, a password reset link has been sent.",
    };

    if (!email || typeof email !== "string") {
      return NextResponse.json(successResponse, { status: 200 });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const admin = await Admin.findOne({
      email: normalizedEmail,
      isActive: true,
    });

    if (!admin) {
      return NextResponse.json(successResponse, { status: 200 });
    }

    /*
     * Generate a cryptographically secure random reset token.
     */
    const resetToken = crypto.randomBytes(32).toString("hex");

    /*
     * Store only the SHA-256 hash of the token in MongoDB.
     */
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    /*
     * Token expires after 30 minutes.
     */
    const resetTokenExpires = new Date(
      Date.now() + 30 * 60 * 1000
    );

    admin.resetPasswordToken = hashedToken;
    admin.resetPasswordExpires = resetTokenExpires;

    await admin.save();

    /*
     * Build password reset URL.
     */
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

    const resetLink =
      `${appUrl}/admin/reset-password?token=${resetToken}`;

    /*
     * Professional password reset email.
     */
    await transporter.sendMail({
      from: `"St. Peter Catholic College" <${process.env.SMTP_USER}>`,
      to: admin.email,
      subject: "Reset Your Administrator Password | St. Peter Catholic College",

      /*
       * Plain-text fallback for email clients that don't support HTML.
       */
      text: `
ST. PETER CATHOLIC COLLEGE
Administration Portal

RESET YOUR PASSWORD

Hello ${admin.fullName},

We received a request to reset the password for your administrator account.

To create a new password, open the link below:

${resetLink}

This password reset link will expire in 30 minutes and can only be used once.

If you did not request this password reset, you can safely ignore this email. Your current password will remain unchanged.

SECURITY NOTICE
St. Peter Catholic College will never ask you to send your password by email.

----------------------------------------
St. Peter Catholic College
Opposite Government College, Apata,
Ibadan, Oyo State, Nigeria
Administration Portal
----------------------------------------
      `.trim(),

      /*
       * HTML email.
       */
      html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />

  <title>Reset Your Administrator Password</title>
</head>

<body style="
  margin:0;
  padding:0;
  background-color:#f4f5f7;
  font-family:Arial, Helvetica, sans-serif;
  color:#1f2937;
">

  <!-- Preheader -->
  <div style="
    display:none;
    max-height:0;
    overflow:hidden;
    opacity:0;
    color:transparent;
  ">
    Reset your St. Peter Catholic College administrator password.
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
      <td align="center" style="padding:40px 16px;">

        <!-- Main email card -->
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

          <!-- ========================= -->
          <!-- HEADER -->
          <!-- ========================= -->

          <tr>
            <td
              align="center"
              style="
                background-color:#680000;
                padding:32px 24px 28px;
              "
            >

              <div style="
                color:#ffffff;
                font-size:22px;
                font-weight:700;
                line-height:1.3;
                margin:0;
              ">
                St. Peter Catholic College
              </div>

              <div style="
                color:#f7dddd;
                font-size:13px;
                line-height:1.5;
                margin-top:7px;
              ">
                Administration Portal
              </div>

            </td>
          </tr>

          <!-- ========================= -->
          <!-- CONTENT -->
          <!-- ========================= -->

          <tr>
            <td style="padding:38px 42px 34px;">

              <!-- Security icon -->
              <div style="
                width:58px;
                height:58px;
                margin:0 auto 22px;
                background-color:#fff1f1;
                border-radius:50%;
                text-align:center;
                line-height:58px;
                font-size:25px;
              ">
                🔐
              </div>

              <!-- Heading -->
              <h1 style="
                margin:0;
                text-align:center;
                color:#1f2937;
                font-size:26px;
                line-height:1.3;
                font-weight:700;
              ">
                Reset Your Password
              </h1>

              <p style="
                margin:12px 0 28px;
                text-align:center;
                color:#6b7280;
                font-size:15px;
                line-height:1.6;
              ">
                A password reset request was received for your
                administrator account.
              </p>

              <!-- Greeting -->
              <p style="
                margin:0 0 16px;
                color:#374151;
                font-size:15px;
                line-height:1.7;
              ">
                Hello <strong>${admin.fullName}</strong>,
              </p>

              <p style="
                margin:0 0 22px;
                color:#4b5563;
                font-size:15px;
                line-height:1.7;
              ">
                We received a request to reset the password associated
                with your St. Peter Catholic College administrator account.
                If you made this request, click the button below to securely
                create a new password.
              </p>

              <!-- CTA -->
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                border="0"
              >
                <tr>
                  <td align="center" style="padding:8px 0 28px;">

                    <a
                      href="${resetLink}"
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
                      Reset My Password
                    </a>

                  </td>
                </tr>
              </table>

              <!-- Expiry notice -->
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
                  <td style="padding:15px 17px;">

                    <div style="
                      color:#8a5a00;
                      font-size:13px;
                      font-weight:700;
                      margin-bottom:5px;
                    ">
                      ⏱ This link expires in 30 minutes
                    </div>

                    <div style="
                      color:#7a5b22;
                      font-size:13px;
                      line-height:1.6;
                    ">
                      For your security, this password reset link can only
                      be used once.
                    </div>

                  </td>
                </tr>
              </table>

              <!-- Divider -->
              <div style="
                height:1px;
                background-color:#e5e7eb;
                margin:30px 0;
              "></div>

              <!-- Didn't request -->
              <p style="
                margin:0 0 16px;
                color:#4b5563;
                font-size:14px;
                line-height:1.7;
              ">
                <strong>Didn't request a password reset?</strong>
              </p>

              <p style="
                margin:0 0 22px;
                color:#6b7280;
                font-size:14px;
                line-height:1.7;
              ">
                You can safely ignore this email. Your password will remain
                unchanged and no action is required.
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
                  <td style="padding:17px;">

                    <div style="
                      color:#374151;
                      font-size:13px;
                      font-weight:700;
                      margin-bottom:6px;
                    ">
                      🛡️ Security Reminder
                    </div>

                    <div style="
                      color:#6b7280;
                      font-size:13px;
                      line-height:1.6;
                    ">
                      St. Peter Catholic College will never ask you to
                      send your password or security credentials by email.
                    </div>

                  </td>
                </tr>
              </table>

              <!-- Fallback link -->
              <p style="
                margin:26px 0 8px;
                color:#9ca3af;
                font-size:12px;
                line-height:1.5;
              ">
                If the button above does not work, copy and paste this link
                into your browser:
              </p>

              <p style="
                margin:0;
                word-break:break-all;
                color:#8b0000;
                font-size:12px;
                line-height:1.6;
              ">
                ${resetLink}
              </p>

            </td>
          </tr>

          <!-- ========================= -->
          <!-- FOOTER -->
          <!-- ========================= -->

          <tr>
            <td
              align="center"
              style="
                background-color:#f8f8f8;
                border-top:1px solid #eeeeee;
                padding:25px 24px;
              "
            >

              <div style="
                color:#680000;
                font-size:14px;
                font-weight:700;
                margin-bottom:7px;
              ">
                St. Peter Catholic College
              </div>

              <div style="
                color:#777777;
                font-size:12px;
                line-height:1.6;
              ">
                Opposite Government College, Apata,<br />
                Ibadan, Oyo State, Nigeria
              </div>

              <div style="
                color:#aaaaaa;
                font-size:11px;
                margin-top:14px;
              ">
                This is an automated message. Please do not reply to this email.
              </div>

            </td>
          </tr>

        </table>

        <!-- Bottom text -->
        <div style="
          max-width:600px;
          margin:18px auto 0;
          text-align:center;
          color:#9ca3af;
          font-size:11px;
          line-height:1.5;
        ">
          © ${new Date().getFullYear()} St. Peter Catholic College.
          All rights reserved.
        </div>

      </td>
    </tr>
  </table>

</body>
</html>
      `,
    });

    return NextResponse.json(successResponse, { status: 200 });

  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong while processing your request. Please try again later.",
      },
      { status: 500 }
    );
  }
}