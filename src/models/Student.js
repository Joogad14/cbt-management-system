import mongoose from "mongoose";

const promotionHistorySchema = new mongoose.Schema(
  {
    fromClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    toClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    promotedAt: {
      type: Date,
      default: Date.now,
    },

    promotedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },
  { _id: true }
);

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    fullName: {
      type: String,
      required: [true, "Student full name is required"],
      trim: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    gender: {
      type: String,
      enum: ["MALE", "FEMALE", ""],
      default: "",
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    studentType: {
      type: String,
      enum: ["SCHOOL_STUDENT", "COMMON_ENTRANCE"],
      required: true,
      default: "SCHOOL_STUDENT",
    },

    currentClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      default: null,
    },

    // Parent / Guardian Information
    parentGuardianName: {
      type: String,
      trim: true,
      default: "",
    },

    parentGuardianEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },

    parentGuardianPhone: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE"],
      default: "ACTIVE",
    },

    admissionDate: {
      type: Date,
      default: Date.now,
    },

    promotionHistory: {
      type: [promotionHistorySchema],
      default: [],
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const Student =
  mongoose.models.Student || mongoose.model("Student", studentSchema);

export default Student;