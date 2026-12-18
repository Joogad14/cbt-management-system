import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      enum: ["SUPER_ADMIN", "EXAMINATION_ADMIN", "CONTENT_ADMIN"],
      default: "EXAMINATION_ADMIN",
    },

    mustChangePassword: {
      type: Boolean,
      default: true,
    },

    resetPasswordToken: {
  type: String,
  default: null,
},

resetPasswordExpires: {
  type: Date,
  default: null,
},

    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Admin",
  default: null,
},
  },
  {
    timestamps: true,
  }
);

const Admin =
  mongoose.models.Admin || mongoose.model("Admin", adminSchema);

export default Admin;