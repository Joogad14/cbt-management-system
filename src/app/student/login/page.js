"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  FaGraduationCap,
  FaUser,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaArrowRight,
} from "react-icons/fa";

import { useToast } from "@/context/ToastContext";

function formatTerm(term) {
  const terms = {
    FIRST_TERM: "First Term",
    SECOND_TERM: "Second Term",
    THIRD_TERM: "Third Term",
    SUMMER_TERM: "Summer Term",
  };

  return terms[term] || "—";
}

function formatAssessmentType(type, number) {
  const types = {
    TEST: "Test",
    QUIZ: "Quiz",
    NORMAL_EXAMINATION: "Normal Examination",
    MOCK_EXAMINATION: "Mock Examination",
  };

  const label = types[type] || "—";

  if (type === "TEST" || type === "QUIZ") {
    return `${label} ${number || 1}`;
  }

  return label;
}

export default function StudentLoginPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [studentType, setStudentType] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [examinationId, setExaminationId] = useState("");
  const [examinations, setExaminations] = useState([]);
  const [loadingExaminations, setLoadingExaminations] = useState(false);


 useEffect(() => {
  if (!studentType) return;

  const controller = new AbortController();

  const fetchExaminations = async () => {
    try {
      const response = await fetch(
        `/api/auth/student/login?studentType=${encodeURIComponent(studentType)}`,
        { signal: controller.signal }
      );

      const data = await response.json();

      if (!response.ok) {
        showToast(
          data.message || "Unable to load examinations.",
          "error"
        );
        return;
      }

      setExaminations(data.examinations || []);
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Fetch examinations error:", error);
        showToast("Unable to load examinations.", "error");
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingExaminations(false);
      }
    }
  };

  fetchExaminations();

  return () => controller.abort();
}, [studentType, showToast]);

