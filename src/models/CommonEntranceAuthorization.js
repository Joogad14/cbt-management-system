
import mongoose from "mongoose";

const commonEntranceAuthorizationSchema = new mongoose.Schema(
  {
    examination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Examination",
      required: true,
    },

    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    authorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },

    authorizedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    reason: {
      type: String,
      default: "Admin-approved access",
      trim: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// A candidate can have only one authorization record
// per Common Entrance examination.
commonEntranceAuthorizationSchema.index(
  { examination: 1, candidate: 1 },
  { unique: true }
);

const CommonEntranceAuthorization =
  mongoose.models.CommonEntranceAuthorization ||
  mongoose.model(
    "CommonEntranceAuthorization",
    commonEntranceAuthorizationSchema
  );

export default CommonEntranceAuthorization;
