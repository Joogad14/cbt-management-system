
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import Examination from "@/models/Examination";
import SecurityCode from "@/models/SecurityCode";
import ClassModel from "@/models/Class";
import Student from "@/models/Student";
import ExaminationCredential from "@/models/ExaminationCredential";
import ExaminationAttempt from "@/models/ExaminationAttempt";
import CommonEntranceAuthorization from "@/models/CommonEntranceAuthorization";
import {
  encryptCredential,
  decryptCredential,
} from "@/lib/credentialEncryption";
import { requireAdminPermission } from "@/lib/adminAuth";

const VALID_CATEGORIES = ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"];
const FINISHED_ATTEMPT_STATUSES = ["SUBMITTED", "EXPIRED", "VOIDED"];
const MAX_SELECTED_STUDENTS = 500;

function jsonResponse(body, status = 200) {
  return Response.json(body, { status });
}

async function authorize(request) {
  const auth = await requireAdminPermission(request, "securityCodes");

  if (!auth.success) {
    return {
      response: jsonResponse(
        { success: false, message: auth.message },
        auth.status || 401
      ),
    };
  }

  return { admin: auth.admin };
}

function validCategory(category) {
  return VALID_CATEGORIES.includes(category);
}

function generateSecurityCode() {
  return randomBytes(6).toString("hex").toUpperCase();
}

function generateStudentPassword() {
  return randomBytes(5).toString("hex").toUpperCase();
}

function getAdminId(admin) {
  return admin?._id || admin?.id || null;
}

function getEligibleClassIds(examination) {
  const ids = [
    ...(examination.classes || []),
    ...(examination.subjectSections || []).flatMap(
      (section) => section.classes || []
    ),
  ];

  return [
    ...new Set(
      ids
        .filter(Boolean)
        .map((item) => String(item._id || item))
    ),
  ];
}

function canPrepareExaminationAccess(examination) {
  return ["PUBLISHED", "IN_PROGRESS"].includes(
    String(examination.status || "").toUpperCase()
  );
}

function isWithinAccessWindow(examination) {
  const now = Date.now();
  const start = examination.availabilityStart
    ? new Date(examination.availabilityStart).getTime()
    : NaN;
  const end = examination.availabilityEnd
    ? new Date(examination.availabilityEnd).getTime()
    : NaN;

  return (
    canPrepareExaminationAccess(examination) &&
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    now >= start &&
    now < end
  );
}

async function findExamination(examinationId, category) {
  return Examination.findOne({
    _id: examinationId,
    category,
  });
}

async function findEligibleSchoolStudents(examination) {
  const classIds = getEligibleClassIds(examination);

  if (!classIds.length) return [];

  return Student.find({
    studentType: "SCHOOL_STUDENT",
    currentClass: {
      $in: classIds.map((id) => new mongoose.Types.ObjectId(id)),
    },
    status: "ACTIVE",
  })
    .select("_id studentId fullName currentClass")
    .sort({ fullName: 1 })
    .lean();
}


async function findEligibleStudents(examination, category) {
  if (category === "SCHOOL_STUDENTS") {
    return findEligibleSchoolStudents(examination);
  }

  const classIds = getEligibleClassIds(examination);

  // Never include every Common Entrance student when
  // the examination has no eligible classes configured.
  if (!classIds.length) return [];

  return Student.find({
    studentType: "COMMON_ENTRANCE",
    currentClass: {
      $in: classIds.map((id) => new mongoose.Types.ObjectId(id)),
    },
    status: "ACTIVE",
  })
    .select("_id studentId fullName currentClass")
    .sort({ fullName: 1 })
    .lean();
}

function getExaminationSubjectId(examination) {
  const subject = examination.subject;
  return subject ? String(subject._id || subject) : null;
}

/*
 * For School Students, a previous attempt is relevant to the
 * exclusion/status check only when category, subject, and session match.
 *
 * Common Entrance does not use this exclusion rule.
 *
 * This helper assumes the Examination model has a `subject` field
 * and an `examinationSession` field, as used by the existing route.
 */
async function findMatchingSchoolExaminations(examination) {
  const subjectId = getExaminationSubjectId(examination);
  const session = examination.examinationSession;

  if (!subjectId || !session) return [examination._id];

  const matching = await Examination.find({
    category: "SCHOOL_STUDENTS",
    subject: subjectId,
    examinationSession: session,
  })
    .select("_id")
    .lean();

  return matching.map((item) => item._id);
}

async function findRelevantSchoolExaminations(examination) {
  // A retake examination must only use attempts made
  // within that specific retake examination.
  if (examination.isRetakeExamination === true) {
    return [examination._id];
  }

  // Regular examinations retain the existing matching rule.
  return findMatchingSchoolExaminations(examination);
}

