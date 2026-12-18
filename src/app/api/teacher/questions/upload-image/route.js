
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import jwt from "jsonwebtoken";
import Teacher from "@/models/Teacher";
import cloudinary from "@/lib/cloudinary";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE = 500 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const ALLOWED_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
];

function getExtension(fileName = "") {
  const parts = fileName.split(".");
  return parts.length > 1
    ? parts.pop().toLowerCase()
    : "";
}

async function authenticateTeacher(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return {
      success: false,
      status: 401,
      message: "Teacher authentication is required.",
    };
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return {
      success: false,
      status: 401,
      message: "Teacher authentication is required.",
    };
  }

  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not configured.");

    return {
      success: false,
      status: 500,
      message: "Authentication is not configured correctly.",
    };
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return {
      success: false,
      status: 401,
      message: "Your teacher session is invalid or has expired.",
    };
  }

  if (!decoded?.id) {
    return {
      success: false,
      status: 401,
      message: "Invalid teacher session.",
    };
  }

  const teacher = await Teacher.findById(decoded.id).select(
    "_id isActive"
  );

  if (!teacher || !teacher.isActive) {
    return {
      success: false,
      status: 403,
      message: "Your teacher account is inactive or unavailable.",
    };
  }

  return { success: true, teacher };
}

export async function POST(request) {
  try {
    await connectDB();

    const authResult = await authenticateTeacher(request);

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        { status: authResult.status }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Please select an image file.",
        },
        { status: 400 }
      );
    }

    if (!file.size) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected image is empty.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid image format. Only JPG, PNG, WEBP and GIF images are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Image is too large. Each image must not exceed 500 KB.",
          maxSizeKB: 500,
          actualSizeKB: Number(
            (file.size / 1024).toFixed(2)
          ),
        },
        { status: 413 }
      );
    }

    const extension = getExtension(file.name);

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      return NextResponse.json(
        {
          success: false,
          message: "Unsupported image file extension.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");
    const dataUri = `data:${file.type};base64,${base64}`;

    const uploadResult = await cloudinary.uploader.upload(
      dataUri,
      {
        folder: "st-peter-cbt/questions",
        resource_type: "image",
        use_filename: true,
        unique_filename: true,
        overwrite: false,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Image uploaded successfully.",
      image: {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        width: uploadResult.width || null,
        height: uploadResult.height || null,
        format: uploadResult.format || extension,
        originalName: file.name,
        size: file.size,
        sizeKB: Number((file.size / 1024).toFixed(2)),
      },
    });
  } catch (error) {
    console.error("TEACHER QUESTION IMAGE UPLOAD ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to upload the image. Please try again.",
      },
      { status: 500 }
    );
  }
}
