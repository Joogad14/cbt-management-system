
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import TeacherLayout from "@/components/teacher/TeacherLayout";
import { useToast } from "@/context/ToastContext";

import {
  FaArrowRight,
  FaBook,
  FaCalendarAlt,
  FaChartLine,
  FaCheckCircle,
  FaClipboardList,
  FaClock,
  FaExclamationCircle,
  FaFileAlt,
  FaQuestionCircle,
  FaSpinner,
  FaTasks,
  FaUserGraduate,
  FaUsers,
} from "react-icons/fa";

const NIGERIA_TIME_ZONE = "Africa/Lagos";

export default function TeacherDashboardPage() {
  const [teacher, setTeacher] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nigeriaTime, setNigeriaTime] = useState(null);

  const { showToast } = useToast();

  // Live Nigeria clock
  useEffect(() => {
    const updateClock = () => setNigeriaTime(new Date());

    updateClock();

    const intervalId = setInterval(updateClock, 1000);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const storedTeacher = localStorage.getItem("teacher");

        if (storedTeacher) {
          try {
            setTeacher(JSON.parse(storedTeacher));
          } catch {
            localStorage.removeItem("teacher");
          }
        }

        const token = localStorage.getItem("teacherToken");

        if (!token) {
          window.location.assign("/teacher/login");
          return;
        }

        const response = await fetch("/api/teacher/dashboard", {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 401) {
            localStorage.removeItem("teacherToken");
            localStorage.removeItem("teacher");
            localStorage.removeItem("teacherRememberMe");

            window.location.assign("/teacher/login");
            return;
          }

          throw new Error(
            data.message || "Unable to load your dashboard."
          );
        }

        setDashboard(data.dashboard);

        if (data.teacher) {
          setTeacher(data.teacher);

          localStorage.setItem(
            "teacher",
            JSON.stringify(data.teacher)
          );
        }
      } catch (error) {
        console.error("Teacher dashboard error:", error);

        showToast(
          error.message ||
            "Unable to load your dashboard. Please try again.",
          "error"
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [showToast]);

  const stats = dashboard?.stats || {
    classes: 0,
    subjects: 0,
    questions: 0,
    results: 0,
  };

  const questionStats = dashboard?.questionStats || {
    total: stats.questions || 0,
    schoolStudents: 0,
    commonEntrance: 0,
  };

  const assignments = dashboard?.assignments || [];
  const examinations = dashboard?.upcomingExaminations || [];
  const activities = dashboard?.recentActivities || [];

  const formatDate = (date) => {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "—";

    return parsedDate.toLocaleDateString("en-NG", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: NIGERIA_TIME_ZONE,
    });
  };

  const formatTime = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleTimeString("en-NG", {
      timeZone: NIGERIA_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getGreeting = () => {
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: NIGERIA_TIME_ZONE,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(new Date())
    );

    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";

    return "Good Evening";
  };

  const getInitial = () =>
    teacher?.fullName?.charAt(0)?.toUpperCase() || "T";

  const clockTime = nigeriaTime
    ? new Intl.DateTimeFormat("en-NG", {
        timeZone: NIGERIA_TIME_ZONE,
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(nigeriaTime)
    : "--:--:--";

  const schoolQuestionPercentage =
    questionStats.total > 0
      ? Math.round(
          (questionStats.schoolStudents / questionStats.total) * 100
        )
      : 0;

  const entranceQuestionPercentage =
    questionStats.total > 0
      ? Math.round(
          (questionStats.commonEntrance / questionStats.total) * 100
        )
      : 0;

  return (
    <TeacherLayout>
      <div className="min-h-screen bg-slate-100">
        <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* PAGE HEADER / WELCOME */}
          <section className="relative overflow-hidden rounded-3xl bg-[#680000] p-6 shadow-xl sm:p-8 lg:p-10">
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />

            <div className="pointer-events-none absolute -bottom-28 right-32 h-56 w-56 rounded-full border-[25px] border-white/5" />

            <div className="pointer-events-none absolute -left-20 -bottom-20 h-48 w-48 rounded-full bg-white/5" />

            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-3xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wide text-red-100 backdrop-blur-sm">
                  <FaBook className="text-[10px]" />
                  Teacher Workspace
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                  {getGreeting()}, {teacher?.fullName || "Teacher"}
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-red-100 sm:text-base">
                  Manage your assigned classes, subjects, questions,
                  examinations and student results from your teaching
                  workspace.
                </p>

                <p className="mt-4 text-xs font-medium italic text-red-200">
                  For Faith • Knowledge • Service
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                {/* Live Nigeria Clock */}
                <div className="rounded-2xl border border-white/15 bg-black/10 px-5 py-4 backdrop-blur-sm">
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-200">
                    <FaClock />
                    Nigeria Local Time
                  </div>

                  <p
                    className="mt-2 text-2xl font-extrabold tracking-wide text-white tabular-nums"
                    aria-live="off"
                  >
                    {clockTime}
                  </p>

                  <p className="mt-1 text-[10px] text-red-200">
                    Africa/Lagos · WAT (UTC+1)
                  </p>
                </div>

                {/* Teacher identity */}
                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm lg:min-w-[280px]">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-xl font-extrabold text-[#a90000] shadow-lg">
                    {getInitial()}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {teacher?.fullName || "Teacher"}
                    </p>

                    <p className="mt-1 truncate text-xs text-red-200">
                      {teacher?.email || "Teacher Account"}
                    </p>

                    {teacher?.teacherId && (
                      <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-white">
                        ID: {teacher.teacherId}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* STATISTICS */}
          <section className="mt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* Classes */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      My Classes
                    </p>

                    <p className="mt-3 text-3xl font-extrabold text-red-600">
                      {loading ? (
                        <FaSpinner className="animate-spin text-xl" />
                      ) : (
                        stats.classes
                      )}
                    </p>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-lg text-[#a90000]">
                    <FaUserGraduate />
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  Classes assigned to you
                </p>
              </div>

              {/* Subjects */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Assigned Subjects
                    </p>

                    <p className="mt-3 text-3xl font-extrabold text-blue-600">
                      {loading ? (
                        <FaSpinner className="animate-spin text-xl" />
                      ) : (
                        stats.subjects
                      )}
                    </p>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-600">
                    <FaBook />
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  Subjects you currently teach
                </p>
              </div>

              {/* My Questions */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      My Questions
                    </p>

                    <p className="mt-3 text-3xl font-extrabold text-amber-600">
                      {loading ? (
                        <FaSpinner className="animate-spin text-xl" />
                      ) : (
                        stats.questions
                      )}
                    </p>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-lg text-amber-600">
                    <FaQuestionCircle />
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  Active questions for your assigned subjects and classes
                </p>
              </div>

              {/* Results */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Results Available
                    </p>

                    <p className="mt-3 text-3xl font-extrabold text-green-600">
                      {loading ? (
                        <FaSpinner className="animate-spin text-xl" />
                      ) : (
                        stats.results
                      )}
                    </p>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-lg text-green-600">
                    <FaChartLine />
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  Results from your examinations
                </p>
              </div>
            </div>
          </section>

          {/* QUICK ACTIONS */}
          <section className="mt-8">
            <div className="mb-4">
              <h2 className="text-lg font-extrabold text-slate-900">
                Quick Actions
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Quickly access your most-used teaching tools.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* Manage Questions */}
              <Link
                href="/teacher/questions/school-students"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-red-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-lg text-[#a90000] transition-transform duration-300 group-hover:scale-110">
                    <FaQuestionCircle />
                  </div>

                  <FaArrowRight className="text-sm text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-[#a90000]" />
                </div>

                <h3 className="mt-5 text-sm font-bold text-slate-900">
                  Manage Questions
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Add and manage questions for your assigned subjects.
                </p>
              </Link>

              {/* My Question */}
              <Link
                href="/teacher/questions/school-students"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-600 transition-transform duration-300 group-hover:scale-110">
                    <FaBook />
                  </div>

                  <FaArrowRight className="text-sm text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-blue-600" />
                </div>

                <h3 className="mt-5 text-sm font-bold text-slate-900">
                  My Question
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Browse questions relevant to your assigned subjects and
                  classes.
                </p>
              </Link>

              {/* Access Codes */}
              <Link
                href="/teacher/security-codes/school-students"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-amber-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-lg text-amber-600 transition-transform duration-300 group-hover:scale-110">
                    <FaUsers />
                  </div>

                  <FaArrowRight className="text-sm text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-amber-600" />
                </div>

                <h3 className="mt-5 text-sm font-bold text-slate-900">
                  Exam Access Codes
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  View access codes for your assigned examinations.
                </p>
              </Link>

              {/* Results */}
              <Link
                href="/teacher/results/school-students"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-green-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-lg text-green-600 transition-transform duration-300 group-hover:scale-110">
                    <FaChartLine />
                  </div>

                  <FaArrowRight className="text-sm text-slate-300 transition-all duration-300 group-hover:translate-x-1 group-hover:text-green-600" />
                </div>

                <h3 className="mt-5 text-sm font-bold text-slate-900">
                  View Results
                </h3>

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Review results from your assigned examinations.
                </p>
              </Link>
            </div>
          </section>

          {/* QUESTION BANK STATISTICS */}
          <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Question Bank Overview
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Active questions matching your assigned classes and subjects.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start rounded-xl bg-slate-50 px-4 py-3 sm:self-auto">
                <FaQuestionCircle className="text-[#a90000]" />

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Total Questions
                  </p>

                  <p className="text-xl font-extrabold text-[#a90000]">
                    {loading ? "—" : questionStats.total}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-2">
              {/* School Students */}
              <div className="rounded-xl border border-red-100 bg-red-50/50 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-lg text-[#a90000]">
                      <FaBook />
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-800">
                        School Students
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        Questions for school examinations
                      </p>
                    </div>
                  </div>

                  <p className="text-2xl font-extrabold text-[#a90000]">
                    {loading ? "—" : questionStats.schoolStudents}
                  </p>
                </div>

                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-red-100">
                  <div
                    className="h-full rounded-full bg-[#a90000] transition-all duration-700"
                    style={{
                      width: `${loading ? 0 : schoolQuestionPercentage}%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-right text-[10px] font-semibold text-slate-500">
                  {loading ? "Loading..." : `${schoolQuestionPercentage}% of matching questions`}
                </p>
              </div>

              {/* Common Entrance */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-lg text-blue-600">
                      <FaUserGraduate />
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-800">
                        Common Entrance
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        Questions for Common Entrance examinations
                      </p>
                    </div>
                  </div>

                  <p className="text-2xl font-extrabold text-blue-600">
                    {loading ? "—" : questionStats.commonEntrance}
                  </p>
                </div>

                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-blue-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-700"
                    style={{
                      width: `${loading ? 0 : entranceQuestionPercentage}%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-right text-[10px] font-semibold text-slate-500">
                  {loading ? "Loading..." : `${entranceQuestionPercentage}% of matching questions`}
                </p>
              </div>
            </div>

            {!loading && questionStats.total === 0 && (
              <div className="px-5 pb-5 sm:px-6">
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
                  No active questions currently match your assigned subjects
                  and classes. Questions will appear here when matching
                  questions are available in the question bank.
                </p>
              </div>
            )}
          </section>

          {/* ASSIGNMENTS + UPCOMING EXAMINATIONS */}
          <section className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
            {/* MY ASSIGNMENTS */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    My Assignments
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Your active class and subject assignments.
                  </p>
                </div>

                <Link
                  href="/teacher/subjects"
                  className="hidden items-center gap-2 text-xs font-bold text-[#a90000] transition hover:text-[#680000] sm:flex"
                >
                  View All
                  <FaArrowRight className="text-[10px]" />
                </Link>
              </div>

              {loading ? (
                <div className="flex min-h-[220px] items-center justify-center">
                  <FaSpinner className="animate-spin text-2xl text-[#a90000]" />
                </div>
              ) : assignments.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-300">
                    <FaTasks />
                  </div>

                  <h3 className="mt-4 text-sm font-bold text-slate-800">
                    No assignments yet
                  </h3>

                  <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
                    Your assigned classes and subjects will appear here once
                    the school administrator assigns them to you.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {assignments.slice(0, 6).map((assignment) => (
                    <div
                      key={assignment._id}
                      className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-sm font-bold text-[#a90000]">
                          <FaBook />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {assignment.subject?.name || "Subject"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {assignment.class?.name || "Class"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {assignment.category === "COMMON_ENTRANCE"
                            ? "Common Entrance"
                            : "School Students"}
                        </span>

                        {assignment.isActive ? (
                          <span className="flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-[10px] font-bold text-green-600">
                            <FaCheckCircle className="text-[9px]" />
                            Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-500">
                            Inactive
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-100 px-5 py-4 sm:hidden">
                <Link
                  href="/teacher/subjects"
                  className="flex items-center justify-center gap-2 text-xs font-bold text-[#a90000]"
                >
                  View All Assignments
                  <FaArrowRight className="text-[10px]" />
                </Link>
              </div>
            </div>

            {/* UPCOMING EXAMINATIONS */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Upcoming Examinations
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    School-wide scheduled examinations.
                  </p>
                </div>

                <FaCalendarAlt className="text-[#a90000]" />
              </div>

              {loading ? (
                <div className="flex min-h-[220px] items-center justify-center">
                  <FaSpinner className="animate-spin text-2xl text-[#a90000]" />
                </div>
              ) : examinations.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-300">
                    <FaCalendarAlt />
                  </div>

                  <h3 className="mt-4 text-sm font-bold text-slate-800">
                    No upcoming examinations
                  </h3>

                  <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
                    Published examinations that have not yet ended will appear
                    here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {examinations.slice(0, 5).map((exam) => (
                    <div
                      key={exam._id}
                      className="px-5 py-4 transition hover:bg-slate-50 sm:px-6"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm text-blue-600">
                          <FaClipboardList />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-bold text-slate-800">
                            {exam.title || "Examination"}
                          </p>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {exam.subjectName || exam.subject || "Subject"}
                            {" • "}
                            {exam.className || "All applicable classes"}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                              <FaCalendarAlt />
                              {formatDate(
                                exam.startDate || exam.availabilityStart
                              )}
                            </span>

                            {formatTime(
                              exam.availabilityStart || exam.startDate
                            ) && (
                              <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                                <FaClock />
                                {formatTime(
                                  exam.availabilityStart || exam.startDate
                                )}
                              </span>
                            )}

                            {exam.status && (
                              <span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold uppercase text-amber-600">
                                {exam.status.replace(/_/g, " ")}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* RECENT ACTIVITY */}
          <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <h2 className="text-base font-extrabold text-slate-900">
                Recent Activity
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Recent activity related to your teaching workspace.
              </p>
            </div>

            {loading ? (
              <div className="flex min-h-[180px] items-center justify-center">
                <FaSpinner className="animate-spin text-2xl text-[#a90000]" />
              </div>
            ) : activities.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-lg text-slate-300">
                  <FaClock />
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  No recent activity to display.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activities.slice(0, 6).map((activity) => (
                  <div
                    key={activity.id || activity._id}
                    className="flex items-start gap-4 px-5 py-4 sm:px-6"
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        activity.type === "success"
                          ? "bg-green-50 text-green-600"
                          : activity.type === "warning"
                          ? "bg-amber-50 text-amber-600"
                          : "bg-red-50 text-[#a90000]"
                      }`}
                    >
                      {activity.type === "success" ? (
                        <FaCheckCircle />
                      ) : activity.type === "warning" ? (
                        <FaExclamationCircle />
                      ) : (
                        <FaFileAlt />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800">
                        {activity.title}
                      </p>

                      {activity.description && (
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {activity.description}
                        </p>
                      )}

                      {(activity.createdAt || activity.date) && (
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDate(activity.createdAt || activity.date)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* FOOTER */}
          <div className="py-8 text-center">
            <p className="text-[10px] text-slate-400">
              St. Peter Catholic College • Opposite Government College,
              Apata, Ibadan, Oyo State, Nigeria
            </p>

            <p className="mt-1 text-[10px] font-semibold italic text-[#a90000]">
              For Faith • Knowledge • Service
            </p>
          </div>
        </div>
      </div>
    </TeacherLayout>
  );
}
