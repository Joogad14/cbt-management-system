import mongoose from "mongoose";

const examinationCredentialSchema = new mongoose.Schema(
  {
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
      index: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },

    category: {
      type: String,
      enum: ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"],
      required: true,
    },

     
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    // Encrypted copy for authorized administrator recovery.
    // Existing records will not have this field until updated.
    passwordEncrypted: {
      type: String,
      default: null,
      select: false,
    },


    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },

    generatedAt: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    retakeCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastRetakeAuthorizedAt: {
      type: Date,
      default: null,
    },

    lastRetakeAuthorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  { timestamps: true }
);

// One credential record per student for each examination.
examinationCredentialSchema.index(
  { examination: 1, student: 1 },
  { unique: true }
);

const ExaminationCredential =
  mongoose.models.ExaminationCredential ||
  mongoose.model(
    "ExaminationCredential",
    examinationCredentialSchema
  );

export default ExaminationCredential;