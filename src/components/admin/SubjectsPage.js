"use client";

import { useEffect, useState } from "react";
import {
  FaBook,
  FaEdit,
  FaEllipsisV,
  FaPlus,
  FaSearch,
  FaTimes,
  FaTrash,
  FaUsers,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

export default function SubjectsPage({ category }) {
  const { showToast } = useToast();

  const isSchoolStudents = category === "SCHOOL_STUDENTS";

  const pageTitle = isSchoolStudents
    ? "School Students Subjects"
    : "Common Entrance Subjects";

  const pageDescription = isSchoolStudents
    ? "Manage subjects offered by school students across different classes."
    : "Manage subjects offered for the Common Entrance examination.";

  const [subjects, setSubjects] = useState([]);
  const [availableClasses, setAvailableClasses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [classesLoading, setClassesLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const [openActionMenu, setOpenActionMenu] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [editingSubject, setEditingSubject] = useState(null);
  const [deletingSubject, setDeletingSubject] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    classes: [],
    isActive: true,
  });

  const [editFormData, setEditFormData] = useState({
    name: "",
    code: "",
    description: "",
    classes: [],
    isActive: true,
  });

  /* =========================================================
     LOAD SUBJECTS
  ========================================================= */

  const loadSubjects = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const params = new URLSearchParams();

      params.append("category", category);

      if (search.trim()) {
        params.append("search", search.trim());
      }

      if (status !== "all") {
        params.append("status", status);
      }

      const response = await fetch(
        "/api/admin/subjects?" + params.toString(),
        {
          method: "GET",
          headers: {
            Authorization: "Bearer " + token,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load subjects"
        );
      }

      setSubjects(data.subjects || []);
    } catch (error) {
      console.error("Load subjects error:", error);

      showToast(
        error.message || "Failed to load subjects",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  /* =========================================================
     LOAD CLASSES
  ========================================================= */

  const loadClasses = async () => {
    try {
      setClassesLoading(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const response = await fetch(
        "/api/admin/classes?category=" +
          category +
          "&status=active",
        {
          method: "GET",
          headers: {
            Authorization: "Bearer " + token,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load classes"
        );
      }

      setAvailableClasses(data.classes || []);
    } catch (error) {
      console.error("Load classes error:", error);

      showToast(
        error.message || "Failed to load classes",
        "error"
      );
    } finally {
      setClassesLoading(false);
    }
  };

  /* =========================================================
     EFFECTS
  ========================================================= */

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSubjects();
    }, 350);

    return () => {
      clearTimeout(timer);
    };
  }, [category, search, status]);

  useEffect(() => {
  let cancelled = false;

  const fetchClasses = async () => {
    try {
      setClassesLoading(true);

      const token = localStorage.getItem("adminToken");

      const response = await fetch(
        `/api/admin/classes?category=${category}&status=active`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!cancelled) {
        if (response.ok) {
          setAvailableClasses(data.classes || []);
        } else {
          setAvailableClasses([]);
        }
      }
    } catch (error) {
      console.error("Error loading classes:", error);

      if (!cancelled) {
        setAvailableClasses([]);
      }
    } finally {
      if (!cancelled) {
        setClassesLoading(false);
      }
    }
  };

  fetchClasses();

  return () => {
    cancelled = true;
  };
}, [category]);

  /* =========================================================
     FORM HANDLERS
  ========================================================= */

  const handleInputChange = (event) => {
    const name = event.target.name;
    const value = event.target.value;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleEditInputChange = (event) => {
    const name = event.target.name;
    const value = event.target.value;

    setEditFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  /* =========================================================
     CLASS SELECTION
  ========================================================= */

  const toggleClassSelection = (classId) => {
    setFormData((previous) => {
      const alreadySelected =
        previous.classes.includes(classId);

      if (alreadySelected) {
        return {
          ...previous,
          classes: previous.classes.filter(
            (id) => id !== classId
          ),
        };
      }

      return {
        ...previous,
        classes: [...previous.classes, classId],
      };
    });
  };

  const toggleEditClassSelection = (classId) => {
    setEditFormData((previous) => {
      const alreadySelected =
        previous.classes.includes(classId);

      if (alreadySelected) {
        return {
          ...previous,
          classes: previous.classes.filter(
            (id) => id !== classId
          ),
        };
      }

      return {
        ...previous,
        classes: [...previous.classes, classId],
      };
    });
  };

  /* =========================================================
     ADD MODAL
  ========================================================= */

  const openAddModal = () => {
    setFormData({
      name: "",
      code: "",
      description: "",
      classes: [],
      isActive: true,
    });

    setOpenActionMenu(null);
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (submitting) {
      return;
    }

    setShowAddModal(false);
  };

  /* =========================================================
     CREATE SUBJECT
  ========================================================= */

  const handleCreateSubject = async (event) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      showToast("Subject name is required", "error");
      return;
    }

    if (!formData.code.trim()) {
      showToast("Subject code is required", "error");
      return;
    }

    if (formData.classes.length === 0) {
      showToast(
        "Please select at least one class",
        "error"
      );
      return;
    }

    try {
      setSubmitting(true);

      const token = localStorage.getItem("adminToken");

      const response = await fetch(
        "/api/admin/subjects",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            name: formData.name,
            code: formData.code,
            category: category,
            description: formData.description,
            classes: formData.classes,
            isActive: formData.isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to create subject"
        );
      }

      showToast(
        "Subject created successfully",
        "success"
      );

      setShowAddModal(false);

      setFormData({
        name: "",
        code: "",
        description: "",
        classes: [],
        isActive: true,
      });

      await loadSubjects();
    } catch (error) {
      console.error(
        "Create subject error:",
        error
      );

      showToast(
        error.message || "Failed to create subject",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================================================
     EDIT SUBJECT
  ========================================================= */

  const openEditModal = (subject) => {
    const selectedClassIds = Array.isArray(
      subject.classes
    )
      ? subject.classes.map((classItem) => {
          if (
            typeof classItem === "object" &&
            classItem !== null
          ) {
            return classItem._id;
          }

          return classItem;
        })
      : [];

    setEditingSubject(subject);

    setEditFormData({
      name: subject.name || "",
      code: subject.code || "",
      description: subject.description || "",
      classes: selectedClassIds,
      isActive:
        typeof subject.isActive === "boolean"
          ? subject.isActive
          : true,
    });

    setOpenActionMenu(null);
    setShowEditModal(true);
  };

  const closeEditModal = () => {
    if (submitting) {
      return;
    }

    setShowEditModal(false);
    setEditingSubject(null);
  };

  const handleUpdateSubject = async (event) => {
    event.preventDefault();

    if (!editingSubject) {
      return;
    }

    if (!editFormData.name.trim()) {
      showToast("Subject name is required", "error");
      return;
    }

    if (!editFormData.code.trim()) {
      showToast("Subject code is required", "error");
      return;
    }

    if (editFormData.classes.length === 0) {
      showToast(
        "Please select at least one class",
        "error"
      );
      return;
    }

    try {
      setSubmitting(true);

      const token = localStorage.getItem("adminToken");

      const response = await fetch(
        "/api/admin/subjects",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            id: editingSubject._id,
            name: editFormData.name,
            code: editFormData.code,
            category: category,
            description: editFormData.description,
            classes: editFormData.classes,
            isActive: editFormData.isActive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update subject"
        );
      }

      showToast(
        "Subject updated successfully",
        "success"
      );

      setShowEditModal(false);
      setEditingSubject(null);

      await loadSubjects();
    } catch (error) {
      console.error(
        "Update subject error:",
        error
      );

      showToast(
        error.message || "Failed to update subject",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* =========================================================
     DELETE SUBJECT
  ========================================================= */

  const openDeleteModal = (subject) => {
    setDeletingSubject(subject);
    setOpenActionMenu(null);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    if (deleting) {
      return;
    }

    setShowDeleteModal(false);
    setDeletingSubject(null);
  };

  const handleDeleteSubject = async () => {
    if (!deletingSubject) {
      return;
    }

    try {
      setDeleting(true);

      const token = localStorage.getItem("adminToken");

      const response = await fetch(
        "/api/admin/subjects",
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            id: deletingSubject._id,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to delete subject"
        );
      }

      showToast(
        "Subject deleted successfully",
        "success"
      );

      setShowDeleteModal(false);
      setDeletingSubject(null);

      await loadSubjects();
    } catch (error) {
      console.error(
        "Delete subject error:",
        error
      );

      showToast(
        error.message || "Failed to delete subject",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  };

  /* =========================================================
     CLASS NAMES
  ========================================================= */

  const getClassNames = (subject) => {
    if (
      !Array.isArray(subject.classes) ||
      subject.classes.length === 0
    ) {
      return "No classes assigned";
    }

    return subject.classes
      .map((classItem) => {
        if (
          typeof classItem === "object" &&
          classItem !== null
        ) {
          return classItem.name;
        }

        return "Class";
      })
      .join(", ");
  };

  /* =========================================================
     PAGE
  ========================================================= */

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-8">

        {/* PAGE HEADER */}
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#a90000] text-white shadow-sm">
                <FaBook />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
                  {pageTitle}
                </h1>

                <p className="mt-1 text-sm text-slate-700">
                  {pageDescription}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#520000] sm:w-auto"
          >
            <FaPlus />
            Add New Subject
          </button>
        </div>

        {/* SEARCH AND FILTER */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-700" />

              <input
                type="text"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                }}
                placeholder="Search subjects by name, code or description..."
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-700 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
              />
            </div>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* SUBJECT TABLE */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-[850px] w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-slate-700">
                    Subject
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-slate-700">
                    Code
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-slate-700">
                    Classes
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wider text-slate-700">
                    Status
                  </th>

                  <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wider text-slate-700">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan="5"
                      className="px-5 py-14 text-center"
                    >
                      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#a90000]" />

                      <p className="mt-3 text-sm text-slate-700">
                        Loading subjects...
                      </p>
                    </td>
                  </tr>
                ) : subjects.length === 0 ? (
                  <tr>
                    <td
                      colSpan="5"
                      className="px-5 py-14 text-center"
                    >
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-700">
                        <FaBook />
                      </div>

                      <h3 className="mt-4 text-base font-semibold text-slate-900">
                        No subjects found
                      </h3>

                      <p className="mt-1 text-sm text-slate-700">
                        {search
                          ? "Try adjusting your search."
                          : "Create your first subject to get started."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  subjects.map((subject) => (
                    <tr
                      key={subject._id}
                      className="transition hover:bg-slate-50"
                    >
                      {/* SUBJECT */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#a90000]/10 text-[#a90000]">
                            <FaBook />
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800">
                              {subject.name}
                            </p>

                            {subject.description && (
                              <p className="mt-1 max-w-xs truncate text-xs text-slate-700">
                                {subject.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* CODE */}
                      <td className="px-5 py-4">
                        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold tracking-wide text-slate-700">
                          {subject.code}
                        </span>
                      </td>

                      {/* CLASSES */}
                      <td className="px-5 py-4">
                        <div className="flex max-w-xs items-start gap-2">
                          <FaUsers className="mt-1 shrink-0 text-slate-700" />

                          <span className="text-sm text-slate-700">
                            {getClassNames(subject)}
                          </span>
                        </div>
                      </td>

                      {/* STATUS */}
                      <td className="px-5 py-4">
                        {subject.isActive ? (
                          <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* ACTIONS */}
                      <td className="relative px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionMenu(
                              openActionMenu === subject._id
                                ? null
                                : subject._id
                            );
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 hover:text-[#a90000]"
                          aria-label="Subject actions"
                        >
                          <FaEllipsisV />
                        </button>

                        {openActionMenu === subject._id && (
                          <div className="absolute right-6 top-14 z-30 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl">
                            <button
                              type="button"
                              onClick={() => {
                                openEditModal(subject);
                              }}
                              className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
                              >
                              <FaEdit className="text-[#a90000]" />
                              Edit Subject
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                openDeleteModal(subject);
                              }}
                              className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                            >
                            <FaTrash />
                              Delete Subject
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

          {!loading && (
            <div className="border-t border-slate-200 px-5 py-4">
              <p className="text-sm text-slate-700">
                Showing{" "}
                <span className="font-semibold text-slate-900">
                  {subjects.length}
                </span>{" "}
                {subjects.length === 1
                  ? "subject"
                  : "subjects"}
              </p>
            </div>
          )}
        </div>

        {/* =====================================================
            ADD SUBJECT MODAL
        ===================================================== */}

        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">
                    Add New Subject
                  </h2>

                  <p className="mt-1 text-xs text-slate-700">
                    Create a subject and assign it to classes.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeAddModal}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <FaTimes />
                </button>
              </div>

              <form
                onSubmit={handleCreateSubject}
                className="p-5 sm:p-6"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-900">
                      Subject Name
                    </label>

                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="e.g. Mathematics"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-700 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-900">
                      Subject Code
                    </label>

                    <input
                      type="text"
                      name="code"
                      value={formData.code}
                      onChange={handleInputChange}
                      placeholder="e.g. MATH"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium uppercase text-slate-900 placeholder:text-slate-700 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Category
                  </label>

                  <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800">
                    {isSchoolStudents
                      ? "School Students"
                      : "Common Entrance"}
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Assign Classes
                  </label>

                  <div className="rounded-xl border border-slate-200 p-3">
                    {classesLoading ? (
                      <div className="py-5 text-center text-sm text-slate-700">
                        Loading classes...
                      </div>
                    ) : availableClasses.length === 0 ? (
                      <div className="py-5 text-center">
                        <p className="text-sm font-medium text-slate-700">
                          No active classes found.
                        </p>

                        <p className="mt-1 text-xs text-slate-700">
                          Create a class first before assigning subjects.
                        </p>
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {availableClasses.map((classItem) => (
                          <label
                            key={classItem._id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-100 p-3 transition hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={formData.classes.includes(
                                classItem._id
                              )}
                              onChange={() => {
                                toggleClassSelection(
                                  classItem._id
                                );
                              }}
                              className="h-4 w-4 accent-[#a90000]"
                            />

                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {classItem.name}
                              </p>

                              <p className="text-xs font-medium text-slate-700">
                                {classItem.code}
                              </p>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Description
                  </label>

                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows="3"
                    placeholder="Brief description of the subject..."
                    className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-700 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                  />
                </div>

                <div className="mt-5">
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(event) => {
                        setFormData((previous) => ({
                          ...previous,
                          isActive: event.target.checked,
                        }));
                      }}
                      className="h-4 w-4 accent-[#a90000]"
                    />

                    <span className="text-sm font-semibold text-slate-900">
                      Subject is active
                    </span>
                  </label>
                </div>

                <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeAddModal}
                    disabled={submitting}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#520000] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting
                      ? "Creating..."
                      : "Create Subject"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================================
            EDIT SUBJECT MODAL
        ===================================================== */}

        {showEditModal && editingSubject && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">
                    Edit Subject
                  </h2>

                  <p className="mt-1 text-xs text-slate-700">
                    Update the subject information and class assignments.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeEditModal}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <FaTimes />
                </button>
              </div>

              <form
                onSubmit={handleUpdateSubject}
                className="p-5 sm:p-6"
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-900">
                      Subject Name
                    </label>

                    <input
                      type="text"
                      name="name"
                      value={editFormData.name}
                      onChange={handleEditInputChange}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-600 outline-none focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-900">
                      Subject Code
                    </label>

                    <input
                      type="text"
                      name="code"
                      value={editFormData.code}
                      onChange={handleEditInputChange}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-600 uppercase outline-none focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Category
                  </label>

                  <div className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800">
                    {isSchoolStudents
                      ? "School Students"
                      : "Common Entrance"}
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Assign Classes
                  </label>

                  <div className="rounded-xl border border-slate-200 p-3">
                    {classesLoading ? (
                      <div className="py-5 text-center text-sm text-slate-700">
                        Loading classes...
                      </div>
                    ) : availableClasses.length === 0 ? (
                      <div className="py-5 text-center text-sm text-slate-700">
                        No active classes found.
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {availableClasses.map((classItem) => (
                          <label
                            key={classItem._id}
                            className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-100 p-3 transition hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={editFormData.classes.includes(
                                classItem._id
                              )}
                              onChange={() => {
                                toggleEditClassSelection(
                                  classItem._id
                                );
                              }}
                              className="h-4 w-4 accent-[#a90000]"
                            />

                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {classItem.name}
                              </p>

                              <p className="text-xs font-medium text-slate-700">
                                {classItem.code}
                              </p>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Description
                  </label>

                  <textarea
                    name="description"
                    value={editFormData.description}
                    onChange={handleEditInputChange}
                    rows="3"
                    className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-600 outline-none focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                  />
                </div>

                <div className="mt-5">
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={editFormData.isActive}
                      onChange={(event) => {
                        setEditFormData((previous) => ({
                          ...previous,
                          isActive: event.target.checked,
                        }));
                      }}
                      className="h-4 w-4 accent-[#a90000]"
                    />

                    <span className="text-sm font-semibold text-slate-900">
                      Subject is active
                    </span>
                  </label>
                </div>

                <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeEditModal}
                    disabled={submitting}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#520000] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting
                      ? "Saving..."
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =====================================================
            DELETE MODAL
        ===================================================== */}

        {showDeleteModal && deletingSubject && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                <FaTrash />
              </div>

              <h2 className="mt-5 text-xl font-bold text-slate-800">
                Delete Subject
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-700">
                Are you sure you want to delete{" "}
                <span className="font-bold text-slate-800">
                  &quot;
                  {deletingSubject.name}
                  &quot;
                </span>
                ?
              </p>

              <p className="mt-2 text-xs leading-5 text-red-500">
                This action cannot be undone.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleDeleteSubject}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deleting
                    ? "Deleting..."
                    : "Delete Subject"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
