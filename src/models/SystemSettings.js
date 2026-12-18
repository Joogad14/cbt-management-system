
import mongoose from "mongoose";

const systemSettingsSchema = new mongoose.Schema(
  {
    schoolName: {
      type: String,
      default: "St. Peter Catholic College",
      trim: true,
    },

    schoolMotto: {
      type: String,
      default: "For Faith • Knowledge • Service",
      trim: true,
    },

    schoolLogo: {
      type: String,
      default: "/images/school-logo.jpeg",
      trim: true,
    },

    schoolAddress: {
      type: String,
      default: "",
      trim: true,
    },

    schoolEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },

    schoolPhone: {
      type: String,
      default: "",
      trim: true,
    },

    academicYear: {
      type: String,
      default: "",
      trim: true,
    },

    examinationSession: {
      type: String,
      default: "",
      trim: true,
    },

    defaultDurationMinutes: {
      type: Number,
      default: 30,
      min: 1,
    },

    shuffleQuestionsByDefault: {
      type: Boolean,
      default: true,
    },

    shuffleOptionsByDefault: {
      type: Boolean,
      default: true,
    },

    defaultClosingBehavior: {
      type: String,
      enum: ["HARD_CLOSE", "AUTO_SUBMIT"],
      default: "HARD_CLOSE",
    },

    requirePasswordChange: {
      type: Boolean,
      default: true,
    },

    sessionTimeoutMinutes: {
      type: Number,
      default: 60,
      min: 5,
    },

    emailNotificationsEnabled: {
      type: Boolean,
      default: false,
    },

    examinationPublishedNotifications: {
      type: Boolean,
      default: true,
    },

    resultPublishedNotifications: {
      type: Boolean,
      default: true,
    },

    reportFooter: {
      type: String,
      default: "For Faith • Knowledge • Service",
      trim: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const SystemSettings =
  mongoose.models.SystemSettings ||
  mongoose.model("SystemSettings", systemSettingsSchema);

export default SystemSettings;
