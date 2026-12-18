import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";

import connectDB from "@/lib/mongodb";
import { requireAdminPermission } from "@/lib/adminAuth";
import Student from "@/models/Student";
import ClassModel from "@/models/Class";
import Counter from "@/models/Counter";
import CommonEntranceCredential from "@/models/CommonEntranceCredential";
import { encryptPassword } from "@/lib/passwordEncryption";
import transporter from "@/lib/mailer";

const PASSWORD_CHARACTERS =
  "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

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

async function generateCandidateId() {
  const currentYear = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    {
      key: `COMMON_ENTRANCE_${currentYear}`,
    },
    {
      $inc: {
        seq: 1,
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  const candidateNumber = String(
    counter.seq
  ).padStart(4, "0");

  return `SPCC/${currentYear}/CEES/${candidateNumber}`;
}

async function sendCandidateLoginEmail({
  candidateName,
  candidateId,
  password,
  parentGuardianName,
  parentGuardianEmail,
}) {
  const parentEmail = String(
    parentGuardianEmail || ""
  )
    .trim()
    .toLowerCase();

  if (!parentEmail) {
    throw new Error(
      "Parent/Guardian email address is required before sending the examination login details."
    );
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const loginUrl = `${appUrl}/student/login`;

  const greeting = parentGuardianName
    ? `Dear ${parentGuardianName},`
    : "Dear Parent/Guardian,";

  const senderEmail =
    process.env.GMAIL_USER ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER;

  await transporter.sendMail({
    from: `"St. Peter Catholic College" <${senderEmail}>`,

    to: parentEmail,

    subject:
      "Common Entrance Examination Login Details - St. Peter Catholic College",

    text: `
${greeting}

Your ward has been successfully registered for the St. Peter Catholic College Common Entrance Examination.

COMMON ENTRANCE EXAMINATION LOGIN DETAILS

Candidate Name: ${candidateName}
Candidate ID: ${candidateId}
Examination Password: ${password}

IMPORTANT NOTICE:

Please ensure that the candidate comes to the school premises on the scheduled examination date to take the examination.

The examination will be conducted using the school's Computer-Based Testing (CBT) system.

Please keep these login details safe and do not share them with anyone other than the candidate.

The examination security code is NOT included in this email. It will be provided separately by the school/examination administrator when required.

LOGIN INSTRUCTIONS:

1. Visit the school CBT login page:
${loginUrl}

2. Select "Student".

3. Enter the Candidate ID provided above.

4. Enter the Examination Password provided above.

5. Follow the instructions displayed on the screen.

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
              Your ward has been successfully registered for the
              <strong>St. Peter Catholic College Common Entrance Examination.</strong>
            </p>

            <div style="margin:25px 0;padding:22px;background:#fff7f7;border:1px solid #f1d2d2;border-radius:10px;">

              <h2 style="margin:0 0 18px;color:#680000;font-size:18px;">
                Examination Login Details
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
                <strong>Examination Password:</strong>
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
                Please ensure that the candidate comes to the school premises
                on the scheduled examination date to take the examination.
                The examination will be conducted using the school's
                Computer-Based Testing (CBT) system.
              </p>

            </div>

            <p style="font-size:14px;line-height:1.7;color:#555;">
              Please keep these login details safe and do not share them with
              anyone other than the candidate.
            </p>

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
              <li>Visit the school CBT login page.</li>
              <li>Select "Student".</li>
              <li>Enter the Candidate ID above.</li>
              <li>Enter the Examination Password above.</li>
              <li>Follow the instructions displayed on the screen.</li>
            </ol>

            <div style="text-align:center;margin:28px 0;">
              <a
                href="${loginUrl}"
                style="display:inline-block;background:#a90000;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:7px;font-weight:bold;font-size:14px;"
              >
                Open CBT Login
              </a>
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

function validateGender(gender) {
  return ["", "MALE", "FEMALE"].includes(gender);
}

async function validateCommonEntranceClass(classId) {
  if (!classId) {
    return {
      valid: false,
      message: "Common Entrance class is required.",
    };
  }

  const classRecord = await ClassModel.findOne({
    _id: classId,
    category: "COMMON_ENTRANCE",
    isActive: true,
  });

  if (!classRecord) {
    return {
      valid: false,
      message:
        "The selected class is not a valid active Common Entrance class.",
    };
  }

  return {
    valid: true,
    classRecord,
  };
}

/* =========================================================
   GET
   ========================================================= */

export async function GET(request) {
  try {
    const auth = await requireAdminPermission(
      request,
      "students"
    );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const search =
      searchParams.get("search")?.trim() || "";

    const classId =
      searchParams.get("classId") || "";

    const status =
      searchParams.get("status") || "";

    const query = {
      studentType: "COMMON_ENTRANCE",
    };

    if (search) {
      query.$or = [
        {
          studentId: {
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
      ];
    }

    if (classId) {
      query.currentClass = classId;
    }

    if (
      status &&
      ["ACTIVE", "INACTIVE"].includes(status)
    ) {
      query.status = status;
    }

    const candidates = await Student.find(query)
      .populate(
        "currentClass",
        "name code category"
      )
      .populate(
        "createdBy",
        "fullName email role"
      )
      .sort({ createdAt: -1 })
      .lean();

    const [
      totalCandidates,
      activeCandidates,
      inactiveCandidates,
      classStats,
    ] = await Promise.all([
      Student.countDocuments({
        studentType: "COMMON_ENTRANCE",
      }),

      Student.countDocuments({
        studentType: "COMMON_ENTRANCE",
        status: "ACTIVE",
      }),

      Student.countDocuments({
        studentType: "COMMON_ENTRANCE",
        status: "INACTIVE",
      }),

      Student.distinct("currentClass", {
        studentType: "COMMON_ENTRANCE",
        currentClass: { $ne: null },
      }),
    ]);

    return NextResponse.json({
      success: true,
      candidates,

      stats: {
        total: totalCandidates,
        active: activeCandidates,
        inactive: inactiveCandidates,
        classesRepresented: classStats.length,
      },
    });
  } catch (error) {
    console.error(
      "Common Entrance GET error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to load Common Entrance candidates.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   POST
   ========================================================= */

export async function POST(request) {
  try {
    const auth = await requireAdminPermission(
      request,
      "students"
    );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      fullName,
      email = "",
      phone = "",
      gender = "",
      dateOfBirth = null,
      currentClass,
      status = "ACTIVE",
      parentGuardianName,
      parentGuardianEmail,
      parentGuardianPhone = "",
    } = body;

    /* -------------------------
       Normalize parent email
    ------------------------- */

    const parentEmail = String(
      parentGuardianEmail || ""
    )
      .trim()
      .toLowerCase();

    /* -------------------------
       Required fields
    ------------------------- */

    if (!fullName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Candidate full name is required.",
        },
        { status: 400 }
      );
    }

    if (!parentGuardianName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Parent/Guardian name is required.",
        },
        { status: 400 }
      );
    }

    if (!parentEmail) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Parent/Guardian email is required because the examination login details will be sent there.",
        },
        { status: 400 }
      );
    }

    if (!validateGender(gender)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid gender selected.",
        },
        { status: 400 }
      );
    }

    if (
      !["ACTIVE", "INACTIVE"].includes(status)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid candidate status.",
        },
        { status: 400 }
      );
    }

    /* -------------------------
       Validate class
    ------------------------- */

    const classValidation =
      await validateCommonEntranceClass(
        currentClass
      );

    if (!classValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          message: classValidation.message,
        },
        { status: 400 }
      );
    }

    /* -------------------------
       Generate Candidate ID
    ------------------------- */

    const candidateId =
      await generateCandidateId();

    /* -------------------------
       Generate Password
    ------------------------- */

    const examinationPassword =
      generateExamPassword(6);

    const passwordHash =
      await bcrypt.hash(
        examinationPassword,
        12
      );

    const encryptedPassword =
      encryptPassword(
        examinationPassword
      );

    let createdStudent = null;
    let createdCredential = null;

    try {
      /* -------------------------
         Create candidate
      ------------------------- */

      createdStudent =
        await Student.create({
          studentId: candidateId,

          fullName: fullName.trim(),

          email: email.trim(),

          phone: phone.trim(),

          gender,

          dateOfBirth: dateOfBirth
            ? new Date(dateOfBirth)
            : null,

          studentType:
            "COMMON_ENTRANCE",

          currentClass,

          parentGuardianName:
            parentGuardianName.trim(),

          parentGuardianEmail:
            parentEmail,

          parentGuardianPhone:
            parentGuardianPhone.trim(),

          status,

          createdBy:
            auth.admin._id,
        });

      /* -------------------------
         Create credential
      ------------------------- */

      createdCredential =
        await CommonEntranceCredential.create({
          candidate:
            createdStudent._id,

          passwordHash,

          encryptedPassword,

          isUsed: false,

          submittedAt: null,

          passwordResetAt: null,

          passwordResetBy: null,

          createdBy:
            auth.admin._id,
        });

      /* -------------------------
         Send email
      ------------------------- */

      await sendCandidateLoginEmail({
        candidateName:
          createdStudent.fullName,

        candidateId:
          createdStudent.studentId,

        password:
          examinationPassword,

        parentGuardianName:
          createdStudent.parentGuardianName,

        parentGuardianEmail:
          parentEmail,
      });

      /* -------------------------
         Success
      ------------------------- */

      return NextResponse.json(
        {
          success: true,

          message:
            "Common Entrance candidate created successfully and examination login details have been sent to the parent/guardian email.",

          candidate: {
            id:
              createdStudent._id,

            studentId:
              createdStudent.studentId,

            fullName:
              createdStudent.fullName,

            email:
              createdStudent.email,

            phone:
              createdStudent.phone,

            gender:
              createdStudent.gender,

            dateOfBirth:
              createdStudent.dateOfBirth,

            studentType:
              createdStudent.studentType,

            currentClass:
              classValidation.classRecord,

            parentGuardianName:
              createdStudent.parentGuardianName,

            parentGuardianEmail:
              createdStudent.parentGuardianEmail,

            parentGuardianPhone:
              createdStudent.parentGuardianPhone,

            status:
              createdStudent.status,
          },

          examinationPassword,
        },
        { status: 201 }
      );
    } catch (error) {
      /* -------------------------
         Rollback
      ------------------------- */

      if (createdCredential?._id) {
        await CommonEntranceCredential.deleteOne(
          {
            _id: createdCredential._id,
          }
        );
      }

      if (createdStudent?._id) {
        await Student.deleteOne({
          _id: createdStudent._id,
        });
      }

      throw error;
    }
  } catch (error) {
    console.error(
      "Common Entrance POST error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to create Common Entrance candidate.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   PUT
   ========================================================= */

export async function PUT(request) {
  try {
    const auth = await requireAdminPermission(
      request,
      "students"
    );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      id,
      fullName,
      email = "",
      phone = "",
      gender = "",
      dateOfBirth = null,
      currentClass,
      status,
      parentGuardianName,
      parentGuardianEmail,
      parentGuardianPhone = "",
    } = body;

    /* -------------------------
       Normalize parent email
    ------------------------- */

    const parentEmail = String(
      parentGuardianEmail || ""
    )
      .trim()
      .toLowerCase();

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Candidate ID is required.",
        },
        { status: 400 }
      );
    }

    const candidate =
      await Student.findOne({
        _id: id,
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
        { status: 404 }
      );
    }

    if (!fullName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Candidate full name is required.",
        },
        { status: 400 }
      );
    }

    if (!parentGuardianName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Parent/Guardian name is required.",
        },
        { status: 400 }
      );
    }

    if (!parentEmail) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Parent/Guardian email is required.",
        },
        { status: 400 }
      );
    }

    if (!validateGender(gender)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid gender selected.",
        },
        { status: 400 }
      );
    }

    if (
      !["ACTIVE", "INACTIVE"].includes(
        status
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid candidate status.",
        },
        { status: 400 }
      );
    }

    const classValidation =
      await validateCommonEntranceClass(
        currentClass
      );

    if (!classValidation.valid) {
      return NextResponse.json(
        {
          success: false,
          message:
            classValidation.message,
        },
        { status: 400 }
      );
    }

    candidate.fullName =
      fullName.trim();

    candidate.email =
      email.trim();

    candidate.phone =
      phone.trim();

    candidate.gender =
      gender;

    candidate.dateOfBirth =
      dateOfBirth
        ? new Date(dateOfBirth)
        : null;

    candidate.currentClass =
      currentClass;

    candidate.parentGuardianName =
      parentGuardianName.trim();

    candidate.parentGuardianEmail =
      parentEmail;

    candidate.parentGuardianPhone =
      parentGuardianPhone.trim();

    candidate.status =
      status;

    await candidate.save();

    const updatedCandidate =
      await Student.findById(
        candidate._id
      )
        .populate(
          "currentClass",
          "name code category"
        )
        .populate(
          "createdBy",
          "fullName email role"
        )
        .lean();

    return NextResponse.json({
      success: true,

      message:
        "Common Entrance candidate updated successfully.",

      candidate:
        updatedCandidate,
    });
  } catch (error) {
    console.error(
      "Common Entrance PUT error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to update Common Entrance candidate.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   DELETE
   ========================================================= */

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission(
      request,
      "students"
    );

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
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
            "Candidate ID is required.",
        },
        { status: 400 }
      );
    }

    const candidate =
      await Student.findOne({
        _id: id,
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
        { status: 404 }
      );
    }

    await CommonEntranceCredential.deleteOne({
      candidate:
        candidate._id,
    });

    await Student.deleteOne({
      _id: candidate._id,
    });

    return NextResponse.json({
      success: true,

      message:
        "Common Entrance candidate deleted successfully.",
    });
  } catch (error) {
    console.error(
      "Common Entrance DELETE error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to delete Common Entrance candidate.",
      },
      { status: 500 }
    );
  }
}