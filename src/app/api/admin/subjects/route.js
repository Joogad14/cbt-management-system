import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Subject from "@/models/Subject";
import Admin from "@/models/Admin";
import ClassModel from "@/models/Class";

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

function validateCategory(category) {
  return (
    category === "SCHOOL_STUDENTS" ||
    category === "COMMON_ENTRANCE"
  );
}

/* =========================================================
   GET SUBJECTS
========================================================= */

export async function GET(request) {
  try {
    const authentication = await authenticateAdmin(request);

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

    if (category) {
      if (!validateCategory(category)) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid subject category",
          },
          {
            status: 400,
          }
        );
      }

      filter.category = category;
    }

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

    if (status === "active") {
      filter.isActive = true;
    }

    if (status === "inactive") {
      filter.isActive = false;
    }

    const subjects = await Subject.find(filter)
      .populate("classes", "name code category")
      .sort({
        category: 1,
        name: 1,
      })
      .lean();

    return NextResponse.json(
      {
        success: true,
        count: subjects.length,
        subjects,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Get subjects error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve subjects",
      },
      {
        status: 500,
      }
    );
  }
}

/* =========================================================
   POST SUBJECT
========================================================= */

export async function POST(request) {
  try {
    const authentication = await authenticateAdmin(request);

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
      classes,
      isActive,
    } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject name is required",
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
          message: "Subject code is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!validateCategory(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid subject category is required",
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

    /*
     * Make sure all selected classes belong
     * to the same category as the subject.
     */
    let validClasses = [];

    if (Array.isArray(classes) && classes.length > 0) {
      validClasses = await ClassModel.find({
        _id: { $in: classes },
        category,
      }).select("_id");

      if (validClasses.length !== classes.length) {
        return NextResponse.json(
          {
            success: false,
            message:
              "One or more selected classes are invalid for this category",
          },
          {
            status: 400,
          }
        );
      }
    }

    const existingSubject = await Subject.findOne({
      category,
      code: cleanCode,
    });

    if (existingSubject) {
      return NextResponse.json(
        {
          success: false,
          message: `A subject with the code "${cleanCode}" already exists in this category`,
        },
        {
          status: 409,
        }
      );
    }

    const newSubject = await Subject.create({
      name: cleanName,
      code: cleanCode,
      category,
      description: cleanDescription,
      classes: validClasses.map(
        (classItem) => classItem._id
      ),
      isActive:
        typeof isActive === "boolean"
          ? isActive
          : true,
      createdBy: admin._id,
    });

    const populatedSubject =
      await Subject.findById(newSubject._id)
        .populate("classes", "name code category")
        .lean();

    return NextResponse.json(
      {
        success: true,
        message: "Subject created successfully",
        subject: populatedSubject,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("Create subject error:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A subject with this code already exists in this category",
        },
        {
          status: 409,
        }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create subject",
      },
      {
        status: 500,
      }
    );
  }
}

/* =========================================================
   PUT / UPDATE SUBJECT
========================================================= */

export async function PUT(request) {
  try {
    const authentication = await authenticateAdmin(request);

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
      classes,
      isActive,
    } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject ID is required",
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
          message: "Subject name is required",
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
          message: "Subject code is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!validateCategory(category)) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid subject category is required",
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

    const subject = await Subject.findById(id);

    if (!subject) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject not found",
        },
        {
          status: 404,
        }
      );
    }

    const duplicateSubject =
      await Subject.findOne({
        category,
        code: cleanCode,
        _id: { $ne: id },
      });

    if (duplicateSubject) {
      return NextResponse.json(
        {
          success: false,
          message: `A subject with the code "${cleanCode}" already exists in this category`,
        },
        {
          status: 409,
        }
      );
    }

    let validClasses = [];

    if (Array.isArray(classes) && classes.length > 0) {
      validClasses = await ClassModel.find({
        _id: { $in: classes },
        category,
      }).select("_id");

      if (validClasses.length !== classes.length) {
        return NextResponse.json(
          {
            success: false,
            message:
              "One or more selected classes are invalid for this category",
          },
          {
            status: 400,
          }
        );
      }
    }

    subject.name = cleanName;
    subject.code = cleanCode;
    subject.category = category;
    subject.description = cleanDescription;
    subject.classes = validClasses.map(
      (classItem) => classItem._id
    );

    if (typeof isActive === "boolean") {
      subject.isActive = isActive;
    }

    await subject.save();

    const updatedSubject =
      await Subject.findById(subject._id)
        .populate("classes", "name code category")
        .lean();

    return NextResponse.json(
      {
        success: true,
        message: "Subject updated successfully",
        subject: updatedSubject,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Update subject error:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "A subject with this code already exists in this category",
        },
        {
          status: 409,
        }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update subject",
      },
      {
        status: 500,
      }
    );
  }
}

/* =========================================================
   DELETE SUBJECT
========================================================= */

export async function DELETE(request) {
  try {
    const authentication = await authenticateAdmin(request);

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

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject ID is required",
        },
        {
          status: 400,
        }
      );
    }

    const subject = await Subject.findById(id);

    if (!subject) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject not found",
        },
        {
          status: 404,
        }
      );
    }

    await Subject.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message: "Subject deleted successfully",
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Delete subject error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete subject",
      },
      {
        status: 500,
      }
    );
  }
}