const handleSubmit = async (event) => {
  event.preventDefault();

  if (!studentType) {
    showToast("Please select your student type.", "warning");
    return;
  }

  if (!studentId.trim()) {
    showToast("Please enter your Student ID.", "warning");
    return;
  }

  if (!examinationId) {
    showToast("Please select an examination.", "warning");
    return;
  }

  if (!password.trim()) {
    showToast("Please enter your examination password.", "warning");
    return;
  }

  setLoading(true);

  console.log("========== STUDENT LOGIN START ==========");
  console.log("Student type:", studentType);
  console.log("Student ID:", studentId.trim());
  console.log("Examination ID:", examinationId);

  try {
    const response = await fetch("/api/auth/student/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        studentType,
        studentId: studentId.trim(),
        password: password.trim(),
        examinationId,
      }),
    });

    console.log("Login HTTP status:", response.status);

    const data = await response.json();

    console.log("Login response:", {
      success: data.success,
      message: data.message,
      student: data.student
        ? {
            id: data.student._id,
            studentId: data.student.studentId,
            fullName: data.student.fullName,
          }
        : null,
      examination: data.examination
        ? {
            id: data.examination._id,
            title: data.examination.title,
            status: data.examination.status,
          }
        : null,
      hasToken: Boolean(data.token),
    });

    if (!response.ok) {
      showToast(
        data.message || "Invalid Student ID or examination password.",
        "error"
      );
      return;
    }

    localStorage.setItem("studentToken", data.token);
    localStorage.setItem("student", JSON.stringify(data.student));
    localStorage.setItem("examination", JSON.stringify(data.examination));

    localStorage.removeItem("examAccessToken");
    localStorage.removeItem("examAttempt");

    console.log("Login successful. Redirecting to /student/examination");

    showToast(`Welcome, ${data.student.fullName}.`, "success");
    router.push("/student/examination");
  } catch (error) {
    console.error("Student login error:", error);

    showToast(
      "Unable to connect to the server. Please check your connection and try again.",
      "error"
    );
  } finally {
    setLoading(false);
    console.log("========== STUDENT LOGIN END ==========");
  }
};

  return (
    <main className="relative min-h-screen overflow-hidden bg-white">
      {/* Top-left decoration */}
      <div className="absolute -left-32 -top-32 h-72 w-72 rounded-full bg-[#a90000]" />

      <div className="absolute -left-24 -top-24 h-64 w-64 rounded-full border-[10px] border-white/80" />

      {/* Bottom-right decoration */}
      <div className="absolute -bottom-36 -right-36 h-80 w-80 rounded-full bg-[#a90000]" />

      <div className="absolute -bottom-28 -right-28 h-64 w-64 rounded-full border-[10px] border-white/80" />

      {/* Main content */}
      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-[650px]">
          {/* School logo and name */}
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <div className="relative h-24 w-24 sm:h-28 sm:w-28">
                <Image
                  src="/images/school-logo.jpeg"
                  alt="St. Peter Catholic College Logo"
                  fill
                  priority
                  className="object-contain"
                  sizes="112px"
                />
              </div>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#8f0000] sm:text-4xl">
              ST. PETER
            </h1>

            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#8f0000] sm:text-3xl">
              CATHOLIC COLLEGE
            </h2>

            <div className="mt-3 flex items-center justify-center gap-3">
              <span className="h-px w-16 bg-[#a90000] sm:w-20" />

              <span className="text-sm font-semibold tracking-[0.4em] text-[#8f0000]">
                IBADAN
              </span>

              <span className="h-px w-16 bg-[#a90000] sm:w-20" />
            </div>
          </div>

          {/* Page heading */}
          <div className="mb-7 text-center">
            <h3 className="text-2xl font-extrabold text-slate-800 sm:text-3xl">
              CBT Examination Login
            </h3>

            <p className="mt-2 text-sm text-slate-500 sm:text-base">
              Enter your details to access your examination.
            </p>
          </div>

          {/* Login card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_15px_50px_rgba(0,0,0,0.08)] sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Student Type */}
              <div>
                <label
                  htmlFor="studentType"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Student Type
                </label>

                <div className="relative">
                  <FaGraduationCap className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-lg text-[#a90000]" />

                  <select
                    id="studentType"
                    value={studentType}
                    onChange={(event) => {
                      setStudentType(event.target.value);
                      setExaminations([]);
                      setExaminationId("");
                      setLoadingExaminations(true);
                    }}
                    className="h-14 w-full appearance-none rounded-xl border border-slate-300 bg-white pl-12 pr-12 text-sm text-slate-700 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-100"
                  >
                    <option value="" disabled>
                      Select Student Type
                    </option>

                    <option value="SCHOOL_STUDENTS">
                      School Student
                    </option>

                    <option value="COMMON_ENTRANCE">
                      Common Entrance
                    </option>
                  </select>

                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                    ▼
                  </span>
                </div>
              </div>


                        {/* Examination Selection */}
          <div>
            <label
              htmlFor="examinationId"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Select Examination
            </label>

            <select
              id="examinationId"
              value={examinationId}
              onChange={(event) => setExaminationId(event.target.value)}
              disabled={!studentType || loadingExaminations}
              className="h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm text-slate-700 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <option value="">
                {!studentType
                  ? "Select student type first"
                  : loadingExaminations
                    ? "Loading examinations..."
                    : "Select Examination"}
              </option>

              {examinations.map((exam) => (
                <option key={exam._id} value={exam._id}>
                  {exam.title} — {exam.examinationSession}
                  {exam.category !== "COMMON_ENTRANCE" &&
                    ` — ${formatTerm(exam.examinationTerm)} — ${formatAssessmentType(
                      exam.assessmentType,
                      exam.assessmentNumber
                    )}`}
                </option>
              ))}
            </select>

            {studentType &&
              !loadingExaminations &&
              examinations.length === 0 && (
                <p className="mt-2 text-xs text-red-600">
                  No published examinations are currently available for this
                  category. Please contact your school administrator.
                </p>
              )}
          </div>

              {/* Student ID */}
              <div>
                <label
                  htmlFor="studentId"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  Student ID
                </label>

                <div className="relative">
                  <FaUser className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[#a90000]" />

                  <input
                    id="studentId"
                    type="text"
                    value={studentId}
                    onChange={(event) => setStudentId(event.target.value)}
                    placeholder="Enter your Student ID"
                    autoComplete="username"
                    className="h-14 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 transition focus:border-[#a90000] focus:ring-4 focus:ring-red-100"
                  />
                </div>
              </div>

              {/* Examination Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {studentType === "COMMON_ENTRANCE"
                    ? "Candidate Password"
                    : "Examination Password"}
                </label>

                <div className="relative">
                  <FaLock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[#a90000]" />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={
                        studentType === "COMMON_ENTRANCE"
                          ? "Enter your Candidate Password"
                          : "Enter your Examination Password"
                      }
                    autoComplete="off"
                    className="h-14 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-12 text-sm text-slate-800 outline-none placeholder:text-slate-400 transition focus:border-[#a90000] focus:ring-4 focus:ring-red-100"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    aria-label={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-[#a90000]"
                  >
                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>

              {/* Login button */}
              <button
                type="submit"
                disabled={loading}
                className="group flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#a90000] px-6 text-base font-bold text-white shadow-lg shadow-red-900/15 transition duration-300 hover:bg-[#8f0000] hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Logging in...
                  </>
                ) : (
                  <>
                    Login
                    <FaArrowRight className="transition-transform duration-300 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer */}
          <div className="mt-7 flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-slate-300" />

            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              St. Peter Catholic College, Ibadan
            </p>

            <span className="h-px w-8 bg-slate-300" />
          </div>

          <p className="mt-3 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} St. Peter Catholic College. All
            rights reserved.
          </p>
        </div>
      </div>
    </main>
  );
}