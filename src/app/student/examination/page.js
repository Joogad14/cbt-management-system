
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  FaArrowRight,
  FaBookOpen,
  FaCalendarAlt,
  FaCheckCircle,
  FaClock,
  FaExclamationCircle,
  FaFileAlt,
  FaGraduationCap,
  FaIdCard,
  FaLock,
  FaShieldAlt,
  FaTimes,
  FaUserGraduate,
} from "react-icons/fa";

import { useToast } from "@/context/ToastContext";

export default function StudentExaminationInstructions() {
  const router = useRouter();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [details, setDetails] = useState(null);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [securityCode, setSecurityCode] = useState("");

 const loadExaminationDetails = useCallback(async () => {
  const token = localStorage.getItem("studentToken");

  if (!token) {
    router.replace("/student/login");
    return;
  }

  try {
    const response = await fetch(
      "/api/student/examination/details",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (data.forceLogout === true) {
  showToast(data.message, "error");

  localStorage.removeItem("studentToken");
  localStorage.removeItem("student");
  localStorage.removeItem("examination");
  localStorage.removeItem("examAccessToken");
  localStorage.removeItem("examAttempt");

  setShowCodeModal(false);

  setTimeout(() => {
    window.location.replace("/student/login");
  }, 1500);

  return;
}
    if (!response.ok || !data.success) {
      if (response.status === 401) {
        localStorage.removeItem("studentToken");
        localStorage.removeItem("student");
        localStorage.removeItem("examination");
        router.replace("/student/login");
        return;
      }

      throw new Error(
        data.message || "Unable to load examination details."
      );
    }

    setDetails(data);
    localStorage.setItem("student", JSON.stringify(data.student));
    localStorage.setItem(
      "examination",
      JSON.stringify(data.examination)
    );
  } catch (error) {
    showToast(
      error.message || "Unable to load examination details.",
      "error"
    );
  } finally {
    setLoading(false);
  }
}, [router, showToast]);

useEffect(() => {
  const timer = setTimeout(() => {
    loadExaminationDetails();
  }, 0);

  return () => clearTimeout(timer);
}, [loadExaminationDetails]);

  const handleCodeVerification = async (event) => {
    event.preventDefault();

    const cleanCode = securityCode.trim().toUpperCase();

    if (!cleanCode) {
      showToast("Please enter the examination security code.", "error");
      return;
    }

    const token = localStorage.getItem("studentToken");

    if (!token) {
      showToast("Your login session has expired. Please log in again.", "error");
      router.replace("/student/login");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch(
        "/api/student/examination/verify-code",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            securityCode: cleanCode,
          }),
        }
      );

      const data = await response.json();

     // Force logout when the API explicitly requires it
// or when a returning Common Entrance student is not authorized.
const requiresLogout =
  data.forceLogout === true ||
  data.message ===
    "You have previously participated in a Common Entrance examination. You must obtain authorization from the administrator for this examination before you can proceed.";

if (requiresLogout) {
  showToast(data.message, "error");

  localStorage.removeItem("studentToken");
  localStorage.removeItem("student");
  localStorage.removeItem("examination");
  localStorage.removeItem("examAccessToken");
  localStorage.removeItem("examAttempt");

  setShowCodeModal(false);

  setTimeout(() => {
    window.location.replace("/student/login");
  }, 1500);

  return;
}
      if (!response.ok || !data.success) {
  const completedAttemptMessage =
    "You have already completed an attempt for this examination. A retake must be authorized by your administrator.";

  if (
    response.status === 403 &&
    data.message === completedAttemptMessage
  ) {
    showToast(data.message, "error");

    // Clear the student's login and examination session.
    localStorage.removeItem("studentToken");
    localStorage.removeItem("student");
    localStorage.removeItem("examination");
    localStorage.removeItem("examAccessToken");
    localStorage.removeItem("examAttempt");

    setShowCodeModal(false);

    // Allow the toast to display before redirecting.
    setTimeout(() => {
      router.replace("/student/login");
    }, 1500);

    return;
  }

  throw new Error(
    data.message || "Security-code verification failed."
  );
}

      localStorage.setItem(
        "examAccessToken",
        data.examAccessToken
      );

      localStorage.setItem(
        "examAttempt",
        JSON.stringify(data.attempt)
      );

      showToast("Security code verified successfully.", "success");

      router.push("/student/examination/take");
    } catch (error) {
      showToast(
        error.message || "Unable to verify the security code.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Not specified";

    return date.toLocaleString("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Lagos",
    });
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />
          <p className="mt-4 text-sm font-medium text-slate-700">
            Preparing your examination...
          </p>
        </div>
      </main>
    );
  }

  if (!details) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <FaExclamationCircle className="mx-auto text-4xl text-red-700" />
          <h2 className="mt-4 text-xl font-bold text-slate-800">
            Examination unavailable
          </h2>
          <p className="mt-2 text-sm text-slate-700">
            We could not load your examination information.
          </p>
          <button
            onClick={loadExaminationDetails}
            className="mt-6 rounded-lg bg-[#a90000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#800000]"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  const { student, examination } = details;
  const assessmentTypeLabels = {
  TEST: "Test",
  QUIZ: "Quiz",
  NORMAL_EXAMINATION: "Normal Examination",
  MOCK_EXAMINATION: "Mock Examination",
};

