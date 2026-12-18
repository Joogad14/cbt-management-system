import mongoose from "mongoose";

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Class name is required"],
      trim: true,
    },

    code: {
      type: String,
      required: [true, "Class code is required"],
      trim: true,
      uppercase: true,
    },

    category: {
      type: String,
      required: [true, "Class category is required"],
      enum: ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"],
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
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

/*
 * A class code must be unique within its category.
 *
 * Example:
 * SCHOOL_STUDENTS + JSS1
 * cannot be duplicated.
 *
 * But a different category could theoretically
 * use the same code.
 */
classSchema.index(
  { category: 1, code: 1 },
  { unique: true }
);

const ClassModel =
  mongoose.models.Class ||
  mongoose.model("Class", classSchema);

export default ClassModel;