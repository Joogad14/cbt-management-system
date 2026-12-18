import mongoose from "mongoose";

/* -------------------------------------------------------
   QUESTION OPTION
------------------------------------------------------- */

const questionOptionSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      enum: ["A", "B", "C", "D"],
      required: true,
    },

    /*
     * Rich-text content for the option.
     * Can contain formatted text and equations.
     */
    content: {
      type: String,
      trim: true,
      default: "",
    },

    /*
     * Optional image attached to the option.
     *
     * The actual image file should NOT be stored in MongoDB.
     * We store its uploaded URL/reference instead.
     */
    image: {
      url: {
        type: String,
        trim: true,
        default: "",
      },

      alt: {
        type: String,
        trim: true,
        default: "",
      },

      width: {
        type: Number,
        default: null,
      },

      height: {
        type: Number,
        default: null,
      },

      alignment: {
        type: String,
        enum: ["LEFT", "CENTER", "RIGHT"],
        default: "LEFT",
      },

      /*
       * Original uploaded file size in bytes.
       * This allows us to retain information about the
       * image that was uploaded.
       */
      size: {
        type: Number,
        default: null,
      },
    },
  },
  { _id: false }
);

/* -------------------------------------------------------
   QUESTION IMAGE
------------------------------------------------------- */

const questionImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },

    alt: {
      type: String,
      trim: true,
      default: "",
    },

    width: {
      type: Number,
      default: null,
    },

    height: {
      type: Number,
      default: null,
    },

    alignment: {
      type: String,
      enum: ["LEFT", "CENTER", "RIGHT"],
      default: "LEFT",
    },

    /*
     * Original uploaded image size in bytes.
     */
    size: {
      type: Number,
      default: null,
    },
  },
  { _id: false }
);

/* -------------------------------------------------------
   QUESTION SCHEMA
------------------------------------------------------- */