const examinationTermLabels = {
  FIRST_TERM: "First Term",
  SECOND_TERM: "Second Term",
  THIRD_TERM: "Third Term",
  SUMMER_TERM: "Summer Term",
};

  return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-12 w-12 shrink-0">
              <Image
                src="/images/school-logo.jpeg"
                alt="St. Peter Catholic College"
                fill
                priority
                sizes="48px"
                className="object-contain"
              />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold uppercase tracking-wide text-[#680000] sm:text-base">
                St. Peter Catholic College
              </h1>
              <p className="text-[10px] font-medium text-slate-700 sm:text-xs">
                For Faith • Knowledge • Service
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-green-50 px-4 py-2 text-xs font-semibold text-green-700 sm:flex">
            <FaShieldAlt />
            Student Portal
          </div>
        </div>
      </header>

      {/* Main content */}
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-2xl text-[#a90000]">
            <FaFileAlt />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a90000]">
            Examination Portal
          </p>

          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Examination Instructions
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-700">
            Welcome. Please review your examination information and read
            the instructions carefully before proceeding.
          </p>
        </div>

        {/* Student information */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#680000] px-5 py-4 text-white sm:px-7">
            <div className="flex items-center gap-3">
              <FaUserGraduate className="text-xl" />
              <div>
                <h3 className="font-bold">Student Information</h3>
                <p className="text-xs text-red-100">
                  Confirm that your details are correct
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <InfoItem
              icon={<FaUserGraduate />}
              label="Full Name"
              value={student.fullName}
            />
            <InfoItem
              icon={<FaIdCard />}
              label="Student ID"
              value={student.studentId}
            />
            <InfoItem
              icon={<FaGraduationCap />}
              label="Class"
              value={student.currentClass}
            />
            <InfoItem
              icon={<FaBookOpen />}
              label="Student Category"
              value={
                student.studentType === "COMMON_ENTRANCE"
                  ? "Common Entrance"
                  : "School Student"
              }
            />
            {examination.category === "SCHOOL_STUDENTS" && (
  <>
    <InfoItem
      icon={<FaCalendarAlt />}
      label="Examination Term"
      value={
        examinationTermLabels[examination.examinationTerm] ||
        examination.examinationTerm
      }
    />

    <InfoItem
      icon={<FaFileAlt />}
      label="Examination Type"
      value={
        assessmentTypeLabels[examination.assessmentType] ||
        examination.assessmentType
      }
    />

    {["TEST", "QUIZ"].includes(examination.assessmentType) && (
      <InfoItem
        icon={<FaFileAlt />}
        label="Assessment Number"
        value={`${assessmentTypeLabels[examination.assessmentType]} ${examination.assessmentNumber}`}
      />
    )}
  </>
)}
          </div>
        </div>

        {/* Examination information */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
            <p className="text-xs font-bold uppercase tracking-wider text-[#a90000]">
              Examination Details
            </p>
            <h3 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
              {examination.title}
            </h3>
            {examination.description && (
              <p className="mt-2 text-sm leading-6 text-slate-700">
                {examination.description}
              </p>
            )}
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <InfoItem
              icon={<FaBookOpen />}
              label="Subject"
              value={examination.subject || "Combined examination"}
            />
            <InfoItem
              icon={<FaCalendarAlt />}
              label="Academic Session"
              value={examination.examinationSession || "Not specified"}
            />
            <InfoItem
              icon={<FaClock />}
              label="Examination Duration"
              value={`${examination.durationMinutes} minutes`}
            />
            <InfoItem
              icon={<FaFileAlt />}
              label="Total Questions"
              value={`${examination.questionCount} questions`}
            />
            <InfoItem
              icon={<FaCalendarAlt />}
              label="Access Opens"
              value={formatDate(examination.availabilityStart)}
            />
            <InfoItem
              icon={<FaCalendarAlt />}
              label="Access Closes"
              value={formatDate(examination.availabilityEnd)}
            />
          </div>
        </div>

        {/* Rules */}
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <FaExclamationCircle className="mt-1 shrink-0 text-lg text-amber-700" />
            <div>
              <h3 className="font-bold text-amber-900">
                Important Examination Instructions
              </h3>

              <ul className="mt-4 space-y-3 text-sm leading-6 text-amber-900">
                <Rule>
                  Read each question carefully before selecting your answer.
                </Rule>
                <Rule>
                  Do not refresh, close or leave the examination page while
                  your examination is in progress.
                </Rule>
                <Rule>
                  Do not share your examination security code with other
                  students.
                </Rule>
                <Rule>
                  Your examination attempt will be recorded once you enter
                  the examination.
                </Rule>
                <Rule>
                  Ensure that your device has a stable power supply and
                  internet connection.
                </Rule>
                <Rule>
                  Follow all instructions given by your examination
                  supervisor.
                </Rule>
              </ul>
            </div>
          </div>
        </div>

        {/* Confirmation */}
        <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <FaCheckCircle className="mt-1 shrink-0 text-lg text-green-700" />
            <div>
              <h3 className="font-bold text-green-900">
                Before You Proceed
              </h3>
              <p className="mt-1 text-sm leading-6 text-green-800">
                Make sure you are ready to begin. You will be asked to enter
                the shared examination security code provided by your
                school administrator.
              </p>
            </div>
          </div>
        </div>

        {/* Proceed button */}
        <div className="mt-8 flex flex-col items-center">
          <button
            onClick={() => setShowCodeModal(true)}
            className="group flex w-full max-w-md items-center justify-center gap-3 rounded-xl bg-[#a90000] px-6 py-4 font-bold text-white shadow-lg shadow-red-900/10 transition hover:-translate-y-0.5 hover:bg-[#800000] hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-red-200"
          >
            <FaLock />
            Proceed to Verification
            <FaArrowRight className="transition group-hover:translate-x-1" />
          </button>

         <p className="mt-3 text-center text-xs font-medium text-slate-700">
            Your examination will begin after successful code verification.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white px-4 py-6 text-center">
        <p className="text-xs text-slate-700">
          © {new Date().getFullYear()} St. Peter Catholic College.
          All rights reserved.
        </p>
      </footer>

      {/* Shared security code modal */}
      {showCodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setShowCodeModal(false);
            }
          }}
        >
          <div className="my-auto w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="relative bg-[#680000] px-6 py-7 text-center text-white">
              <button
                type="button"
                onClick={() => setShowCodeModal(false)}
                disabled={submitting}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <FaTimes />
              </button>

              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-2xl">
                <FaLock />
              </div>

              <h3 className="mt-4 text-xl font-extrabold">
                Verify Examination Access
              </h3>

              <p className="mt-2 text-sm text-red-100">
                Enter the shared security code provided by your administrator.
              </p>
            </div>

            <form onSubmit={handleCodeVerification} className="p-6 sm:p-7">
              <label
                htmlFor="securityCode"
                className="mb-2 block text-sm font-bold text-slate-900"
              >
                Examination Security Code
              </label>

              <input
                id="securityCode"
                type="text"
                value={securityCode}
                onChange={(event) =>
                  setSecurityCode(event.target.value.toUpperCase())
                }
                placeholder="Enter your security code"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck="false"
                disabled={submitting}
                maxLength={30}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-4 text-center font-mono text-lg font-bold uppercase tracking-[0.2em] text-slate-900 outline-none transition placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal focus:border-[#a90000] focus:bg-white focus:ring-4 focus:ring-red-100 disabled:opacity-60"
              />

              <div className="mt-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                <FaShieldAlt className="mt-0.5 shrink-0" />
                <p>
                  This code is shared by eligible students for this
                  examination. It does not replace your student login
                  password.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || !securityCode.trim()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#800000] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Verifying Code...
                  </>
                ) : (
                  <>
                    Verify and Enter Examination
                    <FaArrowRight />
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowCodeModal(false)}
                className="mt-3 w-full rounded-xl px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function InfoItem({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-700">{label}</p>
        <p className="mt-1 break-words text-sm font-bold text-slate-800">
          {value || "Not specified"}
        </p>
      </div>
    </div>
  );
}

function Rule({ children }) {
  return (
    <li className="flex items-start gap-3">
      <FaCheckCircle className="mt-1 shrink-0 text-xs text-amber-700" />
      <span>{children}</span>
    </li>
  );
}