async function getLatestAttempts(examinationIds, studentIds) {
  if (!examinationIds.length || !studentIds.length) {
    return new Map();
  }

  const attempts = await ExaminationAttempt.find({
    examination: { $in: examinationIds },
    student: { $in: studentIds },
  })
    .select(
      "_id examination student attemptNumber status submittedAt score percentage retakeAuthorized retakeAuthorizedAt retakeAuthorizedBy retakeReason"
    )
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const latestByStudent = new Map();

  for (const attempt of attempts) {
    const key = String(attempt.student);

    if (!latestByStudent.has(key)) {
      latestByStudent.set(key, attempt);
    }
  }

  return latestByStudent;
}

async function loadExaminations(category) {
  const examinations = await Examination.find({ category })
    .populate("subject", "name title")
    .populate("classes", "name title")
    .sort({ createdAt: -1 })
    .lean();

  const ids = examinations.map((exam) => exam._id);

  const codes = ids.length
    ? await SecurityCode.find({
        examination: { $in: ids },
        category,
        isActive: true,
      })
        .select("examination")
        .lean()
    : [];

  const codeSet = new Set(codes.map((item) => String(item.examination)));

  let credentialCounts = new Map();

  if (ids.length) {
    const credentials = await ExaminationCredential.aggregate([
      {
        $match: {
          examination: { $in: ids },
          category,
          isActive: true,
        },
      },
      { $group: { _id: "$examination", count: { $sum: 1 } } },
    ]);

    credentialCounts = new Map(
      credentials.map((item) => [String(item._id), item.count])
    );
  }

  return examinations.map((exam) => ({
    _id: String(exam._id),
    title: exam.title,
    category: exam.category,
    examinationSession: exam.examinationSession,
      isRetakeExamination: exam.isRetakeExamination === true,
        originalExamination: exam.originalExamination
          ? String(exam.originalExamination)
          : null,
    subjectName:
      exam.subject?.name ||
      exam.subject?.title ||
      (category === "COMMON_ENTRANCE" ? "Combined examination" : ""),
    classNames: (exam.classes || []).map(
      (item) => item.name || item.title
    ),
    status: exam.status,
    availabilityStart: exam.availabilityStart,
    availabilityEnd: exam.availabilityEnd,
    hasSecurityCode: codeSet.has(String(exam._id)),
    generatedStudentPasswordCount:
  category === "SCHOOL_STUDENTS"
    ? credentialCounts.get(String(exam._id)) || 0
    : 0,
  }));
}

