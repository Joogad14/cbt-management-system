
"use client";

import AdminLayout from "@/components/admin/AdminLayout";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import {
  FaArrowRight,
  FaBook,
  FaCalendarAlt,
  FaChartPie,
  FaCheckCircle,
  FaClock,
  FaDatabase,
  FaExclamationCircle,
  FaGraduationCap,
  FaHistory,
  FaPlus,
  FaQuestionCircle,
  FaUserGraduate,
  FaUserPlus,
  FaUserTie,
} from "react-icons/fa";

const NIGERIA_TIME_ZONE = "Africa/Lagos";

function formatTime(dateValue, timeZone = NIGERIA_TIME_ZONE) {
  if (!dateValue) return "Time unavailable";

  return new Date(dateValue).toLocaleTimeString("en-NG", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDate(dateValue, timeZone = NIGERIA_TIME_ZONE) {
  if (!dateValue) return "--";

  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "--";

  return new Intl.DateTimeFormat("en-NG", {
    timeZone,
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatFullDate(dateValue) {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: NIGERIA_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dateValue);
}

export default function AdminDashboard() {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [error, setError] = useState("");
  const [nigeriaTime, setNigeriaTime] = useState(null);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          window.location.href = "/admin/login";
          return;
        }

        const response = await fetch("/api/admin/dashboard", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load dashboard");
        }

        setDashboardData(data);
        setError("");
      } catch (err) {
        console.error("Dashboard loading error:", err);
        setError(err.message || "Failed to load dashboard.");

        if (
          err.message?.toLowerCase().includes("token") ||
          err.message?.toLowerCase().includes("authentication") ||
          err.message?.toLowerCase().includes("session")
        ) {
          localStorage.removeItem("adminToken");
          localStorage.removeItem("admin");
          window.location.href = "/admin/login";
        }
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  // Live clock for Nigeria (WAT, UTC+1).
  useEffect(() => {
    const updateClock = () => setNigeriaTime(new Date());

    updateClock();
    const intervalId = setInterval(updateClock, 1000);

    return () => clearInterval(intervalId);
  }, []);

  const admin = dashboardData?.admin;

  const statistics = dashboardData?.statistics || {
    totalStudents: 0,
    totalTeachers: 0,
    activeExaminations: 0,
    questionBank: 0,
  };

  const upcomingExaminations = dashboardData?.upcomingExaminations || [];
  const recentActivities = dashboardData?.recentActivities || [];

  const statCards = [
    {
      title: "Total Students",
      value: statistics.totalStudents,
      icon: FaUserGraduate,
      description: "Registered students",
      href: "/admin/students/school-students",
      color: "#a90000",
      softColor: "#fff0f0",
    },
    {
      title: "Total Teachers",
      value: statistics.totalTeachers,
      icon: FaUserTie,
      description: "Active teaching staff",
      href: "/admin/teachers",
      color: "#2563eb",
      softColor: "#eff6ff",
    },
    {
      title: "Active Examinations",
      value: statistics.activeExaminations,
      icon: FaCalendarAlt,
      description: "Current examinations",
      href: "/admin/examinations/school-students",
      color: "#0f9f75",
      softColor: "#ecfdf5",
    },
    {
      title: "Question Bank",
      value: statistics.questionBank,
      icon: FaQuestionCircle,
      description: "Available questions",
      href: "/admin/questions/school-students",
      color: "#7c3aed",
      softColor: "#f5f3ff",
    },
  ];

  const quickActions = [
    {
      title: "Add Student",
      description: "Register a new student",
      icon: FaUserPlus,
      href: "/admin/students/school-students",
    },
    {
      title: "Add Teacher",
      description: "Create teacher account",
      icon: FaUserTie,
      href: "/admin/teachers",
    },
    {
      title: "Create Exam",
      description: "Schedule an examination",
      icon: FaCalendarAlt,
      href: "/admin/examinations/school-students",
    },
    {
      title: "Add Question",
      description: "Add to question bank",
      icon: FaPlus,
      href: "/admin/questions/school-students",
    },
    {
      title: "View Results",
      description: "Check examination results",
      icon: FaChartPie,
      href: "/admin/results/school-students",
    },
    {
      title: "Manage Subjects",
      description: "Manage school subjects",
      icon: FaBook,
      href: "/admin/subjects/school-students",
    },
  ];

  const overviewStats = [
    {
      label: "Students",
      value: Number(statistics.totalStudents) || 0,
      color: "#a90000",
    },
    {
      label: "Teachers",
      value: Number(statistics.totalTeachers) || 0,
      color: "#2563eb",
    },
    {
      label: "Examinations",
      value: Number(statistics.activeExaminations) || 0,
      color: "#0f9f75",
    },
    {
      label: "Questions",
      value: Number(statistics.questionBank) || 0,
      color: "#7c3aed",
    },
  ];

  const totalRecords = overviewStats.reduce(
    (total, item) => total + item.value,
    0
  );

  let currentAngle = 0;

  const chartSegments = overviewStats.map((item) => {
    const segmentAngle =
      totalRecords > 0 ? (item.value / totalRecords) * 360 : 0;

    const segment = {
      ...item,
      startAngle: currentAngle,
      endAngle: currentAngle + segmentAngle,
    };

    currentAngle += segmentAngle;
    return segment;
  });

  const chartBackground =
    totalRecords === 0
      ? "#e5e7eb"
      : `conic-gradient(${chartSegments
          .map(
            (segment) =>
              `${segment.color} ${segment.startAngle}deg ${segment.endAngle}deg`
          )
          .join(", ")})`;

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex min-h-[calc(100vh-76px)] items-center justify-center bg-slate-100 px-5">
          <div className="text-center">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />
            <p className="font-semibold text-slate-600">
              Loading Admin Dashboard...
            </p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  if (error && !dashboardData) {
    return (
      <AdminLayout>
        <div className="flex min-h-[calc(100vh-76px)] items-center justify-center bg-slate-100 px-5">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl">
            <FaExclamationCircle className="mx-auto mb-4 text-4xl text-red-600" />
            <h2 className="mb-2 text-xl font-bold text-slate-900">
              Unable to Load Dashboard
            </h2>
            <p className="mb-6 text-sm text-slate-500">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#a90000] px-6 py-3 font-bold text-white transition hover:bg-[#850000]"
            >
              Try Again
            </button>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-100">
        <main className="p-4 sm:p-6 lg:p-8">
          {/* Welcome Banner */}
          <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#850000] shadow-lg">
            <div className="absolute inset-0">
              <Image
                src="/images/school-buildingg.jpeg"
                alt=""
                fill
                className="object-cover opacity-20"
              />
              <div className="absolute inset-0 bg-[#850000]/85" />
            </div>

            <div className="relative flex min-h-[220px] items-center px-6 py-8 sm:px-8 lg:px-10">
              <div className="max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-red-100">
                  <FaGraduationCap />
                  School Admin Portal
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                  Good Day, {admin?.fullName || "Administrator"}
                </h1>

                <p className="mt-3 max-w-xl text-sm leading-6 text-red-100 sm:text-base">
                  Welcome to the St. Peter Catholic College Computer-Based
                  Examination System. Manage students, teachers, examinations,
                  questions, results and school activities from one place.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <Link
                    href="/admin/examinations/school-students"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#850000] shadow-md transition hover:-translate-y-0.5 hover:bg-red-50"
                  >
                    Manage Examinations
                    <FaArrowRight className="text-[10px]" />
                  </Link>

                  <Link
                    href="/admin/students/school-students"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
                  >
                    Manage Students
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* Statistics Cards */}
          <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card, index) => {
              const Icon = card.icon;

              return (
                <Link
                  key={card.title}
                  href={card.href}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                  style={{ animationDelay: `${index * 80}ms` }}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        {card.title}
                      </p>
                      <p
                        className="mt-2 text-3xl font-extrabold"
                        style={{ color: card.color }}
                      >
                        {card.value}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {card.description}
                      </p>
                    </div>

                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl transition group-hover:text-white"
                      style={{
                        backgroundColor: card.softColor,
                        color: card.color,
                      }}
                    >
                      <Icon />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[10px] font-semibold text-slate-400">
                      View details
                    </span>
                    <FaArrowRight
                      className="text-[9px] transition group-hover:translate-x-1"
                      style={{ color: card.color }}
                    />
                  </div>
                </Link>
              );
            })}
          </section>

          {/* System Overview and Upcoming Examinations */}
          <section className="mb-6 grid gap-6 xl:grid-cols-3">
            {/* System Overview */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">System Overview</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Current system statistics
                  </p>
                </div>
                <FaChartPie className="text-[#a90000]" />
              </div>

              <div className="mt-6 flex items-center justify-center">
                <div
                  className="relative flex h-48 w-48 items-center justify-center rounded-full"
                  style={{ background: chartBackground }}
                  role="img"
                  aria-label="System statistics chart"
                >
                  <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {totalRecords}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Total Records
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {overviewStats.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-500">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-bold text-slate-800">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Upcoming Examinations */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Upcoming Examinations
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Scheduled examinations from the examination calendar
                  </p>
                </div>

                <Link
                  href="/admin/examinations/school-students"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#a90000] transition hover:bg-[#a90000] hover:text-white"
                  title="Open Examinations"
                >
                  <FaCalendarAlt className="text-sm" />
                </Link>
              </div>

              <div className="mt-5">
                {upcomingExaminations.length === 0 ? (
                  <div className="flex min-h-[210px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[#a90000]">
                      <FaCalendarAlt className="text-xl" />
                    </div>
                    <h3 className="mt-4 text-sm font-bold text-slate-700">
                      No Upcoming Examinations
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-slate-400">
                      No examinations have been scheduled yet. Create an
                      examination and it will automatically appear here.
                    </p>
                    <Link
                      href="/admin/examinations/school-students"
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#a90000] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#850000]"
                    >
                      Create Examination
                      <FaArrowRight className="text-[9px]" />
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {upcomingExaminations.map((exam) => {
                      const timeZone = exam.timeZone || NIGERIA_TIME_ZONE;
                      const startTime = formatTime(
                        exam.availabilityStart,
                        timeZone
                      );
                      const endTime = formatTime(
                        exam.availabilityEnd,
                        timeZone
                      );

                      return (
                        <div
                          key={exam._id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-4 transition hover:border-red-100 hover:bg-red-50/30"
                        >
                          <div className="flex min-w-0 items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
                              <FaCalendarAlt className="mb-1 text-xs" />
                              <span className="text-[9px] font-bold">
                                {formatDate(
                                  exam.startDate || exam.availabilityStart,
                                  timeZone
                                )}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-slate-800">
                                {exam.title ||
                                  exam.name ||
                                  "Untitled Examination"}
                              </h3>
                              <p className="mt-1 text-[11px] text-slate-400">
                                {exam.subject || "Subject"} •{" "}
                                {exam.className || "Class"}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 text-[11px] font-semibold text-slate-600 sm:text-xs">
                            <FaClock className="text-[#a90000]" />
                            {exam.availabilityStart && exam.availabilityEnd
                              ? `${startTime} – ${endTime}`
                              : "Time unavailable"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Quick Actions */}
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="font-bold text-slate-900">Quick Actions</h2>
              <p className="mt-1 text-xs text-slate-400">
                Frequently used administration tools
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {quickActions.map((action) => {
                const Icon = action.icon;

                return (
                  <Link
                    key={action.title}
                    href={action.href}
                    className="group rounded-2xl border border-slate-100 bg-slate-50 p-4 transition duration-300 hover:-translate-y-1 hover:border-red-100 hover:bg-red-50 hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#a90000] shadow-sm transition group-hover:bg-[#a90000] group-hover:text-white">
                      <Icon />
                    </div>
                    <h3 className="mt-4 text-xs font-bold text-slate-800">
                      {action.title}
                    </h3>
                    <p className="mt-1 text-[10px] leading-4 text-slate-400">
                      {action.description}
                    </p>
                    <FaArrowRight className="mt-3 text-[9px] text-[#a90000] transition group-hover:translate-x-1" />
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Recent Activity and Nigeria Clock */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Recent Activity */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">Recent Activity</h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Latest completed examinations
                  </p>
                </div>
                <FaHistory className="text-[#a90000]" />
              </div>

              <div className="mt-5">
                {recentActivities.length === 0 ? (
                  <div className="flex min-h-[170px] flex-col items-center justify-center rounded-2xl bg-slate-50 px-5 text-center">
                    <FaDatabase className="mb-3 text-2xl text-slate-300" />
                    <p className="text-sm font-semibold text-slate-600">
                      No completed examinations yet
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-slate-400">
                      Examinations will appear here after their status changes
                      to Completed.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentActivities.map((activity) => (
                      <div
                        key={activity._id}
                        className="flex items-start gap-3 rounded-xl border border-slate-100 p-3"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700">
                          <FaCheckCircle />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold text-slate-800">
                            {activity.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {activity.subject} • {activity.className}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            Completed{" "}
                            {activity.completedAt
                              ? new Date(activity.completedAt).toLocaleString("en-NG", {
                                  timeZone: NIGERIA_TIME_ZONE,
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                  hour12: true,
                                })
                              : "Date unavailable"}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full bg-green-50 px-2 py-1 text-[9px] font-bold text-green-700">
                          Completed
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Live Nigerian Clock */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#680000] via-[#a90000] to-[#e34444] p-6 text-white shadow-lg">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border-[20px] border-white/10" />
              <div className="absolute -bottom-12 -left-8 h-36 w-36 rounded-full bg-white/5" />

              <div className="relative">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold">Nigeria Time</h2>
                    <p className="mt-1 text-xs text-red-100">
                      West Africa Time · WAT (UTC+1)
                    </p>
                  </div>

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                    <FaClock className="text-xl" />
                  </div>
                </div>

                <div className="mt-8 text-center">
                  <p className="font-mono text-5xl font-extrabold tracking-tight sm:text-6xl">
                    {nigeriaTime
                    ? new Intl.DateTimeFormat("en-NG", {
                        timeZone: NIGERIA_TIME_ZONE,
                        hour: "numeric",
                        minute: "2-digit",
                        second: "2-digit",
                        hour12: true,
                      }).format(nigeriaTime)
                    : "--:--:--"}
                  </p>

                  <p className="mt-4 text-sm font-semibold text-red-100">
                    {nigeriaTime
                      ? formatFullDate(nigeriaTime)
                      : "Loading Nigerian date..."}
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-green-300" />
                  <span className="text-xs font-semibold">
                    Live clock · Africa/Lagos
                  </span>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </AdminLayout>
  );
}
