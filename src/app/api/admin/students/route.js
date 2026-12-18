import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Student from "@/models/Student";
import ClassModel from "@/models/Class";
import { requireAdminPermission } from "@/lib/adminAuth";
import Counter from "@/models/Counter";

function normalizeStudentId(value) {
  return value?.trim().toUpperCase();
}

async function generateStudentId() {
  const currentYear = new Date().getFullYear();

  const counter = await Counter.findOneAndUpdate(
    {
      key: `SCHOOL_STUDENT_${currentYear}`,
    },
    {
      $inc: {
        seq: 1,
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  const studentNumber = String(counter.seq).padStart(4, "0");

  return `SPCC/${currentYear}/STU/${studentNumber}`;
}

function isValidObjectId(value) {
  return /^[0-9a-fA-F]{24}$/.test(value);
}

/* =========================
   GET STUDENTS
========================= */

export async function GET(request) {
  try {
    const auth = await requireAdminPermission(request, "students");

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const classId = searchParams.get("classId") || "";
    const status = searchParams.get("status") || "";

    const query = {
      studentType: "SCHOOL_STUDENT",
    };

    if (search) {
      query.$or = [
        {
          studentId: {
            $regex: search,
            $options: "i",
          },
        },
        {
          fullName: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    if (classId && isValidObjectId(classId)) {
      query.currentClass = classId;
    }

    if (status && ["ACTIVE", "INACTIVE"].includes(status)) {
      query.status = status;
    }

    const students = await Student.find(query)
      .populate("currentClass", "name code category")
      .populate("createdBy", "fullName email")
      .sort({ createdAt: -1 })
      .lean();

    const totalStudents = await Student.countDocuments({
      studentType: "SCHOOL_STUDENT",
    });

    const activeStudents = await Student.countDocuments({
      studentType: "SCHOOL_STUDENT",
      status: "ACTIVE",
    });

    const inactiveStudents = await Student.countDocuments({
      studentType: "SCHOOL_STUDENT",
      status: "INACTIVE",
    });

    const classesRepresented = await Student.distinct("currentClass", {
      studentType: "SCHOOL_STUDENT",
      currentClass: { $ne: null },
    });

    return NextResponse.json({
      success: true,
      students,
      stats: {
        totalStudents,
        activeStudents,
        inactiveStudents,
        classesRepresented: classesRepresented.length,
      },
    });
  } catch (error) {
    console.error("Get school students error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load students.",
      },
      { status: 500 }
    );
  }
}

/* =========================
   CREATE STUDENT
========================= */

export async function POST(request) {
  try {
    const auth = await requireAdminPermission(request, "students");

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      fullName,
      email,
      phone,
      gender,
      dateOfBirth,
      currentClass,
      status,
    } = body;

    if (!fullName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Student full name is required.",
        },
        { status: 400 }
      );
    }

    if (!currentClass) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a class.",
        },
        { status: 400 }
      );
    }

    if (!isValidObjectId(currentClass)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid class selected.",
        },
        { status: 400 }
      );
    }

    const classRecord = await ClassModel.findOne({
      _id: currentClass,
      category: "SCHOOL_STUDENTS",
      isActive: true,
    });

    if (!classRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected school class does not exist or is inactive.",
        },
        { status: 400 }
      );
    }

    const studentId = await generateStudentId();

    const student = await Student.create({
      studentId,
      fullName: fullName.trim(),
      email: email?.trim() || "",
      phone: phone?.trim() || "",
      gender: gender || "",
      dateOfBirth: dateOfBirth || null,
      studentType: "SCHOOL_STUDENT",
      currentClass,
      status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      createdBy: auth.admin._id,
    });

    const populatedStudent = await Student.findById(student._id)
      .populate("currentClass", "name code category")
      .lean();

    return NextResponse.json(
      {
        success: true,
        message: `Student ${studentId} was created successfully.`,
        student: populatedStudent,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create school student error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create student.",
      },
      { status: 500 }
    );
  }
}

/* =========================
   UPDATE STUDENT
========================= */

export async function PUT(request) {
  try {
    const auth = await requireAdminPermission(request, "students");

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const body = await request.json();

    const {
      id,
      fullName,
      email,
      phone,
      gender,
      dateOfBirth,
      currentClass,
      status,
    } = body;

    if (!id || !isValidObjectId(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student.",
        },
        { status: 400 }
      );
    }

    const student = await Student.findOne({
      _id: id,
      studentType: "SCHOOL_STUDENT",
    });

    if (!student) {
      return NextResponse.json(
        {
          success: false,
          message: "Student not found.",
        },
        { status: 404 }
      );
    }

    if (!fullName?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Student full name is required.",
        },
        { status: 400 }
      );
    }

    if (!currentClass || !isValidObjectId(currentClass)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please select a valid class.",
        },
        { status: 400 }
      );
    }

    const classRecord = await ClassModel.findOne({
      _id: currentClass,
      category: "SCHOOL_STUDENTS",
      isActive: true,
    });

    if (!classRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "The selected class does not exist or is inactive.",
        },
        { status: 400 }
      );
    }

    student.fullName = fullName.trim();
    student.email = email?.trim() || "";
    student.phone = phone?.trim() || "";
    student.gender = gender || "";
    student.dateOfBirth = dateOfBirth || null;
    student.currentClass = currentClass;
    student.status = status === "INACTIVE" ? "INACTIVE" : "ACTIVE";

    await student.save();

    const updatedStudent = await Student.findById(student._id)
      .populate("currentClass", "name code category")
      .lean();

    return NextResponse.json({
      success: true,
      message: "Student information updated successfully.",
      student: updatedStudent,
    });
  } catch (error) {
    console.error("Update school student error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update student.",
      },
      { status: 500 }
    );
  }
}

/* =========================
   DELETE STUDENT
========================= */

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission(request, "students");

    if (!auth.success) {
      return NextResponse.json(
        { success: false, message: auth.message },
        { status: auth.status }
      );
    }

    await connectDB();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !isValidObjectId(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid student.",
        },
        { status: 400 }
      );
    }

    const student = await Student.findOneAndDelete({
      _id: id,
      studentType: "SCHOOL_STUDENT",
    });

    if (!student) {
      return NextResponse.json(
        {
          success: false,
          message: "Student not found.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Student deleted successfully.",
    });
  } catch (error) {
    console.error("Delete school student error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to delete student.",
      },
      { status: 500 }
    );
  }
}