"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaEye,
  FaTimes,
  FaUserGraduate,
  FaUsers,
  FaUserCheck,
  FaUserTimes,
  FaEllipsisV,
  FaChevronDown,
  FaKey,
  FaSyncAlt,
  FaCopy,
  FaCheck,
  FaExclamationTriangle,
} from "react-icons/fa";

import AdminLayout from "@/components/admin/AdminLayout";
import { useToast } from "@/context/ToastContext";

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  gender: "",
  dateOfBirth: "",
  currentClass: "",
  status: "ACTIVE",
  parentGuardianName: "",
  parentGuardianEmail: "",
  parentGuardianPhone: "",
};

export default function CommonEntrancePage() {
  const { showToast } = useToast();

  const [candidates, setCandidates] = useState([]);
  const [classes, setClasses] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    classesRepresented: 0,
  });
  const [deleteCandidate, setDeleteCandidate] = useState(null);
const [deleting, setDeleting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [modal, setModal] = useState(null);

  const [selectedCandidate, setSelectedCandidate] =
    useState(null);

  const [form, setForm] = useState(initialForm);

  const [openMenu, setOpenMenu] = useState(null);

  const [passwordLoading, setPasswordLoading] =
    useState(false);

  const [visiblePassword, setVisiblePassword] =
    useState("");

  const [copied, setCopied] = useState(false);

  const [resettingPassword, setResettingPassword] =
    useState(false);

  /* =====================================================
     TOKEN
  ===================================================== */

  const getToken = () => {
    if (typeof window === "undefined") return null;

    return localStorage.getItem("adminToken");
  };

  /* =====================================================
     FETCH CANDIDATES
  ===================================================== */

  const fetchCandidates = async () => {
    try {
      setLoading(true);

      const token = getToken();

      if (!token) {
        showToast(
          "Your admin session has expired. Please log in again.",
          "error"
        );
        return;
      }

      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (classFilter) {
        params.set("classId", classFilter);
      }

      if (statusFilter) {
        params.set("status", statusFilter);
      }

      const response = await fetch(
        `/api/admin/common-entrance?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to load Common Entrance candidates."
        );
      }

      setCandidates(data.candidates || []);

      setStats(
        data.stats || {
          total: 0,
          active: 0,
          inactive: 0,
          classesRepresented: 0,
        }
      );
    } catch (error) {
      console.error(
        "Fetch Common Entrance candidates error:",
        error
      );

      showToast(
        error.message ||
          "Unable to load Common Entrance candidates.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  /* =====================================================
     FETCH CLASSES
  ===================================================== */

  const fetchClasses = async () => {
    try {
      const token = getToken();

      if (!token) return;

      const response = await fetch(
        "/api/admin/classes?category=COMMON_ENTRANCE",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to load Common Entrance classes."
        );
      }

      setClasses(data.classes || []);
    } catch (error) {
      console.error(
        "Fetch Common Entrance classes error:",
        error
      );

      showToast(
        error.message ||
          "Unable to load Common Entrance classes.",
        "error"
      );
    }
  };

  useEffect(() => {
  const timer = setTimeout(() => {
    fetchCandidates();
    fetchClasses();
  }, 0);

  return () => clearTimeout(timer);
}, []);

  /* =====================================================
     FILTERED CANDIDATES
  ===================================================== */

  const filteredCandidates = useMemo(() => {
    return candidates;
  }, [candidates]);

  /* =====================================================
     FORM HANDLERS
  ===================================================== */

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openDeleteModal = (candidate) => {
  setOpenMenu(null);
  setDeleteCandidate(candidate);
  setModal("delete");
};

const handleConfirmDelete = async () => {
  if (!deleteCandidate) return;

  try {
    setDeleting(true);

    const token = getToken();

    const response = await fetch(
      `/api/admin/common-entrance?id=${deleteCandidate._id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message || "Unable to delete candidate."
      );
    }

    setModal(null);
    setDeleteCandidate(null);

    showToast(
      "Common Entrance candidate deleted successfully.",
      "success"
    );

    await fetchCandidates();
  } catch (error) {
    console.error(
      "Delete Common Entrance candidate error:",
      error
    );

    showToast(
      error.message || "Unable to delete candidate.",
      "error"
    );
  } finally {
    setDeleting(false);
  }
};
  /* =====================================================
     OPEN ADD
  ===================================================== */

  const openAddModal = () => {
    setForm(initialForm);
    setSelectedCandidate(null);
    setModal("add");
    setOpenMenu(null);
  };

  /* =====================================================
     OPEN EDIT
  ===================================================== */

  const openEditModal = (candidate) => {
    setForm({
      fullName: candidate.fullName || "",
      email: candidate.email || "",
      phone: candidate.phone || "",
      gender: candidate.gender || "",
      dateOfBirth: candidate.dateOfBirth
        ? new Date(candidate.dateOfBirth)
            .toISOString()
            .split("T")[0]
        : "",
      currentClass:
        candidate.currentClass?._id || "",
      status: candidate.status || "ACTIVE",
      parentGuardianName:
        candidate.parentGuardianName || "",
      parentGuardianEmail:
        candidate.parentGuardianEmail || "",
      parentGuardianPhone:
        candidate.parentGuardianPhone || "",
    });

    setSelectedCandidate(candidate);
    setModal("edit");
    setOpenMenu(null);
  };

  /* =====================================================
     OPEN VIEW
  ===================================================== */

  const openViewModal = (candidate) => {
    setSelectedCandidate(candidate);
    setModal("view");
    setOpenMenu(null);
  };

  /* =====================================================
     CLOSE MODAL
  ===================================================== */

  const closeModal = () => {
  if (saving || resettingPassword || deleting) return;

  setModal(null);
  setSelectedCandidate(null);
  setDeleteCandidate(null);
  setVisiblePassword("");
  setCopied(false);
};

  /* =====================================================
     CREATE / UPDATE
  ===================================================== */

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.fullName.trim()) {
      showToast(
        "Candidate full name is required.",
        "warning"
      );
      return;
    }

    if (!form.currentClass) {
      showToast(
        "Please select a Common Entrance class.",
        "warning"
      );
      return;
    }

    if (!form.parentGuardianName.trim()) {
      showToast(
        "Parent/Guardian name is required.",
        "warning"
      );
      return;
    }

    if (!form.parentGuardianEmail.trim()) {
      showToast(
        "Parent/Guardian email is required.",
        "warning"
      );
      return;
    }

    try {
      setSaving(true);

      const token = getToken();

      const isEditing =
        modal === "edit";

      const payload = {
        ...form,
        studentType: "COMMON_ENTRANCE",
      };

      if (isEditing) {
        payload.id =
          selectedCandidate._id;
      }

      const response = await fetch(
        "/api/admin/common-entrance",
        {
          method: isEditing
            ? "PUT"
            : "POST",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,
          },

          body: JSON.stringify(payload),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to save candidate."
        );
      }

      if (!isEditing) {
        setModal(null);

        setSelectedCandidate(
          data.candidate
        );

        setVisiblePassword(
          data.examinationPassword || ""
        );

        setCopied(false);

        setModal("created");
      } else {
        setModal(null);

        showToast(
          "Candidate updated successfully.",
          "success"
        );
      }

      setForm(initialForm);

      await fetchCandidates();
    } catch (error) {
      console.error(
        "Save Common Entrance candidate error:",
        error
      );

      showToast(
        error.message ||
          "Unable to save candidate.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  /* =====================================================
     VIEW PASSWORD
  ===================================================== */

  const handleViewPassword = async (
    candidate
  ) => {
    setOpenMenu(null);

    try {
      setPasswordLoading(true);

      setSelectedCandidate(
        candidate
      );

      setVisiblePassword("");

      setCopied(false);

      setModal("password");

      const token = getToken();

      const response = await fetch(
        `/api/admin/common-entrance/password?id=${candidate._id}`,
        {
          method: "GET",

          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to retrieve examination password."
        );
      }

      setVisiblePassword(
        data.examinationPassword
      );
    } catch (error) {
      console.error(
        "View examination password error:",
        error
      );

      setModal(null);

      showToast(
        error.message ||
          "Unable to retrieve examination password.",
        "error"
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  /* =====================================================
     RESET PASSWORD
  ===================================================== */

  const openResetPasswordModal = (
    candidate
  ) => {
    setSelectedCandidate(
      candidate
    );

    setVisiblePassword("");

    setOpenMenu(null);

    setModal("reset-password");
  };

  const handleResetPassword = async () => {
    if (!selectedCandidate) return;

    try {
      setResettingPassword(true);

      const token = getToken();

      const response = await fetch(
        "/api/admin/common-entrance/password",
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,
          },

          body: JSON.stringify({
            id:
              selectedCandidate._id,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to reset examination password."
        );
      }

      setVisiblePassword(
        data.examinationPassword
      );

      setModal("password-reset");

      showToast(
        "Examination password has been reset successfully.",
        "success"
      );
    } catch (error) {
      console.error(
        "Reset examination password error:",
        error
      );

      showToast(
        error.message ||
          "Unable to reset examination password.",
        "error"
      );
    } finally {
      setResettingPassword(false);
    }
  };

  /* =====================================================
     COPY PASSWORD
  ===================================================== */

  const copyPassword = async () => {
    if (!visiblePassword) return;

    try {
      await navigator.clipboard.writeText(
        visiblePassword
      );

      setCopied(true);

      showToast(
        "Examination password copied.",
        "success"
      );

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.error(
        "Copy password error:",
        error
      );

      showToast(
        "Unable to copy the password.",
        "error"
      );
    }
  };

  /* =====================================================
     TOGGLE STATUS
  ===================================================== */

  const handleToggleStatus = async (
    candidate
  ) => {
    setOpenMenu(null);

    const newStatus =
      candidate.status === "ACTIVE"
        ? "INACTIVE"
        : "ACTIVE";

    try {
      const token = getToken();

      const response = await fetch(
        "/api/admin/common-entrance",
        {
          method: "PUT",

          headers: {
            "Content-Type":
              "application/json",

            Authorization:
              `Bearer ${token}`,
          },

          body: JSON.stringify({
            id:
              candidate._id,

            fullName:
              candidate.fullName,

            email:
              candidate.email || "",

            phone:
              candidate.phone || "",

            gender:
              candidate.gender || "",

            dateOfBirth:
              candidate.dateOfBirth
                ? new Date(
                    candidate.dateOfBirth
                  )
                    .toISOString()
                    .split("T")[0]
                : "",

            currentClass:
              candidate.currentClass?._id,

            status:
              newStatus,

            parentGuardianName:
              candidate.parentGuardianName ||
              "",

            parentGuardianEmail:
              candidate.parentGuardianEmail ||
              "",

            parentGuardianPhone:
              candidate.parentGuardianPhone ||
              "",
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Unable to update candidate status."
        );
      }

      showToast(
        `Candidate ${
          newStatus === "ACTIVE"
            ? "activated"
            : "deactivated"
        } successfully.`,
        "success"
      );

      await fetchCandidates();
    } catch (error) {
      console.error(
        "Toggle candidate status error:",
        error
      );

      showToast(
        error.message ||
          "Unable to update candidate status.",
        "error"
      );
    }
  };

  
  /* =====================================================
     CLASS NAME
  ===================================================== */

  const getClassName = (
    candidate
  ) => {
    return (
      candidate.currentClass?.name ||
      "Not assigned"
    );
  };

  /* =====================================================
     DATE FORMAT
  ===================================================== */

  const formatDate = (
    date
  ) => {
    if (!date) return "—";

    return new Date(
      date
    ).toLocaleDateString(
      "en-NG",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  };

  /* =====================================================
     RENDER
  ===================================================== */

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">

        {/* =================================================
            HEADER
        ================================================= */}

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <div className="flex items-center gap-3">

              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-[#a90000]">
                <FaUserGraduate className="text-xl" />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-800">
                  Common Entrance Candidates
                </h1>

                <p className="mt-1 text-sm text-slate-500">
                  Manage candidates registered for the
                  Common Entrance Examination.
                </p>
              </div>

            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#850000] hover:shadow-md active:scale-[0.98]"
          >
            <FaPlus />
            Add Candidate
          </button>

        </div>

        {/* =================================================
            STATS
        ================================================= */}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          <StatCard
            icon={<FaUsers />}
            title="Total Candidates"
            value={stats.total}
            iconClass="bg-red-50 text-[#a90000]"
          />

          <StatCard
            icon={<FaUserCheck />}
            title="Active Candidates"
            value={stats.active}
            iconClass="bg-green-50 text-green-600"
          />

          <StatCard
            icon={<FaUserTimes />}
            title="Inactive Candidates"
            value={stats.inactive}
            iconClass="bg-amber-50 text-amber-600"
          />

          <StatCard
            icon={<FaUserGraduate />}
            title="Classes Represented"
            value={
              stats.classesRepresented
            }
            iconClass="bg-blue-50 text-blue-600"
          />

        </div>

        {/* =================================================
            FILTER BAR
        ================================================= */}

        <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">

            <div className="relative">

              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-700" />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value
                  )
                }
                onKeyDown={(event) => {
                  if (
                    event.key ===
                    "Enter"
                  ) {
                    fetchCandidates();
                  }
                }}
                placeholder="Search candidate ID or name..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
              />

            </div>

            <select
              value={classFilter}
              onChange={(event) => {
                setClassFilter(
                  event.target.value
                );

                setTimeout(
                  fetchCandidates,
                  0
                );
              }}
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
            >
              <option value="">
                All Classes
              </option>

              {classes.map((item) => (
                <option
                  key={item._id}
                  value={item._id}
                >
                  {item.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(
                  event.target.value
                );

                setTimeout(
                  fetchCandidates,
                  0
                );
              }}
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
            >
              <option value="">
                All Status
              </option>

              <option value="ACTIVE">
                Active
              </option>

              <option value="INACTIVE">
                Inactive
              </option>
            </select>

          </div>

          <div className="mt-3 flex justify-end">

            <button
              type="button"
              onClick={fetchCandidates}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#a90000] transition hover:bg-red-50"
            >
              <FaSyncAlt />
              Refresh
            </button>

          </div>

        </div>

        {/* =================================================
            DESKTOP TABLE
        ================================================= */}

        <div className="hidden overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm lg:block">

          <div className="overflow-x-auto">

            <table className="w-full min-w-[900px]">

              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Candidate ID
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Candidate Name
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Class
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Gender
                  </th>

                  <th className="px-5 py-4 text-left text-xs font-bold uppercase tracking-wide text-slate-500">
                    Status
                  </th>

                  <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wide text-slate-500">
                    Action
                  </th>

                </tr>
              </thead>

              <tbody>

                {loading ? (
                  <TableLoading />
                ) : filteredCandidates.length ===
                  0 ? (
                  <EmptyTable />
                ) : (
                  filteredCandidates.map(
                    (candidate) => (
                      <tr
                        key={
                          candidate._id
                        }
                        className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"
                      >

                        <td className="px-5 py-4">

                          <span className="font-mono text-sm font-semibold text-[#a90000]">
                            {
                              candidate.studentId
                            }
                          </span>

                        </td>

                        <td className="px-5 py-4">

                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {
                                candidate.fullName
                              }
                            </p>

                            {candidate.email && (
                              <p className="mt-1 text-xs text-slate-700">
                                {
                                  candidate.email
                                }
                              </p>
                            )}
                          </div>

                        </td>

                        <td className="px-5 py-4">

                          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                            {getClassName(
                              candidate
                            )}
                          </span>

                        </td>

                        <td className="px-5 py-4 text-sm text-slate-700">
                          {candidate.gender ===
                          "MALE"
                            ? "Male"
                            : candidate.gender ===
                              "FEMALE"
                            ? "Female"
                            : "—"}
                        </td>

                        <td className="px-5 py-4">

                          <StatusBadge
                            status={
                              candidate.status
                            }
                          />

                        </td>

                        <td className="relative px-5 py-4 text-right">

                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenu(
                                openMenu ===
                                  candidate._id
                                  ? null
                                  : candidate._id
                              )
                            }
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                            aria-label="Candidate actions"
                          >
                            <FaEllipsisV />
                          </button>

                          {openMenu ===
                            candidate._id && (
                            <ActionMenu
                              candidate={
                                candidate
                              }
                              onView={() =>
                                openViewModal(
                                  candidate
                                )
                              }
                              onEdit={() =>
                                openEditModal(
                                  candidate
                                )
                              }
                              onPassword={() =>
                                handleViewPassword(
                                  candidate
                                )
                              }
                              onResetPassword={() =>
                                openResetPasswordModal(
                                  candidate
                                )
                              }
                              onToggleStatus={() =>
                                handleToggleStatus(
                                  candidate
                                )
                              }
                              onDelete={() => openDeleteModal(candidate)}
                            />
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
            MOBILE CARDS
        ================================================= */}

        <div className="space-y-3 lg:hidden">

          {loading ? (
            <MobileLoading />
          ) : filteredCandidates.length ===
            0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">

              <FaUserGraduate className="mx-auto text-3xl text-slate-300" />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No Common Entrance candidates found.
              </p>

              <p className="mt-1 text-xs text-slate-700">
                Try adjusting your search or filters.
              </p>

            </div>
          ) : (
            filteredCandidates.map(
              (candidate) => (
                <div
                  key={
                    candidate._id
                  }
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >

                  <div className="flex items-start justify-between gap-3">

                    <div className="min-w-0">

                      <p className="font-mono text-xs font-bold text-[#a90000]">
                        {
                          candidate.studentId
                        }
                      </p>

                      <h3 className="mt-1 truncate text-base font-bold text-slate-800">
                        {
                          candidate.fullName
                        }
                      </h3>

                    </div>

                    <div className="relative">

                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenu(
                            openMenu ===
                              candidate._id
                              ? null
                              : candidate._id
                          )
                        }
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                      >
                        <FaEllipsisV />
                      </button>

                      {openMenu ===
                        candidate._id && (
                        <ActionMenu
                          candidate={
                            candidate
                          }
                          mobile
                          onView={() =>
                            openViewModal(
                              candidate
                            )
                          }
                          onEdit={() =>
                            openEditModal(
                              candidate
                            )
                          }
                          onPassword={() =>
                            handleViewPassword(
                              candidate
                            )
                          }
                          onResetPassword={() =>
                            openResetPasswordModal(
                              candidate
                            )
                          }
                          onToggleStatus={() =>
                            handleToggleStatus(
                              candidate
                            )
                          }
                          onDelete={() => openDeleteModal(candidate)}
                        />
                      )}

                    </div>

                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3">

                    <InfoItem
                      label="Class"
                      value={getClassName(
                        candidate
                      )}
                    />

                    <InfoItem
                      label="Gender"
                      value={
                        candidate.gender ===
                        "MALE"
                          ? "Male"
                          : candidate.gender ===
                            "FEMALE"
                          ? "Female"
                          : "—"
                      }
                    />

                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">

                    <StatusBadge
                      status={
                        candidate.status
                      }
                    />

                    <button
                      type="button"
                      onClick={() =>
                        openViewModal(
                          candidate
                        )
                      }
                      className="text-xs font-semibold text-[#a90000] hover:underline"
                    >
                      View Candidate
                    </button>

                  </div>

                </div>
              )
            )
          )}

        </div>

      </div>

      {/* ===================================================
          ADD / EDIT MODAL
      =================================================== */}

      {(modal === "add" ||
        modal === "edit") && (
        <ModalShell
          title={
            modal === "add"
              ? "Add Common Entrance Candidate"
              : "Edit Candidate"
          }
          subtitle={
            modal === "add"
              ? "Register a new candidate for the Common Entrance Examination."
              : "Update the candidate&apos;s registration information."
          }
          onClose={closeModal}
          wide
        >

          <form
            onSubmit={handleSubmit}
            className="space-y-6"
          >

            {modal === "add" && (
              <div className="rounded-xl border border-red-100 bg-red-50 p-4">

                <div className="flex gap-3">

                  <FaExclamationTriangle className="mt-0.5 shrink-0 text-[#a90000]" />

                  <div>

                    <p className="text-sm font-semibold text-[#680000]">
                      Examination password
                    </p>

                    <p className="mt-1 text-xs leading-5 text-red-700">
                      A unique 6-character examination
                      password will be generated automatically
                      after registration and sent to the
                      parent/guardian&apos;s email address.
                    </p>

                  </div>

                </div>

              </div>
            )}

            <div>

              <SectionTitle>
                Candidate Information
              </SectionTitle>

              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">

                <FormInput
                  label="Full Name"
                  name="fullName"
                  value={form.fullName}
                  onChange={
                    handleInputChange
                  }
                  placeholder="Enter candidate full name"
                  required
                />

                <FormInput
                  label="Email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={
                    handleInputChange
                  }
                  placeholder="Candidate email (optional)"
                />

                <FormInput
                  label="Phone"
                  name="phone"
                  value={form.phone}
                  onChange={
                    handleInputChange
                  }
                  placeholder="Candidate phone (optional)"
                />

                <FormSelect
                  label="Gender"
                  name="gender"
                  value={form.gender}
                  onChange={
                    handleInputChange
                  }
                  options={[
                    {
                      value: "",
                      label: "Select gender",
                    },
                    {
                      value: "MALE",
                      label: "Male",
                    },
                    {
                      value: "FEMALE",
                      label: "Female",
                    },
                  ]}
                />

                <FormInput
                  label="Date of Birth"
                  name="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={
                    handleInputChange
                  }
                />

                <FormSelect
                  label="Common Entrance Class"
                  name="currentClass"
                  value={form.currentClass}
                  onChange={
                    handleInputChange
                  }
                  required
                  options={[
                    {
                      value: "",
                      label:
                        "Select Common Entrance class",
                    },
                    ...classes.map(
                      (item) => ({
                        value:
                          item._id,
                        label:
                          item.name,
                      })
                    ),
                  ]}
                />

                <FormSelect
                  label="Status"
                  name="status"
                  value={form.status}
                  onChange={
                    handleInputChange
                  }
                  options={[
                    {
                      value: "ACTIVE",
                      label: "Active",
                    },
                    {
                      value: "INACTIVE",
                      label: "Inactive",
                    },
                  ]}
                />

              </div>

            </div>

            <div>

              <SectionTitle>
                Parent / Guardian Information
              </SectionTitle>

              <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">

                <FormInput
                  label="Parent / Guardian Name"
                  name="parentGuardianName"
                  value={
                    form.parentGuardianName
                  }
                  onChange={
                    handleInputChange
                  }
                  placeholder="Enter parent/guardian name"
                  required
                />

                <FormInput
                  label="Parent / Guardian Email"
                  name="parentGuardianEmail"
                  type="email"
                  value={
                    form.parentGuardianEmail
                  }
                  onChange={
                    handleInputChange
                  }
                  placeholder="Login details will be sent here"
                  required
                />

                <FormInput
                  label="Parent / Guardian Phone"
                  name="parentGuardianPhone"
                  value={
                    form.parentGuardianPhone
                  }
                  onChange={
                    handleInputChange
                  }
                  placeholder="Enter phone number"
                />

              </div>

              <div className="mt-3 rounded-xl bg-slate-50 p-3">

                <p className="text-xs leading-5 text-slate-500">
                  The candidate&apos;s examination password
                  will be sent to the parent/guardian email
                  above. The examination security code will
                  <strong> not </strong>
                  be included in the email.
                </p>

              </div>

            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-60"
              >

                {saving ? (
                  <>
                    <Spinner />

                    {modal === "add"
                      ? "Registering..."
                      : "Saving..."}
                  </>
                ) : (
                  <>
                    {modal === "add" ? (
                      <FaPlus />
                    ) : (
                      <FaCheck />
                    )}

                    {modal === "add"
                      ? "Register Candidate"
                      : "Save Changes"}
                  </>
                )}

              </button>

            </div>

          </form>

        </ModalShell>
      )}


{modal === "delete" && deleteCandidate && (
  <ModalShell
    title="Delete Candidate"
    subtitle="This action cannot be undone."
    onClose={closeModal}
  >
    <div className="space-y-5">
      {/* Warning */}
      <div className="flex items-start gap-4 rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-red-600 shadow-sm">
          <FaTrash />
        </div>

        <div>
          <p className="font-semibold text-red-800">
            Are you sure you want to delete this candidate?
          </p>

          <p className="mt-1 text-sm leading-6 text-red-700">
            This will permanently delete the candidate and
            their Common Entrance examination credential.
          </p>
        </div>
      </div>

      {/* Candidate Information */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
          Candidate
        </p>

        <p className="mt-1 text-sm font-bold text-slate-800">
          {deleteCandidate.fullName}
        </p>

        <p className="mt-1 font-mono text-sm font-bold text-[#a90000]">
          {deleteCandidate.studentId}
        </p>

        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Class
          </p>

          <p className="mt-1 text-sm font-semibold text-slate-900">
            {getClassName(deleteCandidate)}
          </p>
        </div>
      </div>

      {/* Final Warning */}
      <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-xs leading-5 text-amber-800">
        <strong>Warning:</strong> This action cannot be undone.
        The candidate&apos;s examination credential will also be
        deleted.
      </div>

      {/* Buttons */}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={closeModal}
          disabled={deleting}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleConfirmDelete}
          disabled={deleting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {deleting ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Deleting...
            </>
          ) : (
            <>
              <FaTrash />
              Delete Candidate
            </>
          )}
        </button>
      </div>
    </div>
  </ModalShell>
)}
      {/* ===================================================
          VIEW CANDIDATE MODAL
      =================================================== */}

      {modal === "view" &&
        selectedCandidate && (
          <ModalShell
            title="Candidate Details"
            subtitle="Common Entrance candidate information"
            onClose={closeModal}
          >

            <div className="space-y-5">

              <div className="flex items-center gap-4 rounded-2xl bg-red-50 p-4">

                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#a90000] text-white">
                  <FaUserGraduate />
                </div>

                <div className="min-w-0">

                  <p className="font-mono text-xs font-bold text-[#a90000]">
                    {
                      selectedCandidate.studentId
                    }
                  </p>

                  <h2 className="mt-1 text-lg font-bold text-slate-800">
                    {
                      selectedCandidate.fullName
                    }
                  </h2>

                  <div className="mt-2">
                    <StatusBadge
                      status={
                        selectedCandidate.status
                      }
                    />
                  </div>

                </div>

              </div>

              <DetailSection title="Candidate Information">

                <DetailItem
                  label="Candidate ID"
                  value={
                    selectedCandidate.studentId
                  }
                />

                <DetailItem
                  label="Class"
                  value={getClassName(
                    selectedCandidate
                  )}
                />

                <DetailItem
                  label="Gender"
                  value={
                    selectedCandidate.gender ===
                    "MALE"
                      ? "Male"
                      : selectedCandidate.gender ===
                        "FEMALE"
                      ? "Female"
                      : "—"
                  }
                />

                <DetailItem
                  label="Date of Birth"
                  value={formatDate(
                    selectedCandidate.dateOfBirth
                  )}
                />

                <DetailItem
                  label="Email"
                  value={
                    selectedCandidate.email ||
                    "—"
                  }
                />

                <DetailItem
                  label="Phone"
                  value={
                    selectedCandidate.phone ||
                    "—"
                  }
                />

              </DetailSection>

              <DetailSection title="Parent / Guardian">

                <DetailItem
                  label="Name"
                  value={
                    selectedCandidate.parentGuardianName ||
                    "—"
                  }
                />

                <DetailItem
                  label="Email"
                  value={
                    selectedCandidate.parentGuardianEmail ||
                    "—"
                  }
                />

                <DetailItem
                  label="Phone"
                  value={
                    selectedCandidate.parentGuardianPhone ||
                    "—"
                  }
                />

              </DetailSection>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">

                <div className="flex items-start gap-3">

                  <FaKey className="mt-1 text-[#a90000]" />

                  <div>

                    <p className="text-sm font-semibold text-slate-900">
                      Examination Password
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      The examination password is protected
                      and can be revealed separately by an
                      authorized administrator.
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        handleViewPassword(
                          selectedCandidate
                        )
                      }
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#a90000] shadow-sm ring-1 ring-slate-200 transition hover:bg-red-50"
                    >
                      <FaEye />
                      View Password
                    </button>

                  </div>

                </div>

              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4">

                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>

              </div>

            </div>

          </ModalShell>
        )}

      {/* ===================================================
          CREATED PASSWORD MODAL
      =================================================== */}

      {modal === "created" &&
        selectedCandidate && (
          <ModalShell
            title="Candidate Registered Successfully"
            subtitle="Keep this examination password safe."
            onClose={closeModal}
          >

            <div className="space-y-5">

              <div className="rounded-2xl border border-green-200 bg-green-50 p-5">

                <div className="flex gap-3">

                  <FaCheck className="mt-1 shrink-0 text-green-600" />

                  <div>

                    <p className="font-semibold text-green-800">
                      Registration successful
                    </p>

                    <p className="mt-1 text-sm leading-6 text-green-700">
                      The candidate has been registered and
                      the examination login details have been
                      sent to the parent/guardian email.
                    </p>

                  </div>

                </div>

              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">

                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Candidate
                </p>

                <p className="mt-1 font-semibold text-slate-800">
                  {
                    selectedCandidate.fullName
                  }
                </p>

                <p className="mt-1 font-mono text-sm font-bold text-[#a90000]">
                  {
                    selectedCandidate.studentId
                  }
                </p>

              </div>

              <PasswordDisplay
                password={
                  visiblePassword
                }
                copied={copied}
                onCopy={
                  copyPassword
                }
                loading={false}
              />

              <div className="rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-800">

                <strong>Important:</strong>{" "}
                The examination security code is not
                included in the parent/guardian email.

              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4">

                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white hover:bg-[#850000]"
                >
                  Done
                </button>

              </div>

            </div>

          </ModalShell>
        )}

      {/* ===================================================
          VIEW PASSWORD MODAL
      =================================================== */}

      {modal === "password" &&
        selectedCandidate && (
          <ModalShell
            title="Examination Password"
            subtitle={`${selectedCandidate.studentId} • ${selectedCandidate.fullName}`}
            onClose={closeModal}
          >

            <PasswordDisplay
              password={
                visiblePassword
              }
              copied={copied}
              onCopy={
                copyPassword
              }
              loading={
                passwordLoading
              }
            />

            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">

              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>

            </div>

          </ModalShell>
        )}

      {/* ===================================================
          RESET CONFIRMATION MODAL
      =================================================== */}

      {modal === "reset-password" &&
        selectedCandidate && (
          <ModalShell
            title="Reset Examination Password"
            subtitle="This action will replace the current password."
            onClose={closeModal}
          >

            <div className="space-y-5">

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">

                <div className="flex gap-3">

                  <FaExclamationTriangle className="mt-1 shrink-0 text-amber-600" />

                  <div>

                    <p className="font-semibold text-amber-800">
                      Are you sure?
                    </p>

                    <p className="mt-1 text-sm leading-6 text-amber-700">
                      A new 6-character examination password
                      will be generated for{" "}
                      <strong>
                        {
                          selectedCandidate.fullName
                        }
                      </strong>
                      .
                    </p>

                  </div>

                </div>

              </div>

              <div className="rounded-xl bg-slate-50 p-4">

                <p className="text-xs text-slate-500">
                  Candidate ID
                </p>

                <p className="mt-1 font-mono text-sm font-bold text-[#a90000]">
                  {
                    selectedCandidate.studentId
                  }
                </p>

                <p className="mt-4 text-xs text-slate-500">
                  Parent/Guardian email
                </p>

                <p className="mt-1 break-all text-sm font-medium text-slate-900">
                  {
                    selectedCandidate.parentGuardianEmail ||
                    "No email available"
                  }
                </p>

              </div>

              <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-xs leading-5 text-red-700">

                <strong>Important:</strong>{" "}
                The old password will stop working. The new
                password will be sent to the parent/guardian
                email.

                <br />

                <span className="mt-1 inline-block">
                  Resetting the password does not authorize a
                  retake of an already submitted examination.
                </span>

              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={
                    resettingPassword
                  }
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={
                    handleResetPassword
                  }
                  disabled={
                    resettingPassword
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-60"
                >

                  {resettingPassword ? (
                    <>
                      <Spinner />
                      Resetting...
                    </>
                  ) : (
                    <>
                      <FaKey />
                      Reset Password
                    </>
                  )}

                </button>

              </div>

            </div>

          </ModalShell>
        )}

      {/* ===================================================
          RESET SUCCESS MODAL
      =================================================== */}

      {modal === "password-reset" &&
        selectedCandidate && (
          <ModalShell
            title="Password Reset Successful"
            subtitle="The old password is no longer valid."
            onClose={closeModal}
          >

            <div className="space-y-5">

              <div className="rounded-2xl border border-green-200 bg-green-50 p-5">

                <div className="flex gap-3">

                  <FaCheck className="mt-1 shrink-0 text-green-600" />

                  <div>

                    <p className="font-semibold text-green-800">
                      New password generated
                    </p>

                    <p className="mt-1 text-sm leading-6 text-green-700">
                      The new examination password has been
                      generated successfully and sent to the
                      parent/guardian email.
                    </p>

                  </div>

                </div>

              </div>

              <PasswordDisplay
                password={
                  visiblePassword
                }
                copied={copied}
                onCopy={
                  copyPassword
                }
                loading={false}
              />

              <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-xs leading-5 text-amber-800">

                <strong>Remember:</strong>{" "}
                Resetting the password does not automatically
                authorize a retake of an examination that has
                already been submitted.

              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4">

                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white hover:bg-[#850000]"
                >
                  Done
                </button>

              </div>

            </div>

          </ModalShell>
        )}

    </AdminLayout>
  );
}

/* =========================================================
   STAT CARD
========================================================= */

function StatCard({
  icon,
  title,
  value,
  iconClass,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">

        <div>
          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-2xl font-bold text-slate-800">
            {value}
          </p>
        </div>

        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl text-lg ${iconClass}`}
        >
          {icon}
        </div>

      </div>

    </div>
  );
}

/* =========================================================
   STATUS BADGE
========================================================= */

function StatusBadge({
  status,
}) {
  const active =
    status === "ACTIVE";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${
        active
          ? "bg-green-50 text-green-700"
          : "bg-slate-100 text-slate-500"
      }`}
    >
      {active
        ? "Active"
        : "Inactive"}
    </span>
  );
}

/* =========================================================
   ACTION MENU
========================================================= */

function ActionMenu({
  candidate,
  onView,
  onEdit,
  onPassword,
  onResetPassword,
  onToggleStatus,
  onDelete,
  mobile = false,
}) {
  return (
    <div
      className={`absolute z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl ${
        mobile
          ? "right-0 top-full"
          : "right-5 top-10"
      }`}
    >

      <ActionButton
        icon={<FaEye />}
        label="View Candidate"
        onClick={onView}
      />

      <ActionButton
        icon={<FaEdit />}
        label="Edit Candidate"
        onClick={onEdit}
      />

      <ActionButton
        icon={<FaKey />}
        label="View Password"
        onClick={onPassword}
      />

      <ActionButton
        icon={<FaSyncAlt />}
        label="Reset Password"
        onClick={onResetPassword}
      />

      <div className="my-1 border-t border-slate-100" />

      <ActionButton
        icon={
          candidate.status ===
          "ACTIVE" ? (
            <FaUserTimes />
          ) : (
            <FaUserCheck />
          )
        }
        label={
          candidate.status ===
          "ACTIVE"
            ? "Deactivate"
            : "Activate"
        }
        onClick={
          onToggleStatus
        }
      />

      <ActionButton
        icon={<FaTrash />}
        label="Delete Candidate"
        danger
        onClick={onDelete}
      />

    </div>
  );
}

/* =========================================================
   ACTION BUTTON
========================================================= */

function ActionButton({
  icon,
  label,
  onClick,
  danger = false,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-sm transition ${
        danger
          ? "text-red-600 hover:bg-red-50"
          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      <span className="w-4 text-center">
        {icon}
      </span>

      <span>{label}</span>
    </button>
  );
}

/* =========================================================
   INFO ITEM
========================================================= */

function InfoItem({
  label,
  value,
}) {
  return (
    <div>

      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
        {label}
      </p>

      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {value}
      </p>

    </div>
  );
}

/* =========================================================
   FORM INPUT
========================================================= */

function FormInput({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  required = false,
}) {
  return (
    <label className="block">

      <span className="text-xs font-bold text-slate-700">
        {label}

        {required && (
          <span className="ml-1 text-red-500">
            *
          </span>
        )}
      </span>

      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-700 focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
      />

    </label>
  );
}

/* =========================================================
   FORM SELECT
========================================================= */

function FormSelect({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
}) {
  return (
    <label className="block">

      <span className="text-xs font-bold text-slate-700">
        {label}

        {required && (
          <span className="ml-1 text-red-500">
            *
          </span>
        )}
      </span>

      <div className="relative">

        <select
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          className="mt-1.5 h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 pr-10 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-red-100"
        >
          {options.map(
            (option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            )
          )}
        </select>

        <FaChevronDown className="pointer-events-none absolute right-4 top-1/2 mt-[3px] -translate-y-1/2 text-xs text-slate-700" />

      </div>

    </label>
  );
}

/* =========================================================
   SECTION TITLE
========================================================= */

function SectionTitle({
  children,
}) {
  return (
    <h3 className="text-sm font-bold text-[#680000]">
      {children}
    </h3>
  );
}

/* =========================================================
   DETAIL SECTION
========================================================= */

function DetailSection({
  title,
  children,
}) {
  return (
    <div>

      <h3 className="mb-3 text-sm font-bold text-[#680000]">
        {title}
      </h3>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        {children}
      </div>

    </div>
  );
}

/* =========================================================
   DETAIL ITEM
========================================================= */

function DetailItem({
  label,
  value,
}) {
  return (
    <div>

      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-semibold text-slate-900">
        {value}
      </p>

    </div>
  );
}

/* =========================================================
   PASSWORD DISPLAY
========================================================= */

function PasswordDisplay({
  password,
  copied,
  onCopy,
  loading,
}) {
  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 p-5">

      <div className="flex items-center justify-between gap-3">

        <div>

          <p className="text-xs font-bold uppercase tracking-wide text-red-700">
            Examination Password
          </p>

          {loading ? (
            <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <Spinner dark />
              Retrieving password...
            </div>
          ) : (
            <p className="mt-3 font-mono text-3xl font-black tracking-[0.18em] text-[#680000]">
              {password || "••••••"}
            </p>
          )}

        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#a90000] shadow-sm">
          <FaKey />
        </div>

      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">

        <button
          type="button"
          onClick={onCopy}
          disabled={!password}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#850000] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {copied ? (
            <FaCheck />
          ) : (
            <FaCopy />
          )}

          {copied
            ? "Copied"
            : "Copy Password"}
        </button>

      </div>

    </div>
  );
}

/* =========================================================
   MODAL SHELL
========================================================= */

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">

      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl bg-white shadow-2xl ${
          wide
            ? "max-w-3xl"
            : "max-w-xl"
        }`}
      >

        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 sm:px-6">

          <div>

            <h2 className="text-lg font-bold text-slate-800">
              {title}
            </h2>

            {subtitle && (
              <p className="mt-1 text-xs text-slate-500">
                {subtitle}
              </p>
            )}

          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close modal"
          >
            <FaTimes />
          </button>

        </div>

        <div className="p-5 sm:p-6">
          {children}
        </div>

      </div>

    </div>
  );
}

/* =========================================================
   LOADING COMPONENTS
========================================================= */

function TableLoading() {
  return (
    <tr>

      <td
        colSpan="6"
        className="px-5 py-12 text-center"
      >

        <Spinner dark />

        <p className="mt-3 text-sm text-slate-500">
          Loading candidates...
        </p>

      </td>

    </tr>
  );
}

function EmptyTable() {
  return (
    <tr>

      <td
        colSpan="6"
        className="px-5 py-12 text-center"
      >

        <FaUserGraduate className="mx-auto text-3xl text-slate-300" />

        <p className="mt-3 text-sm font-semibold text-slate-700">
          No Common Entrance candidates found.
        </p>

        <p className="mt-1 text-xs text-slate-700">
          Try adjusting your search or filters.
        </p>

      </td>

    </tr>
  );
}

function MobileLoading() {
  return (
    <>
      {[1, 2, 3].map(
        (item) => (
          <div
            key={item}
            className="rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
            <div className="mt-3 h-5 w-48 animate-pulse rounded bg-slate-200" />
            <div className="mt-5 h-10 animate-pulse rounded bg-slate-100" />
          </div>
        )
      )}
    </>
  );
}

/* =========================================================
   SPINNER
========================================================= */

function Spinner({
  dark = false,
}) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 ${
        dark
          ? "border-slate-300 border-t-[#a90000]"
          : "border-white/40 border-t-white"
      }`}
    />
  );
}