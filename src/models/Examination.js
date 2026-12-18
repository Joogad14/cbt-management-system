import mongoose from "mongoose";

/*
 * Subject sections for combined Common Entrance examinations.
 * Each section manages its own subject, classes, source sessions,
 * topics, and question count.
 */
const examinationSubjectSectionSchema = new mongoose.Schema(
  {
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: [true, "Subject is required for each subject section"],
    },

    classes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Class",
      },
    ],

    questionSourceSessions: {
      type: [String],
      default: [],
    },

    topics: {
      type: [String],
      default: [],
    },

    useAllTopics: {
      type: Boolean,
      default: true,
    },

    questionCount: {
      type: Number,
      required: true,
      min: [1, "Question count must be at least 1"],
    },

    totalPossibleMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true }
);

/*
 * Main examination schema.
 */
const examinationSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      enum: ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Examination title is required"],
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    examinationSession: {
      type: String,
      required: [true, "Examination session is required"],
      trim: true,
      index: true,
    },
    
    
/*
 * Academic assessment fields.
 * These fields apply to School Students examinations only.
 */

examinationTerm: {
  type: String,
  required: function () {
    return this.category === "SCHOOL_STUDENTS";
  },
  enum: [
    "FIRST_TERM",
    "SECOND_TERM",
    "THIRD_TERM",
    "SUMMER_TERM",
  ],
  default: undefined,
  index: true,
},

assessmentType: {
  type: String,
  required: function () {
    return this.category === "SCHOOL_STUDENTS";
  },
  enum: [
    "TEST",
    "QUIZ",
    "NORMAL_EXAMINATION",
    "MOCK_EXAMINATION",
  ],
  default: undefined,
  index: true,
},

assessmentNumber: {
  type: Number,
  required: function () {
    return (
      this.category === "SCHOOL_STUDENTS" &&
      ["TEST", "QUIZ"].includes(this.assessmentType)
    );
  },
  min: [1, "Assessment number must be at least 1"],
  default: undefined,
},

/*
 * Separate retake examination configuration.
 * This feature applies to School Students only.
 */
isRetakeExamination: {
  type: Boolean,
  default: false,
},

originalExamination: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Examination",
  default: null,
  required: function () {
    return (
      this.category === "SCHOOL_STUDENTS" &&
      this.isRetakeExamination === true
    );
  },
},

    /*
     * Legacy single-subject field:
     * Required for School Students only.
     * Common Entrance uses subjectSections instead.
     */
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      default: null,
      index: true,
      required: function () {
        return this.category === "SCHOOL_STUDENTS";
      },
    },

    classes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Class",
      },
    ],

    /*
     * Keep exactly ONE top-level questionSourceSessions field.
     *
     * School Students: at least one session is required.
     * Common Entrance: sessions belong inside each subject section.
     */
    questionSourceSessions: {
      type: [String],
      default: [],
      validate: {
        validator: function (value) {
          if (this.category === "COMMON_ENTRANCE") {
            return Array.isArray(value) && value.length === 0;
          }

          return Array.isArray(value) && value.length > 0;
        },
        message: function () {
          return this.category === "COMMON_ENTRANCE"
            ? "Common Entrance source sessions must be configured inside each subject section."
            : "Select at least one question-source session.";
        },
      },
    },

    topics: {
      type: [String],
      default: [],
    },

    useAllTopics: {
      type: Boolean,
      default: true,
    },

    questionCount: {
      type: Number,
      required: [true, "Question count is required"],
      min: [1, "Question count must be at least 1"],
    },

    /*
     * Common Entrance must contain at least two subject sections.
     */
    subjectSections: {
      type: [examinationSubjectSectionSchema],
      default: [],
      validate: {
        validator: function (value) {
          if (this.category !== "COMMON_ENTRANCE") {
            return true;
          }

          return Array.isArray(value) && value.length >= 2;
        },
        message:
          "A combined Common Entrance examination must contain at least two subject sections.",
      },
    },

    /*
     * Examination schedule.
     */
    examDate: {
      type: Date,
      default: null,
    },

    availabilityStart: {
      type: Date,
      required: [true, "Examination availability start time is required"],
    },

    availabilityEnd: {
      type: Date,
      required: [true, "Examination availability end time is required"],
      validate: {
        validator: function (value) {
          if (!value || !this.availabilityStart) {
            return true;
          }

          return value > this.availabilityStart;
        },
        message: "Availability end time must be after the start time.",
      },
    },

    timeZone: {
      type: String,
      default: "Africa/Lagos",
    },

    durationMinutes: {
      type: Number,
      required: [true, "Examination duration is required"],
      min: [1, "Examination duration must be at least 1 minute"],
    },

    closingBehavior: {
      type: String,
      enum: ["HARD_CLOSE", "AUTO_SUBMIT"],
      default: "HARD_CLOSE",
    },

    shuffleQuestions: {
      type: Boolean,
      default: true,
    },

    shuffleOptions: {
      type: Boolean,
      default: true,
    },

    /*
     * Optional snapshot of the questions selected for this examination.
     */
    questionSnapshot: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    totalPossibleMarks: {
      type: Number,
      default: 0,
      min: 0,
    },

    /*
     * Examination status and audit information.
     */
    status: {
  type: String,
  enum: [
    "DRAFT",
    "PUBLISHED",
    "IN_PROGRESS",
    "COMPLETED",
    "CLOSED",
    "CANCELLED",
  ],
  default: "DRAFT",
},

    publishedAt: {
      type: Date,
      default: null,
    },

    closedAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      trim: true,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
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

/*
 * Indexes.
 */
examinationSchema.index({
  category: 1,
  examinationSession: 1,
});

examinationSchema.index({
  category: 1,
  status: 1,
});

examinationSchema.index({
  subject: 1,
  examinationSession: 1,
});

examinationSchema.index({
  availabilityStart: 1,
  availabilityEnd: 1,
});

/*
 * Prevent model recompilation errors during Next.js development.
 */
const Examination =
  mongoose.models.Examination ||
  mongoose.model("Examination", examinationSchema);

export default Examination;