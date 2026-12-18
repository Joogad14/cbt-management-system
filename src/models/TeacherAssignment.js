import mongoose from "mongoose";

const teacherAssignmentSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: [true, "Teacher is required"],
    },

    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: [true, "Class is required"],
    },

    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: [true, "Subject is required"],
    },

    category: {
      type: String,
      required: [true, "Assignment category is required"],
      enum: ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"],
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
 * Prevent the same teacher from being assigned
 * to the same class and subject more than once.
 *
 * This DOES NOT prevent multiple teachers from
 * teaching the same class and subject.
 */
teacherAssignmentSchema.index(
  {
    teacher: 1,
    class: 1,
    subject: 1,
  },
  {
    unique: true,
  }
);

const TeacherAssignment =
  mongoose.models.TeacherAssignment ||
  mongoose.model(
    "TeacherAssignment",
    teacherAssignmentSchema
  );

export default TeacherAssignment;