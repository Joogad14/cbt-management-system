import { NextResponse } from "next/server";
import transporter from "@/lib/mailer";

export async function GET() {
  try {
    const info = await transporter.sendMail({
      from: `"St. Peter Catholic College" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER,
      subject: "St. Peter CBT System - Email Test",
      text: "This is a test email from the St. Peter Catholic College CBT Management System.",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #680000;">
            St. Peter Catholic College
          </h2>

          <p>
            This is a test email from the
            <strong>CBT Management System</strong>.
          </p>

          <p>
            If you received this message, Nodemailer and Gmail SMTP
            are working correctly.
          </p>
        </div>
      `,
    });

    return NextResponse.json({
      success: true,
      message: "Test email sent successfully.",
      messageId: info.messageId,
    });
  } catch (error) {
    console.error("Email test error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to send test email.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}