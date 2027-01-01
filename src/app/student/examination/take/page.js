"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  FaArrowLeft,
  FaArrowRight,
  FaCheckCircle,
  FaClock,
  FaExclamationTriangle,
  FaFileAlt,
  FaImage,
  FaPaperPlane,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function formatTime(seconds) {
  const safeSeconds = Math.max(0, seconds || 0);
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatQuestionType(type) {
  const types = {
    MULTIPLE_CHOICE: "Multiple Choice",
    TRUE_FALSE: "True / False",
    FILL_GAP: "Fill in the Gap",
    SHORT_ANSWER: "Short Answer",
    ESSAY: "Essay",
    MATCHING: "Matching",
    MULTIPLE_RESPONSE: "Multiple Response",
  };

  return types[type] || "Question";
}

// Accept only web URLs and application-relative image paths.
function getSafeImageUrl(image) {
  if (!image) return null;

  let value =
    typeof image === "string"
      ? image
      : typeof image === "object"
      ? image.url || image.secure_url || image.src || ""
      : "";

  if (typeof value !== "string") return null;

  value = value.trim();

  if (!value || value.length > 2048) return null;

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  if (
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  ) {
    return value;
  }

  return null;
}

// Basic sanitization for rich-text question content.
function sanitizeQuestionHtml(value) {
  if (typeof value !== "string") return "";

  let html = value;

  // Remove unnecessary backslashes before encoded apostrophes.
html = html.replace(/\\(?=&#39;)/gi, "");

  html = html.replace(
    /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)[^>]*>[\s\S]*?<\/\1\s*>/gi,
    ""
  );

  html = html.replace(
    /<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)\b[^>]*\/?>/gi,
    ""
  );

  html = html.replace(
    /\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,
    ""
  );

  html = html.replace(
    /\s+(href|src|xlink:href)\s*=\s*("|')\s*(javascript:|data:text\/html)[\s\S]*?\2/gi,
    ""
  );

  html = html.replace(
    /\s+style\s*=\s*("|')[\s\S]*?(expression\s*\(|javascript:|url\s*\(\s*['"]?javascript:)[\s\S]*?\1/gi,
    ""
  );

  html = html.replace(
    /<\/?(?:html|head|body)\b[^>]*>/gi,
    ""
  );

  return html;
}

function hasHtmlContent(value) {
  return /<\/?[a-z][\s\S]*?>/i.test(value || "");
}

// --------------------------------------------------
// RENDER MATHEMATICAL EQUATIONS
// --------------------------------------------------

function renderQuestionEquations(html) {
  if (!html || typeof html !== "string") return "";

  return html.replace(
    /<span\b([^>]*\bclass=["'][^"']*question-equation[^"']*["'][^>]*)>([\s\S]*?)<\/span>/gi,
    (match, attributes, fallbackContent) => {
      const equationMatch = attributes.match(
        /\bdata-equation=["']([\s\S]*?)["']/i
      );

      const equation = equationMatch
        ? equationMatch[1]
        : fallbackContent.replace(/<[^>]*>/g, "").trim();

      if (!equation) return "";

      try {
        const renderedEquation = katex.renderToString(
          equation
            .replace(/&amp;/g, "&")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">"),
          {
            throwOnError: false,
            strict: "ignore",
            trust: false,
            output: "html",
            displayMode: false,
          }
        );

        return `<span class="question-equation-rendered">${renderedEquation}</span>`;
      } catch (error) {
        console.error("Equation rendering failed:", error);
        return fallbackContent;
      }
    }
  );
}

function decodeQuestionEntities(value) {
  if (typeof value !== "string") return "";

  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;

  return textarea.value;
}

// --------------------------------------------------
// RICH CONTENT
// --------------------------------------------------

function RichContent({
  content,
  className = "",
}) {
  if (content === null || content === undefined || content === "") {
    return null;
  }


  const html = sanitizeQuestionHtml(String(content));

// Decode entities only when the content is plain text.
// Preserve HTML markup, including embedded images.
const decodedHtml = hasHtmlContent(html)
  ? html
  : decodeQuestionEntities(html);

// Convert stored LaTeX equation spans into KaTeX HTML.
const renderedHtml = renderQuestionEquations(decodedHtml);

  if (!hasHtmlContent(renderedHtml)) {
    return (
      <div className={`whitespace-pre-wrap ${className}`}>
        {renderedHtml}
      </div>
    );
  }

  return (
    <div
      className={`question-rich-content ${className}`}
      dangerouslySetInnerHTML={{
        __html: renderedHtml,
      }}
    />
  );
}

// --------------------------------------------------
// QUESTION IMAGE
// --------------------------------------------------

function QuestionImage({
  image,
  alt = "Question illustration",
}) {
  const [failed, setFailed] = useState(false);

  const imageUrl = getSafeImageUrl(image);

  if (!imageUrl || failed) return null;

  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="mx-auto max-h-[380px] w-full object-contain"
      />
    </div>
  );
}

// --------------------------------------------------
// MAIN PAGE
// --------------------------------------------------

export default function StudentExaminationTakePage() {
  const router = useRouter();

  const submissionStarted = useRef(false);

  // Queue answer requests to prevent out-of-order saves.
  const saveQueue = useRef(Promise.resolve(true));

  // Track failed answer saves.
  const failedSaves = useRef(new Set());

  // Track all pending saves accurately.
  const pendingSaves = useRef(0);

  const sessionIdRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [examData, setExamData] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);

  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const [error, setError] = useState("");
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  const [saveStatus, setSaveStatus] = useState("idle");

  // ------------------------------------------------
  // LOAD EXAMINATION
  // ------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    async function initializeExamination() {
      try {
        const token = localStorage.getItem("examAccessToken");

        if (!token) {
          router.replace("/student/examination");
          return;
        }

        const response = await fetch(
          "/api/student/examination/start",
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to load your examination."
          );
        }

       // -----------------------------------------------
// RESUME SERVER-SIDE EXAMINATION SESSION
// -----------------------------------------------

const attemptId = data.attempt._id;
const examinationId = data.examination._id;

let sessionId = sessionStorage.getItem(
  `examSession_${attemptId}`
);

if (!sessionId) {
  sessionId = crypto.randomUUID();

  sessionStorage.setItem(
    `examSession_${attemptId}`,
    sessionId
  );
}

sessionIdRef.current = sessionId;

const sessionResponse = await fetch(
  "/api/student/examination/session",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: "resume",
      examinationId,
      attemptId,
      sessionId,
    }),
  }
);

