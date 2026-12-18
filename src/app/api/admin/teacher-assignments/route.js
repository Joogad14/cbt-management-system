import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import connectDB from "@/lib/mongodb";
import Admin from "@/models/Admin";
import Teacher from "@/models/Teacher";
import ClassModel from "@/models/Class";
import Subject from "@/models/Subject";
import TeacherAssignment from "@/models/TeacherAssignment";

/*
 * ============================================================
 * ADMIN AUTHENTICATION
 * ============================================================
 */

async function authenticateAdmin(request) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return null;
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const admin = await Admin.findOne({
      _id: decoded.id,
      isActive: true,
    }).select("-password");

    return admin || null;
  } catch (error) {
    console.error("Admin authentication error:", error);
    return null;
  }
}

/*
 * ============================================================
 * GET
 *
 * Get teacher assignments.
 *
 * Supported:
 *
 * /api/admin/teacher-assignments
 *
 * /api/admin/teacher-assignments?teacher=TEACHER_ID
 *
 * /api/admin/teacher-assignments?category=SCHOOL_STUDENTS
 * ============================================================
 */

export async function GET(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const teacherId = searchParams.get("teacher");
    const category = searchParams.get("category");

    const query = {};

    /*
     * Filter by teacher
     */
    if (teacherId) {
      query.teacher = teacherId;
    }

    /*
     * Filter by category
     */
    if (category) {
      if (
        !["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(
          category
        )
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid assignment category.",
          },
          { status: 400 }
        );
      }

      query.category = category;
    }

    const assignments = await TeacherAssignment.find(query)
      .populate(
        "teacher",
        "teacherId fullName email isActive isActivated"
      )
      .populate(
        "class",
        "name code category isActive"
      )
      .populate(
        "subject",
        "name code category isActive classes"
      )
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json(
      {
        success: true,
        assignments,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Get teacher assignments error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load teacher assignments.",
      },
      { status: 500 }
    );
  }
}

/*
 * ============================================================
 * POST
 *
 * Create a teacher assignment.
 *
 * Required:
 * teacher
 * class
 * subject
 * category
 * ============================================================
 */

export async function POST(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      teacher,
      class: classId,
      subject,
      category,
    } = body;

    /*
     * Validate required fields
     */
    if (!teacher) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher is required.",
        },
        { status: 400 }
      );
    }

    if (!classId) {
      return NextResponse.json(
        {
          success: false,
          message: "Class is required.",
        },
        { status: 400 }
      );
    }

    if (!subject) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject is required.",
        },
        { status: 400 }
      );
    }

    if (!category) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment category is required.",
        },
        { status: 400 }
      );
    }

    /*
     * Validate category
     */
    if (
      !["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(
        category
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid assignment category.",
        },
        { status: 400 }
      );
    }

    /*
     * Find teacher
     */
    const teacherRecord = await Teacher.findById(
      teacher
    );

    if (!teacherRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher not found.",
        },
        { status: 404 }
      );
    }

    /*
     * Do not assign inactive teachers
     */
    if (!teacherRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher account is inactive and cannot receive new assignments.",
        },
        { status: 400 }
      );
    }

    /*
     * Find class
     */
    const classRecord = await ClassModel.findById(
      classId
    );

    if (!classRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Class not found.",
        },
        { status: 404 }
      );
    }

    /*
     * Class category must match selected category
     */
    if (classRecord.category !== category) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected class does not belong to the selected category.",
        },
        { status: 400 }
      );
    }

    /*
     * Do not assign inactive classes
     */
    if (!classRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected class is inactive.",
        },
        { status: 400 }
      );
    }

    /*
     * Find subject
     */
    const subjectRecord = await Subject.findById(
      subject
    );

    if (!subjectRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject not found.",
        },
        { status: 404 }
      );
    }

    /*
     * Subject category must match selected category
     */
    if (subjectRecord.category !== category) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected subject does not belong to the selected category.",
        },
        { status: 400 }
      );
    }

    /*
     * Do not assign inactive subjects
     */
    if (!subjectRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected subject is inactive.",
        },
        { status: 400 }
      );
    }

    /*
     * IMPORTANT:
     *
     * The subject must actually be assigned to
     * the selected class.
     */
    const subjectBelongsToClass =
      subjectRecord.classes.some(
        (assignedClass) =>
          assignedClass.toString() ===
          classId.toString()
      );

    if (!subjectBelongsToClass) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This subject is not assigned to the selected class.",
        },
        { status: 400 }
      );
    }

    /*
     * Prevent duplicate assignment
     */
    const existingAssignment =
      await TeacherAssignment.findOne({
        teacher,
        class: classId,
        subject,
      });

    if (existingAssignment) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher is already assigned to this subject for the selected class.",
        },
        { status: 409 }
      );
    }

    /*
     * Create assignment
     */
    const assignment =
      await TeacherAssignment.create({
        teacher,
        class: classId,
        subject,
        category,
        isActive: true,
        createdBy: admin._id,
      });

    /*
     * Return populated assignment
     */
    const populatedAssignment =
      await TeacherAssignment.findById(
        assignment._id
      )
        .populate(
          "teacher",
          "teacherId fullName email isActive isActivated"
        )
        .populate(
          "class",
          "name code category isActive"
        )
        .populate(
          "subject",
          "name code category isActive classes"
        )
        .lean();

    return NextResponse.json(
      {
        success: true,
        message:
          "Teacher assignment created successfully.",
        assignment: populatedAssignment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Create teacher assignment error:",
      error
    );

    /*
     * Handle MongoDB duplicate index
     */
    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher is already assigned to this class and subject.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to create teacher assignment.",
      },
      { status: 500 }
    );
  }
}

