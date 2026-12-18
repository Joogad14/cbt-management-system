import jwt from "jsonwebtoken";
import Admin from "@/models/Admin";
import connectDB from "@/lib/mongodb";
import {
  hasPermission,
} from "@/lib/adminPermissions";

export async function authenticateAdmin(request) {
  try {
    const authHeader =
      request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return {
        success: false,
        status: 401,
        message: "Authentication required.",
      };
    }

    const token =
      authHeader.split(" ")[1];

    if (!token) {
      return {
        success: false,
        status: 401,
        message: "Authentication token is missing.",
      };
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    await connectDB();

    const admin = await Admin.findById(
      decoded.id
    ).select("-password");

    if (!admin) {
      return {
        success: false,
        status: 401,
        message: "Administrator account not found.",
      };
    }

    if (!admin.isActive) {
      return {
        success: false,
        status: 403,
        message: "Your administrator account is inactive.",
      };
    }

    return {
      success: true,
      admin,
    };
  } catch (error) {
    console.error(
      "Admin authentication error:",
      error
    );

    return {
      success: false,
      status: 401,
      message: "Invalid or expired authentication token.",
    };
  }
}

export async function requireAdminPermission(
  request,
  permission
) {
  const auth = await authenticateAdmin(request);

  if (!auth.success) {
    return auth;
  }

  const { admin } = auth;

  if (
    !hasPermission(
      admin.role,
      permission
    )
  ) {
    return {
      success: false,
      status: 403,
      message:
        "You do not have permission to perform this action.",
    };
  }

  return {
    success: true,
    admin,
  };
}

export async function requireSuperAdmin(
  request
) {
  const auth = await authenticateAdmin(request);

  if (!auth.success) {
    return auth;
  }

  if (auth.admin.role !== "SUPER_ADMIN") {
    return {
      success: false,
      status: 403,
      message:
        "Only Super Admin can perform this action.",
    };
  }

  return {
    success: true,
    admin: auth.admin,
  };
}