const sessionData = await sessionResponse.json();

if (!sessionResponse.ok || !sessionData.success) {
  throw new Error(
    sessionData.message ||
      "Unable to resume your examination session."
  );
}

if (cancelled) return;

// Restore examination information.
setExamData(data);

setQuestions(
  Array.isArray(data.questions) ? data.questions : []
);

// Restore previously saved answers.
const restoredAnswers = {};

for (const item of data.attempt?.answers || []) {
  restoredAnswers[Number(item.questionNumber)] =
    item.answer;
}

setAnswers(restoredAnswers);

// Use the remaining time returned by the server.
setRemainingSeconds(
  Math.max(
    0,
    Number(sessionData.remainingSeconds) || 0
  )
);
      } catch (err) {
        if (cancelled) return;

        setError(err.message || "Something went wrong.");

        if (
          err.message?.toLowerCase().includes("session") ||
          err.message?.toLowerCase().includes("expired")
        ) {
          localStorage.removeItem("examAccessToken");
          localStorage.removeItem("examAttempt");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initializeExamination();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // ------------------------------------------------
  // CURRENT QUESTION
  // ------------------------------------------------

  const current = questions[currentQuestion];

  const currentNumber = currentQuestion + 1;

  const currentAnswer = answers[currentNumber] ?? "";

  // ------------------------------------------------
  // ANSWERED QUESTIONS
  // ------------------------------------------------

  const answeredCount = useMemo(
    () =>
      questions.filter((question, index) => {
        const answer = answers[index + 1];

        if (Array.isArray(answer)) {
          return answer.length > 0;
        }

        return (
          answer !== undefined &&
          answer !== null &&
          answer !== ""
        );
      }).length,
    [questions, answers]
  );

  const progressPercentage = questions.length
    ? Math.round((answeredCount / questions.length) * 100)
    : 0;

  // ------------------------------------------------
  // SAVE ANSWER
  // ------------------------------------------------

  const saveAnswer = useCallback(
    (questionNumber, answer) => {
      const saveOperation = async () => {
        try {
          const token = localStorage.getItem("examAccessToken");

          if (!token) {
            throw new Error(
              "Your examination session is missing."
            );
          }

          setSaveStatus("saving");
          setError("");

          const response = await fetch(
            "/api/student/examination/answers",
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                questionNumber,
                answer,
                sessionId: sessionIdRef.current,
              }),
            }
          );

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || "Unable to save your answer."
            );
          }

          failedSaves.current.delete(questionNumber);
          setSaveStatus("saved");

          return true;
        } catch (err) {
          failedSaves.current.add(questionNumber);

          setSaveStatus("error");

          setError(
            err.message || "Your answer could not be saved."
          );

          return false;
        } finally {
          pendingSaves.current = Math.max(
            0,
            pendingSaves.current - 1
          );

          setSaving(pendingSaves.current > 0);
        }
      };

      // Count this save immediately, even while it waits in the queue.
      pendingSaves.current += 1;
      setSaving(true);

      // Queue each request behind the previous request.
      const operation = saveQueue.current.then(
        saveOperation,
        saveOperation
      );

      // Keep the queue usable even if an earlier operation fails.
      saveQueue.current = operation.catch(() => false);

      return operation;
    },
    []
  );

  const updateAnswer = (value) => {
    if (submitting || submissionStarted.current) return;

    setAnswers((previous) => ({
      ...previous,
      [currentNumber]: value,
    }));

    saveAnswer(currentNumber, value);
  };

  // ------------------------------------------------
  // MULTIPLE RESPONSE
  // ------------------------------------------------

  const toggleMultipleResponse = (optionLabel) => {
    const selected = Array.isArray(currentAnswer)
      ? currentAnswer
      : [];

    const updated = selected.includes(optionLabel)
      ? selected.filter((item) => item !== optionLabel)
      : [...selected, optionLabel];

    updateAnswer(updated);
  };

  // ------------------------------------------------
  // NAVIGATION
  // ------------------------------------------------

  const goToQuestion = (index) => {
    if (
      index >= 0 &&
      index < questions.length &&
      !submitting
    ) {
      setCurrentQuestion(index);
    }
  };

  // ------------------------------------------------
  // SUBMIT EXAMINATION
  // ------------------------------------------------

  const handleSubmit = useCallback(async () => {
    if (submissionStarted.current) return;

    submissionStarted.current = true;

    try {
      setSubmitting(true);
      setError("");

      // Wait until every queued answer save has finished.
      await saveQueue.current;

      if (failedSaves.current.size > 0) {
        const questionNumbers = [
          ...failedSaves.current,
        ].sort((a, b) => a - b);

        throw new Error(
          `Some answers could not be saved (Questions ${questionNumbers.join(
            ", "
          )}). Please revisit those questions and try again before submitting.`
        );
      }

      const token = localStorage.getItem("examAccessToken");

      if (!token) {
        throw new Error(
          "Your examination session is missing."
        );
      }

      const response = await fetch(
  "/api/student/examination/submit",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      sessionId: sessionIdRef.current,
    }),
  }
);

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to submit your examination."
        );
      }

     // Save the submitted result temporarily for the result page.