/*
 * ============================================================
 * PUT
 *
 * Update an existing teacher assignment.
 * ============================================================
 */

export async function PUT(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      id,
      teacher,
      class: classId,
      subject,
      category,
      isActive,
    } = body;

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment ID is required.",
        },
        { status: 400 }
      );
    }

    const assignment =
      await TeacherAssignment.findById(id);

    if (!assignment) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher assignment not found.",
        },
        { status: 404 }
      );
    }

    /*
     * Determine the final values.
     *
     * If a field isn't supplied, keep its
     * current value.
     */
    const finalTeacher =
      teacher || assignment.teacher.toString();

    const finalClass =
      classId || assignment.class.toString();

    const finalSubject =
      subject || assignment.subject.toString();

    const finalCategory =
      category || assignment.category;

    /*
     * Validate category
     */
    if (
      !["SCHOOL_STUDENTS", "COMMON_ENTRANCE"].includes(
        finalCategory
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid assignment category.",
        },
        { status: 400 }
      );
    }

    /*
     * Find teacher
     */
    const teacherRecord = await Teacher.findById(
      finalTeacher
    );

    if (!teacherRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher not found.",
        },
        { status: 404 }
      );
    }

    if (!teacherRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher account is inactive.",
        },
        { status: 400 }
      );
    }

    /*
     * Find class
     */
    const classRecord = await ClassModel.findById(
      finalClass
    );

    if (!classRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Class not found.",
        },
        { status: 404 }
      );
    }

    if (classRecord.category !== finalCategory) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected class does not belong to the selected category.",
        },
        { status: 400 }
      );
    }

    if (!classRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected class is inactive.",
        },
        { status: 400 }
      );
    }

    /*
     * Find subject
     */
    const subjectRecord = await Subject.findById(
      finalSubject
    );

    if (!subjectRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Subject not found.",
        },
        { status: 404 }
      );
    }

    if (subjectRecord.category !== finalCategory) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected subject does not belong to the selected category.",
        },
        { status: 400 }
      );
    }

    if (!subjectRecord.isActive) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The selected subject is inactive.",
        },
        { status: 400 }
      );
    }

    /*
     * Subject must belong to selected class
     */
    const subjectBelongsToClass =
      subjectRecord.classes.some(
        (assignedClass) =>
          assignedClass.toString() ===
          finalClass.toString()
      );

    if (!subjectBelongsToClass) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This subject is not assigned to the selected class.",
        },
        { status: 400 }
      );
    }

    /*
     * Prevent duplicate assignment
     */
    const duplicate =
      await TeacherAssignment.findOne({
        teacher: finalTeacher,
        class: finalClass,
        subject: finalSubject,
        _id: { $ne: id },
      });

    if (duplicate) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher is already assigned to this class and subject.",
        },
        { status: 409 }
      );
    }

    /*
     * Update assignment
     */
    assignment.teacher = finalTeacher;
    assignment.class = finalClass;
    assignment.subject = finalSubject;
    assignment.category = finalCategory;

    if (isActive !== undefined) {
      assignment.isActive = Boolean(isActive);
    }

    await assignment.save();

    /*
     * Return populated assignment
     */
    const populatedAssignment =
      await TeacherAssignment.findById(
        assignment._id
      )
        .populate(
          "teacher",
          "teacherId fullName email isActive isActivated"
        )
        .populate(
          "class",
          "name code category isActive"
        )
        .populate(
          "subject",
          "name code category isActive classes"
        )
        .lean();

    return NextResponse.json(
      {
        success: true,
        message:
          "Teacher assignment updated successfully.",
        assignment: populatedAssignment,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Update teacher assignment error:",
      error
    );

    if (error.code === 11000) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This teacher is already assigned to this class and subject.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to update teacher assignment.",
      },
      { status: 500 }
    );
  }
}

/*
 * ============================================================
 * DELETE
 *
 * Delete an assignment.
 *
 * Usage:
 *
 * DELETE
 * /api/admin/teacher-assignments?id=ASSIGNMENT_ID
 * ============================================================
 */

export async function DELETE(request) {
  try {
    await connectDB();

    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in again.",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        {
          success: false,
          message: "Assignment ID is required.",
        },
        { status: 400 }
      );
    }

    const assignment =
      await TeacherAssignment.findById(id);

    if (!assignment) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher assignment not found.",
        },
        { status: 404 }
      );
    }

    await TeacherAssignment.findByIdAndDelete(id);

    return NextResponse.json(
      {
        success: true,
        message:
          "Teacher assignment removed successfully.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Delete teacher assignment error:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message:
          error.message ||
          "Unable to remove teacher assignment.",
      },
      { status: 500 }
    );
  }
}