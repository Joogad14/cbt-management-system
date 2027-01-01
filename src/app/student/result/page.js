
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

import {
  FaCheckCircle,
  FaTrophy,
  FaClipboardCheck,
  FaBookOpen,
  FaBullseye,
  FaPercentage,
  FaEnvelope,
  FaClock,
  FaSpinner,
  FaExclamationTriangle,
  FaGraduationCap,
  FaFileAlt,
  FaArrowRight,
} from "react-icons/fa";

export default function StudentResultPage() {
  const router = useRouter();

  const [resultData, setResultData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  // ---------------------------------------------
// LOAD EXAMINATION RESULT
// ---------------------------------------------

useEffect(() => {
  const loadResult = () => {
    try {
      const savedResult = sessionStorage.getItem(
        "studentExamResult"
      );

      if (!savedResult) {
        setResultData(null);
        return;
      }

      const parsedResult = JSON.parse(savedResult);

      setResultData(
        parsedResult?.result ? parsedResult : null
      );
    } catch (error) {
      console.error(
        "Unable to load examination result:",
        error
      );

      setResultData(null);
    } finally {
      setLoading(false);
    }
  };

  // Run after the initial render.
  const timer = setTimeout(loadResult, 0);

  return () => clearTimeout(timer);
}, []);

  // ---------------------------------------------
  // RETURN TO STUDENT LOGIN
  // ---------------------------------------------

  const handleOkay = () => {
    if (loggingOut) return;

    setLoggingOut(true);

    // Clear the previous student's examination data.
    localStorage.removeItem("studentToken");
    localStorage.removeItem("student");
    localStorage.removeItem("examination");
    localStorage.removeItem("examAccessToken");
    localStorage.removeItem("examAttempt");

    // Clear the saved result.
    sessionStorage.removeItem("studentExamResult");

    // Return to the student login page.
    router.replace("/student/login");
  };

  // ---------------------------------------------
  // LOADING SCREEN
  // ---------------------------------------------

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5">
        <div className="w-full max-w-sm rounded-2xl bg-white p-10 text-center shadow-sm">
          <FaSpinner className="mx-auto animate-spin text-4xl text-[#a90000]" />

          <h2 className="mt-5 font-bold text-gray-800">
            Loading your examination result
          </h2>

          <p className="mt-2 text-sm text-gray-700">
            Please wait while we retrieve your result.
          </p>
        </div>
      </main>
    );
  }

  // ---------------------------------------------
  // RESULT NOT AVAILABLE
  // ---------------------------------------------

  if (!resultData?.result) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <Image
            src="/images/school-logo.jpeg"
            alt="St. Peter Catholic College Logo"
            width={90}
            height={90}
            className="mx-auto mb-5 h-20 w-20 object-contain"
          />

          <FaExclamationTriangle className="mx-auto text-4xl text-amber-500" />

          <h1 className="mt-5 text-xl font-bold text-gray-800">
            Result Not Available
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-700">
            We could not find your examination result in this
            browser session. Please contact your school
            administrator if you have already submitted your
            examination.
          </p>

          <button
            onClick={handleOkay}
            disabled={loggingOut}
            className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#a90000] px-6 py-3.5 font-bold text-white transition hover:bg-[#800000] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loggingOut ? (
              <>
                <FaSpinner className="animate-spin" />
                Please wait...
              </>
            ) : (
              <>
                OKAY
                <FaArrowRight />
              </>
            )}
          </button>
        </div>
      </main>
    );
  }

  // ---------------------------------------------
  // RESULT DATA
  // ---------------------------------------------

  const result = resultData.result;
  const emailNotification = resultData.emailNotification;

  const isProvisional =
    result.resultStatus === "PROVISIONAL" ||
    Number(result.manualReviewCount ?? 0) > 0;

  const score = Number(
    result.objectiveScore ?? result.score ?? 0
  );

  const possibleMarks = Number(
    result.objectivePossibleMarks ??
    result.totalPossibleMarks ??
    0
  );

  const percentage =
    possibleMarks > 0
      ? (score / possibleMarks) * 100
      : Number(result.percentage ?? 0);

  const formattedPercentage = Number.isFinite(percentage)
    ? percentage.toFixed(2)
    : "0.00";

  const correctAnswers = Number(
    result.correctCount ?? result.correctAnswers ?? 0
  );

  const totalQuestions = Number(
    result.totalQuestions ?? 0
  );

 const answeredCount = Number(
  result.answeredQuestions ??
  result.answeredCount ??
  0
);

  const manualReviewCount = Number(
    result.manualReviewCount ?? 0
  );

  const manualReviewMarks = Number(
    result.manualReviewMarks ?? 0
  );

  const examinationTitle =
    result.examinationTitle ||
    result.subject ||
    result.title ||
    "Completed Examination";

  const category =
    result.category ||
    result.examinationCategory ||
    "";

  const isCommonEntrance =
    category === "COMMON_ENTRANCE";

  const emailSent = emailNotification?.sent === true;

  // ---------------------------------------------
  // RESULT PAGE
  // ---------------------------------------------

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">

      <div className="mx-auto max-w-4xl">

        {/* SCHOOL HEADER */}

        <div className="mb-6 flex flex-col items-center justify-center gap-3 text-center sm:flex-row sm:text-left">

          <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-white p-2 shadow-sm">
            <Image
              src="/images/school-logo.jpeg"
              alt="St. Peter Catholic College Logo"
              width={100}
              height={100}
              priority
              className="h-full w-full object-contain"
            />
          </div>

          <div>
            <h1 className="text-lg font-extrabold tracking-wide text-[#680000] sm:text-xl">
              ST. PETER CATHOLIC COLLEGE
            </h1>

            <p className="text-xs font-medium tracking-wider text-gray-700">
              For Faith • Knowledge • Service
            </p>

            <p className="mt-1 text-xs font-semibold text-gray-600">
              COMPUTER-BASED TEST MANAGEMENT SYSTEM
            </p>
          </div>

        </div>

        {/* MAIN RESULT CARD */}

        <div className="overflow-hidden rounded-2xl bg-white shadow-sm">

          {/* TOP BANNER */}

          <div className="bg-[#680000] px-6 py-9 text-center text-white sm:px-10">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/15">
              {isProvisional ? (
                <FaClock className="text-3xl" />
              ) : (
                <FaCheckCircle className="text-4xl" />
              )}
            </div>

            <h2 className="mt-4 text-2xl font-extrabold sm:text-3xl">
              {isProvisional
                ? "Examination Submitted"
                : "Examination Completed!"}
            </h2>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/80">
              {isProvisional
                ? "Your examination has been submitted successfully. Some answers are awaiting teacher marking."
                : "Your answers have been submitted successfully. Your examination result is displayed below."}
            </p>

          </div>

          <div className="p-5 sm:p-8">

            {/* EXAMINATION TITLE */}

            <div className="mb-7 text-center">

              <p className="text-xs font-bold uppercase tracking-widest text-gray-600">
                Examination Result
              </p>

              <h3 className="mt-2 text-xl font-bold text-gray-800 sm:text-2xl">
                {examinationTitle}
              </h3>

              {isCommonEntrance && (
                <span className="mt-3 inline-flex rounded-full bg-purple-50 px-4 py-1.5 text-xs font-bold text-purple-700">
                  Common Entrance Examination
                </span>
              )}

            </div>

            {/* SCORE CARDS */}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              {/* CORRECT ANSWERS */}

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-5">
                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-green-100 text-green-700">
                    <FaBullseye className="text-xl" />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-gray-700">
                      Correct Answers
                    </p>

                    <p className="text-2xl font-extrabold text-gray-800">
                      {correctAnswers}
                      {totalQuestions > 0
                        ? ` / ${totalQuestions}`
                        : ""}
                    </p>
                  </div>

                </div>
              </div>

              {/* SCORE */}

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-5">
                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                    <FaTrophy className="text-xl" />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-gray-700">
                      {isProvisional
                        ? "Objective Score"
                        : "Total Score"}
                    </p>

                    <p className="text-2xl font-extrabold text-gray-800">
                      {score}
                      {possibleMarks > 0
                        ? ` / ${possibleMarks}`
                        : ""}
                    </p>
                  </div>

                </div>
              </div>

              {/* PERCENTAGE */}

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-5">
                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-purple-100 text-purple-700">
                    <FaPercentage className="text-xl" />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-gray-700">
                      {isProvisional
                        ? "Provisional Percentage"
                        : "Final Percentage"}
                    </p>

                    <p className="text-2xl font-extrabold text-gray-800">
                      {formattedPercentage}%
                    </p>
                  </div>

                </div>
              </div>

              {/* ANSWERED QUESTIONS */}

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-5">
                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
                    <FaClipboardCheck className="text-xl" />
                  </div>

                  <div>
                    <p className="text-xs font-medium text-gray-700">
                      Questions Answered
                    </p>

                    <p className="text-2xl font-extrabold text-gray-800">
                      {answeredCount}
                      {totalQuestions > 0
                        ? ` / ${totalQuestions}`
                        : ""}
                    </p>
                  </div>

                </div>
              </div>

            </div>

            {/* PENDING TEACHER MARKING */}

            {isProvisional && (
              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">

                <div className="flex items-start gap-3">

                  <FaClock className="mt-1 shrink-0 text-xl text-amber-600" />

                  <div>
                    <h4 className="font-bold text-amber-900">
                      Awaiting Teacher Marking
                    </h4>

                    <p className="mt-1 text-sm leading-6 text-amber-800">
                      Your objective questions have been marked
                      automatically. The remaining questions require
                      manual marking by your teacher.
                    </p>
                  </div>

                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">

                  <div className="rounded-lg bg-white p-3">
                    <p className="text-xs text-gray-700">
                      Pending Questions
                    </p>

                    <p className="mt-1 text-xl font-bold text-amber-700">
                      {manualReviewCount}
                    </p>
                  </div>

                  <div className="rounded-lg bg-white p-3">
                    <p className="text-xs text-gray-700">
                      Pending Marks
                    </p>

                    <p className="mt-1 text-xl font-bold text-amber-700">
                      {manualReviewMarks}
                    </p>
                  </div>

                </div>

                <p className="mt-4 text-xs leading-5 text-amber-800">
                  Your final score and percentage will be updated
                  after your teacher completes the marking.
                </p>

              </div>
            )}

            {/* EXAMINATION SUMMARY */}

            <div className="mt-7 border-t border-gray-100 pt-6">

              <h4 className="mb-4 flex items-center gap-2 font-bold text-gray-800">
                <FaBookOpen className="text-[#a90000]" />
                Examination Summary
              </h4>

              <div className="space-y-3 text-sm">

                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    Total Questions
                  </span>

                  <span className="font-semibold text-gray-800">
                    {totalQuestions}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    Questions Answered
                  </span>

                  <span className="font-semibold text-gray-800">
                    {answeredCount}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    Examination Status
                  </span>

                  <span className="font-semibold text-green-700">
                    Submitted
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-gray-700">
                    Result Status
                  </span>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      isProvisional
                        ? "bg-amber-100 text-amber-800"
                        : "bg-green-100 text-green-800"
                    }`}
                  >
                    {isProvisional ? "Provisional" : "Final"}
                  </span>
                </div>

              </div>

            </div>

            {/* COMMON ENTRANCE EMAIL NOTIFICATION */}

            {isCommonEntrance && (
              <div className="mt-7 rounded-xl border border-gray-200 p-5">

                <div className="flex items-start gap-3">

                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#a90000]">
                    <FaEnvelope className="text-xl" />
                  </div>

                  <div className="min-w-0 flex-1">

                    <h4 className="font-bold text-gray-800">
                      Parent/Guardian Notification
                    </h4>

                    <p className="mt-1 text-sm leading-6 text-gray-700">
                      {isProvisional
                        ? "The final result notification will be sent after teacher marking is completed."
                        : emailSent
                          ? "The examination result has been successfully sent to the registered parent/guardian email address."
                          : "The result was submitted, but the email notification was not confirmed."}
                    </p>

                    {!isProvisional && (
                      <div className="mt-3">

                        <span
                          className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${
                            emailSent
                              ? "bg-green-100 text-green-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {emailSent
                            ? "Email sent successfully"
                            : emailNotification?.message ||
                              "Email notification unavailable"}
                        </span>

                      </div>
                    )}

                  </div>

                </div>

              </div>
            )}

            {/* COMPLETION MESSAGE */}

            <div className="mt-7 rounded-xl bg-gray-50 p-5 text-center">

              <FaFileAlt className="mx-auto text-2xl text-[#a90000]" />

              <p className="mt-3 text-sm leading-6 text-gray-600">
                {isProvisional
                  ? "Thank you for completing your examination. Please wait for your teacher to complete the marking process."
                  : "Thank you for participating in this examination. Your submission has been recorded successfully."}
              </p>

            </div>

            {/* OKAY BUTTON */}

            <div className="mt-8 border-t border-gray-100 pt-7">

              <button
                type="button"
                onClick={handleOkay}
                disabled={loggingOut}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#a90000] px-6 py-4 text-base font-extrabold uppercase tracking-wider text-white shadow-md transition duration-300 hover:-translate-y-0.5 hover:bg-[#800000] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loggingOut ? (
                  <>
                    <FaSpinner className="animate-spin" />
                    Please wait...
                  </>
                ) : (
                  <>
                    OKAY
                    <FaArrowRight />
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-xs leading-5 text-gray-600">
                Click OKAY to finish and allow another student
                to log in.
              </p>

            </div>

            {/* FOOTER */}

            <div className="mt-7 border-t border-gray-100 pt-6 text-center">

              <p className="text-xs text-gray-600">
                St. Peter Catholic College
              </p>

              <p className="mt-1 text-xs text-gray-600">
                For Faith • Knowledge • Service
              </p>

              <p className="mt-2 text-xs text-gray-600">
                © {new Date().getFullYear()} All Rights Reserved.
              </p>

            </div>

          </div>
        </div>

      </div>
    </main>
  );
}
