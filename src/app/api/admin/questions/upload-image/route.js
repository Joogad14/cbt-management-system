import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/adminAuth";
import cloudinary from "@/lib/cloudinary";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE = 500 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

function getExtension(fileName = "") {
  const parts = fileName.split(".");
  return parts.length > 1
    ? parts.pop().toLowerCase()
    : "";
}

export async function POST(request) {
  try {
    const authResult = await requireAdminPermission(
      request,
      "questions"
    );

    if (!authResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: authResult.message,
        },
        {
          status: authResult.status || 401,
        }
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

    /*
     * HARD BACKEND LIMIT
     *
     * This check happens before the file is sent
     * to Cloudinary.
     */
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

    if (!["jpg", "jpeg", "png", "webp", "gif"].includes(extension)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Unsupported image file extension.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    /*
     * Convert the file to a data URI.
     *
     * This is only used temporarily for the upload.
     * We do NOT save base64 data in MongoDB.
     */
    const base64 = buffer.toString("base64");

    const dataUri = `data:${file.type};base64,${base64}`;

    const uploadResult =
      await cloudinary.uploader.upload(dataUri, {
        folder: "st-peter-cbt/questions",
        resource_type: "image",
        use_filename: true,
        unique_filename: true,
        overwrite: false,
      });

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
        sizeKB: Number(
          (file.size / 1024).toFixed(2)
        ),
      },
    });
  } catch (error) {
    console.error(
      "QUESTION IMAGE UPLOAD ERROR:",
      error
    );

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