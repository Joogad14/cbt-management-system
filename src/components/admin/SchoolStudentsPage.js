"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FaSearch,
  FaPlus,
  FaUsers,
  FaUserCheck,
  FaUserTimes,
  FaSchool,
  FaEllipsisV,
  FaEye,
  FaEdit,
  FaExchangeAlt,
  FaTrash,
  FaTimes,
  FaCheck,
} from "react-icons/fa";
import { useToast } from "@/context/ToastContext";
import AdminLayout from "@/components/admin/AdminLayout";

const emptyForm = {
  fullName: "",
  email: "",
  phone: "",
  gender: "",
  dateOfBirth: "",
  currentClass: "",
  status: "ACTIVE",
};

export default function SchoolStudentsPage() {
  const { showToast } = useToast();

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);

  const [stats, setStats] = useState({
    totalStudents: 0,
    activeStudents: 0,
    inactiveStudents: 0,
    classesRepresented: 0,
  });

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [editingStudent, setEditingStudent] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentToDelete, setStudentToDelete] = useState(null);

  const [openMenu, setOpenMenu] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("adminToken")
      : null;

  const loadStudents = async () => {
    try {
      setLoading(true);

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
        `/api/admin/students?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to load students."
        );
      }

      setStudents(data.students || []);

      setStats(
        data.stats || {
          totalStudents: 0,
          activeStudents: 0,
          inactiveStudents: 0,
          classesRepresented: 0,
        }
      );
    } catch (error) {
      console.error("Load students error:", error);

      showToast(
        error.message || "Unable to load students.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;

    let cancelled = false;

    async function initializePage() {
      try {
        setLoading(true);

        const [classesResponse, studentsResponse] =
          await Promise.all([
            fetch("/api/admin/classes?category=SCHOOL_STUDENTS", {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }),

            fetch("/api/admin/students", {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }),
          ]);

        const classesData = await classesResponse.json();
        const studentsData = await studentsResponse.json();

        if (cancelled) return;

        if (classesResponse.ok && classesData.success) {
          setClasses(classesData.classes || []);
        }

        if (!studentsResponse.ok || !studentsData.success) {
          throw new Error(
            studentsData.message ||
              "Unable to load students."
          );
        }

        setStudents(studentsData.students || []);

        setStats(
          studentsData.stats || {
            totalStudents: 0,
            activeStudents: 0,
            inactiveStudents: 0,
            classesRepresented: 0,
          }
        );
      } catch (error) {
        if (!cancelled) {
          console.error(
            "Initialize school students error:",
            error
          );

          showToast(
            error.message ||
              "Unable to load school students.",
            "error"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initializePage();

    return () => {
      cancelled = true;
    };
  }, [token, showToast]);

  useEffect(() => {
    if (!token) return;

    const timer = setTimeout(() => {
      loadStudents();
    }, 350);

    return () => clearTimeout(timer);
  }, [search, classFilter, statusFilter]);

  const filteredClasses = useMemo(() => {
    return classes.filter(
      (item) => item.category === "SCHOOL_STUDENTS"
    );
  }, [classes]);

  const openAddModal = () => {
    setEditingStudent(null);
    setForm(emptyForm);
    setShowStudentModal(true);
    setOpenMenu(null);
  };

  const openEditModal = (student) => {
    setEditingStudent(student);

    setForm({
      fullName: student.fullName || "",
      email: student.email || "",
      phone: student.phone || "",
      gender: student.gender || "",
      dateOfBirth: student.dateOfBirth
        ? new Date(student.dateOfBirth)
            .toISOString()
            .split("T")[0]
        : "",
      currentClass: student.currentClass?._id || "",
      status: student.status || "ACTIVE",
    });

    setShowStudentModal(true);
    setOpenMenu(null);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSaveStudent = async (event) => {
    event.preventDefault();

    if (!form.fullName.trim()) {
      showToast(
        "Please enter the student's full name.",
        "warning"
      );
      return;
    }

    if (!form.currentClass) {
      showToast(
        "Please select a class.",
        "warning"
      );
      return;
    }

    try {
      setSaving(true);

      const isEditing = Boolean(editingStudent);

      const response = await fetch("/api/admin/students", {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingStudent._id,
                ...form,
              }
            : form
        ),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            `Unable to ${
              isEditing ? "update" : "create"
            } student.`
        );
      }

      showToast(
        data.message ||
          `Student ${
            isEditing ? "updated" : "created"
          } successfully.`,
        "success"
      );

      setShowStudentModal(false);
      setEditingStudent(null);
      setForm(emptyForm);

      await loadStudents();
    } catch (error) {
      console.error("Save student error:", error);

      showToast(
        error.message || "Unable to save student.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const openViewModal = (student) => {
    setSelectedStudent(student);
    setShowViewModal(true);
    setOpenMenu(null);
  };

  const confirmDelete = (student) => {
    setStudentToDelete(student);
    setShowDeleteModal(true);
    setOpenMenu(null);
  };

  const handleDelete = async () => {
    if (!studentToDelete) return;

    try {
      setSaving(true);

      const response = await fetch(
        `/api/admin/students?id=${studentToDelete._id}`,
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
          data.message ||
            "Unable to delete student."
        );
      }

      showToast(
        data.message ||
          "Student deleted successfully.",
        "success"
      );

      setShowDeleteModal(false);
      setStudentToDelete(null);

      await loadStudents();
    } catch (error) {
      console.error(
        "Delete student error:",
        error
      );

      showToast(
        error.message ||
          "Unable to delete student.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const closeAllMenus = () => {
    setOpenMenu(null);
  };

  return (
    <AdminLayout>
      <div
        className="min-h-full bg-slate-50 p-4 sm:p-6 lg:p-8"
        onClick={closeAllMenus}
      >
        {/* HEADER */}

        <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">
              School Students
            </h1>

            <p className="mt-1 text-sm text-slate-700">
              Manage students enrolled in the school&apos;s
              regular examination programme.
            </p>
          </div>

          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openAddModal();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#680000] hover:shadow-lg active:scale-[0.98]"
          >
            <FaPlus />
            Add Student
          </button>
        </div>

        {/* STAT CARDS */}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Students"
            value={stats.totalStudents}
            icon={<FaUsers />}
            iconClass="bg-red-50 text-[#680000]"
          />

          <StatCard
            title="Active Students"
            value={stats.activeStudents}
            icon={<FaUserCheck />}
            iconClass="bg-green-50 text-green-600"
          />

          <StatCard
            title="Inactive Students"
            value={stats.inactiveStudents}
            icon={<FaUserTimes />}
            iconClass="bg-amber-50 text-amber-600"
          />

          <StatCard
            title="Classes Represented"
            value={stats.classesRepresented}
            icon={<FaSchool />}
            iconClass="bg-blue-50 text-blue-600"
          />
        </div>

        {/* SEARCH / FILTER */}

        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_220px_180px]">
            <div className="relative">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-700" />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search by Student ID or name..."
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-700 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
              />
            </div>

            <select
              value={classFilter}
              onChange={(event) =>
                setClassFilter(event.target.value)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
            >
              <option value="">All Classes</option>

              {filteredClasses.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        {/* TABLE */}

        <div className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-bold text-slate-800">
              Student Records
            </h2>

            <p className="mt-1 text-xs text-slate-700">
              {students.length} student
              {students.length === 1 ? "" : "s"} found
            </p>
          </div>

          {loading ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#680000]" />
            </div>
          ) : students.length === 0 ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl text-[#680000]">
                <FaUsers />
              </div>

              <h3 className="font-bold text-slate-800">
                No students found
              </h3>

              <p className="mt-1 max-w-md text-sm text-slate-700">
                There are currently no school students matching
                your search or filter.
              </p>

              {!search &&
                !classFilter &&
                !statusFilter && (
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#680000] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a90000]"
                  >
                    <FaPlus />
                    Add First Student
                  </button>
                )}
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-left">
                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-700">
                        Student ID
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-700">
                        Student Name
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-700">
                        Class
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-700">
                        Status
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wide text-slate-700">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {students.map((student) => (
                      <tr
                        key={student._id}
                        className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60"
                      >
                        <td className="px-5 py-4">
                          <span className="font-semibold text-[#a90000]">
                            {student.studentId}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-800">
                            {student.fullName}
                          </p>

                          {student.email && (
                            <p className="mt-0.5 text-xs text-slate-700">
                              {student.email}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900">
                            {student.currentClass?.name ||
                              "Not Assigned"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge
                            status={student.status}
                          />
                        </td>

                        <td className="relative px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();

                              setOpenMenu(
                                openMenu === student._id
                                  ? null
                                  : student._id
                              );
                            }}
                            className="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 hover:text-[#a90000]"
                          >
                            <FaEllipsisV />
                          </button>

                          {openMenu === student._id && (
                            <ActionMenu
                              student={student}
                              onView={openViewModal}
                              onEdit={openEditModal}
                              onDelete={confirmDelete}
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS */}

              <div className="space-y-3 p-4 md:hidden">
                {students.map((student) => (
                  <div
                    key={student._id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-[#a90000]">
                          {student.studentId}
                        </p>

                        <h3 className="mt-1 font-bold text-slate-800">
                          {student.fullName}
                        </h3>

                        <p className="mt-1 text-sm text-slate-700">
                          {student.currentClass?.name ||
                            "Not Assigned"}
                        </p>
                      </div>

                      <div className="relative">
                       
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();

                            setOpenMenu((current) =>
                              current === student._id
                                ? null
                                : student._id
                            );
                          }}
                          className="relative z-50 rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 hover:text-[#a90000]"
                        >
                          <FaEllipsisV />
                        </button>

                        {openMenu === student._id && (
                          <ActionMenu
                            student={student}
                            onView={openViewModal}
                            onEdit={openEditModal}
                            onDelete={confirmDelete}
                            mobile
                          />
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      <StatusBadge
                        status={student.status}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        openViewModal(student)
                      }
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2.5 text-sm font-semibold text-slate-900 transition hover:border-[#680000] hover:text-[#680000]"
                    >
                      <FaEye />
                      View Student
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* ADD / EDIT MODAL */}

        {showStudentModal && (
          <Modal
            title={
              editingStudent
                ? "Edit Student"
                : "Add School Student"
            }
            subtitle={
              editingStudent
                ? "Update the student's information."
                : "Create a new student record."
            }
            onClose={() => {
              if (!saving) {
                setShowStudentModal(false);
                setEditingStudent(null);
                setForm(emptyForm);
              }
            }}
          >
            <form onSubmit={handleSaveStudent}>
              {!editingStudent && (
                <div className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                  The Student ID will be generated
                  automatically when the student is created.
                </div>
              )}

              {editingStudent && (
                <div className="mb-5">
                  <label className="mb-2 block text-sm font-semibold text-slate-900">
                    Student ID
                  </label>

                  <input
                    value={editingStudent.studentId}
                    disabled
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700"
                  />
                </div>
              )}

              <div className="space-y-4">
                <InputField
                  label="Full Name"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleFormChange}
                  placeholder="Enter student's full name"
                  required
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SelectField
                    label="Gender"
                    name="gender"
                    value={form.gender}
                    onChange={handleFormChange}
                    options={[
                      {
                        value: "MALE",
                        label: "Male",
                      },
                      {
                        value: "FEMALE",
                        label: "Female",
                      },
                    ]}
                    placeholder="Select gender"
                  />

                  <InputField
                    label="Date of Birth"
                    name="dateOfBirth"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={handleFormChange}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InputField
                    label="Phone Number"
                    name="phone"
                    value={form.phone}
                    onChange={handleFormChange}
                    placeholder="Optional"
                  />

                  <InputField
                    label="Email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleFormChange}
                    placeholder="Optional"
                  />
                </div>

                <SelectField
                  label="Class"
                  name="currentClass"
                  value={form.currentClass}
                  onChange={handleFormChange}
                  options={filteredClasses.map((item) => ({
                    value: item._id,
                    label: item.name,
                  }))}
                  placeholder="Select class"
                  required
                />

                <SelectField
                  label="Status"
                  name="status"
                  value={form.status}
                  onChange={handleFormChange}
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

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setShowStudentModal(false);
                    setEditingStudent(null);
                    setForm(emptyForm);
                  }}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#680000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <FaCheck />
                      {editingStudent
                        ? "Update Student"
                        : "Create Student"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </Modal>
        )}

        {/* VIEW MODAL */}

        {showViewModal && selectedStudent && (
          <Modal
            title="Student Profile"
            subtitle="View student information."
            onClose={() => {
              setShowViewModal(false);
              setSelectedStudent(null);
            }}
          >
            <div className="text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-3xl text-[#680000]">
                <FaUsers />
              </div>

              <h2 className="mt-4 text-xl font-bold text-slate-800">
                {selectedStudent.fullName}
              </h2>

              <p className="mt-1 text-sm font-semibold text-[#680000]">
                {selectedStudent.studentId}
              </p>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ProfileItem
                label="Class"
                value={
                  selectedStudent.currentClass?.name ||
                  "Not Assigned"
                }
              />

              <ProfileItem
                label="Status"
                value={
                  <StatusBadge
                    status={selectedStudent.status}
                  />
                }
              />

              <ProfileItem
                label="Gender"
                value={
                  selectedStudent.gender === "MALE"
                    ? "Male"
                    : selectedStudent.gender === "FEMALE"
                    ? "Female"
                    : "Not provided"
                }
              />

              <ProfileItem
                label="Date of Birth"
                value={
                  selectedStudent.dateOfBirth
                    ? new Date(
                        selectedStudent.dateOfBirth
                      ).toLocaleDateString()
                    : "Not provided"
                }
              />

              <ProfileItem
                label="Phone"
                value={
                  selectedStudent.phone ||
                  "Not provided"
                }
              />

              <ProfileItem
                label="Email"
                value={
                  selectedStudent.email ||
                  "Not provided"
                }
              />
            </div>

            <div className="mt-7 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowViewModal(false);
                  openEditModal(selectedStudent);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#680000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
              >
                <FaEdit />
                Edit Student
              </button>
            </div>
          </Modal>
        )}

        {/* DELETE MODAL */}

        {showDeleteModal && studentToDelete && (
          <Modal
            title="Delete Student"
            subtitle="This action cannot be undone."
            onClose={() => {
              if (!saving) {
                setShowDeleteModal(false);
                setStudentToDelete(null);
              }
            }}
          >
            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-sm leading-6 text-red-800">
                Are you sure you want to delete{" "}
                <strong>
                  {studentToDelete.fullName}
                </strong>{" "}
                ({studentToDelete.studentId})?
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowDeleteModal(false);
                  setStudentToDelete(null);
                }}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {saving
                  ? "Deleting..."
                  : "Delete Student"}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </AdminLayout>
  );
}

/* =========================
   STAT CARD
========================= */

function StatCard({
  title,
  value,
  icon,
  iconClass,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-700">
            {title}
          </p>

          <p className="mt-2 text-2xl font-bold text-slate-800">
            {value}
          </p>
        </div>

        <div
          className={`flex h-12 w-12 items-center justify-center rounded-xl text-xl ${iconClass}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

/* =========================
   STATUS BADGE
========================= */

function StatusBadge({ status }) {
  const active = status === "ACTIVE";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
        active
          ? "bg-green-50 text-green-700"
          : "bg-amber-50 text-amber-700"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active
            ? "bg-green-500"
            : "bg-amber-500"
        }`}
      />

      {active ? "Active" : "Inactive"}
    </span>
  );
}


/* =========================
   ACTION MENU
========================= */

function ActionMenu({
  student,
  onView,
  onEdit,
  onDelete,
  mobile = false,
}) {
  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className={`absolute z-50 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left shadow-xl ${
        mobile
          ? "right-0 top-full mt-1"
          : "right-5 top-12"
      }`}
    >
      <button
        type="button"
        onClick={() => onView(student)}
        className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
      >
        <FaEye />
        View Student
      </button>

      <button
        type="button"
        onClick={() => onEdit(student)}
        className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
      >
        <FaEdit />
        Edit Student
      </button>

      <button
        type="button"
        onClick={() => onEdit(student)}
        className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-slate-900 transition hover:bg-red-50 hover:text-[#a90000]"
      >
        <FaExchangeAlt />
        Change Class
      </button>

      <button
        type="button"
        onClick={() => onDelete(student)}
        className="flex w-full items-center gap-3 px-4 py-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
      >
        <FaTrash />
        Delete Student
      </button>
    </div>
  );
}


/* =========================
   MODAL
========================= */

function Modal({
  title,
  subtitle,
  onClose,
  children,
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              {title}
            </h2>

            {subtitle && (
              <p className="mt-1 text-sm text-slate-700">
                {subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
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


/* =========================
   INPUT
========================= */

function InputField({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
  required = false,
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-900">
        {label}

        {required && (
          <span className="ml-1 text-red-600">
            *
          </span>
        )}
      </label>

      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-700 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
      />
    </div>
  );
}

/* =========================
   SELECT
========================= */

function SelectField({
  label,
  name,
  value,
  onChange,
  options,
  placeholder,
  required = false,
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-900">
        {label}

        {required && (
          <span className="ml-1 text-red-600">
            *
          </span>
        )}
      </label>

      <select
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#a90000] focus:bg-white focus:ring-2 focus:ring-red-100"
      >
        <option value="">
          {placeholder ||
            `Select ${label}`}
        </option>

        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/* =========================
   PROFILE ITEM
========================= */

function ProfileItem({
  label,
  value,
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
        {label}
      </p>

      <div className="mt-1 text-sm font-semibold text-slate-900">
        {value}
      </div>
    </div>
  );
}