export async function GET(request) {
  try {
    const authResult = await authorize(request);
    if (authResult.response) return authResult.response;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const examinationId = searchParams.get("examinationId");

    if (!validCategory(category)) {
      return jsonResponse(
        { success: false, message: "A valid examination category is required." },
        400
      );
    }

    if (!examinationId) {
      return jsonResponse({
        success: true,
        examinations: await loadExaminations(category),
      });
    }

    if (!mongoose.isValidObjectId(examinationId)) {
      return jsonResponse(
        { success: false, message: "Invalid examination ID." },
        400
      );
    }

    const examination = await findExamination(examinationId, category);

    if (!examination) {
      return jsonResponse(
        { success: false, message: "Examination not found." },
        404
      );
    }

    const students = await findEligibleStudents(examination, category);

    
const classIds = [
  ...new Set(
    students
      .map((student) => {
        const value = student.currentClass;
        return value ? String(value._id || value) : null;
      })
      .filter(Boolean)
  ),
];

const classes = classIds.length
  ? await ClassModel.find({
      _id: {
        $in: classIds.map((id) => new mongoose.Types.ObjectId(id)),
      },
    })
      .select("_id name title")
      .lean()
  : [];

const classNameMap = new Map(
  classes.map((item) => [
    String(item._id),
    item.name || item.title || "Unknown class",
  ])
);

    const credentials = await ExaminationCredential.find({
      examination: examination._id,
      category,
    })
      .select("student isActive generatedAt retakeCount lastRetakeAuthorizedAt")
      .lean();

    const credentialMap = new Map(
      credentials.map((credential) => [
        String(credential.student),
        credential,
      ])
    );

   
let latestAttempts = new Map();
let originalAttempts = new Map();
let retakeAttempts = new Map();
let currentExamAttempts = new Map();

let previousCommonEntranceStudentIds = new Set();
let authorizedCommonEntranceStudentIds = new Set();
let commonEntranceAuthorizationMap = new Map();

const studentIds = students.map((student) => student._id);

if (category === "SCHOOL_STUDENTS") {
  if (examination.isRetakeExamination === true) {
    // Get attempts made specifically in this retake examination.
    retakeAttempts = await getLatestAttempts(
      [examination._id],
      studentIds
    );

   // Get attempts made in the original and related examinations.
const originalExaminationIds = [];

if (examination.originalExamination) {
  originalExaminationIds.push(
    examination.originalExamination
  );
}

const subjectId = getExaminationSubjectId(examination);
const session = examination.examinationSession;

if (subjectId && session) {
  const matchingOriginalExaminations = await Examination.find({
    category: "SCHOOL_STUDENTS",
    subject: subjectId,
    examinationSession: session,
    isRetakeExamination: { $ne: true },
  })
    .select("_id")
    .lean();

  originalExaminationIds.push(
    ...matchingOriginalExaminations.map((item) => item._id)
  );
}

// Include all retake schedules linked to this original examination.
if (examination.originalExamination) {
  const linkedRetakeExaminations = await Examination.find({
    category: "SCHOOL_STUDENTS",
    isRetakeExamination: true,
    originalExamination: examination.originalExamination,
  })
    .select("_id")
    .lean();

  originalExaminationIds.push(
    ...linkedRetakeExaminations.map((item) => item._id)
  );
}

const uniqueOriginalExaminationIds = [
  ...new Map(
    originalExaminationIds.map((id) => [String(id), id])
  ).values(),
];

originalAttempts = await getLatestAttempts(
  uniqueOriginalExaminationIds,
  studentIds
);
    // The original attempt is used for previous-attempt
    // information and student identification.
    latestAttempts = originalAttempts;
  } else {
    // Preserve the existing behaviour for regular examinations.
    latestAttempts = await getLatestAttempts(
      await findRelevantSchoolExaminations(examination),
      studentIds
    );
  }
} else {
  // Retrieve each student's latest history across all Common Entrance examinations.
  const commonEntranceExaminations = await Examination.find({
    category: "COMMON_ENTRANCE",
  })
    .select("_id")
    .lean();

  latestAttempts = await getLatestAttempts(
    commonEntranceExaminations.map((item) => item._id),
    studentIds
  );

  // Keep the selected examination's attempts separate for authorization.
  currentExamAttempts = await getLatestAttempts(
    [examination._id],
    studentIds
  );
  // Identify students who have completed any Common Entrance examination.
const previousCommonEntranceStudentIdsResult =
  await ExaminationAttempt.distinct("student", {
    examination: {
      $in: commonEntranceExaminations.map((item) => item._id),
    },
    student: { $in: studentIds },
    status: { $in: FINISHED_ATTEMPT_STATUSES },
  });

previousCommonEntranceStudentIds = new Set(
  previousCommonEntranceStudentIdsResult.map((id) => String(id))
);

// Identify students authorized specifically for this examination.
const currentExamAuthorizations =
  await CommonEntranceAuthorization.find({
    examination: examination._id,
    candidate: { $in: studentIds },
  })
    .select("candidate authorizedAt isActive")
    .lean();

commonEntranceAuthorizationMap = new Map(
  currentExamAuthorizations.map((item) => [
    String(item.candidate),
    item,
  ])
);

authorizedCommonEntranceStudentIds = new Set(
  currentExamAuthorizations
    .filter((item) => item.isActive === true)
    .map((item) => String(item.candidate))
);
}
    return jsonResponse({
      success: true,
      students: students.map((student) => {
        const credential = credentialMap.get(String(student._id));
        const attempt = latestAttempts.get(String(student._id));

        const retakeAttempt = retakeAttempts.get(String(student._id));
        const currentExamAttempt =
          category === "COMMON_ENTRANCE"
            ? currentExamAttempts.get(String(student._id))
            : attempt;

       const attemptSubmittedAt = currentExamAttempt?.submittedAt
      ? new Date(currentExamAttempt.submittedAt).getTime()
      : NaN;

const scheduleStart = examination.availabilityStart
  ? new Date(examination.availabilityStart).getTime()
  : NaN;

const scheduleEnd = examination.availabilityEnd
  ? new Date(examination.availabilityEnd).getTime()
  : NaN;

const commonEntranceAuthorization =
  category === "COMMON_ENTRANCE"
    ? commonEntranceAuthorizationMap.get(String(student._id))
    : null;

const authorizationGrantedAt =
  commonEntranceAuthorization?.authorizedAt
    ? new Date(commonEntranceAuthorization.authorizedAt).getTime()
    : NaN;

const hasCompletedAttemptInCurrentExamWindow =
  category === "COMMON_ENTRANCE" &&
  Boolean(currentExamAttempt) &&
  FINISHED_ATTEMPT_STATUSES.includes(
    String(currentExamAttempt.status || "").toUpperCase()
  ) &&
  commonEntranceAuthorization?.isActive === false &&
  Number.isFinite(authorizationGrantedAt) &&
  Number.isFinite(attemptSubmittedAt) &&
  Number.isFinite(scheduleStart) &&
  Number.isFinite(scheduleEnd) &&
  attemptSubmittedAt > authorizationGrantedAt &&
  attemptSubmittedAt >= scheduleStart &&
  attemptSubmittedAt < scheduleEnd;

const authorizationAttempt =
  examination.isRetakeExamination === true
    ? retakeAttempt
    : category === "COMMON_ENTRANCE"
      ? currentExamAttempt
      : attempt;

        return {
          _id: String(student._id),
          isRetakeExamination: examination.isRetakeExamination === true,
          studentId: student.studentId,
          fullName: student.fullName,
          currentClass: student.currentClass
            ? classNameMap.get(
                String(student.currentClass._id || student.currentClass)
                ) || "Unknown class"
            : null,
         hasExaminationPassword:
  category === "SCHOOL_STUDENTS" && Boolean(credential?.isActive),

        generatedAt:
        category === "SCHOOL_STUDENTS"
            ? credential?.generatedAt || null
            : null,

        retakeCount:
        category === "SCHOOL_STUDENTS"
            ? credential?.retakeCount || 0
            : 0,

        lastRetakeAuthorizedAt:
        category === "SCHOOL_STUDENTS"
            ? credential?.lastRetakeAuthorizedAt || null
            : null,
            hasCompletedAttemptInCurrentExamWindow,
            hasPreviousCommonEntranceAttempt:
            category === "COMMON_ENTRANCE" &&
            previousCommonEntranceStudentIds.has(String(student._id)),

          isAuthorizedForCurrentExamination:
            category === "COMMON_ENTRANCE" &&
            authorizedCommonEntranceStudentIds.has(String(student._id)),
          // Original examination history.
          hasPreviousAttempt: Boolean(attempt),
          previousAttemptId: attempt ? String(attempt._id) : null,
          previousAttemptNumber: attempt?.attemptNumber ?? null,
          previousAttemptStatus: attempt?.status ?? null,
          previousScore: attempt?.score ?? null,
          previousPercentage: attempt?.percentage ?? null,

          // Retake examination history.
          hasRetakeAttempt: Boolean(retakeAttempt),
          retakeAttemptId: retakeAttempt
            ? String(retakeAttempt._id)
            : null,
          retakeAttemptNumber: retakeAttempt?.attemptNumber ?? null,
          retakeAttemptStatus: retakeAttempt?.status ?? null,
          retakeScore: retakeAttempt?.score ?? null,
          retakePercentage: retakeAttempt?.percentage ?? null,

          // Authorization must always follow the relevant attempt.
          retakeAuthorized: Boolean(authorizationAttempt?.retakeAuthorized),
        };
      }),
    });
  } catch (error) {
    console.error("Load security-code data error:", error);

    return jsonResponse(
      { success: false, message: "Unable to load security-code data." },
      500
    );
  }
}