sessionStorage.setItem(
  "studentExamResult",
  JSON.stringify({
    result: data.result,
    emailNotification: data.emailNotification || null,
    savedAt: new Date().toISOString(),
  })
);

// Clear the examination access credentials.
localStorage.removeItem("examAccessToken");
localStorage.removeItem("examAttempt");

// Navigate to the result page.
router.replace("/student/result");

    } catch (err) {
      submissionStarted.current = false;

      setError(err.message || "Submission failed.");

      setSubmitting(false);
      setShowSubmitModal(false);
    }
  }, [router]);

  // -----------------------------------------------
// EXAMINATION SESSION HEARTBEAT
// -----------------------------------------------

useEffect(() => {
  if (!examData?.attempt?._id || !examData?.examination?._id) {
    return;
  }

  const sessionId = sessionIdRef.current;

  if (!sessionId) return;

  const token = localStorage.getItem("examAccessToken");

  if (!token) return;

  let heartbeatInProgress = false;

  const sendHeartbeat = async () => {
    if (heartbeatInProgress || submissionStarted.current) {
      return;
    }

    heartbeatInProgress = true;

    try {
      const response = await fetch(
        "/api/student/examination/session",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "heartbeat",
            examinationId: examData.examination._id,
            attemptId: examData.attempt._id,
            sessionId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        console.error(
          "Examination heartbeat failed:",
          data.message
        );
        return;
      }

      setRemainingSeconds(
        Math.max(0, Number(data.remainingSeconds) || 0)
      );
    } catch (error) {
      console.error("Examination heartbeat error:", error);
    } finally {
      heartbeatInProgress = false;
    }
  };

  const heartbeatInterval = setInterval(
    sendHeartbeat,
    15000
  );

  return () => {
    clearInterval(heartbeatInterval);
  };
}, [examData]);


// -----------------------------------------------
// PAUSE EXAMINATION WHEN LEAVING THE PAGE
// -----------------------------------------------

