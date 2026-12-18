import mongoose from "mongoose";

const securityCodeSchema = new mongoose.Schema(
  {
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
      unique: true,
      index: true,
    },

    category: {
      type: String,
      enum: ["SCHOOL_STUDENTS", "COMMON_ENTRANCE"],
      required: true,
      index: true,
    },

    
    codeHash: {
      type: String,
      required: true,
      select: false,
    },

    // Encrypted copy for authorized administrator recovery.
    // Existing records will not have this field until updated.
    codeEncrypted: {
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
  },
  { timestamps: true }
);

const SecurityCode =
  mongoose.models.SecurityCode ||
  mongoose.model("SecurityCode", securityCodeSchema);

export default SecurityCode;