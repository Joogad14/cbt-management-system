import mongoose from "mongoose";

const commonEntranceCredentialSchema = new mongoose.Schema(
  {
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      unique: true,
    },

    // One-way password hash used for authentication
    passwordHash: {
      type: String,
      required: true,
    },

    // Encrypted version used only when an authorized administrator
    // needs to reveal the examination password.
    encryptedPassword: {
      type: String,
      required: true,
    },

    // Whether the examination credential has already been used
    isUsed: {
      type: Boolean,
      default: false,
    },

    // When the candidate submitted the examination
    submittedAt: {
      type: Date,
      default: null,
    },

    // Password reset information
    passwordResetAt: {
      type: Date,
      default: null,
    },

    passwordResetBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },

    // Administrator who originally created the credential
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

const CommonEntranceCredential =
  mongoose.models.CommonEntranceCredential ||
  mongoose.model(
    "CommonEntranceCredential",
    commonEntranceCredentialSchema
  );

export default CommonEntranceCredential;