useEffect(() => {
  if (!examData?.attempt?._id || !examData?.examination?._id) {
    return;
  }

  const sessionId = sessionIdRef.current;

  if (!sessionId) return;

  const token = localStorage.getItem("examAccessToken");

  if (!token) return;

  const handlePageHide = () => {
    if (submissionStarted.current) return;

    fetch("/api/student/examination/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        action: "pause",
        examinationId: examData.examination._id,
        attemptId: examData.attempt._id,
        sessionId,
      }),
      keepalive: true,
    }).catch((error) => {
      console.error("Unable to pause examination session:", error);
    });
  };

  window.addEventListener("pagehide", handlePageHide);

  return () => {
    window.removeEventListener("pagehide", handlePageHide);
  };
}, [examData]);

  // ------------------------------------------------
  // TIMER
  // ------------------------------------------------

  useEffect(() => {
    if (
      remainingSeconds === null ||
      loading ||
      submitting
    ) {
      return;
    }

    // Automatically submit if the page loads after the deadline.
if (remainingSeconds <= 0) {
  const submitTimeout = setTimeout(() => {
    handleSubmit();
  }, 0);

  return () => clearTimeout(submitTimeout);
}

    const timer = setTimeout(() => {
      if (remainingSeconds <= 1) {
        setRemainingSeconds(0);
        handleSubmit();
        return;
      }

      setRemainingSeconds((previous) =>
        previous === null
          ? null
          : Math.max(0, previous - 1)
      );
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    remainingSeconds,
    loading,
    submitting,
    handleSubmit,
  ]);

  // ------------------------------------------------
  // LOADING
  // ------------------------------------------------

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5">
        <div className="w-full max-w-sm rounded-2xl bg-white p-10 text-center shadow-sm">
          <FaSpinner className="mx-auto animate-spin text-4xl text-[#a90000]" />

          <h2 className="mt-5 font-bold text-gray-800">
            Preparing your examination
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Please wait while we load your questions.
          </p>
        </div>
      </main>
    );
  }

  // ------------------------------------------------
  // ERROR
  // ------------------------------------------------

  if (error && !examData) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
          <FaExclamationTriangle className="mx-auto text-4xl text-[#a90000]" />

          <h1 className="mt-4 text-xl font-bold text-gray-900">
            Unable to open examination
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            {error}
          </p>

          <button
            onClick={() =>
              router.replace("/student/examination")
            }
            className="mt-6 rounded-lg bg-[#680000] px-6 py-3 font-semibold text-white transition hover:bg-[#a90000]"
          >
            Return to examination page
          </button>
        </div>
      </main>
    );
  }

  // ------------------------------------------------
  // EMPTY EXAMINATION
  // ------------------------------------------------

  if (!examData || questions.length === 0) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5">
        <div className="rounded-2xl bg-white p-8 text-center shadow">
          <FaFileAlt className="mx-auto text-4xl text-gray-400" />

          <h1 className="mt-4 text-xl font-bold text-gray-900">
            No questions available
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            Please contact your examination administrator.
          </p>
        </div>
      </main>
    );
  }

  // ------------------------------------------------
  // QUESTION TYPE
  // ------------------------------------------------

  const questionType = current?.questionType;

  const isMultipleResponse =
    questionType === "MULTIPLE_RESPONSE";

  const isTextAnswer = [
    "FILL_GAP",
    "SHORT_ANSWER",
    "ESSAY",
    "MATCHING",
  ].includes(questionType);

  const isTrueFalse = questionType === "TRUE_FALSE";

  const isMultipleChoice =
    questionType === "MULTIPLE_CHOICE";

  const timerIsLow =
    remainingSeconds !== null &&
    remainingSeconds <= 300;

  const questionOptions = Array.isArray(current?.options)
    ? current.options
    : [];

  // ------------------------------------------------
  // RENDER
  // ------------------------------------------------

  return (
    <main className="min-h-screen bg-[#f4f5f8] pb-8">
      {/* ============================================
          SCHOOL HEADER
      ============================================ */}

      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white sm:h-14 sm:w-14">
              <img
                src="/images/school-logo.jpeg"
                alt="St. Peter Catholic College logo"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="min-w-0">
              <h1 className="text-sm font-black leading-tight text-[#680000] sm:text-lg">
                ST. PETER CATHOLIC COLLEGE
              </h1>

              <p className="mt-1 text-[10px] font-medium text-gray-700 sm:text-xs">
                For Faith • Knowledge • Service
              </p>
            </div>
          </div>

          <div
            className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 sm:gap-3 sm:px-5 ${
              timerIsLow
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-gray-200 bg-gray-50 text-gray-800"
            }`}
          >
            <FaClock
              className={
                timerIsLow
                  ? "animate-pulse text-red-700"
                  : "text-[#680000]"
              }
            />

            <div>
              <p className="hidden text-[9px] font-bold uppercase tracking-wider text-gray-700 sm:block">
                Time remaining
              </p>

              <p className="font-mono text-base font-black tabular-nums sm:text-xl">
                {remainingSeconds === null
                  ? "--:--:--"
                  : formatTime(remainingSeconds)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] gap-5 px-3 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8">
        {/* ==========================================
            MAIN EXAMINATION
        ========================================== */}

        <section className="min-w-0 space-y-5">
          {/* EXAMINATION SUMMARY */}

          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#a90000]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                  Examination in progress
                </div>

                <h2 className="mt-3 text-xl font-black leading-tight text-gray-900 sm:text-2xl">
                  {examData.examination.title}
                </h2>

                <p className="mt-2 text-sm font-medium text-gray-700">
                  {examData.student.fullName}
                </p>

                <p className="mt-1 text-xs font-semibold text-gray-700">
                  {examData.student.studentId}
                </p>
              </div>

              <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#a90000]">
                  Attempt
                </p>

                <p className="mt-1 text-lg font-black text-[#680000]">
                  {examData.attempt.attemptNumber}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
              <div className="rounded-xl bg-[#f7f7f9] p-3 sm:p-4">
                <p className="text-[10px] font-semibold text-gray-500 sm:text-xs">
                  Questions
                </p>

                <p className="mt-1 text-xl font-black text-gray-900 sm:text-2xl">
                  {questions.length}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-3 sm:p-4">
                <p className="text-[10px] font-semibold text-gray-500 sm:text-xs">
                  Answered
                </p>

                <p className="mt-1 text-xl font-black text-green-700 sm:text-2xl">
                  {answeredCount}
                </p>
              </div>

              <div className="rounded-xl bg-[#f7f7f9] p-3 sm:p-4">
                <p className="text-[10px] font-semibold text-gray-500 sm:text-xs">
                  Total marks
                </p>

                <p className="mt-1 text-xl font-black text-gray-900 sm:text-2xl">
                  {examData.examination.totalPossibleMarks}
                </p>
              </div>
            </div>
          </div>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <FaExclamationTriangle className="mt-0.5 shrink-0" />
              <p>{error}</p>

              <button
                type="button"
                onClick={() => setError("")}
                className="ml-auto shrink-0"
                aria-label="Dismiss error"
              >
                <FaTimes />
              </button>
            </div>
          )}

          {/* ========================================
              QUESTION CARD
          ======================================== */}

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            {/* QUESTION CARD HEADER */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-white px-5 py-5 sm:px-7">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-gray-700">
                  Question {currentNumber} of {questions.length}
                </p>

                <h3 className="mt-2 text-lg font-black text-[#680000]">
                  {formatQuestionType(questionType)}
                </h3>
              </div>

              <div className="rounded-lg border border-red-100 bg-red-50 px-4 py-2">
                <p className="text-sm font-extrabold text-[#680000]">
                  {current?.marks || 0} mark(s)
                </p>
              </div>
            </div>

            {/* QUESTION CONTENT */}

            <div className="px-5 py-7 sm:px-7 sm:py-9">
              <div className="mb-5">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-700">
                  Question
                </p>

                <RichContent
                  content={current?.content}
                  className="text-base font-medium leading-8 text-gray-800 sm:text-lg"
                />

               {Array.isArray(current?.images) &&
                  current.images.length > 0 &&
                  !/<img\b/i.test(current?.content || "") &&
                  current.images.map((image, index) => (
                    <QuestionImage
                      key={`question-image-${index}`}
                      image={image}
                      alt={`Question illustration ${index + 1}`}
                    />
                  ))}
              </div>

              {/* ==================================
                  MULTIPLE CHOICE
              ================================== */}

              {isMultipleChoice && (
                <div className="mt-8">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h4 className="text-sm font-extrabold text-gray-800">
                      Select one answer
                    </h4>

                    <span className="text-xs text-gray-400">
                      Choose A, B, C or D
                    </span>
                  </div>

                  <div className="space-y-3">
                    {questionOptions.map((option, index) => {
                      const label =
                        option.label || String.fromCharCode(65 + index);

                      const selected = currentAnswer === label;

                      const optionImage = getSafeImageUrl(
                        option.image
                      );

                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={submitting}
                          onClick={() => updateAnswer(label)}
                          className={`flex w-full items-start gap-4 rounded-xl border-2 p-4 text-left transition-all ${
                            selected
                              ? "border-[#a90000] bg-red-50 shadow-sm"
                              : "border-gray-200 bg-white hover:border-red-200 hover:bg-gray-50"
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-black ${
                              selected
                                ? "bg-[#680000] text-white"
                                : "border border-gray-300 bg-gray-50 text-gray-700"
                            }`}
                          >
                            {label}
                          </span>

                          <span className="min-w-0 flex-1 pt-1">
                            <RichContent
                              content={option.content}
                              className="text-sm leading-7 text-gray-800"
                            />

                            {optionImage && (
                              <QuestionImage
                                image={optionImage}
                                alt={`Option ${label}`}
                              />
                            )}
                          </span>

                          {selected && (
                            <FaCheckCircle className="mt-2 shrink-0 text-lg text-[#a90000]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================================
                  TRUE / FALSE
              ================================== */}

              {isTrueFalse && (
                <div className="mt-8">
                  <h4 className="mb-4 text-sm font-extrabold text-gray-800">
                    Choose True or False
                  </h4>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      questionOptions.length > 0
                        ? questionOptions
                        : [
                            { label: "True", content: "True" },
                            { label: "False", content: "False" },
                          ]
                    ).map((option, index) => {
                      const label =
                        option.label ||
                        (index === 0 ? "True" : "False");

                      const selected = currentAnswer === label;

                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={submitting}
                          onClick={() => updateAnswer(label)}
                          className={`flex items-center justify-center gap-3 rounded-xl border-2 p-5 font-bold transition ${
                            selected
                              ? "border-[#a90000] bg-red-50 text-[#680000]"
                              : "border-gray-200 bg-white text-gray-700 hover:border-red-200"
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                              selected
                                ? "border-[#a90000] bg-[#a90000]"
                                : "border-gray-300"
                            }`}
                          >
                            {selected && (
                              <span className="h-2 w-2 rounded-full bg-white" />
                            )}
                          </span>

                          <RichContent
                            content={option.content || label}
                            className="text-sm"
                          />

                          {selected && (
                            <FaCheckCircle className="text-[#a90000]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================================
                  MULTIPLE RESPONSE
              ================================== */}

              {isMultipleResponse && (
                <div className="mt-8">
                  <div className="mb-4">
                    <h4 className="text-sm font-extrabold text-gray-800">
                      Select all correct answers
                    </h4>

                    <p className="mt-1 text-xs text-gray-500">
                      You may select more than one option.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {questionOptions.map((option, index) => {
                      const label =
                        option.label || String.fromCharCode(65 + index);

                      const selected =
                        Array.isArray(currentAnswer) &&
                        currentAnswer.includes(label);

                      return (
                        <label
                          key={label}
                          className={`flex cursor-pointer items-start gap-4 rounded-xl border-2 p-4 transition ${
                            selected
                              ? "border-[#a90000] bg-red-50"
                              : "border-gray-200 hover:bg-gray-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={submitting}
                            checked={selected}
                            onChange={() =>
                              toggleMultipleResponse(label)
                            }
                            className="mt-1 h-5 w-5 accent-[#a90000]"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="mb-1 block text-xs font-black text-[#680000]">
                              OPTION {label}
                            </span>

                            <RichContent
                              content={option.content}
                              className="text-sm leading-7 text-gray-800"
                            />

                            {option.image && (
                              <QuestionImage
                                image={option.image}
                                alt={`Option ${label}`}
                              />
                            )}
                          </span>

                          {selected && (
                            <FaCheckCircle className="mt-1 text-[#a90000]" />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ==================================
                  FILL IN THE GAP
              ================================== */}

              {questionType === "FILL_GAP" && (
                <div className="mt-8">
                  <h4 className="mb-3 text-sm font-extrabold text-gray-800">
                    Enter your answer
                  </h4>

                  <input
                    type="text"
                    disabled={submitting}
                    value={
                      typeof currentAnswer === "string"
                        ? currentAnswer
                        : ""
                    }
                    onChange={(event) =>
                      updateAnswer(event.target.value)
                    }
                    maxLength={10000}
                    placeholder="Type your answer here..."
                    className="w-full rounded-xl border-2 border-gray-200 p-4 text-sm leading-7 text-gray-800 placeholder:text-gray-600 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-50"
                  />

                  <p className="mt-2 text-xs text-gray-400">
                    Enter the missing word or phrase.
                  </p>
                </div>
              )}

              {/* ==================================
                  SHORT ANSWER
              ================================== */}

              {questionType === "SHORT_ANSWER" && (
                <div className="mt-8">
                  <h4 className="mb-3 text-sm font-extrabold text-gray-800">
                    Your answer
                  </h4>

                  <textarea
                    disabled={submitting}
                    value={
                      typeof currentAnswer === "string"
                        ? currentAnswer
                        : ""
                    }
                    onChange={(event) =>
                      updateAnswer(event.target.value)
                    }
                    rows={4}
                    maxLength={10000}
                    placeholder="Write your answer here..."
                    className="w-full rounded-xl border-2 border-gray-200 p-4 text-gray-800 placeholder:text-gray-600 text-sm leading-7 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-50"
                  />
                </div>
              )}

              {/* ==================================
                  ESSAY
              ================================== */}

              {questionType === "ESSAY" && (
                <div className="mt-8">
                  <h4 className="mb-3 text-sm font-extrabold text-gray-800">
                    Write your answer
                  </h4>

                  <textarea
                    disabled={submitting}
                    value={
                      typeof currentAnswer === "string"
                        ? currentAnswer
                        : ""
                    }
                    onChange={(event) =>
                      updateAnswer(event.target.value)
                    }
                    rows={12}
                    maxLength={10000}
                    placeholder="Write your essay here..."
                    className="w-full rounded-xl border-2 border-gray-200 p-5 text-sm leading-8 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-50"
                  />

                  <p className="mt-2 text-right text-xs text-gray-400">
                    {String(currentAnswer || "").length} / 10000
                    characters
                  </p>
                </div>
              )}

              {/* ==================================
                  MATCHING
              ================================== */}

              {questionType === "MATCHING" && (
                <div className="mt-8">
                  <h4 className="mb-3 text-sm font-extrabold text-gray-800">
                    Your matching answer
                  </h4>

                  <textarea
                    disabled={submitting}
                    value={
                      typeof currentAnswer === "string"
                        ? currentAnswer
                        : ""
                    }
                    onChange={(event) =>
                      updateAnswer(event.target.value)
                    }
                    rows={7}
                    maxLength={10000}
                    placeholder="Enter your matching answers clearly..."
                    className="w-full rounded-xl border-2 border-gray-200 p-4 text-sm leading-7 outline-none transition focus:border-[#a90000] focus:ring-4 focus:ring-red-50"
                  />
                </div>
              )}

              {/* UNSUPPORTED QUESTION TYPE */}

              {!isMultipleChoice &&
                !isTrueFalse &&
                !isMultipleResponse &&
                !isTextAnswer && (
                  <div className="mt-8 rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
                    This question type is not currently supported by
                    the examination interface. Please contact your
                    examination administrator.
                  </div>
                )}
            </div>

            {/* QUESTION FOOTER */}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 bg-gray-50/70 px-5 py-5 sm:px-7">
              <button
                type="button"
                onClick={() =>
                  goToQuestion(currentQuestion - 1)
                }
                disabled={currentQuestion === 0 || submitting}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FaArrowLeft />
                Previous
              </button>

              <div className="flex items-center gap-2 text-xs">
                {saving ? (
                  <span className="inline-flex items-center gap-2 text-gray-500">
                    <FaSpinner className="animate-spin" />
                    Saving answer...
                  </span>
                ) : saveStatus === "saved" ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-green-700">
                    <FaCheckCircle />
                    Answer saved
                  </span>
                ) : saveStatus === "error" ? (
                  <span className="font-semibold text-red-700">
                    Save failed
                  </span>
                ) : (
                  <span className="text-gray-400">
                    Your answer is saved automatically
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  goToQuestion(currentQuestion + 1)
                }
                disabled={
                  currentQuestion === questions.length - 1 ||
                  submitting
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#680000] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#a90000] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <FaArrowRight />
              </button>
            </div>
          </div>
        </section>

        {/* ==========================================
            QUESTION NAVIGATOR
        ========================================== */}

        <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-gray-900">
              Question Navigator
            </h3>

            <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-[#680000]">
              {questions.length}
            </span>
          </div>

          <p className="mt-2 text-xs leading-5 text-gray-500">
            Select a question to move directly to it.
          </p>

          <div className="mt-5 grid grid-cols-5 gap-2">
            {questions.map((question, index) => {
              const number = index + 1;
              const answer = answers[number];

              const isAnswered = Array.isArray(answer)
                ? answer.length > 0
                : answer !== undefined &&
                  answer !== null &&
                  answer !== "";

              const isActive = currentQuestion === index;

              return (
                <button
                  key={question.originalQuestionId || number}
                  type="button"
                  disabled={submitting}
                  onClick={() => goToQuestion(index)}
                  aria-label={`Go to question ${number}${
                    isAnswered ? ", answered" : ", unanswered"
                  }`}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex h-11 items-center justify-center rounded-xl border-2 text-sm font-black transition ${
                    isActive
                      ? "border-[#680000] bg-[#680000] text-white shadow-sm"
                      : isAnswered
                      ? "border-green-200 bg-green-50 text-green-800 hover:bg-green-100"
                      : "border-gray-200 bg-gray-50 text-gray-600 hover:border-red-300"
                  }`}
                >
                  {number}
                </button>
              );
            })}
          </div>

          {/* LEGEND */}

          <div className="mt-6 space-y-3 border-t border-gray-100 pt-5">
            <div className="flex items-center gap-3 text-xs text-gray-600">
              <span className="h-3.5 w-3.5 rounded bg-[#680000]" />
              Current question
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-600">
              <span className="h-3.5 w-3.5 rounded border border-green-200 bg-green-100" />
              Answered
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-600">
              <span className="h-3.5 w-3.5 rounded border border-gray-300 bg-gray-50" />
              Not answered
            </div>
          </div>

          {/* PROGRESS */}

          <div className="mt-6 rounded-xl bg-gray-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500">
                Examination progress
              </span>

              <strong className="text-sm text-gray-900">
                {progressPercentage}%
              </strong>
            </div>

            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-green-600 transition-all duration-300"
                style={{
                  width: `${progressPercentage}%`,
                }}
              />
            </div>

            <p className="mt-2 text-xs text-gray-500">
              {answeredCount} of {questions.length} answered
            </p>
          </div>

          {/* SUBMIT */}

          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            disabled={submitting}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#a90000] px-4 py-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#680000] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FaPaperPlane />
            Submit examination
          </button>

          <p className="mt-3 text-center text-xs leading-5 text-gray-700">
            Review your answers before submitting. You cannot
            change them after submission.
          </p>
        </aside>
      </div>

      {/* ============================================
          SUBMISSION MODAL
      ============================================ */}

      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 px-4 py-6 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="border-b border-gray-100 px-6 py-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-xl text-[#a90000]">
                <FaPaperPlane />
              </div>

              <h3 className="mt-4 text-xl font-black text-gray-900">
                Submit your examination?
              </h3>

              <p className="mt-2 text-sm leading-6 text-gray-700">
                Please review your progress before confirming.
              </p>
            </div>

            <div className="space-y-3 px-6 py-5">
              <div className="flex items-center justify-between rounded-lg bg-green-50 p-3">
                <span className="text-sm text-gray-600">
                  Answered questions
                </span>

                <strong className="text-green-700">
                  {answeredCount}
                </strong>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-gray-50 p-3">
                <span className="text-sm text-gray-600">
                  Unanswered questions
                </span>

                <strong className="text-gray-800">
                  {questions.length - answeredCount}
                </strong>
              </div>

              <p className="pt-2 text-center text-xs leading-5 text-gray-700">
                Unanswered questions will remain blank. Once
                submitted, you cannot return to this examination.
              </p>

              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
                  {error}
                </p>
              )}
            </div>

            <div className="flex gap-3 border-t border-gray-100 bg-gray-50 px-6 py-5">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                disabled={submitting}
                className="flex-1 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
              >
                Continue exam
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#a90000] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#680000] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <FaSpinner className="animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Confirm submit"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================
          RICH TEXT STYLING
      ============================================ */}

      <style jsx global>{`
        .question-rich-content {
          overflow-wrap: anywhere;
          color: #1f2937;
          line-height: 1.9;
        }

        .question-rich-content p {
          margin-bottom: 0.85rem;
        }

        .question-rich-content p:last-child {
          margin-bottom: 0;
        }

        .question-rich-content strong,
        .question-rich-content b {
          font-weight: 800;
          color: #111827;
        }

        .question-rich-content em,
        .question-rich-content i {
          font-style: italic;
        }

        .question-rich-content u {
          text-decoration: underline;
        }

        .question-rich-content ul {
          list-style: disc;
          padding-left: 1.5rem;
          margin: 0.75rem 0;
        }

        .question-rich-content ol {
          list-style: decimal;
          padding-left: 1.5rem;
          margin: 0.75rem 0;
        }

        .question-rich-content li {
          margin-bottom: 0.35rem;
        }

        .question-rich-content a {
          color: #a90000;
          text-decoration: underline;
          overflow-wrap: anywhere;
        }

        .question-rich-content blockquote {
          margin: 1rem 0;
          border-left: 4px solid #a90000;
          padding: 0.5rem 1rem;
          background: #f9fafb;
        }

        .question-rich-content img {
          max-width: 100%;
          height: auto;
          border-radius: 0.75rem;
          margin: 1rem 0;
        }

        .question-rich-content table {
          display: block;
          max-width: 100%;
          overflow-x: auto;
          border-collapse: collapse;
          margin: 1rem 0;
        }

        .question-rich-content td,
        .question-rich-content th {
          border: 1px solid #e5e7eb;
          padding: 0.65rem;
        }

        .question-rich-content th {
          background: #f9fafb;
          font-weight: 800;
        }
      `}</style>
    </main>
  );
}