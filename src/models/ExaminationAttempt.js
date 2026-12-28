import mongoose from "mongoose";

const examinationAttemptSchema = new mongoose.Schema(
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

    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
    },

    status: {
      type: String,
      enum: [
        "IN_PROGRESS",
        "SUBMITTED",
        "EXPIRED",
        "VOIDED",
      ],
      default: "IN_PROGRESS",
      index: true,
    },

    remainingSeconds: {
  type: Number,
  default: null,
  min: 0,
},

isPaused: {
  type: Boolean,
  default: false,
},

lastHeartbeatAt: {
  type: Date,
  default: null,
},

activeSessionId: {
  type: String,
  default: null,
},
    startedAt: {
      type: Date,
      default: Date.now,
    },

    submittedAt: {
      type: Date,
      default: null,
    },

    // Populated by the examination submission logic.
    answers: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    reviewSnapshot: {
  type: [mongoose.Schema.Types.Mixed],
  default: [],
},

    score: {
      type: Number,
      default: null,
      min: 0,
    },

    totalPossibleMarks: {
      type: Number,
      default: null,
      min: 0,
    },

    percentage: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },

    retakeAuthorized: {
      type: Boolean,
      default: false,
    },

    retakeAuthorizedAt: {
      type: Date,
      default: null,
    },

    retakeAuthorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },

    retakeReason: {
      type: String,
      trim: true,
      default: "",
    },

    previousAttempt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExaminationAttempt",
      default: null,
    },
  },
  { timestamps: true }
);

// Each attempt number must be unique for a student and examination.
examinationAttemptSchema.index(
  { examination: 1, student: 1, attemptNumber: 1 },
  { unique: true }
);

const ExaminationAttempt =
  mongoose.models.ExaminationAttempt ||
  mongoose.model(
    "ExaminationAttempt",
    examinationAttemptSchema
  );

export default ExaminationAttempt;