
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import SystemSettings from "@/models/SystemSettings";
import { requireSuperAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

const DEFAULT_SETTINGS = {
  schoolName: "St. Peter Catholic College",
  schoolMotto: "For Faith • Knowledge • Service",
  schoolLogo: "/images/school-logo.jpeg",
  schoolAddress: "",
  schoolEmail: "",
  schoolPhone: "",
  academicYear: "",
  examinationSession: "",
  defaultDurationMinutes: 30,
  shuffleQuestionsByDefault: true,
  shuffleOptionsByDefault: true,
  defaultClosingBehavior: "HARD_CLOSE",
  requirePasswordChange: true,
  sessionTimeoutMinutes: 60,
  emailNotificationsEnabled: false,
  examinationPublishedNotifications: true,
  resultPublishedNotifications: true,
  reportFooter: "For Faith • Knowledge • Service",
};

function getErrorMessage(error) {
  if (error?.name === "ValidationError") {
    return Object.values(error.errors)
      .map((item) => item.message)
      .join(" ");
  }

  return "Unable to process system settings.";
}

export async function GET(request) {
  try {
    const auth = await requireSuperAdmin(request);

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

    let settings = await SystemSettings.findOne();

    if (!settings) {
      settings = await SystemSettings.create(DEFAULT_SETTINGS);
    }

    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (error) {
    console.error("Load system settings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const auth = await requireSuperAdmin(request);

    if (!auth.success) {
      return NextResponse.json(
        {
          success: false,
          message: auth.message,
        },
        { status: auth.status }
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid settings payload.",
        },
        { status: 400 }
      );
    }

    const allowedFields = Object.keys(DEFAULT_SETTINGS);
    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid settings were provided.",
        },
        { status: 400 }
      );
    }

    const stringFields = [
      "schoolName",
      "schoolMotto",
      "schoolLogo",
      "schoolAddress",
      "schoolEmail",
      "schoolPhone",
      "academicYear",
      "examinationSession",
      "reportFooter",
    ];

    for (const field of stringFields) {
      if (
        field in updates &&
        (typeof updates[field] !== "string" ||
          updates[field].length > 1000)
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid value for ${field}.`,
          },
          { status: 400 }
        );
      }
    }

    for (const field of stringFields) {
      if (field in updates) {
        updates[field] = updates[field].trim();
      }
    }

    if ("schoolName" in updates && !updates.schoolName) {
      return NextResponse.json(
        {
          success: false,
          message: "School name is required.",
        },
        { status: 400 }
      );
    }

    if (
      "schoolEmail" in updates &&
      updates.schoolEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.schoolEmail)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid school email address.",
        },
        { status: 400 }
      );
    }

    if ("schoolEmail" in updates) {
      updates.schoolEmail = updates.schoolEmail.toLowerCase();
    }

    if ("schoolLogo" in updates) {
      const logo = updates.schoolLogo;

      if (
        logo &&
        (
          !logo.startsWith("/") ||
          logo.startsWith("//") ||
          logo.includes("..") ||
          logo.includes("\\") ||
          /[\s?#]/.test(logo)
        )
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Logo path must be a valid local public asset path.",
          },
          { status: 400 }
        );
      }
    }

    if ("defaultDurationMinutes" in updates) {
      const value = Number(updates.defaultDurationMinutes);

      if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > 600
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Default duration must be between 1 and 600 minutes.",
          },
          { status: 400 }
        );
      }

      updates.defaultDurationMinutes = value;
    }

    if ("sessionTimeoutMinutes" in updates) {
      const value = Number(updates.sessionTimeoutMinutes);

      if (
        !Number.isInteger(value) ||
        value < 5 ||
        value > 1440
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Session timeout must be between 5 and 1440 minutes.",
          },
          { status: 400 }
        );
      }

      updates.sessionTimeoutMinutes = value;
    }

    if (
      "defaultClosingBehavior" in updates &&
      !["HARD_CLOSE", "AUTO_SUBMIT"].includes(
        updates.defaultClosingBehavior
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid default examination closing behavior.",
        },
        { status: 400 }
      );
    }

    const booleanFields = [
      "shuffleQuestionsByDefault",
      "shuffleOptionsByDefault",
      "requirePasswordChange",
      "emailNotificationsEnabled",
      "examinationPublishedNotifications",
      "resultPublishedNotifications",
    ];

    for (const field of booleanFields) {
      if (
        field in updates &&
        typeof updates[field] !== "boolean"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: `Invalid value for ${field}.`,
          },
          { status: 400 }
        );
      }
    }

    await connectDB();

    // Update the existing settings document, or create it if missing.
    // Do not combine DEFAULT_SETTINGS with $setOnInsert because that
    // conflicts with fields already included in $set.
    let settings = await SystemSettings.findOne();

    if (!settings) {
      settings = await SystemSettings.create({
        ...DEFAULT_SETTINGS,
        ...updates,
        updatedBy: auth.admin._id,
      });
    } else {
      settings.set({
        ...updates,
        updatedBy: auth.admin._id,
      });

      await settings.save();
    }

    return NextResponse.json({
      success: true,
      message: "System settings saved successfully.",
      settings,
    });
  } catch (error) {
    console.error("Save system settings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 }
    );
  }
}
