import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";

import connectDB from "@/lib/mongodb";
import { requireAdminPermission } from "@/lib/adminAuth";

import Student from "@/models/Student";
import CommonEntranceCredential from "@/models/CommonEntranceCredential";

import {
  decryptPassword,
  encryptPassword,
} from "@/lib/passwordEncryption";

const PASSWORD_CHARACTERS =
  "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/* =========================================================
   PASSWORD GENERATOR
   ========================================================= */

function generateExamPassword(length = 6) {
  let password = "";

  const randomBytes = crypto.randomBytes(length);

  for (let i = 0; i < length; i++) {
    password += PASSWORD_CHARACTERS[
      randomBytes[i] % PASSWORD_CHARACTERS.length
    ];
  }

  return password;
}

/* =========================================================
   EMAIL TRANSPORTER
   ========================================================= */

function createTransporter() {
  const user =
    process.env.GMAIL_USER ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER;

  const pass =
    process.env.GMAIL_APP_PASSWORD ||
    process.env.SMTP_PASS ||
    process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error(
      "Email configuration is missing. Please check your Gmail SMTP environment variables."
    );
  }

  return nodemailer.createTransport({
    service: "gmail",

    auth: {
      user,
      pass,
    },
  });
}

/* =========================================================
   SEND RESET PASSWORD EMAIL
   ========================================================= */

