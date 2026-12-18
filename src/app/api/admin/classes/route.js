import { NextResponse } from "next/server";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import ClassModel from "@/models/Class";
import Admin from "@/models/Admin";
import Subject from "@/models/Subject";

// ============================================================
// AUTHENTICATE ADMIN
// ============================================================

async function authenticateAdmin(request) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return {
        success: false,
        status: 401,
        message: "Authentication token is required",
      };
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return {
        success: false,
        status: 401,
        message: "Authentication token is required",
      };
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    await connectDB();

    const admin = await Admin.findById(decoded.id).select(
      "-password -resetPasswordToken -resetPasswordExpires"
    );

    if (!admin) {
      return {
        success: false,
        status: 401,
        message: "Administrator account not found",
      };
    }

    if (!admin.isActive) {
      return {
        success: false,
        status: 403,
        message: "Administrator account is inactive",
      };
    }

    return {
      success: true,
      admin,
    };
  } catch (error) {
    console.error("Admin authentication error:", error);

    return {
      success: false,
      status: 401,
      message: "Invalid or expired authentication token",
    };
  }
}

// ============================================================
// GET CLASSES
// ============================================================

export async function GET(request) {
  try {
    const authentication =
      await authenticateAdmin(request);

    if (!authentication.success) {
      return NextResponse.json(
        {
          success: false,
          message: authentication.message,
        },
        {
          status: authentication.status,
        }
      );
    }

    const { searchParams } = new URL(request.url);

    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const status = searchParams.get("status");

    const filter = {};

    // --------------------------------------------------------
    // CATEGORY
    // --------------------------------------------------------

    if (category) {
      if (
        category !== "SCHOOL_STUDENTS" &&
        category !== "COMMON_ENTRANCE"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid class category",
          },
          {
            status: 400,
          }
        );
      }

      filter.category = category;
    }

    // --------------------------------------------------------
    // SEARCH
    // --------------------------------------------------------

    if (search && search.trim()) {
      const searchRegex = new RegExp(
        search.trim(),
        "i"
      );

      filter.$or = [
        { name: searchRegex },
        { code: searchRegex },
        { description: searchRegex },
      ];
    }

    // --------------------------------------------------------
    // STATUS
    // --------------------------------------------------------

    if (status === "active") {
      filter.isActive = true;
    }

    if (status === "inactive") {
      filter.isActive = false;
    }

    // --------------------------------------------------------
    // GET CLASSES
    // --------------------------------------------------------

    const classes = await ClassModel.find(filter)
      .sort({
        category: 1,
        name: 1,
      })
      .lean();

    // --------------------------------------------------------
    // GET SUBJECT COUNTS
    // --------------------------------------------------------
    // A subject can belong to multiple classes.
    // We count how many Subject documents contain
    // each class ID inside their "classes" array.
    // --------------------------------------------------------

    const Subject =
      mongoose.models.Subject ||
      mongoose.model(
        "Subject",
        new mongoose.Schema(
          {
            name: String,
            code: String,
            category: String,
            classes: [
              {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Class",
              },
            ],
          },
          {
            collection: "subjects",
          }
        )
      );

    const classIds = classes.map(
      (classItem) => classItem._id
    );

    const subjectCounts =
      await Subject.aggregate([
        {
          $match: {
            classes: {
              $in: classIds,
            },
          },
        },
        {
          $unwind: "$classes",
        },
        {
          $match: {
            classes: {
              $in: classIds,
            },
          },
        },
        {
          $group: {
            _id: "$classes",
            count: {
              $sum: 1,
            },
          },
        },
      ]);

    // --------------------------------------------------------
    // CREATE QUICK LOOKUP FOR SUBJECT COUNTS
    // --------------------------------------------------------

    const subjectCountMap = {};

    subjectCounts.forEach((item) => {
      subjectCountMap[item._id.toString()] =
        item.count;
    });

    // --------------------------------------------------------
    // ADD COUNTS TO EACH CLASS
    // --------------------------------------------------------

    const classesWithCounts = classes.map(
      (classItem) => ({
        ...classItem,

        // Student count will be connected
        // when the Student model is created.
        studentCount: 0,

        // Real subject count from Subject collection.
        subjectCount:
          subjectCountMap[
            classItem._id.toString()
          ] || 0,
      })
    );

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return NextResponse.json(
      {
        success: true,
        count: classesWithCounts.length,
        classes: classesWithCounts,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Get classes error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve classes",
      },
      {
        status: 500,
      }
    );
  }
}

// ============================================================
// CREATE CLASS
// ============================================================

