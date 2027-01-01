"use client";

import { useEffect, useState } from "react";
import {
  FaUsers,
  FaPlus,
  FaSearch,
  FaEllipsisV,
  FaEdit,
  FaTrash,
  FaTimes,
  FaEnvelope,
  FaCheckCircle,
  FaSpinner,
  FaShieldAlt,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

export default function AdministratorsPage() {
  const { showToast } = useToast();

  const [administrators, setAdministrators] =
    useState([]);

    const [currentAdmin, setCurrentAdmin] =
  useState(null);

  const [loading, setLoading] =
    useState(true);

  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState("all");

  const [openMenu, setOpenMenu] =
    useState(null);

  

  /* =========================================================
     CREATE / EDIT
  ========================================================= */

  const [showAdminModal, setShowAdminModal] =
    useState(false);

  const [editingAdmin, setEditingAdmin] =
    useState(null);

  const [adminForm, setAdminForm] =
    useState({
      fullName: "",
      email: "",
      role: "EXAMINATION_ADMIN",
      isActive: true,
    });

  const [saving, setSaving] =
    useState(false);

  /* =========================================================
     DELETE
  ========================================================= */

  const [showDeleteModal, setShowDeleteModal] =
    useState(false);

  const [adminToDelete, setAdminToDelete] =
    useState(null);

  const [deleting, setDeleting] =
    useState(false);

  /* =========================================================
     TOKEN
  ========================================================= */

  const getToken = () => {
    if (
      typeof window === "undefined"
    ) {
      return null;
    }

    return localStorage.getItem(
      "adminToken"
    );
  };

  
  /* =========================================================
     LOAD ADMINISTRATORS
  ========================================================= */

  const loadAdministrators = async () => {
  try {
    setLoading(true);

    const token = localStorage.getItem("adminToken");

    if (!token) {
      throw new Error("Admin session not found.");
    }

    const params = new URLSearchParams();

    if (search.trim()) {
      params.append("search", search.trim());
    }

    if (status !== "ALL") {
      params.append("status", status);
    }

    const response = await fetch(
      `/api/admin/administrators?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    console.log("Administrators API response:", {
      status: response.status,
      data,
    });

    if (!response.ok) {
      throw new Error(
        data.message ||
          data.error ||
          `Request failed with status ${response.status}`
      );
    }

    setAdministrators(
  data.administrators || []
);

setCurrentAdmin(
  data.currentAdmin || null
);
  } catch (error) {
    console.error(
      "Unable to load administrators:",
      error
    );

    showToast(
      error.message ||
        "Unable to load administrators.",
      "error"
    );
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    const timer =
      setTimeout(() => {
        loadAdministrators();
      }, 350);

    return () =>
      clearTimeout(timer);
  }, [search, status]);


  /* =========================================================
     OPEN CREATE
  ========================================================= */

  const openCreateAdmin = () => {
    setEditingAdmin(null);

    setAdminForm({
      fullName: "",
      email: "",
      role: "EXAMINATION_ADMIN",
      isActive: true,
    });

    setShowAdminModal(true);
    setOpenMenu(null);
  };

  /* =========================================================
     OPEN EDIT
  ========================================================= */

  const openEditAdmin = (
    administrator
  ) => {
    setEditingAdmin(
      administrator
    );

    setAdminForm({
      fullName:
        administrator.fullName || "",
      email:
        administrator.email || "",
      role:
        administrator.role ||
        "EXAMINATION_ADMIN",
      isActive:
        administrator.isActive !== false,
    });

    setShowAdminModal(true);
    setOpenMenu(null);
  };

  /* =========================================================
     SAVE
  ========================================================= */

  const handleSave = async (
    event
  ) => {
    event.preventDefault();

    if (
      !adminForm.fullName.trim()
    ) {
      showToast(
        "Please enter the administrator's full name.",
        "warning"
      );
      return;
    }

    if (
      !adminForm.email.trim()
    ) {
      showToast(
        "Please enter an email address.",
        "warning"
      );
      return;
    }

    try {
      setSaving(true);

      const token = getToken();

      if (!token) {
        window.location.assign(
          "/admin/login"
        );
        return;
      }

      const isEditing =
        Boolean(editingAdmin);

      const response =
        await fetch(
          "/api/admin/administrators",
          {
            method: isEditing
              ? "PUT"
              : "POST",

            headers: {
              "Content-Type":
                "application/json",
              Authorization: `Bearer ${token}`,
            },

            body: JSON.stringify(
              isEditing
                ? {
                    id: editingAdmin._id,
                    fullName:
                      adminForm.fullName,
                    email:
                      adminForm.email,
                    role:
                      adminForm.role,
                    isActive:
                      adminForm.isActive,
                  }
                : {
                    fullName:
                      adminForm.fullName,
                    email:
                      adminForm.email,
                    role:
                      adminForm.role,
                    isActive:
                      adminForm.isActive,
                  }
            ),
          }
        );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to save administrator."
        );
      }

      showToast(
        data.message ||
          "Administrator saved successfully.",
        "success"
      );

      setShowAdminModal(false);

      setEditingAdmin(null);

      await loadAdministrators();
    } catch (error) {
      console.error(
        "Save administrator error:",
        error
      );

      showToast(
        error.message ||
          "Unable to save administrator.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  /* =========================================================
     DELETE
  ========================================================= */

  const openDeleteAdmin = (
    administrator
  ) => {
    setAdminToDelete(
      administrator
    );

    setShowDeleteModal(true);
    setOpenMenu(null);
  };

  const handleDelete =
    async () => {
      if (!adminToDelete) {
        return;
      }

      try {
        setDeleting(true);

        const token = getToken();

        if (!token) {
          window.location.assign(
            "/admin/login"
          );
          return;
        }

        const response =
          await fetch(
            `/api/admin/administrators?id=${adminToDelete._id}`,
            {
              method: "DELETE",
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );

        const data =
          await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ||
              "Unable to delete administrator."
          );
        }

        showToast(
          data.message ||
            "Administrator deleted successfully.",
          "success"
        );

        setShowDeleteModal(false);
        setAdminToDelete(null);

        await loadAdministrators();
      } catch (error) {
        console.error(
          "Delete administrator error:",
          error
        );

        showToast(
          error.message ||
            "Unable to delete administrator.",
          "error"
        );
      } finally {
        setDeleting(false);
      }
    };

  /* =========================================================
     ROLE LABEL
  ========================================================= */

  const getRoleLabel = (
    role
  ) => {
    switch (role) {
      case "SUPER_ADMIN":
        return "Super Admin";

      case "EXAMINATION_ADMIN":
        return "Examination Admin";

      case "CONTENT_ADMIN":
        return "Content Admin";

      default:
        return role;
    }
  };

  /* =========================================================
     ROLE STYLE
  ========================================================= */

  const getRoleStyle = (
    role
  ) => {
    switch (role) {
      case "SUPER_ADMIN":
        return "bg-purple-50 text-purple-700";

      case "EXAMINATION_ADMIN":
        return "bg-blue-50 text-blue-700";

      case "CONTENT_ADMIN":
        return "bg-orange-50 text-orange-700";

      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <AdminLayout>
      <div className="min-h-full bg-gray-50 p-4 md:p-6 lg:p-8">

        {/* HEADER */}

        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

          <div>
            <h1 className="text-2xl font-bold text-gray-800 md:text-3xl">
              Administrators
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Manage school administrators and their system access.
            </p>
          </div>

          {currentAdmin?.role === "SUPER_ADMIN" && (
    <button
      onClick={openCreateAdmin}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#680000]"
    >
      <FaPlus />
      Create Administrator
    </button>
  )}

        </div>

        {/* SEARCH */}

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
              placeholder="Search administrator name, email or role..."
              className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            />

            </div>

            <select
              value={status}
              onChange={(event) =>
                setStatus(
                  event.target.value
                )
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

        {/* TABLE */}

        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">

          <div className="overflow-x-auto">

            <table className="w-full min-w-[950px]">

              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Administrator
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Email
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Role
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Status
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
                        Loading administrators...
                      </p>
                    </td>
                  </tr>

                ) : administrators.length ===
                  0 ? (

                  <tr>
                    <td
                      colSpan="5"
                      className="px-5 py-16 text-center"
                    >
                      <FaUsers className="mx-auto text-4xl text-gray-300" />

                      <p className="mt-3 font-medium text-gray-600">
                        No administrators found
                      </p>

                      <p className="mt-1 text-sm text-gray-400">
                        Create an administrator to get started.
                      </p>
                    </td>
                  </tr>

                ) : (

                  administrators.map(
                    (administrator) => (

                      <tr
                        key={
                          administrator._id
                        }
                        className="border-b border-gray-100 last:border-0 hover:bg-gray-50/70"
                      >

                        {/* ADMIN */}

                        <td className="px-5 py-4">

                          <div className="flex items-center gap-3">

                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#fff1f1] text-[#a90000]">
                              <FaShieldAlt />
                            </div>

                            <div>

                              <p className="font-semibold text-gray-800">
                                {
                                  administrator.fullName
                                }
                              </p>

                              {administrator._id ===
                                currentAdmin?.id && (
                                <span className="text-xs font-semibold text-[#a90000]">
                                  You
                                </span>
                              )}

                            </div>

                          </div>

                        </td>

                        {/* EMAIL */}

                        <td className="px-5 py-4">

                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <FaEnvelope className="text-xs text-gray-400" />

                            {
                              administrator.email
                            }
                          </div>

                        </td>

                        {/* ROLE */}

                        <td className="px-5 py-4">

                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getRoleStyle(
                              administrator.role
                            )}`}
                          >
                            {getRoleLabel(
                              administrator.role
                            )}
                          </span>

                        </td>

                        {/* STATUS */}

                        <td className="px-5 py-4">

                          <div className="space-y-2">

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                                administrator.isActive
                                  ? "bg-green-50 text-green-700"
                                  : "bg-gray-100 text-gray-500"
                              }`}
                            >
                              <FaCheckCircle className="text-[10px]" />

                              {administrator.isActive
                                ? "Active"
                                : "Inactive"}
                            </span>

                            {administrator.mustChangePassword && (
                              <p className="text-xs font-medium text-orange-500">
                                Password setup pending
                              </p>
                            )}

                          </div>

                        </td>

                        {/* ACTIONS */}

                        <td className="relative px-5 py-4 text-right">

                          <button
                            onClick={() =>
                              setOpenMenu(
                                openMenu ===
                                  administrator._id
                                  ? null
                                  : administrator._id
                              )
                            }
                            className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                          >
                            <FaEllipsisV />
                          </button>

                          {openMenu ===
                            administrator._id && (
                            <div className="absolute right-5 top-14 z-30 w-44 overflow-hidden rounded-lg border border-gray-100 bg-white text-left shadow-xl">

                              {currentAdmin?.role === "SUPER_ADMIN" && (
                                <>
                                  <button
                                    onClick={() =>
                                      openEditAdmin(
                                        administrator
                                      )
                                    }
                                    className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
                                    >
                                    <FaEdit className="text-[#a90000]" />
                                    Edit Administrator
                                  </button>

                                  {administrator._id !==
                                    currentAdmin?.id && (
                                    <button
                                      onClick={() =>
                                        openDeleteAdmin(
                                          administrator
                                        )
                                      }
                                      className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                                    >
                                    <FaTrash />
                                      Delete Administrator
                                    </button>
                                  )}
                                </>
                              )}

                            </div>
                          )}

                        </td>

                      </tr>

                    )
                  )

                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* =================================================
            CREATE / EDIT MODAL
        ================================================= */}

        {showAdminModal && (

          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

            <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">

                <div>

                  <h2 className="text-lg font-bold text-gray-800">
                    {editingAdmin
                      ? "Edit Administrator"
                      : "Create New Administrator"}
                  </h2>

                  <p className="mt-1 text-xs text-gray-500">
                    {editingAdmin
                      ? "Update administrator account information."
                      : "Create an administrator and send password setup instructions by email."}
                  </p>

                </div>

                <button
                  onClick={() =>
                    setShowAdminModal(
                      false
                    )
                  }
                  className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                >
                  <FaTimes />
                </button>

              </div>

              <form
                onSubmit={
                  handleSave
                }
                className="p-6"
              >

                <div className="space-y-5">

                  {/* NAME */}

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Full Name
                    </label>

                    <input
                      type="text"
                      value={
                        adminForm.fullName
                      }
                      onChange={(
                        event
                      ) =>
                        setAdminForm({
                          ...adminForm,
                          fullName:
                            event.target.value,
                        })
                      }
                      placeholder="Enter administrator's full name"
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />

                  </div>

                  {/* EMAIL */}

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Email Address
                    </label>

                    <input
                      type="email"
                      value={
                        adminForm.email
                      }
                      onChange={(
                        event
                      ) =>
                        setAdminForm({
                          ...adminForm,
                          email:
                            event.target.value,
                        })
                      }
                      placeholder="administrator@example.com"
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />

                  </div>

                  {/* ROLE */}

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Administrator Role
                    </label>

                    <select
                      value={
                        adminForm.role
                      }
                      onChange={(
                        event
                      ) =>
                        setAdminForm({
                          ...adminForm,
                          role:
                            event.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    >

                      <option value="EXAMINATION_ADMIN">
                        Examination Admin
                      </option>

                      <option value="CONTENT_ADMIN">
                        Content Admin
                      </option>

                      <option value="SUPER_ADMIN">
                        Super Admin
                      </option>

                    </select>

                  </div>

                  {/* STATUS */}

                  <div>

                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                      Status
                    </label>

                    <select
                      value={
                        adminForm.isActive
                          ? "active"
                          : "inactive"
                      }
                      onChange={(
                        event
                      ) =>
                        setAdminForm({
                          ...adminForm,
                          isActive:
                            event.target
                              .value ===
                            "active",
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                     >

                      <option value="active">
                        Active
                      </option>

                      <option value="inactive">
                        Inactive
                      </option>

                    </select>

                  </div>

                  {!editingAdmin && (

                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">

                      <p className="text-xs leading-5 text-blue-700">
                        The administrator will not receive a permanent password. A secure password setup link will be sent to the email address provided.
                      </p>

                    </div>

                  )}

                </div>

                <div className="mt-7 flex justify-end gap-3">

                  <button
                    type="button"
                    onClick={() =>
                      setShowAdminModal(
                        false
                      )
                    }
                    className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8d0000] disabled:cursor-not-allowed disabled:opacity-60"
                  >

                    {saving && (
                      <FaSpinner className="animate-spin" />
                    )}

                    {saving
                      ? "Saving..."
                      : editingAdmin
                      ? "Update Administrator"
                      : "Create Administrator"}

                  </button>

                </div>

              </form>

            </div>

          </div>

        )}

        {/* =================================================
            DELETE MODAL
        ================================================= */}

        {showDeleteModal &&
          adminToDelete && (

            <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">

              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                  <FaTrash />
                </div>

                <h2 className="mt-4 text-center text-lg font-bold text-gray-800">
                  Delete Administrator?
                </h2>

                <p className="mt-2 text-center text-sm leading-6 text-gray-500">

                  Are you sure you want to permanently delete{" "}

                  <strong className="text-gray-700">
                    {
                      adminToDelete.fullName
                    }
                  </strong>
                  ?

                </p>

                <div className="mt-6 flex justify-center gap-3">

                  <button
                    onClick={() => {
                      setShowDeleteModal(
                        false
                      );
                      setAdminToDelete(
                        null
                      );
                    }}
                    className="rounded-lg border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>

                  <button
                    onClick={
                      handleDelete
                    }
                    disabled={deleting}
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >

                    {deleting && (
                      <FaSpinner className="animate-spin" />
                    )}

                    {deleting
                      ? "Deleting..."
                      : "Delete Administrator"}

                  </button>

                </div>

              </div>

            </div>

          )}

      </div>
    </AdminLayout>
  );
}