export async function POST(request) {
  try {
    const authResult = await authorize(request);
    if (authResult.response) return authResult.response;

    const { admin } = authResult;
    const adminId = getAdminId(admin);

    if (!adminId || !mongoose.isValidObjectId(String(adminId))) {
      return jsonResponse(
        { success: false, message: "Unable to identify the administrator." },
        401
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonResponse(
        { success: false, message: "Invalid JSON request body." },
        400
      );
    }

    const {
      action,
      category,
      examinationId,
      studentId,
      studentIds,
      reason,
      confirmed,
    } = body || {};

    if (!validCategory(category)) {
      return jsonResponse(
        { success: false, message: "Invalid examination category." },
        400
      );
    }

    if (
      typeof examinationId !== "string" ||
      !mongoose.isValidObjectId(examinationId)
    ) {
      return jsonResponse(
        { success: false, message: "A valid examination ID is required." },
        400
      );
    }

    await connectDB();

    const examination = await findExamination(examinationId, category);

    if (!examination) {
      return jsonResponse(
        { success: false, message: "Examination not found in this category." },
        404
      );
    }

   
    if (action === "recoverCredentials") {
      // Recover existing credentials only. Never generate or replace credentials here.
      const codeRecord = await SecurityCode.findOne({
        examination: examination._id,
        category,
        isActive: true,
      }).select("+codeEncrypted");

      let securityCode = null;
      let securityCodeUnavailable = false;

      if (codeRecord?.codeEncrypted) {
        try {
          securityCode = decryptCredential(codeRecord.codeEncrypted);
        } catch (error) {
          console.error("Security-code decryption error:", error);
          return jsonResponse(
            {
              success: false,
              message:
                "The saved security code could not be decrypted. Check the encryption key and stored data.",
            },
            500
          );
        }
      } else {
        securityCodeUnavailable = true;
      }

      let credentials = [];
      let unavailablePasswordCount = 0;

      if (category === "SCHOOL_STUDENTS") {
        if (
          studentIds !== undefined &&
          (!Array.isArray(studentIds) ||
            studentIds.length === 0 ||
            studentIds.length > MAX_SELECTED_STUDENTS ||
            studentIds.some(
              (id) =>
                typeof id !== "string" ||
                !mongoose.isValidObjectId(id)
            ))
        ) {
          return jsonResponse(
            {
              success: false,
              message:
                "studentIds must be a non-empty list of valid student IDs, with no more than 500 students.",
            },
            400
          );
        }

        const eligibleStudents = await findEligibleStudents(
          examination,
          category
        );

        const eligibleMap = new Map(
          eligibleStudents.map((student) => [
            String(student._id),
            student,
          ])
        );

        const selectedStudents =
          studentIds === undefined
            ? eligibleStudents
            : studentIds
                .map((id) => eligibleMap.get(String(id)))
                .filter(Boolean);

        if (
          studentIds !== undefined &&
          selectedStudents.length !==
            new Set(studentIds.map(String)).size
        ) {
          return jsonResponse(
            {
              success: false,
              message:
                "One or more selected students are not eligible for this examination.",
            },
            400
          );
        }

        if (selectedStudents.length) {
          const selectedStudentIds = selectedStudents.map(
            (student) => student._id
          );

          const savedCredentials = await ExaminationCredential.find({
            examination: examination._id,
            category,
            student: { $in: selectedStudentIds },
            isActive: true,
          })
            .select(
            "student generatedAt +passwordEncrypted"
            )
            .lean();

          const credentialMap = new Map(
            savedCredentials.map((credential) => [
              String(credential.student),
              credential,
            ])
          );

          for (const student of selectedStudents) {
            const saved = credentialMap.get(String(student._id));

            if (!saved?.passwordEncrypted) {
              unavailablePasswordCount += 1;
              continue;
            }

            try {
              credentials.push({
                studentDatabaseId: String(student._id),
                studentId: student.studentId,
                fullName: student.fullName,
                examinationPassword: decryptCredential(
                  saved.passwordEncrypted
                ),
                generatedAt: saved.generatedAt || null,
              });
            } catch (error) {
              console.error(
                `Password decryption error for student ${student.studentId}:`,
                error
              );

              return jsonResponse(
                {
                  success: false,
                  message:
                    "A saved student password could not be decrypted. Check the encryption key and stored data.",
                },
                500
              );
            }
          }
        }
      }

      return jsonResponse({
        success: true,
        message:
          "Existing credentials retrieved. No credentials were generated or replaced.",
        category,
        examinationId: String(examination._id),
        examinationTitle: examination.title,
        securityCode,
        securityCodeUnavailable,
        credentials,
        recoveredCount: credentials.length,
        unavailablePasswordCount,
        warning:
          securityCodeUnavailable || unavailablePasswordCount > 0
            ? "Some credentials are unavailable. Older records created before encryption was enabled cannot be recovered from password hashes alone."
            : null,
            });
    }

    if (action === "generate") {
      const existing = await SecurityCode.findOne({
        examination: examination._id,
      }).select("_id isActive");

      if (existing?.isActive) {
        return jsonResponse(
          {
            success: false,
            codeAlreadyExists: true,
            message:
              "An active security code already exists for this examination. It was not replaced.",
          },
          409
        );
      }

      if (!isWithinAccessWindow(examination)) {
  return jsonResponse(
    {
      success: false,
      message:
        "A security code can only be generated while the examination is published or ongoing and its access window is open.",
    },
    409
  );
}

      const securityCode = generateSecurityCode();
      const codeHash = await bcrypt.hash(securityCode, 12);
      const codeEncrypted = encryptCredential(securityCode);

      if (existing) {
        await SecurityCode.updateOne(
          { _id: existing._id, isActive: false },
          {
           $set: {
            category,
            codeHash,
            codeEncrypted,
            generatedBy: adminId,
            generatedAt: new Date(),
            isActive: true,
          },
          },
          { runValidators: true }
        );
      } else {
        try {
          await SecurityCode.create({
          examination: examination._id,
          category,
          codeHash,
          codeEncrypted,
          generatedBy: adminId,
          generatedAt: new Date(),
          isActive: true,
        });
        } catch (error) {
          if (error?.code === 11000) {
            return jsonResponse(
              {
                success: false,
                codeAlreadyExists: true,
                message:
                  "A security code was created concurrently. Reload the page before trying again.",
              },
              409
            );
          }

          throw error;
        }
      }

      return jsonResponse({
        success: true,
        message:
          "Security code generated. Save it securely; the plaintext code will not be shown again.",
        securityCode,
      });
    }


if (action === "generateStudentPasswords") {
  if (category !== "SCHOOL_STUDENTS") {
    return jsonResponse(
      {
        success: false,
        message:
          "Individual examination passwords are only available for School Students. Common Entrance students use their existing account password and the examination security code.",
      },
      403
    );
  }

  if (!isWithinAccessWindow(examination)) {
    return jsonResponse(
      {
        success: false,
        message:
          "The examination must be published or ongoing and currently within its configured access window.",
      },
      409
    );
  }

  if (
    studentIds !== undefined &&
    (!Array.isArray(studentIds) ||
      studentIds.length === 0 ||
      studentIds.length > MAX_SELECTED_STUDENTS ||
      studentIds.some((id) => !mongoose.isValidObjectId(id)))
  ) {
    return jsonResponse(
      {
        success: false,
        message:
          "studentIds must be a non-empty list of valid student IDs, with no more than 500 students.",
      },
      400
    );
  }

  const eligibleStudents = await findEligibleStudents(
    examination,
    category
  );

  const eligibleMap = new Map(
    eligibleStudents.map((student) => [
      String(student._id),
      student,
    ])
  );

  const selectedStudents =
    studentIds === undefined
      ? eligibleStudents
      : studentIds
          .map((id) => eligibleMap.get(String(id)))
          .filter(Boolean);

  if (
    studentIds !== undefined &&
    selectedStudents.length !==
      new Set(studentIds.map(String)).size
  ) {
    return jsonResponse(
      {
        success: false,
        message:
          "One or more selected students are not eligible for this examination.",
      },
      400
    );
  }

  if (!selectedStudents.length) {
    return jsonResponse(
      {
        success: false,
        message: "No eligible students were found.",
      },
      404
    );
  }

  // Find all matching School Students examinations so that
  // previous attempts can be identified.
  const matchingExaminationIds =
    await findRelevantSchoolExaminations(examination);

  const credentials = [];
  let skippedCount = 0;
  let authorizedCount = 0;

  for (const student of selectedStudents) {
    const latestAttempt = await ExaminationAttempt.findOne({
      examination: { $in: matchingExaminationIds },
      student: student._id,
    }).sort({ createdAt: -1, _id: -1 });

    // Check whether this student already has a credential
    // for the current examination.
    const existing = await ExaminationCredential.findOne({
      examination: examination._id,
      student: student._id,
      category,
    }).select("_id isActive");

    let isRetake = false;

    if (latestAttempt) {
      // An unfinished attempt must never receive another password.
      if (
        !FINISHED_ATTEMPT_STATUSES.includes(
          latestAttempt.status
        )
      ) {
        skippedCount += 1;
        continue;
      }

      // Do not authorize the same completed attempt twice.
      if (latestAttempt.retakeAuthorized === true) {
        skippedCount += 1;
        continue;
      }

      isRetake = true;
    } else if (existing?.isActive) {
      // First-time student who already has an active password.
      skippedCount += 1;
      continue;
    }

    const password = generateStudentPassword();
    const passwordHash = await bcrypt.hash(password, 12);
    const passwordEncrypted = encryptCredential(password);
    const now = new Date();

    // For a completed attempt, record the authorization first.
    // This prevents issuing a retake password without recording
    // the authorization against the previous attempt.
    if (isRetake) {
      const authorizationResult =
        await ExaminationAttempt.updateOne(
          {
            _id: latestAttempt._id,
            retakeAuthorized: { $ne: true },
            status: { $in: FINISHED_ATTEMPT_STATUSES },
          },
          {
            $set: {
              retakeAuthorized: true,
              retakeAuthorizedAt: now,
              retakeAuthorizedBy: adminId,
              retakeReason:
                "Retake authorized during examination password generation.",
            },
          },
          { runValidators: true }
        );

      if (authorizationResult.modifiedCount !== 1) {
        skippedCount += 1;
        continue;
      }
    }

    try {
      if (existing) {
        const updateData = {
          $set: {
            category,
            passwordHash,
            passwordEncrypted,
            generatedBy: adminId,
            generatedAt: now,
            isActive: true,
          },
        };

        if (isRetake) {
          updateData.$set.lastRetakeAuthorizedAt = now;
          updateData.$set.lastRetakeAuthorizedBy = adminId;
          updateData.$inc = { retakeCount: 1 };
        }

        const result = await ExaminationCredential.updateOne(
          { _id: existing._id },
          updateData,
          { runValidators: true }
        );

        if (result.modifiedCount !== 1) {
          throw new Error(
            "Unable to update the student's examination credential."
          );
        }
      } else {
        await ExaminationCredential.create({
          examination: examination._id,
          student: student._id,
          category,
          passwordHash,
          passwordEncrypted,
          generatedBy: adminId,
          generatedAt: now,
          isActive: true,
          ...(isRetake
            ? {
                retakeCount: 1,
                lastRetakeAuthorizedAt: now,
                lastRetakeAuthorizedBy: adminId,
              }
            : {}),
        });
      }
    } catch (error) {
      // If credential creation/update fails, undo the authorization
      // so the attempt is not left authorized without a new password.
      if (isRetake) {
        await ExaminationAttempt.updateOne(
          {
            _id: latestAttempt._id,
            retakeAuthorized: true,
            retakeAuthorizedBy: adminId,
            retakeAuthorizedAt: now,
          },
          {
            $set: {
              retakeAuthorized: false,
            },
            $unset: {
              retakeAuthorizedAt: "",
              retakeAuthorizedBy: "",
              retakeReason: "",
            },
          }
        );
      }

      if (error?.code === 11000) {
        skippedCount += 1;
        continue;
      }

      throw error;
    }

    credentials.push({
      studentDatabaseId: String(student._id),
      studentId: student.studentId,
      fullName: student.fullName,
      examinationPassword: password,
      isRetake,
    });

    if (isRetake) {
      authorizedCount += 1;
    }
  }

  return jsonResponse({
    success: true,
    message:
      credentials.length > 0
        ? "Examination passwords generated successfully. Save or securely distribute the passwords."
        : "No new passwords were generated. The selected students may already have active passwords, unfinished attempts, or existing retake authorizations.",
    generatedCount: credentials.length,
    authorizedRetakeCount: authorizedCount,
    skippedCount,
    credentials,
  });
}


if (action === "authorizeSelectedRetakes") {
  if (category !== "COMMON_ENTRANCE") {
    return jsonResponse(
      {
        success: false,
        message:
          "Bulk retake authorization is only available for Common Entrance.",
      },
      403
    );
  }

  if (
    !Array.isArray(studentIds) ||
    studentIds.length === 0 ||
    studentIds.length > MAX_SELECTED_STUDENTS ||
    studentIds.some(
      (id) =>
        typeof id !== "string" ||
        !mongoose.isValidObjectId(id)
    ) ||
    new Set(studentIds).size !== studentIds.length
  ) {
    return jsonResponse(
      {
        success: false,
        message:
          "Select between 1 and 500 valid, unique students.",
      },
      400
    );
  }

  if (confirmed !== true) {
    return jsonResponse(
      {
        success: false,
        message:
          "Administrator confirmation is required.",
      },
      400
    );
  }

  if (!isWithinAccessWindow(examination)) {
    return jsonResponse(
      {
        success: false,
        message:
          "Retakes can only be authorized while the examination is published or ongoing and its access window is open.",
      },
      409
    );
  }

  const eligibleStudents = await findEligibleStudents(
    examination,
    category
  );

  const eligibleMap = new Map(
    eligibleStudents.map((student) => [
      String(student._id),
      student,
    ])
  );

  const selectedStudents = studentIds.map((id) =>
    eligibleMap.get(id)
  );

  if (selectedStudents.some((student) => !student)) {
    return jsonResponse(
      {
        success: false,
        message:
          "One or more selected students are not eligible for this examination.",
      },
      400
    );
  }

 
  const matchingExaminations = await Examination.find({
    category: "COMMON_ENTRANCE",
  })
    .select("_id")
    .lean();

  const matchingExaminationIds = matchingExaminations.map(
    (item) => item._id
  );

  const authorizationTime = new Date();
  const authorizationReason =
    "Admin-approved Common Entrance access";

  const operations = [];

  for (const student of selectedStudents) {
    const previousAttempt = await ExaminationAttempt.findOne({
      examination: { $in: matchingExaminationIds },
      student: student._id,
      status: { $in: FINISHED_ATTEMPT_STATUSES },
    }).sort({ submittedAt: -1, createdAt: -1, _id: -1 });

    if (!previousAttempt) {
      return jsonResponse(
        {
          success: false,
          message:
            `${student.fullName} has no completed previous Common Entrance attempt and does not need authorization.`,
        },
        409
      );
    }

    const existingAuthorization =
      await CommonEntranceAuthorization.findOne({
        examination: examination._id,
        candidate: student._id,
        isActive: true,
      });

    if (existingAuthorization) {
      return jsonResponse(
        {
          success: false,
          message:
            `${student.fullName} is already authorized for this examination.`,
        },
        409
      );
    }

    operations.push({
      updateOne: {
        filter: {
          examination: examination._id,
          candidate: student._id,
        },
        update: {
          $set: {
            authorizedBy: adminId,
            authorizedAt: authorizationTime,
            reason: authorizationReason,
            isActive: true,
          },
        },
        upsert: true,
      },
    });
  }

  const result = await CommonEntranceAuthorization.bulkWrite(
    operations,
    { ordered: true }
  );

  const authorizedCount =
    result.upsertedCount + result.modifiedCount;

  if (authorizedCount !== selectedStudents.length) {
    return jsonResponse(
      {
        success: false,
        message:
          "Some student authorizations could not be completed. Reload the student list and check their authorization status.",
        authorizedCount,
      },
      409
    );
  }

  return jsonResponse({
    success: true,
    message:
      "Common Entrance access authorization successfully recorded for all selected students.",
    authorizedCount,
    authorizedAt: authorizationTime,
  });
}

   if (action === "authorizeRetake") {
  if (
    typeof studentId !== "string" ||
    !mongoose.isValidObjectId(studentId)
  ) {
    return jsonResponse(
      { success: false, message: "A valid student ID is required." },
      400
    );
  }

  const cleanReason = typeof reason === "string" ? reason.trim() : "";

  if (cleanReason.length < 5 || cleanReason.length > 500) {
    return jsonResponse(
      {
        success: false,
        message: "Provide a reason between 5 and 500 characters.",
      },
      400
    );
  }

  if (confirmed !== true) {
    return jsonResponse(
      {
        success: false,
        message: "Explicit administrator confirmation is required.",
      },
      400
    );
  }

  if (!isWithinAccessWindow(examination)) {
    return jsonResponse(
      {
        success: false,
        message:
          "Authorization is only available while the examination is published or ongoing and its access window is open.",
      },
      409
    );
  }

  const eligibleStudents = await findEligibleStudents(
    examination,
    category
  );

  const student = eligibleStudents.find(
    (item) => String(item._id) === studentId
  );

  if (!student) {
    return jsonResponse(
      {
        success: false,
        message: "The student is not eligible for this examination.",
      },
      404
    );
  }

  // COMMON ENTRANCE AUTHORIZATION
if (category === "COMMON_ENTRANCE") {
  // Only authorize another attempt after the student has
  // completed an attempt in this selected examination.
  const previousAttempt = await ExaminationAttempt.findOne({
    examination: examination._id,
    student: student._id,
    status: { $in: FINISHED_ATTEMPT_STATUSES },
  }).sort({
    submittedAt: -1,
    createdAt: -1,
    _id: -1,
  });

  if (!previousAttempt) {
    return jsonResponse(
      {
        success: false,
        message:
          "This student must first complete an attempt in this Common Entrance examination before another authorization can be granted.",
      },
      409
    );
  }

  const existingAuthorization =
    await CommonEntranceAuthorization.findOne({
      examination: examination._id,
      candidate: student._id,
      isActive: true,
    });

  if (existingAuthorization) {
    return jsonResponse(
      {
        success: false,
        message:
          "This student has already been authorized for this Common Entrance examination.",
      },
      409
    );
  }

  const authorizationTime = new Date();

  await CommonEntranceAuthorization.findOneAndUpdate(
    {
      examination: examination._id,
      candidate: student._id,
    },
    {
      $set: {
        authorizedBy: adminId,
        authorizedAt: authorizationTime,
        reason: cleanReason,
        isActive: true,
      },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return jsonResponse({
    success: true,
    message:
      "Common Entrance access authorization recorded successfully.",
    student: {
      _id: String(student._id),
      studentId: student.studentId,
      fullName: student.fullName,
    },
    previousAttemptId: String(previousAttempt._id),
    authorization: {
      examinationId: String(examination._id),
      authorizedAt: authorizationTime,
      reason: cleanReason,
    },
  });
}

  // SCHOOL STUDENTS RETAKE AUTHORIZATION
  const matchingExaminationIds =
    await findRelevantSchoolExaminations(examination);

  const latestAttempt = await ExaminationAttempt.findOne({
    examination: { $in: matchingExaminationIds },
    student: student._id,
  }).sort({ createdAt: -1, _id: -1 });

  if (!latestAttempt) {
    return jsonResponse(
      {
        success: false,
        message:
          "No previous attempt exists for the matching examination. This student does not need retake authorization.",
      },
      409
    );
  }

  if (
    !FINISHED_ATTEMPT_STATUSES.includes(
      String(latestAttempt.status || "").toUpperCase()
    )
  ) {
    return jsonResponse(
      {
        success: false,
        message:
          "The student's latest attempt is not finished, so a retake cannot be authorized yet.",
      },
      409
    );
  }

  if (latestAttempt.retakeAuthorized) {
    return jsonResponse(
      {
        success: false,
        message: "This attempt already has a retake authorization.",
      },
      409
    );
  }

  let newPassword = null;
  let credentialUpdated = false;

  const password = generateStudentPassword();
  const passwordHash = await bcrypt.hash(password, 12);
  const passwordEncrypted = encryptCredential(password);

  const credential = await ExaminationCredential.findOneAndUpdate(
    {
      examination: examination._id,
      student: student._id,
      category,
      isActive: true,
    },
    {
      $set: {
        passwordHash,
        passwordEncrypted,
        generatedBy: adminId,
        generatedAt: new Date(),
        lastRetakeAuthorizedAt: new Date(),
        lastRetakeAuthorizedBy: adminId,
      },
      $inc: { retakeCount: 1 },
    },
    { new: true, runValidators: true }
  );

  if (!credential) {
    return jsonResponse(
      {
        success: false,
        message:
          "The student needs an active examination password before a retake can be authorized. Generate the missing password first.",
      },
      409
    );
  }

  newPassword = password;
  credentialUpdated = true;

  const authorizationTime = new Date();

  const authorizationResult = await ExaminationAttempt.updateOne(
    {
      _id: latestAttempt._id,
      retakeAuthorized: { $ne: true },
      status: { $in: FINISHED_ATTEMPT_STATUSES },
    },
    {
      $set: {
        retakeAuthorized: true,
        retakeAuthorizedAt: authorizationTime,
        retakeAuthorizedBy: adminId,
        retakeReason: cleanReason,
      },
    },
    { runValidators: true }
  );

  if (authorizationResult.modifiedCount !== 1) {
    return jsonResponse(
      {
        success: false,
        message:
          "The attempt changed while authorization was being processed. Reload the student list and try again.",
        credentialUpdated,
      },
      409
    );
  }

  return jsonResponse({
    success: true,
    message:
      "Retake authorization recorded. The previous attempt and result have been preserved. A separate attempt must be created when the student starts the retake.",
    student: {
      _id: String(student._id),
      studentId: student.studentId,
      fullName: student.fullName,
      isRetakeExamination:
        examination.isRetakeExamination === true,
    },
    previousAttemptId: String(latestAttempt._id),
    previousAttemptNumber: latestAttempt.attemptNumber,
    examinationPassword: newPassword,
    retakeReason: cleanReason,
    retakeAuthorizedAt: authorizationTime,
  });
}
    return jsonResponse(
      { success: false, message: "Unsupported action." },
      400
    );
  } catch (error) {
    console.error("Security-code action error:", error);

    return jsonResponse(
      { success: false, message: "Unable to complete the requested security-code action." },
      500
    );
  }
}