export async function POST(request) {
  try {
    const authentication =
      await authenticateAdmin(request);

    if (!authentication.success) {
      return NextResponse.json(
        {
          success: false,
          message: authentication.message,
        },
        {
          status: authentication.status,
        }
      );
    }

    const admin = authentication.admin;

    const body = await request.json();

    const {
      name,
      code,
      category,
      description,
      isActive,
    } = body;

    // Validation
    if (!name || !name.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Class name is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!code || !code.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Class code is required",
        },
        {
          status: 400,
        }
      );
    }

    if (
      category !== "SCHOOL_STUDENTS" &&
      category !== "COMMON_ENTRANCE"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid class category is required",
        },
        {
          status: 400,
        }
      );
    }

    const cleanName = name.trim();

    const cleanCode = code
      .trim()
      .toUpperCase();

    const cleanDescription =
      description?.trim() || "";

    // Duplicate check
    const existingClass = await ClassModel.findOne({
      category,
      code: cleanCode,
    });

    if (existingClass) {
      return NextResponse.json(
        {
          success: false,
          message: `A class with the code "${cleanCode}" already exists in this category`,
        },
        {
          status: 409,
        }
      );
    }

    // Create
    const newClass = await ClassModel.create({
      name: cleanName,
      code: cleanCode,
      category,
      description: cleanDescription,
      isActive:
        typeof isActive === "boolean"
          ? isActive
          : true,
      createdBy: admin._id,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Class created successfully",
        class: newClass,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("Create class error:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A class with this code already exists in this category",
        },
        {
          status: 409,
        }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create class",
      },
      {
        status: 500,
      }
    );
  }
}

// ============================================================
// UPDATE CLASS
// ============================================================

export async function PUT(request) {
  try {
    const authentication =
      await authenticateAdmin(request);

    if (!authentication.success) {
      return NextResponse.json(
        {
          success: false,
          message: authentication.message,
        },
        {
          status: authentication.status,
        }
      );
    }

    const body = await request.json();

    const {
      id,
      name,
      code,
      category,
      description,
      isActive,
    } = body;

    // --------------------------------------------------------
    // VALIDATION
    // --------------------------------------------------------

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Class ID is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Class name is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!code || !code.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Class code is required",
        },
        {
          status: 400,
        }
      );
    }

    if (
      category !== "SCHOOL_STUDENTS" &&
      category !== "COMMON_ENTRANCE"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid class category is required",
        },
        {
          status: 400,
        }
      );
    }

    // --------------------------------------------------------
    // CLEAN DATA
    // --------------------------------------------------------

    const cleanName = name.trim();

    const cleanCode = code
      .trim()
      .toUpperCase();

    const cleanDescription =
      description?.trim() || "";

    // --------------------------------------------------------
    // FIND CLASS
    // --------------------------------------------------------

    const existingClass =
      await ClassModel.findById(id);

    if (!existingClass) {
      return NextResponse.json(
        {
          success: false,
          message: "Class not found",
        },
        {
          status: 404,
        }
      );
    }

    // --------------------------------------------------------
    // CHECK DUPLICATE CODE
    // --------------------------------------------------------

    const duplicateClass =
      await ClassModel.findOne({
        category,
        code: cleanCode,
        _id: { $ne: id },
      });

    if (duplicateClass) {
      return NextResponse.json(
        {
          success: false,
          message: `A class with the code "${cleanCode}" already exists in this category`,
        },
        {
          status: 409,
        }
      );
    }

    // --------------------------------------------------------
    // UPDATE
    // --------------------------------------------------------

    existingClass.name = cleanName;
    existingClass.code = cleanCode;
    existingClass.category = category;
    existingClass.description = cleanDescription;

    if (typeof isActive === "boolean") {
      existingClass.isActive = isActive;
    }

    await existingClass.save();

    return NextResponse.json(
      {
        success: true,
        message: "Class updated successfully",
        class: existingClass,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Update class error:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A class with this code already exists in this category",
        },
        {
          status: 409,
        }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update class",
      },
      {
        status: 500,
      }
    );
  }
}

// ============================================================
// DELETE CLASS
// ============================================================

export async function DELETE(request) {
  try {
    const authentication =
      await authenticateAdmin(request);

    if (!authentication.success) {
      return NextResponse.json(
        {
          success: false,
          message: authentication.message,
        },
        {
          status: authentication.status,
        }
      );
    }

    const body = await request.json();

    const { id } = body;

    // --------------------------------------------------------
    // VALIDATION
    // --------------------------------------------------------

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Class ID is required",
        },
        {
          status: 400,
        }
      );
    }

    // --------------------------------------------------------
    // FIND CLASS
    // --------------------------------------------------------

    const classItem =
      await ClassModel.findById(id);

    if (!classItem) {
      return NextResponse.json(
        {
          success: false,
          message: "Class not found",
        },
        {
          status: 404,
        }
      );
    }

    // --------------------------------------------------------
    // DELETE
    // --------------------------------------------------------

    await ClassModel.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message: "Class deleted successfully",
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Delete class error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete class",
      },
      {
        status: 500,
      }
    );
  }
}