const questionSchema = new mongoose.Schema(
  {
    /* ---------------------------------------------------
       QUESTION BANK SECTION
    --------------------------------------------------- */

    category: {
      type: String,
      required: [true, "Question category is required"],
      enum: [
        "SCHOOL_STUDENTS",
        "COMMON_ENTRANCE",
      ],
      index: true,
    },

    /* ---------------------------------------------------
       SESSION
       Example: 2026/2027
    --------------------------------------------------- */

    session: {
      type: String,
      required: [true, "Session is required"],
      trim: true,
      index: true,
    },

    /* ---------------------------------------------------
       SUBJECT
    --------------------------------------------------- */

    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: [true, "Subject is required"],
      index: true,
    },

    /* ---------------------------------------------------
       CLASSES
       
       Multiple classes can use one question.

       Example:
       JSS1A
       JSS1B
       JSS1C
    --------------------------------------------------- */

    classes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Class",
      },
    ],

    /*
     * General academic level.
     *
     * Examples:
     * JSS1
     * JSS2
     * JSS3
     * SSS1
     * SSS2
     * SSS3
     */
    level: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    /* ---------------------------------------------------
       TOPIC
    --------------------------------------------------- */

    topic: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    /* ---------------------------------------------------
       QUESTION TYPE
    --------------------------------------------------- */

    questionType: {
      type: String,
      required: true,

      enum: [
        "MULTIPLE_CHOICE",
        "TRUE_FALSE",
        "FILL_GAP",

        /*
         * These are reserved for future expansion.
         * We don't have to build their editors yet.
         */
        "SHORT_ANSWER",
        "ESSAY",
        "MATCHING",
        "MULTIPLE_RESPONSE",
      ],

      default: "MULTIPLE_CHOICE",

      index: true,
    },

    /* ---------------------------------------------------
       DIFFICULTY
    --------------------------------------------------- */

    difficulty: {
      type: String,

      enum: [
        "EASY",
        "MEDIUM",
        "HARD",
      ],

      default: "MEDIUM",

      index: true,
    },

    /* ---------------------------------------------------
       MARKS
    --------------------------------------------------- */

    marks: {
      type: Number,
      required: [true, "Marks are required"],
      min: [1, "Marks must be at least 1"],
      default: 1,
    },

    /* ---------------------------------------------------
       QUESTION CONTENT
       
       Stored as rich HTML.

       Example:
       <p>Solve <strong>x² + 2x = 0</strong></p>

       Equations can later be represented using
       LaTeX/math markup.
    --------------------------------------------------- */

    content: {
      type: String,
      required: [true, "Question content is required"],
      trim: true,
    },

    contentFormat: {
      type: String,
      enum: ["RICH_TEXT"],
      default: "RICH_TEXT",
    },

    /* ---------------------------------------------------
       QUESTION IMAGES
    --------------------------------------------------- */

    images: {
      type: [questionImageSchema],
      default: [],
    },

    /* ---------------------------------------------------
       MULTIPLE CHOICE OPTIONS
    --------------------------------------------------- */

    options: {
      type: [questionOptionSchema],
      default: [],
    },

    /* ---------------------------------------------------
       CORRECT ANSWER
       
       MULTIPLE_CHOICE:
       A / B / C / D

       TRUE_FALSE:
       TRUE / FALSE
    --------------------------------------------------- */

    correctAnswer: {
      type: String,
      trim: true,
      default: "",
    },

    /* ---------------------------------------------------
       FILL IN THE GAP

       Example:

       Question:
       AI solves _____.

       acceptedAnswers:
       [
         "problems",
         "problem"
       ]
    --------------------------------------------------- */

    acceptedAnswers: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      default: [],
    },

    /*
     * false = case-insensitive
     * true  = case-sensitive
     */
    caseSensitive: {
      type: Boolean,
      default: false,
    },

    /* ---------------------------------------------------
       EXPLANATION
    --------------------------------------------------- */

    explanation: {
      type: String,
      trim: true,
      default: "",
    },

    /* ---------------------------------------------------
       QUESTION STATUS
    --------------------------------------------------- */

    status: {
      type: String,

      enum: [
        "DRAFT",
        "ACTIVE",
        "INACTIVE",
      ],

      default: "DRAFT",

      index: true,
    },

    /* ---------------------------------------------------
       QUESTION SOURCE
       
       This tells us how the question entered the system.

       MANUAL:
       Created through Question Editor.

       DOCX:
       Imported from a Word document.
    --------------------------------------------------- */

    source: {
      type: String,

      enum: [
        "MANUAL",
        "DOCX",
      ],

      default: "MANUAL",

      index: true,
    },

    /* ---------------------------------------------------
       IMPORT INFORMATION
       
       Used when questions come from Word documents.

       We don't need this information for manually
       created questions.
    --------------------------------------------------- */

    importInfo: {
      fileName: {
        type: String,
        trim: true,
        default: "",
      },

      /*
       * Original Word document size in bytes.
       */
      fileSize: {
        type: Number,
        default: null,
      },

      /*
       * Unique identifier for an imported document.
       *
       * Several questions from the same Word document
       * can have the same importBatchId.
       */
      importBatchId: {
        type: String,
        trim: true,
        default: "",
      },
    },

        /* ---------------------------------------------------
       CREATED / UPDATED BY
    --------------------------------------------------- */

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: "createdByModel",
    },

    createdByModel: {
      type: String,
      required: true,
      enum: ["Admin", "Teacher"],
      default: "Admin",
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      refPath: "updatedByModel",
    },

    updatedByModel: {
      type: String,
      enum: ["Admin", "Teacher"],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

/* -------------------------------------------------------
   INDEXES
------------------------------------------------------- */

questionSchema.index({
  category: 1,
  session: 1,
  subject: 1,
  status: 1,
});

questionSchema.index({
  category: 1,
  classes: 1,
});

questionSchema.index({
  category: 1,
  questionType: 1,
});

questionSchema.index({
  source: 1,
});

questionSchema.index({
  "importInfo.importBatchId": 1,
});

/* -------------------------------------------------------
   MODEL
------------------------------------------------------- */

const Question =
  mongoose.models.Question ||
  mongoose.model("Question", questionSchema);

export default Question;