async function sendResetPasswordEmail({
  candidateName,
  candidateId,
  password,
  parentGuardianName,
  parentGuardianEmail,
}) {
  const transporter =
    createTransporter();

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const loginUrl =
    `${appUrl}/student/login`;

  const greeting =
    parentGuardianName
      ? `Dear ${parentGuardianName},`
      : "Dear Parent/Guardian,";

  await transporter.sendMail({
    from:
      `"St. Peter Catholic College" <${process.env.GMAIL_USER}>`,

    to:
      parentGuardianEmail,

    subject:
      "Updated Common Entrance Examination Login Details - St. Peter Catholic College",

    text: `
${greeting}

The examination password for your ward's St. Peter Catholic College Common Entrance Examination has been reset by the school administrator.

UPDATED EXAMINATION LOGIN DETAILS

Candidate Name: ${candidateName}
Candidate ID: ${candidateId}
New Examination Password: ${password}

IMPORTANT NOTICE:

The previous examination password is no longer valid.

Please ensure that the candidate comes to the school premises on the scheduled examination date to take the examination.

The examination will be conducted using the school's Computer-Based Testing (CBT) system.

The examination security code is NOT included in this email. It will be provided separately by the school/examination administrator when required.

LOGIN INSTRUCTIONS:

1. Visit:
${loginUrl}

2. Select "Student".

3. Enter the Candidate ID.

4. Enter the new Examination Password.

5. Follow the instructions displayed on the screen.

Please keep these login details safe and do not share them with anyone other than the candidate.

IMPORTANT:
Resetting the examination password does not automatically authorize a retake of an examination that has already been submitted.

School: St. Peter Catholic College

Address:
Opposite Government College,
Apata, Ibadan,
Oyo State, Nigeria.

For Faith • Knowledge • Service

This is an automated message from the St. Peter Catholic College CBT Management System.
    `.trim(),

    html: `
      <div style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;">

        <div style="max-width:680px;margin:30px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,0.08);">

          <div style="background:#680000;padding:24px;text-align:center;color:#ffffff;">

            <h1 style="margin:0;font-size:22px;">
              ST. PETER CATHOLIC COLLEGE
            </h1>

            <p style="margin:7px 0 0;font-size:13px;">
              IBADAN
            </p>

            <p style="margin:12px 0 0;font-size:12px;">
              For Faith • Knowledge • Service
            </p>

          </div>

          <div style="padding:30px;">

            <p style="font-size:15px;color:#333;">
              ${greeting}
            </p>

            <p style="font-size:15px;line-height:1.7;color:#444;">
              The examination password for your ward's
              <strong>St. Peter Catholic College Common Entrance Examination</strong>
              has been reset by the school administrator.
            </p>

            <div style="margin:25px 0;padding:22px;background:#fff7f7;border:1px solid #f1d2d2;border-radius:10px;">

              <h2 style="margin:0 0 18px;color:#680000;font-size:18px;">
                Updated Examination Login Details
              </h2>

              <p style="margin:9px 0;color:#444;">
                <strong>Candidate Name:</strong>
                ${candidateName}
              </p>

              <p style="margin:9px 0;color:#444;">
                <strong>Candidate ID:</strong>
                ${candidateId}
              </p>

              <p style="margin:9px 0;color:#444;">
                <strong>New Examination Password:</strong>

                <span style="display:inline-block;margin-left:5px;padding:6px 10px;background:#680000;color:#ffffff;border-radius:5px;font-weight:bold;letter-spacing:1px;">
                  ${password}
                </span>
              </p>

            </div>

            <div style="margin:25px 0;padding:18px;background:#fff4e5;border-left:5px solid #d97706;border-radius:6px;">

              <h3 style="margin:0 0 8px;color:#92400e;font-size:16px;">
                Important Notice
              </h3>

              <p style="margin:0;color:#555;line-height:1.7;font-size:14px;">
                The previous examination password is no longer valid.
              </p>

              <p style="margin:10px 0 0;color:#555;line-height:1.7;font-size:14px;">
                Please ensure that the candidate comes to the school premises
                on the scheduled examination date to take the examination.
              </p>

            </div>

            <div style="margin:22px 0;padding:16px;background:#f8f9fa;border-radius:8px;">

              <p style="margin:0 0 8px;font-size:14px;color:#444;">
                <strong>Security Code:</strong>
              </p>

              <p style="margin:0;font-size:13px;color:#777;line-height:1.6;">
                The examination security code is not included in this email.
                It will be provided separately by the school/examination
                administrator when required.
              </p>

            </div>

            <h3 style="color:#680000;font-size:16px;">
              Login Instructions
            </h3>

            <ol style="color:#555;font-size:14px;line-height:1.8;padding-left:20px;">

              <li>
                Visit the school CBT login page.
              </li>

              <li>
                Select "Student".
              </li>

              <li>
                Enter the Candidate ID.
              </li>

              <li>
                Enter the new Examination Password.
              </li>

              <li>
                Follow the instructions displayed on the screen.
              </li>

            </ol>

            <div style="text-align:center;margin:28px 0;">

              <a
                href="${loginUrl}"
                style="display:inline-block;background:#a90000;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:7px;font-weight:bold;font-size:14px;"
              >
                Open CBT Login
              </a>

            </div>

            <div style="margin:25px 0;padding:16px;background:#f8f9fa;border-radius:8px;">

              <p style="margin:0;color:#666;font-size:13px;line-height:1.6;">
                <strong>Important:</strong>
                Resetting the examination password does not automatically
                authorize a retake of an examination that has already been
                submitted.
              </p>

            </div>

            <div style="border-top:1px solid #eeeeee;margin-top:30px;padding-top:20px;">

              <p style="margin:4px 0;font-size:13px;color:#555;">
                <strong>St. Peter Catholic College</strong>
              </p>

              <p style="margin:4px 0;font-size:13px;color:#777;">
                Opposite Government College, Apata, Ibadan,
                Oyo State, Nigeria.
              </p>

            </div>

          </div>

          <div style="background:#f8f8f8;padding:16px;text-align:center;color:#999;font-size:11px;">
            This is an automated message from the St. Peter Catholic College
            CBT Management System.
          </div>

        </div>

      </div>
    `,
  });
}

/* =========================================================
   GET — VIEW PASSWORD
   ========================================================= */

