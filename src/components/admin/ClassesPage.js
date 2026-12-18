"use client";

import { useEffect, useState } from "react";
import {
  FaBook,
  FaChevronDown,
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

export default function ClassesPage({ category }) {
  const { showToast } = useToast();

  const isSchoolStudents = category === "SCHOOL_STUDENTS";

  const pageTitle = isSchoolStudents
    ? "School Students Classes"
    : "Common Entrance Classes";

  const pageDescription = isSchoolStudents
    ? "Manage classes for school students"
    : "Manage classes for Common Entrance examinations";

  // ============================================================
  // STATES
  // ============================================================

  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);

  // Actions menu
  const [openActionMenu, setOpenActionMenu] = useState(null);

  // Edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingClass, setEditingClass] = useState(null);

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingClass, setDeletingClass] = useState(null);

  // Form
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    isActive: true,
  });

  const [editFormData, setEditFormData] = useState({
    name: "",
    code: "",
    description: "",
    isActive: true,
  });

  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // ============================================================
  // LOAD CLASSES
  // ============================================================

  useEffect(() => {
    let cancelled = false;

    const fetchClasses = async () => {
      try {
        if (!cancelled) {
          setLoading(true);
        }

        const token = localStorage.getItem("adminToken");

        if (!token) {
          window.location.href = "/admin/login";
          return;
        }

        const params = new URLSearchParams();

        params.set("category", category);

        if (search.trim()) {
          params.set("search", search.trim());
        }

        if (status !== "all") {
          params.set("status", status);
        }

        const response = await fetch(
          `/api/admin/classes?${params.toString()}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Failed to load classes"
          );
        }

        if (!cancelled) {
          setClasses(data.classes || []);
        }
      } catch (error) {
        console.error("Load classes error:", error);

        if (!cancelled) {
          showToast(
            error.message || "Failed to load classes",
            "error"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    const timer = setTimeout(() => {
      fetchClasses();
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, search, status, showToast]);

  // ============================================================
  // LOAD CLASSES MANUALLY
  // ============================================================

  const loadClasses = async () => {
    try {
      setLoading(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const params = new URLSearchParams();

      params.set("category", category);

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (status !== "all") {
        params.set("status", status);
      }

      const response = await fetch(
        `/api/admin/classes?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to load classes"
        );
      }

      setClasses(data.classes || []);
    } catch (error) {
      console.error("Load classes error:", error);

      showToast(
        error.message || "Failed to load classes",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // FORM HANDLERS
  // ============================================================

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleEditInputChange = (event) => {
    const { name, value } = event.target;

    setEditFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleStatusChange = (event) => {
    setFormData((previous) => ({
      ...previous,
      isActive: event.target.value === "active",
    }));
  };

  const handleEditStatusChange = (event) => {
    setEditFormData((previous) => ({
      ...previous,
      isActive: event.target.value === "active",
    }));
  };

  // ============================================================
  // CREATE CLASS
  // ============================================================

  const handleCreateClass = async (event) => {
    event.preventDefault();

    if (!formData.name.trim()) {
      showToast("Please enter a class name.", "error");
      return;
    }

    if (!formData.code.trim()) {
      showToast("Please enter a class code.", "error");
      return;
    }

    try {
      setSubmitting(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const response = await fetch("/api/admin/classes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: formData.name,
          code: formData.code,
          description: formData.description,
          isActive: formData.isActive,
          category,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to create class"
        );
      }

      showToast(
        "Class created successfully.",
        "success"
      );

      setFormData({
        name: "",
        code: "",
        description: "",
        isActive: true,
      });

      setShowAddModal(false);

      await loadClasses();
    } catch (error) {
      console.error("Create class error:", error);

      showToast(
        error.message || "Failed to create class",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ============================================================
  // OPEN EDIT MODAL
  // ============================================================

  const openEditModal = (classItem) => {
    setOpenActionMenu(null);

    setEditingClass(classItem);

    setEditFormData({
      name: classItem.name || "",
      code: classItem.code || "",
      description: classItem.description || "",
      isActive: classItem.isActive,
    });

    setShowEditModal(true);
  };

  // ============================================================
  // UPDATE CLASS
  // ============================================================

  const handleUpdateClass = async (event) => {
    event.preventDefault();

    if (!editingClass) return;

    if (!editFormData.name.trim()) {
      showToast("Please enter a class name.", "error");
      return;
    }

    if (!editFormData.code.trim()) {
      showToast("Please enter a class code.", "error");
      return;
    }

    try {
      setSubmitting(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const response = await fetch("/api/admin/classes", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: editingClass._id,
          name: editFormData.name,
          code: editFormData.code,
          description: editFormData.description,
          isActive: editFormData.isActive,
          category,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to update class"
        );
      }

      showToast(
        "Class updated successfully.",
        "success"
      );

      setShowEditModal(false);
      setEditingClass(null);

      setEditFormData({
        name: "",
        code: "",
        description: "",
        isActive: true,
      });

      await loadClasses();
    } catch (error) {
      console.error("Update class error:", error);

      showToast(
        error.message || "Failed to update class",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ============================================================
  // CLOSE EDIT MODAL
  // ============================================================

  const closeEditModal = () => {
    if (submitting) return;

    setShowEditModal(false);
    setEditingClass(null);

    setEditFormData({
      name: "",
      code: "",
      description: "",
      isActive: true,
    });
  };

  // ============================================================
  // OPEN DELETE MODAL
  // ============================================================

  const openDeleteModal = (classItem) => {
    setOpenActionMenu(null);

    setDeletingClass(classItem);
    setShowDeleteModal(true);
  };

  // ============================================================
  // DELETE CLASS
  // ============================================================

  const handleDeleteClass = async () => {
    if (!deletingClass) return;

    try {
      setDeleting(true);

      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.href = "/admin/login";
        return;
      }

      const response = await fetch(
        "/api/admin/classes",
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            id: deletingClass._id,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to delete class"
        );
      }

      showToast(
        "Class deleted successfully.",
        "success"
      );

      setShowDeleteModal(false);
      setDeletingClass(null);

      await loadClasses();
    } catch (error) {
      console.error("Delete class error:", error);

      showToast(
        error.message || "Failed to delete class",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  };

  // ============================================================
  // CLOSE DELETE MODAL
  // ============================================================

  const closeDeleteModal = () => {
    if (deleting) return;

    setShowDeleteModal(false);
    setDeletingClass(null);
  };

  // ============================================================
  // CLOSE ADD MODAL
  // ============================================================

  const closeAddModal = () => {
    if (submitting) return;

    setShowAddModal(false);

    setFormData({
      name: "",
      code: "",
      description: "",
      isActive: true,
    });
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-100">
        <main className="p-4 sm:p-6 lg:p-8">

          {/* ==================================================
              PAGE HEADER
          ================================================== */}

          <section className="mb-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[#a90000]">
                    <FaBook className="text-xl" />
                  </div>

                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                      {pageTitle}
                    </h1>

                    <p className="mt-1 text-sm text-slate-500">
                      {pageDescription}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#850000] hover:shadow-xl"
              >
                <FaPlus />
                Add New Class
              </button>

            </div>
          </section>

          {/* ==================================================
              MAIN CARD
          ================================================== */}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            {/* SEARCH / FILTER */}

            <div className="border-b border-slate-200 p-4 sm:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">

                <div className="relative w-full md:max-w-md">
                  <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400" />

                  <input
                    type="text"
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search classes..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                  />
                </div>

                <div className="relative w-full md:w-48">
                  <select
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value)
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 pr-10 text-sm font-medium text-slate-600 outline-none transition focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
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

                  <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                </div>

              </div>
            </div>

            {/* ==================================================
                TABLE
            ================================================== */}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px]">

                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">

                    <th className="px-6 py-4 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Class
                    </th>

                    <th className="px-6 py-4 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Code
                    </th>

                    <th className="px-6 py-4 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Students
                    </th>

                    <th className="px-6 py-4 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Subjects
                    </th>

                    <th className="px-6 py-4 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Status
                    </th>

                    <th className="px-6 py-4 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Actions
                    </th>

                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">

                  {/* LOADING */}

                  {loading ? (
                    <tr>
                      <td
                        colSpan="6"
                        className="px-6 py-16 text-center"
                      >
                        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />

                        <p className="mt-4 text-sm font-semibold text-slate-500">
                          Loading classes...
                        </p>
                      </td>
                    </tr>
                  ) : classes.length === 0 ? (

                    /* EMPTY */

                    <tr>
                      <td
                        colSpan="6"
                        className="px-6 py-16 text-center"
                      >
                        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-300">
                          <FaBook className="text-2xl" />
                        </div>

                        <h3 className="mt-4 text-sm font-bold text-slate-700">
                          No Classes Found
                        </h3>

                        <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-400">
                          {search
                            ? "No classes match your search."
                            : "No classes have been created yet."}
                        </p>

                        {!search && (
                          <button
                            onClick={() =>
                              setShowAddModal(true)
                            }
                            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#a90000] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#850000]"
                          >
                            <FaPlus />
                            Add New Class
                          </button>
                        )}
                      </td>
                    </tr>

                  ) : (

                    /* CLASSES */

                    classes.map((classItem) => (
                      <tr
                        key={classItem._id}
                        className="group transition hover:bg-red-50/30"
                      >

                        {/* CLASS */}

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">

                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
                              <FaBook className="text-sm" />
                            </div>

                            <div>
                              <p className="text-sm font-bold text-slate-800">
                                {classItem.name}
                              </p>

                              {classItem.description && (
                                <p className="mt-0.5 max-w-xs truncate text-[10px] text-slate-400">
                                  {classItem.description}
                                </p>
                              )}
                            </div>

                          </div>
                        </td>

                        {/* CODE */}

                        <td className="px-6 py-4">
                          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                            {classItem.code}
                          </span>
                        </td>

                        {/* STUDENTS */}

                        <td className="px-6 py-4 text-center">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <FaUsers className="text-slate-400" />
                            {classItem.studentCount || 0}
                          </div>
                        </td>

                        {/* SUBJECTS */}

                        <td className="px-6 py-4 text-center">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <FaBook className="text-slate-400" />
                             {classItem.subjectCount || 0}
                          </div>
                        </td>

                        {/* STATUS */}

                        <td className="px-6 py-4">
                          {classItem.isActive ? (
                            <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-[10px] font-bold text-green-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-500">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                              Inactive
                            </span>
                          )}
                        </td>

                        {/* ACTIONS */}

                        <td className="relative px-6 py-4 text-center">

                          <button
                            onClick={() =>
                              setOpenActionMenu(
                                openActionMenu ===
                                  classItem._id
                                  ? null
                                  : classItem._id
                              )
                            }
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-[#a90000]"
                            title="Class actions"
                          >
                            <FaEllipsisV />
                          </button>

                          {openActionMenu ===
                            classItem._id && (
                            <div className="absolute right-6 top-14 z-30 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl">

                              {/* EDIT */}

                              <button
                                onClick={() =>
                                  openEditModal(
                                    classItem
                                  )
                                }
                                className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-red-50 hover:text-[#a90000]"
                              >
                                <FaEdit className="text-[#a90000]" />
                                Edit Class
                              </button>

                              {/* DELETE */}

                              <button
                                onClick={() =>
                                  openDeleteModal(
                                    classItem
                                  )
                                }
                                className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                              >
                                <FaTrash />
                                Delete Class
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

            {/* TABLE FOOTER */}

            {!loading && classes.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
                <p className="text-xs font-medium text-slate-500">
                  Showing{" "}
                  <span className="font-bold text-slate-800">
                    {classes.length}
                  </span>{" "}
                  {classes.length === 1
                    ? "class"
                    : "classes"}
                </p>
              </div>
            )}

          </section>
        </main>
      </div>

      {/* ======================================================
          ADD CLASS MODAL
      ====================================================== */}

      {showAddModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">

            {/* HEADER */}

            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 sm:px-7">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
                  <FaPlus />
                </div>

                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Add New Class
                  </h2>

                  <p className="mt-0.5 text-xs text-slate-400">
                    Create a new class for{" "}
                    {isSchoolStudents
                      ? "school students"
                      : "Common Entrance"}
                  </p>
                </div>

              </div>

              <button
                onClick={closeAddModal}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <FaTimes />
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={handleCreateClass}
              className="p-6 sm:p-7"
            >

              {/* CLASS NAME */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Class Name
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder={
                    isSchoolStudents
                      ? "e.g. JSS 1"
                      : "e.g. SSS 1"
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* CLASS CODE */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Class Code
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="code"
                  value={formData.code}
                  onChange={handleInputChange}
                  placeholder={
                    isSchoolStudents
                      ? "e.g. JSS1"
                      : "e.g. SSS1"
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm uppercase text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* DESCRIPTION */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Description
                  <span className="ml-1 font-normal text-slate-400">
                    (Optional)
                  </span>
                </label>

                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows="3"
                  placeholder="Add a short description..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* STATUS */}

              <div className="mb-7">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Status
                </label>

                <div className="relative">
                  <select
                    value={
                      formData.isActive
                        ? "active"
                        : "inactive"
                    }
                    onChange={handleStatusChange}
                    className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 pr-10 text-sm font-medium text-slate-700 outline-none transition focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                  >
                    <option value="active">
                      Active
                    </option>

                    <option value="inactive">
                      Inactive
                    </option>
                  </select>

                  <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                </div>
              </div>

              {/* BUTTONS */}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? "Creating..."
                    : "Create Class"}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

      {/* ======================================================
          EDIT CLASS MODAL
      ====================================================== */}

      {showEditModal && editingClass && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">

            {/* HEADER */}

            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5 sm:px-7">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
                  <FaEdit />
                </div>

                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Edit Class
                  </h2>

                  <p className="mt-0.5 text-xs text-slate-400">
                    Update the class information
                  </p>
                </div>

              </div>

              <button
                onClick={closeEditModal}
                disabled={submitting}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Close modal"
              >
                <FaTimes />
              </button>

            </div>

            {/* FORM */}

            <form
              onSubmit={handleUpdateClass}
              className="p-6 sm:p-7"
            >

              {/* CLASS NAME */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Class Name
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="name"
                  value={editFormData.name}
                  onChange={handleEditInputChange}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-700 outline-none transition focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* CLASS CODE */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Class Code
                  <span className="ml-1 text-red-500">
                    *
                  </span>
                </label>

                <input
                  type="text"
                  name="code"
                  value={editFormData.code}
                  onChange={handleEditInputChange}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm uppercase text-slate-700 outline-none transition focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* DESCRIPTION */}

              <div className="mb-5">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Description
                  <span className="ml-1 font-normal text-slate-400">
                    (Optional)
                  </span>
                </label>

                <textarea
                  name="description"
                  value={editFormData.description}
                  onChange={handleEditInputChange}
                  rows="3"
                  placeholder="Add a short description..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                />
              </div>

              {/* STATUS */}

              <div className="mb-7">
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Status
                </label>

                <div className="relative">
                  <select
                    value={
                      editFormData.isActive
                        ? "active"
                        : "inactive"
                    }
                    onChange={handleEditStatusChange}
                    className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 pr-10 text-sm font-medium text-slate-700 outline-none transition focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-100"
                  >
                    <option value="active">
                      Active
                    </option>

                    <option value="inactive">
                      Inactive
                    </option>
                  </select>

                  <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-slate-400" />
                </div>
              </div>

              {/* BUTTONS */}

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-60"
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

      {/* ======================================================
          DELETE CONFIRMATION MODAL
      ====================================================== */}

      {showDeleteModal && deletingClass && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">

            <div className="p-6 sm:p-7">

              {/* ICON */}

              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <FaTrash className="text-xl" />
              </div>

              {/* TEXT */}

              <h2 className="mt-5 text-xl font-extrabold text-slate-900">
                Delete Class?
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to delete{" "}
                <span className="font-bold text-slate-800">
                    &quot;{deletingClass.name}&quot;
                    </span>
                ?
              </p>

              <p className="mt-2 text-xs leading-5 text-red-500">
                This action cannot be undone.
              </p>

              {/* BUTTONS */}

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleDeleteClass}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deleting
                    ? "Deleting..."
                    : "Delete Class"}
                </button>

              </div>

            </div>
          </div>
        </div>
      )}

    </AdminLayout>
  );
}