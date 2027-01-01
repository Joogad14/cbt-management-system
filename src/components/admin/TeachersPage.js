"use client";

import { useEffect, useState } from "react";
import {
  FaUserTie,
  FaPlus,
  FaSearch,
  FaEllipsisV,
  FaEdit,
  FaTrash,
  FaTimes,
  FaCheckCircle,
  FaEnvelope,
  FaPhone,
  FaLink,
  FaBook,
  FaGraduationCap,
  FaSpinner,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

export default function TeachersPage() {
  const { showToast } = useToast();

  /* =========================================================
     TEACHERS
  ========================================================= */

  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [openMenu, setOpenMenu] = useState(null);

  /* =========================================================
     ADD / EDIT TEACHER
  ========================================================= */

  const [showTeacherModal, setShowTeacherModal] =
    useState(false);

  const [editingTeacher, setEditingTeacher] =
    useState(null);

  const [teacherForm, setTeacherForm] = useState({
    fullName: "",
    email: "",
    phone: "",
  });

  const [savingTeacher, setSavingTeacher] =
    useState(false);

  /* =========================================================
     DELETE TEACHER
  ========================================================= */

  const [showDeleteModal, setShowDeleteModal] =
    useState(false);

  const [teacherToDelete, setTeacherToDelete] =
    useState(null);

  const [deletingTeacher, setDeletingTeacher] =
    useState(false);

  /* =========================================================
     MANAGE ASSIGNMENTS
  ========================================================= */

  const [showAssignmentModal, setShowAssignmentModal] =
    useState(false);

  const [selectedTeacher, setSelectedTeacher] =
    useState(null);

  const [assignments, setAssignments] = useState([]);

  const [loadingAssignments, setLoadingAssignments] =
    useState(false);

  const [showAddAssignment, setShowAddAssignment] =
    useState(false);

  const [savingAssignment, setSavingAssignment] =
    useState(false);

  /* =========================================================
     ASSIGNMENT FORM
  ========================================================= */

  const [assignmentForm, setAssignmentForm] =
    useState({
      category: "SCHOOL_STUDENTS",
      class: "",
      subject: "",
    });

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [loadingClasses, setLoadingClasses] =
    useState(false);

  const [loadingSubjects, setLoadingSubjects] =
    useState(false);

  /* =========================================================
     CONFIRM REMOVE ASSIGNMENT
  ========================================================= */

  const [showRemoveAssignmentModal, setShowRemoveAssignmentModal] =
    useState(false);

  const [assignmentToRemove, setAssignmentToRemove] =
    useState(null);

  const [removingAssignment, setRemovingAssignment] =
    useState(false);

  /* =========================================================
     TOKEN
  ========================================================= */

  const getToken = () => {
    if (typeof window === "undefined") {
      return null;
    }

    return localStorage.getItem("adminToken");
  };

  /* =========================================================
     LOAD TEACHERS
  ========================================================= */

  const loadTeachers = async () => {
    try {
      setLoading(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const params = new URLSearchParams();

      if (search.trim()) {
        params.append("search", search.trim());
      }

      if (status !== "all") {
        params.append("status", status);
      }

      const response = await fetch(
        `/api/admin/teachers?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load teachers."
        );
      }

      setTeachers(data.teachers || []);
    } catch (error) {
      console.error("Load teachers error:", error);

      showToast(
        error.message || "Unable to load teachers.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTeachers();
    }, 350);

    return () => clearTimeout(timer);
  }, [search, status]);

  /* =========================================================
     OPEN ADD TEACHER
  ========================================================= */

  const openAddTeacher = () => {
    setEditingTeacher(null);

    setTeacherForm({
      fullName: "",
      email: "",
      phone: "",
    });

    setShowTeacherModal(true);
    setOpenMenu(null);
  };

  /* =========================================================
     OPEN EDIT TEACHER
  ========================================================= */

  const openEditTeacher = (teacher) => {
    setEditingTeacher(teacher);

    setTeacherForm({
      fullName: teacher.fullName || "",
      email: teacher.email || "",
      phone: teacher.phone || "",
    });

    setShowTeacherModal(true);
    setOpenMenu(null);
  };

  /* =========================================================
     SAVE TEACHER
  ========================================================= */

  const handleSaveTeacher = async (event) => {
    event.preventDefault();

    if (!teacherForm.fullName.trim()) {
      showToast(
        "Please enter the teacher's full name.",
        "warning"
      );
      return;
    }

    if (!teacherForm.email.trim()) {
      showToast(
        "Please enter the teacher's email.",
        "warning"
      );
      return;
    }

    try {
      setSavingTeacher(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const isEditing = Boolean(editingTeacher);

      const response = await fetch(
        "/api/admin/teachers",
        {
          method: isEditing ? "PUT" : "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify(
            isEditing
              ? {
                  id: editingTeacher._id,
                  fullName: teacherForm.fullName,
                  email: teacherForm.email,
                  phone: teacherForm.phone,
                }
              : {
                  fullName: teacherForm.fullName,
                  email: teacherForm.email,
                  phone: teacherForm.phone,
                }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            `Unable to ${
              isEditing ? "update" : "create"
            } teacher.`
        );
      }

      showToast(
        data.message ||
          `Teacher ${
            isEditing ? "updated" : "created"
          } successfully.`,
        "success"
      );

      setShowTeacherModal(false);

      setTeacherForm({
        fullName: "",
        email: "",
        phone: "",
      });

      setEditingTeacher(null);

      await loadTeachers();
    } catch (error) {
      console.error(
        "Save teacher error:",
        error
      );

      showToast(
        error.message ||
          "Unable to save teacher.",
        "error"
      );
    } finally {
      setSavingTeacher(false);
    }
  };

  /* =========================================================
     OPEN DELETE TEACHER
  ========================================================= */

  const openDeleteTeacher = (teacher) => {
    setTeacherToDelete(teacher);
    setShowDeleteModal(true);
    setOpenMenu(null);
  };

  /* =========================================================
     DELETE TEACHER
  ========================================================= */

  const handleDeleteTeacher = async () => {
    if (!teacherToDelete) return;

    try {
      setDeletingTeacher(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/teachers?id=${teacherToDelete._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to delete teacher."
        );
      }

      showToast(
        data.message ||
          "Teacher deleted successfully.",
        "success"
      );

      setShowDeleteModal(false);
      setTeacherToDelete(null);

      await loadTeachers();
    } catch (error) {
      console.error(
        "Delete teacher error:",
        error
      );

      showToast(
        error.message ||
          "Unable to delete teacher.",
        "error"
      );
    } finally {
      setDeletingTeacher(false);
    }
  };

  /* =========================================================
     LOAD TEACHER ASSIGNMENTS
  ========================================================= */

  const loadAssignments = async (teacherId) => {
    try {
      setLoadingAssignments(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/teacher-assignments?teacher=${teacherId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to load teacher assignments."
        );
      }

      setAssignments(data.assignments || []);
    } catch (error) {
      console.error(
        "Load assignments error:",
        error
      );

      showToast(
        error.message ||
          "Unable to load teacher assignments.",
        "error"
      );
    } finally {
      setLoadingAssignments(false);
    }
  };

  /* =========================================================
     OPEN MANAGE ASSIGNMENT
  ========================================================= */

  const openManageAssignment = async (teacher) => {
    setOpenMenu(null);

    setSelectedTeacher(teacher);
    setAssignments([]);
    setShowAssignmentModal(true);
    setShowAddAssignment(false);

    setAssignmentForm({
      category: "SCHOOL_STUDENTS",
      class: "",
      subject: "",
    });

    await loadAssignments(teacher._id);
  };

  /* =========================================================
     LOAD CLASSES
  ========================================================= */

  const loadClasses = async (category) => {
    try {
      setLoadingClasses(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/classes?category=${category}&status=active`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to load classes."
        );
      }

      setClasses(data.classes || []);
    } catch (error) {
      console.error(
        "Load classes error:",
        error
      );

      showToast(
        error.message ||
          "Unable to load classes.",
        "error"
      );
    } finally {
      setLoadingClasses(false);
    }
  };

  /* =========================================================
     LOAD SUBJECTS
  ========================================================= */

  const loadSubjects = async (
    category,
    classId
  ) => {
    try {
      setLoadingSubjects(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const params = new URLSearchParams();

      params.append("category", category);
      params.append("status", "active");

      const response = await fetch(
        `/api/admin/subjects?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to load subjects."
        );
      }

      /*
       * Only show subjects that are assigned
       * to the selected class.
       */
      const filteredSubjects = (
        data.subjects || []
      ).filter((subject) =>
        (subject.classes || []).some(
          (subjectClass) => {
            const subjectClassId =
              typeof subjectClass === "object"
                ? subjectClass._id
                : subjectClass;

            return (
              subjectClassId?.toString() ===
              classId?.toString()
            );
          }
        )
      );

      setSubjects(filteredSubjects);
    } catch (error) {
      console.error(
        "Load subjects error:",
        error
      );

      showToast(
        error.message ||
          "Unable to load subjects.",
        "error"
      );

      setSubjects([]);
    } finally {
      setLoadingSubjects(false);
    }
  };

  /* =========================================================
     OPEN ADD ASSIGNMENT
  ========================================================= */

  const openAddAssignment = async () => {
    setShowAddAssignment(true);

    setAssignmentForm({
      category: "SCHOOL_STUDENTS",
      class: "",
      subject: "",
    });

    setClasses([]);
    setSubjects([]);

    await loadClasses("SCHOOL_STUDENTS");
  };

  /* =========================================================
     CATEGORY CHANGE
  ========================================================= */

  const handleAssignmentCategoryChange = async (
    category
  ) => {
    setAssignmentForm({
      category,
      class: "",
      subject: "",
    });

    setClasses([]);
    setSubjects([]);

    await loadClasses(category);
  };

  /* =========================================================
     CLASS CHANGE
  ========================================================= */

  const handleAssignmentClassChange = async (
    classId
  ) => {
    setAssignmentForm((previous) => ({
      ...previous,
      class: classId,
      subject: "",
    }));

    setSubjects([]);

    if (classId) {
      await loadSubjects(
        assignmentForm.category,
        classId
      );
    }
  };

  /* =========================================================
     ADD ASSIGNMENT
  ========================================================= */

  const handleAddAssignment = async (event) => {
    event.preventDefault();

    if (!selectedTeacher) return;

    if (!assignmentForm.class) {
      showToast(
        "Please select a class.",
        "warning"
      );
      return;
    }

    if (!assignmentForm.subject) {
      showToast(
        "Please select a subject.",
        "warning"
      );
      return;
    }

    try {
      setSavingAssignment(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        "/api/admin/teacher-assignments",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },

          body: JSON.stringify({
            teacher: selectedTeacher._id,
            class: assignmentForm.class,
            subject: assignmentForm.subject,
            category: assignmentForm.category,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to create teacher assignment."
        );
      }

      showToast(
        data.message ||
          "Teacher assignment created successfully.",
        "success"
      );

      setAssignmentForm({
        category: "SCHOOL_STUDENTS",
        class: "",
        subject: "",
      });

      setSubjects([]);

      setShowAddAssignment(false);

      await loadAssignments(
        selectedTeacher._id
      );
    } catch (error) {
      console.error(
        "Add assignment error:",
        error
      );

      showToast(
        error.message ||
          "Unable to create assignment.",
        "error"
      );
    } finally {
      setSavingAssignment(false);
    }
  };

  /* =========================================================
     OPEN REMOVE ASSIGNMENT
  ========================================================= */

  const openRemoveAssignment = (
    assignment
  ) => {
    setAssignmentToRemove(assignment);
    setShowRemoveAssignmentModal(true);
  };

  /* =========================================================
     REMOVE ASSIGNMENT
  ========================================================= */

  const handleRemoveAssignment = async () => {
    if (!assignmentToRemove) return;

    try {
      setRemovingAssignment(true);

      const token = getToken();

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(
        `/api/admin/teacher-assignments?id=${assignmentToRemove._id}`,
        {
          method: "DELETE",

          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to remove assignment."
        );
      }

      showToast(
        data.message ||
          "Assignment removed successfully.",
        "success"
      );

      setShowRemoveAssignmentModal(false);
      setAssignmentToRemove(null);

      if (selectedTeacher) {
        await loadAssignments(
          selectedTeacher._id
        );
      }
    } catch (error) {
      console.error(
        "Remove assignment error:",
        error
      );

      showToast(
        error.message ||
          "Unable to remove assignment.",
        "error"
      );
    } finally {
      setRemovingAssignment(false);
    }
  };

  /* =========================================================
     CLOSE ASSIGNMENT MODAL
  ========================================================= */

  const closeAssignmentModal = () => {
    setShowAssignmentModal(false);
    setShowAddAssignment(false);
    setSelectedTeacher(null);
    setAssignments([]);
    setClasses([]);
    setSubjects([]);
  };

  /* =========================================================
     CATEGORY LABEL
  ========================================================= */

  const categoryLabel = (category) => {
    return category === "COMMON_ENTRANCE"
      ? "Common Entrance"
      : "School Students";
  };

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <AdminLayout>
      <div className="min-h-full bg-gray-50 p-4 md:p-6 lg:p-8">

        {/* =================================================
            PAGE HEADER
        ================================================= */}

        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

          <div>
            <h1 className="text-2xl font-bold text-gray-800 md:text-3xl">
              Teachers
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Manage teacher accounts and their class and subject assignments.
            </p>
          </div>

          <button
            onClick={openAddTeacher}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#8d0000] hover:shadow-md"
          >
            <FaPlus />
            Add Teacher
          </button>
        </div>

        {/* =================================================
            SEARCH / FILTER
        ================================================= */}

        <div className="mb-6 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">

          <div className="flex flex-col gap-3 md:flex-row">

            <div className="relative flex-1">

              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

              <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search teacher name, ID, email or phone..."
              className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            />

            </div>

            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value)
              }
              className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            >
              <option value="all">
                All Status
              </option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>
            </select>

          </div>

        </div>

        {/* =================================================
            TABLE
        ================================================= */}

        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

          <div className="overflow-x-auto">

            <table className="w-full min-w-[950px]">

              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Teacher
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Contact
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Assignments
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Account
                  </th>

                  <th className="px-5 py-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Actions
                  </th>

                </tr>
              </thead>

              <tbody>

                {loading ? (

                  <tr>
                    <td
                      colSpan="5"
                      className="px-5 py-16 text-center"
                    >
                      <FaSpinner className="mx-auto animate-spin text-xl text-[#a90000]" />

                      <p className="mt-3 text-sm text-gray-500">
                        Loading teachers...
                      </p>
                    </td>
                  </tr>

                ) : teachers.length === 0 ? (

                  <tr>
                    <td
                      colSpan="5"
                      className="px-5 py-16 text-center"
                    >
                      <FaUserTie className="mx-auto text-4xl text-gray-300" />

                      <p className="mt-3 font-medium text-gray-600">
                        No teachers found
                      </p>

                      <p className="mt-1 text-sm text-gray-400">
                        Add a teacher to get started.
                      </p>
                    </td>
                  </tr>

                ) : (

                  teachers.map((teacher) => (

                    <tr
                      key={teacher._id}
                      className="border-b border-gray-100 last:border-0 hover:bg-gray-50/70"
                    >

                      {/* Teacher */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff1f1] text-[#a90000]">
                            <FaUserTie />
                          </div>

                          <div>

                            <p className="font-semibold text-gray-800">
                              {teacher.fullName}
                            </p>

                            <p className="mt-0.5 text-xs font-semibold text-[#a90000] ">
                              {teacher.teacherId}
                            </p>

                          </div>

                        </div>

                      </td>

                      {/* Contact */}
                      <td className="px-5 py-4">

                        <div className="space-y-1">

                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <FaEnvelope className="text-xs text-gray-400" />
                            {teacher.email}
                          </div>

                          {teacher.phone && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <FaPhone className="text-xs text-gray-400" />
                              {teacher.phone}
                            </div>
                          )}

                        </div>

                      </td>

                      {/* Assignments */}
                      <td className="px-5 py-4">

                        <button
                          onClick={() =>
                            openManageAssignment(
                              teacher
                            )
                          }
                          className="inline-flex items-center gap-2 rounded-lg bg-[#fff1f1] px-3 py-2 text-xs font-semibold text-[#a90000] transition hover:bg-[#ffe3e3]"
                        >
                          <FaBook />
                          Manage Assignment
                        </button>

                      </td>

                      {/* Account */}
                      <td className="px-5 py-4">

                        <div className="space-y-2">

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                              teacher.isActive
                                ? "bg-green-50 text-green-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            <FaCheckCircle className="text-[10px]" />

                            {teacher.isActive
                              ? "Active"
                              : "Inactive"}
                          </span>

                          <div>
                            <span
                              className={`text-xs font-medium ${
                                teacher.isActivated
                                  ? "text-green-600"
                                  : "text-orange-500"
                              }`}
                            >
                              {teacher.isActivated
                                ? "Activated"
                                : "Awaiting Activation"}
                            </span>
                          </div>

                        </div>

                      </td>

                      {/* Actions */}
                      <td className="relative px-5 py-4 text-right">

                        <button
                          onClick={() =>
                            setOpenMenu(
                              openMenu === teacher._id
                                ? null
                                : teacher._id
                            )
                          }
                          className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                        >
                          <FaEllipsisV />
                        </button>

                        {openMenu === teacher._id && (

                          <div className="absolute right-5 top-14 z-30 w-48 overflow-hidden rounded-lg border border-gray-100 bg-white text-left shadow-xl">

                            <button
                              onClick={() =>
                                openManageAssignment(
                                  teacher
                                )
                              }
                              className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
                            >
                              <FaLink className="text-[#a90000]" />
                              Manage Assignment
                            </button>

                            <button
                              onClick={() =>
                                openEditTeacher(
                                  teacher
                                )
                              }
                              className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
                            >
                            <FaEdit className="text-[#a90000]" />
                              Edit Teacher
                            </button>

                            <button
                              onClick={() =>
                                openDeleteTeacher(
                                  teacher
                                )
                              }
                              className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                            >
                            <FaTrash />
                              Delete Teacher
                            </button>

                          </div>

                        )}

                      </td>

                    </tr>

                  ))

                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* =================================================
            ADD / EDIT TEACHER MODAL
        ================================================= */}

        {showTeacherModal && (

          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">

                <div>
                  <h2 className="text-lg font-bold text-gray-800">
                    {editingTeacher
                      ? "Edit Teacher"
                      : "Add New Teacher"}
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    {editingTeacher
                      ? "Update the teacher's account information."
                      : "Create a teacher account and send an activation email."}
                  </p>
                </div>

                <button
                  onClick={() =>
                    setShowTeacherModal(false)
                  }
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <FaTimes />
                </button>

              </div>

              <form
                onSubmit={handleSaveTeacher}
                className="p-6"
              >

                <div className="space-y-5">

                  {/* Full Name */}
                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Full Name
                    </label>

                    <input
                      type="text"
                      value={teacherForm.fullName}
                      onChange={(event) =>
                        setTeacherForm({
                          ...teacherForm,
                          fullName:
                            event.target.value,
                        })
                      }
                      placeholder="Enter teacher's full name"
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />

                  </div>

                  {/* Email */}
                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Email Address
                    </label>

                    <input
                      type="email"
                      value={teacherForm.email}
                      onChange={(event) =>
                        setTeacherForm({
                          ...teacherForm,
                          email:
                            event.target.value,
                        })
                      }
                      placeholder="teacher@example.com"
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />

                  </div>

                  {/* Phone */}
                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Phone Number
                      <span className="ml-1 text-xs font-normal text-gray-600">
                        (Optional)
                      </span>
                    </label>

                    <input
                      type="tel"
                      value={teacherForm.phone}
                      onChange={(event) =>
                        setTeacherForm({
                          ...teacherForm,
                          phone:
                            event.target.value,
                        })
                      }
                      placeholder="080XXXXXXXX"
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />

                  </div>

                  {!editingTeacher && (

                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">

                      <p className="text-xs leading-5 text-blue-700">
                        A unique Teacher ID will be generated
                        automatically. The teacher will receive
                        an email containing their Teacher ID and
                        a secure link to create their password.
                      </p>

                    </div>

                  )}

                </div>

                <div className="mt-7 flex justify-end gap-3">

                  <button
                    type="button"
                    onClick={() =>
                      setShowTeacherModal(false)
                    }
                    className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingTeacher}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {savingTeacher && (
                      <FaSpinner className="animate-spin" />
                    )}

                    {savingTeacher
                      ? "Saving..."
                      : editingTeacher
                      ? "Update Teacher"
                      : "Create Teacher"}
                  </button>

                </div>

              </form>

            </div>

          </div>

        )}

        {/* =================================================
            DELETE TEACHER MODAL
        ================================================= */}

        {showDeleteModal && teacherToDelete && (

          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                <FaTrash />
              </div>

              <h2 className="mt-4 text-center text-lg font-bold text-gray-800">
                Delete Teacher?
              </h2>

              <p className="mt-2 text-center text-sm leading-6 text-gray-500">
                Are you sure you want to permanently delete{" "}
                <strong className="text-gray-700">
                  {teacherToDelete.fullName}
                </strong>
                ? This action cannot be undone.
              </p>

              <div className="mt-6 flex justify-center gap-3">

                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setTeacherToDelete(null);
                  }}
                  className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  onClick={handleDeleteTeacher}
                  disabled={deletingTeacher}
                  className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deletingTeacher && (
                    <FaSpinner className="animate-spin" />
                  )}

                  {deletingTeacher
                    ? "Deleting..."
                    : "Delete Teacher"}
                </button>

              </div>

            </div>

          </div>

        )}

        {/* =================================================
            MANAGE ASSIGNMENT MODAL
        ================================================= */}

        {showAssignmentModal && selectedTeacher && (

          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

            <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-5">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#fff1f1] text-[#a90000]">
                    <FaUserTie />
                  </div>

                  <div>

                    <h2 className="text-lg font-bold text-gray-800">
                      Manage Teacher Assignments
                    </h2>

                    <p className="mt-1 text-xs text-gray-500">
                      {selectedTeacher.fullName} •{" "}
                      <span className="font-semibold text-[#a90000]">
                        {selectedTeacher.teacherId}
                      </span>
                    </p>

                  </div>

                </div>

                <button
                  onClick={closeAssignmentModal}
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <FaTimes />
                </button>

              </div>

              {/* Teacher details */}
              <div className="shrink-0 border-b border-gray-100 bg-gray-50 px-6 py-4">

                <div className="flex flex-col gap-2 text-xs text-gray-500 sm:flex-row sm:gap-6">

                  <span className="flex items-center gap-2">
                    <FaEnvelope />
                    {selectedTeacher.email}
                  </span>

                  {selectedTeacher.phone && (
                    <span className="flex items-center gap-2">
                      <FaPhone />
                      {selectedTeacher.phone}
                    </span>
                  )}

                </div>

              </div>

              {/* Body */}
              <div className="overflow-y-auto p-6">

                {!showAddAssignment ? (

                  <>
                    <div className="mb-5 flex items-center justify-between">

                      <div>
                        <h3 className="font-bold text-gray-800">
                          Current Assignments
                        </h3>

                        <p className="mt-1 text-xs text-gray-500">
                          Classes and subjects assigned to this teacher.
                        </p>
                      </div>

                      <button
                        onClick={openAddAssignment}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#a90000] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#8d0000]"
                      >
                        <FaPlus />
                        Add Assignment
                      </button>

                    </div>

                    {loadingAssignments ? (

                      <div className="py-14 text-center">

                        <FaSpinner className="mx-auto animate-spin text-xl text-[#a90000]" />

                        <p className="mt-3 text-sm text-gray-500">
                          Loading assignments...
                        </p>

                      </div>

                    ) : assignments.length === 0 ? (

                      <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-6 py-12 text-center">

                        <FaBook className="mx-auto text-3xl text-gray-300" />

                        <p className="mt-3 font-medium text-gray-600">
                          No assignments yet
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                           Click &quot;Add Assignment&quot; to get started.
                        </p>

                      </div>

                    ) : (

                      <div className="overflow-hidden rounded-xl border border-gray-100">

                        <div className="overflow-x-auto">

                          <table className="w-full min-w-[650px]">

                            <thead>
                              <tr className="bg-gray-50">

                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Category
                                </th>

                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Class
                                </th>

                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Subject
                                </th>

                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Status
                                </th>

                                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                                  Action
                                </th>

                              </tr>
                            </thead>

                            <tbody>

                              {assignments.map(
                                (assignment) => (

                                  <tr
                                    key={
                                      assignment._id
                                    }
                                    className="border-t border-gray-100"
                                  >

                                    <td className="px-4 py-4">

                                      <span className="inline-flex rounded-full bg-[#fff1f1] px-3 py-1 text-xs font-semibold text-[#a90000]">
                                        {categoryLabel(
                                          assignment.category
                                        )}
                                      </span>

                                    </td>

                                    <td className="px-4 py-4">

                                      <p className="text-sm font-semibold text-gray-700">
                                        {assignment.class?.name ||
                                          "—"}
                                      </p>

                                      {assignment.class?.code && (
                                        <p className="mt-0.5 text-xs text-gray-400">
                                          {
                                            assignment
                                              .class
                                              .code
                                          }
                                        </p>
                                      )}

                                    </td>

                                    <td className="px-4 py-4">

                                      <p className="text-sm font-semibold text-gray-700">
                                        {assignment.subject?.name ||
                                          "—"}
                                      </p>

                                      {assignment.subject?.code && (
                                        <p className="mt-0.5 text-xs text-gray-400">
                                          {
                                            assignment
                                              .subject
                                              .code
                                          }
                                        </p>
                                      )}

                                    </td>

                                    <td className="px-4 py-4">

                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                                          assignment.isActive
                                            ? "bg-green-50 text-green-700"
                                            : "bg-gray-100 text-gray-500"
                                        }`}
                                      >
                                        <FaCheckCircle className="text-[9px]" />

                                        {assignment.isActive
                                          ? "Active"
                                          : "Inactive"}
                                      </span>

                                    </td>

                                    <td className="px-4 py-4 text-right">

                                      <button
                                        onClick={() =>
                                          openRemoveAssignment(
                                            assignment
                                          )
                                        }
                                        className="rounded-lg p-2 text-red-500 transition hover:bg-red-50"
                                        title="Remove assignment"
                                      >
                                        <FaTrash />
                                      </button>

                                    </td>

                                  </tr>

                                )
                              )}

                            </tbody>

                          </table>

                        </div>

                      </div>

                    )}

                  </>

                ) : (

                  /* =================================================
                     ADD ASSIGNMENT FORM
                  ================================================= */

                  <form
                    onSubmit={
                      handleAddAssignment
                    }
                  >

                    <div className="mb-6">

                      <button
                        type="button"
                        onClick={() =>
                          setShowAddAssignment(false)
                        }
                        className="mb-4 text-xs font-semibold text-[#a90000] hover:underline"
                      >
                        ← Back to Assignments
                      </button>

                      <h3 className="font-bold text-gray-800">
                        Add Assignment
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">
                        Select a category, class and subject for this teacher.
                      </p>

                    </div>

                    <div className="space-y-5">

                      {/* Category */}
                      <div>

                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                          Category
                        </label>

                        <select
                          value={
                            assignmentForm.category
                          }
                          onChange={(event) =>
                            handleAssignmentCategoryChange(
                              event.target.value
                            )
                          }
                          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                        >

                          <option value="SCHOOL_STUDENTS">
                            School Students
                          </option>

                          <option value="COMMON_ENTRANCE">
                            Common Entrance
                          </option>

                        </select>

                      </div>

                      {/* Class */}
                      <div>

                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                          Class
                        </label>

                        <select
                          value={
                            assignmentForm.class
                          }
                          onChange={(event) =>
                            handleAssignmentClassChange(
                              event.target.value
                            )
                          }
                          disabled={loadingClasses}
                          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10 disabled:bg-gray-100 disabled:text-gray-600"
                        >

                          <option value="">
                            {loadingClasses
                              ? "Loading classes..."
                              : "Select Class"}
                          </option>

                          {classes.map(
                            (classItem) => (

                              <option
                                key={
                                  classItem._id
                                }
                                value={
                                  classItem._id
                                }
                              >
                                {classItem.name}
                                {classItem.code
                                  ? ` (${classItem.code})`
                                  : ""}
                              </option>

                            )
                          )}

                        </select>

                      </div>

                      {/* Subject */}
                      <div>

                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                          Subject
                        </label>

                        <select
                          value={
                            assignmentForm.subject
                          }
                          onChange={(event) =>
                            setAssignmentForm({
                              ...assignmentForm,
                              subject:
                                event.target.value,
                            })
                          }
                          disabled={
                            !assignmentForm.class ||
                            loadingSubjects
                          }
                          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10 disabled:bg-gray-100 disabled:text-gray-600"
                        >

                          <option value="">
                            {!assignmentForm.class
                              ? "Select a class first"
                              : loadingSubjects
                              ? "Loading subjects..."
                              : subjects.length ===
                                0
                              ? "No subjects assigned to this class"
                              : "Select Subject"}
                          </option>

                          {subjects.map(
                            (subject) => (

                              <option
                                key={
                                  subject._id
                                }
                                value={
                                  subject._id
                                }
                              >
                                {subject.name}
                                {subject.code
                                  ? ` (${subject.code})`
                                  : ""}
                              </option>

                            )
                          )}

                        </select>

                        {assignmentForm.class &&
                          !loadingSubjects &&
                          subjects.length ===
                            0 && (
                            <p className="mt-2 text-xs text-orange-500">
                              No active subjects have been assigned to this class yet.
                            </p>
                          )}

                      </div>

                    </div>

                    <div className="mt-7 flex justify-end gap-3">

                      <button
                        type="button"
                        onClick={() =>
                          setShowAddAssignment(
                            false
                          )
                        }
                        className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>

                      <button
                        type="submit"
                        disabled={
                          savingAssignment ||
                          !assignmentForm.class ||
                          !assignmentForm.subject
                        }
                        className="inline-flex items-center gap-2 rounded-lg bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-60"
                      >

                        {savingAssignment && (
                          <FaSpinner className="animate-spin" />
                        )}

                        {savingAssignment
                          ? "Assigning..."
                          : "Assign Teacher"}

                      </button>

                    </div>

                  </form>

                )}

              </div>

              {/* Footer */}
              {!showAddAssignment && (
                <div className="shrink-0 border-t border-gray-100 px-6 py-4 text-right">

                  <button
                    onClick={closeAssignmentModal}
                    className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Close
                  </button>

                </div>
              )}

            </div>

          </div>

        )}

        {/* =================================================
            REMOVE ASSIGNMENT CONFIRMATION
        ================================================= */}

        {showRemoveAssignmentModal &&
          assignmentToRemove && (

            <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <FaTrash />
                </div>

                <h2 className="mt-4 text-center text-lg font-bold text-gray-800">
                  Remove Assignment?
                </h2>

                <p className="mt-2 text-center text-sm leading-6 text-gray-500">

                  Are you sure you want to remove{" "}

                  <strong className="text-gray-700">
                    {assignmentToRemove.subject?.name}
                  </strong>{" "}

                  from{" "}

                  <strong className="text-gray-700">
                    {assignmentToRemove.class?.name}
                  </strong>

                  ?

                </p>

                <div className="mt-6 flex justify-center gap-3">

                  <button
                    onClick={() => {
                      setShowRemoveAssignmentModal(
                        false
                      );
                      setAssignmentToRemove(
                        null
                      );
                    }}
                    className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={
                      handleRemoveAssignment
                    }
                    disabled={
                      removingAssignment
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >

                    {removingAssignment && (
                      <FaSpinner className="animate-spin" />
                    )}

                    {removingAssignment
                      ? "Removing..."
                      : "Remove Assignment"}

                  </button>

                </div>

              </div>

            </div>

          )}

      </div>
    </AdminLayout>
  );
}