export async function GET(request) {
  try {
    const auth =
      await requireAdminPermission(
        request,
        "students"
      );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        {
          status: auth.status,
        }
      );
    }

    await connectDB();

    const { searchParams } =
      new URL(request.url);

    const candidateId =
      searchParams.get("id");

    if (!candidateId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Candidate ID is required.",
        },
        {
          status: 400,
        }
      );
    }

    const candidate =
      await Student.findOne({
        _id: candidateId,
        studentType:
          "COMMON_ENTRANCE",
      }).lean();

    if (!candidate) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Common Entrance candidate not found.",
        },
        {
          status: 404,
        }
      );
    }

    const credential =
      await CommonEntranceCredential.findOne({
        candidate:
          candidate._id,
      }).lean();

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Examination credential was not found for this candidate.",
        },
        {
          status: 404,
        }
      );
    }

    let password;

    try {
      password =
        decryptPassword(
          credential.encryptedPassword
        );
    } catch (decryptError) {
      console.error(
        "Password decryption error:",
        decryptError
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "The examination password could not be retrieved.",
        },
        {
          status: 500,
        }
      );
    }

    return NextResponse.json({
      success: true,

      candidate: {
        id: candidate._id,
        studentId:
          candidate.studentId,
        fullName:
          candidate.fullName,
      },

      examinationPassword:
        password,

      isUsed:
        credential.isUsed,

      submittedAt:
        credential.submittedAt,
    });
  } catch (error) {
    console.error(
      "View Common Entrance password error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to retrieve the examination password.",
      },
      {
        status: 500,
      }
    );
  }
}

/* =========================================================
   POST — RESET PASSWORD
   ========================================================= */

export async function POST(request) {
  try {
    const auth =
      await requireAdminPermission(
        request,
        "students"
      );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        {
          status: auth.status,
        }
      );
    }

    await connectDB();

    const body =
      await request.json();

    const candidateId =
      body.id;

    if (!candidateId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Candidate ID is required.",
        },
        {
          status: 400,
        }
      );
    }

    const candidate =
      await Student.findOne({
        _id: candidateId,
        studentType:
          "COMMON_ENTRANCE",
      });

    if (!candidate) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Common Entrance candidate not found.",
        },
        {
          status: 404,
        }
      );
    }

    if (!candidate.parentGuardianEmail) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This candidate does not have a parent/guardian email address. The password cannot be reset until an email address is available.",
        },
        {
          status: 400,
        }
      );
    }

    const credential =
      await CommonEntranceCredential.findOne({
        candidate:
          candidate._id,
      });

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Examination credential was not found for this candidate.",
        },
        {
          status: 404,
        }
      );
    }

    /* -------------------------
       Generate new password
    ------------------------- */

    const newPassword =
      generateExamPassword(6);

    const newPasswordHash =
      await bcrypt.hash(
        newPassword,
        12
      );

    const newEncryptedPassword =
      encryptPassword(
        newPassword
      );

    /* -------------------------
   Send new password FIRST
------------------------- */

try {
  await sendResetPasswordEmail({
    candidateName:
      candidate.fullName,

    candidateId:
      candidate.studentId,

    password:
      newPassword,

    parentGuardianName:
      candidate.parentGuardianName,

    parentGuardianEmail:
      candidate.parentGuardianEmail,
  });
} catch (emailError) {
  console.error(
    "Reset password email error:",
    emailError
  );

  // IMPORTANT:
  // Do NOT save the new password if the email fails.

  return NextResponse.json(
    {
      success: false,
      message:
        "The new password could not be sent to the parent/guardian email. The existing examination password remains unchanged.",
    },
    {
      status: 500,
    }
  );
}

/* -------------------------
   Save new credential
------------------------- */

credential.passwordHash =
  newPasswordHash;

credential.encryptedPassword =
  newEncryptedPassword;

credential.passwordResetAt =
  new Date();

credential.passwordResetBy =
  auth.admin._id;

await credential.save();

    return NextResponse.json({
      success: true,

      message:
        "Examination password has been reset successfully and the new password has been sent to the parent/guardian email.",

      examinationPassword:
        newPassword,
    });
  } catch (error) {
    console.error(
      "Reset Common Entrance password error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to reset the examination password.",
      },
      {
        status: 500,
      }
    );
  }
}