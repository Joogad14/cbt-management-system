
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FaChalkboardTeacher,
  FaBookOpen,
  FaLayerGroup,
  FaExclamationCircle,
  FaSyncAlt,
  FaGraduationCap,
  FaUsers,
  FaArrowRight,
} from "react-icons/fa";
import { useRouter } from "next/navigation";
import TeacherLayout from "@/components/teacher/TeacherLayout";
import { useToast } from "@/context/ToastContext";

const CATEGORY_LABELS = {
  SCHOOL_STUDENTS: "School Examination",
  COMMON_ENTRANCE: "Common Entrance Examination",
};

export default function TeacherClassesPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchClasses = useCallback(
  async (isRefresh = false, isInitialLoad = false) => {
      try {
       if (!isInitialLoad) {
        setError("");

        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        }

        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("teacherToken")
            : null;

        if (!token) {
          router.replace("/teacher/login");
          return;
        }

        const response = await fetch("/api/teacher/classes", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401) {
          localStorage.removeItem("teacherToken");
          localStorage.removeItem("teacher");
          router.replace("/teacher/login");
          return;
        }

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load your assigned classes."
          );
        }

        setClasses(Array.isArray(data.classes) ? data.classes : []);
      } catch (err) {
        console.error("Fetch teacher classes error:", err);
        setError(err.message || "Something went wrong while loading classes.");
        showToast(
          err.message || "Unable to load your assigned classes.",
          "error"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, showToast]
  );

  useEffect(() => {
  const timer = setTimeout(() => {
    fetchClasses(false, true);
  }, 0);

  return () => clearTimeout(timer);
}, [fetchClasses]);

  return (
    <TeacherLayout>
      <div className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          {/* Page heading */}
          <div className="relative mb-8 overflow-hidden rounded-2xl bg-gradient-to-r from-[#680000] via-[#850000] to-[#a90000] p-6 text-white shadow-lg sm:p-8">
            <div className="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border-[24px] border-white/10" />
            <div className="pointer-events-none absolute -bottom-20 right-28 h-48 w-48 rounded-full bg-white/5" />

            <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-2xl">
                  <FaChalkboardTeacher />
                </div>

                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-100">
                  Teacher Workspace
                </p>

                <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                  My Classes
                </h1>

                <p className="mt-3 max-w-xl text-sm leading-6 text-red-50 sm:text-base">
                  View the classes assigned to you by the school administrator.
                </p>
              </div>

              <div className="flex items-center gap-3 self-start rounded-xl border border-white/20 bg-white/10 px-4 py-3 sm:self-auto">
                <FaLayerGroup className="text-2xl text-red-100" />
                <div>
                  <p className="text-xs text-red-100">Assigned Classes</p>
                  <p className="text-2xl font-bold">
                    {loading ? "—" : classes.length}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Classes section heading */}
          <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">
                Your Assigned Classes
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                These are the classes currently assigned to your account.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fetchClasses(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-[#a90000] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaSyncAlt
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh Classes
            </button>
          </div>

          {/* Loading state */}
          {loading && (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
                <FaChalkboardTeacher className="animate-pulse text-3xl text-[#a90000]" />
              </div>

              <div className="mx-auto mb-4 h-1.5 w-40 overflow-hidden rounded-full bg-red-100">
                <div className="h-full w-1/2 animate-[loadingBar_1.4s_ease-in-out_infinite] rounded-full bg-[#a90000]" />
              </div>

              <h3 className="text-lg font-bold text-slate-800">
                Fetching Your Classes
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Please wait while we retrieve your assigned classes.
              </p>

              <style jsx>{`
                @keyframes loadingBar {
                  0% {
                    transform: translateX(-100%);
                  }
                  100% {
                    transform: translateX(200%);
                  }
                }
              `}</style>
            </div>
          )}

          {/* Error state */}
          {!loading && error && (
            <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-[#a90000]">
                <FaExclamationCircle />
              </div>

              <h3 className="text-lg font-bold text-slate-800">
                Unable to Load Classes
              </h3>

              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">
                {error}
              </p>

              <button
                type="button"
                onClick={() => fetchClasses(true)}
                disabled={refreshing}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#850000] disabled:opacity-60"
              >
                <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
                Try Again
              </button>
            </div>
          )}

          {/* Empty state */}
          {!loading && !error && classes.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-red-50">
                <FaGraduationCap className="text-4xl text-[#a90000]" />
              </div>

              <h3 className="text-xl font-bold text-slate-800">
                No Classes Assigned Yet
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-500">
                Your assigned classes will appear here once the school
                administrator assigns them to you.
              </p>

              <div className="mx-auto mt-6 flex max-w-xl items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left">
                <FaExclamationCircle className="mt-0.5 shrink-0 text-lg text-amber-600" />
                <div>
                  <p className="text-sm font-bold text-amber-900">
                    Need assistance?
                  </p>
                  <p className="mt-1 text-sm leading-6 text-amber-800">
                    If you believe you should have an assigned class, please
                    contact your school administrator for assistance.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Assigned classes */}
          {!loading && !error && classes.length > 0 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {classes.map((classItem) => (
                <div
                  key={classItem._id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-red-200 hover:shadow-lg"
                >
                  <div className="h-1.5 bg-gradient-to-r from-[#680000] to-[#c00000]" />

                  <div className="p-5 sm:p-6">
                    <div className="mb-5 flex items-start justify-between gap-3">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-2xl text-[#a90000] transition group-hover:bg-[#a90000] group-hover:text-white">
                        <FaUsers />
                      </div>

                      <span className="max-w-[65%] rounded-full bg-red-50 px-3 py-1.5 text-right text-xs font-semibold text-[#850000]">
                        {CATEGORY_LABELS[classItem.category] ||
                          classItem.category ||
                          "Assigned Class"}
                      </span>
                    </div>

                    <h3 className="text-xl font-extrabold text-slate-800">
                      {classItem.name || "Unnamed Class"}
                    </h3>

                    {classItem.code && (
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        Class Code: {classItem.code}
                      </p>
                    )}

                    {classItem.description && (
                      <p className="mt-3 text-sm leading-6 text-slate-500">
                        {classItem.description}
                      </p>
                    )}

                    <div className="my-5 border-t border-slate-100" />

                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <FaBookOpen className="text-[#a90000]" />
                      Assigned Subjects
                      <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-900">
                        {classItem.subjects?.length || 0}
                      </span>
                    </div>

                    {classItem.subjects?.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {classItem.subjects.map((subject) => (
                          <span
                            key={subject._id}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
                          >
                            {subject.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-700">
                        No subjects listed for this class.
                      </p>
                    )}

                    <div className="mt-5 flex items-center gap-2 text-xs font-medium text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Currently Assigned
                      <FaArrowRight className="ml-auto text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#a90000]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Important notice */}
          {!loading && !error && classes.length > 0 && (
            <div className="mt-8 flex items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xl text-amber-700">
                <FaExclamationCircle />
              </div>

              <div>
                <h3 className="font-bold text-amber-900">
                  Important Notice
                </h3>
                <p className="mt-1 text-sm leading-6 text-amber-800">
                  Please review your assigned classes carefully. If you notice
                  a missing class, an incorrect assignment, or any other issue,
                  contact your school administrator for assistance.
                </p>
              </div>
            </div>
          )}

          <p className="mt-8 text-center text-xs text-slate-700">
            St. Peter Catholic College · For Faith • Knowledge • Service
          </p>
        </div>
      </div>
    </TeacherLayout>
  );
}
