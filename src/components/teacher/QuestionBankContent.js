"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FaBookOpen,
  FaCheckCircle,
  FaChevronDown,
  FaChevronUp,
  FaClock,
  FaCalculator,
  FaEdit,
  FaImage,
  FaCheck,
  FaEye,
  FaFilter,
  FaPlus,
  FaQuestionCircle,
  FaSearch,
  FaTrash,
  FaTimes,
  FaUpload,
  FaFileWord,
  FaInfoCircle,
} from "react-icons/fa";

import { convertLatexToMarkup } from "mathlive";
import TeacherLayout from "@/components/teacher/TeacherLayout";
import { useToast } from "@/context/ToastContext";


const CATEGORY = "SCHOOL_STUDENTS";

const QUESTION_TYPE_LABELS = {
  MULTIPLE_CHOICE: "Multiple Choice",
  TRUE_FALSE: "True / False",
  FILL_IN_THE_GAP: "Fill in the Gap",
  SHORT_ANSWER: "Short Answer",
  ESSAY: "Essay",
  MATCHING: "Matching",
  MULTIPLE_RESPONSE: "Multiple Response",
};

const DIFFICULTY_LABELS = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

function getToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("teacherToken") || "";
}

function getLevelFromClassName(name = "") {
  const value = name.toUpperCase();

  if (value.startsWith("JSS1")) return "JSS1";
  if (value.startsWith("JSS2")) return "JSS2";
  if (value.startsWith("JSS3")) return "JSS3";

  if (value.includes("S.S.S. 1") || value.includes("SSS1")) {
    return "SSS1";
  }

  if (value.includes("S.S.S. 2") || value.includes("SSS2")) {
    return "SSS2";
  }

  if (value.includes("S.S.S. 3") || value.includes("SSS3")) {
    return "SSS3";
  }

  return "";
}

function stripHtml(value = "") {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .trim();
}
 
function renderQuestionContent(content = "") {
  if (!content) {
    return "Untitled question";
  }

  let html = String(content);

  /*
   * ---------------------------------------------------
   * Decode common HTML entities
   * ---------------------------------------------------
   */
  const decodeHtmlEntities = (value = "") => {
    return value
      .replace(/&nbsp;/gi, " ")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&apos;/gi, "'")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">");
  };

  /*
   * ---------------------------------------------------
   * Convert a LaTeX expression to MathLive HTML
   * ---------------------------------------------------
   */
  const renderLatex = (latex = "") => {
    try {
      const cleanLatex = decodeHtmlEntities(latex).trim();

      if (!cleanLatex) {
        return "";
      }

      return convertLatexToMarkup(cleanLatex, {
        mathstyle: "textstyle",
      });
    } catch {
      /*
       * If MathLive cannot parse the expression,
       * keep the original LaTeX instead of breaking
       * the entire question.
       */
      return decodeHtmlEntities(latex);
    }
  };

  /*
   * ---------------------------------------------------
   * STEP 1
   *
   * Handle equation spans that are already real HTML.
   *
   * Example:
   *
   * <span
   *   class="question-equation"
   *   data-equation="x^2=9"
   * >
   *   x^2=9
   * </span>
   * ---------------------------------------------------
   */
  html = html.replace(
    /<span\b[^>]*class=["'][^"']*question-equation[^"']*["'][^>]*data-equation=["']([^"']*)["'][^>]*>[\s\S]*?<\/span>/gi,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  /*
   * ---------------------------------------------------
   * STEP 2
   *
   * Handle data-equation spans where the class and
   * data attributes appear in a different order.
   * ---------------------------------------------------
   */
  html = html.replace(
    /<span\b[^>]*data-equation=["']([^"']*)["'][^>]*>[\s\S]*?<\/span>/gi,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  /*
   * ---------------------------------------------------
   * STEP 3
   *
   * Handle escaped equation spans.
   *
   * Example:
   *
   * &lt;span class="question-equation"
   * data-equation="x^2=9"&gt;
   * \(x^2=9\)
   * &lt;/span&gt;
   * ---------------------------------------------------
   */
  html = html.replace(
    /&lt;span\b([^]*?)&gt;([\s\S]*?)&lt;\/span&gt;/gi,
    (_, attributes, innerContent) => {
      const decodedAttributes = decodeHtmlEntities(attributes);

      const equationMatch = decodedAttributes.match(
        /data-equation=["']([^"']*)["']/i
      );

      if (equationMatch) {
        return renderLatex(equationMatch[1]);
      }

      return decodeHtmlEntities(innerContent);
    }
  );

  /*
   * ---------------------------------------------------
   * STEP 4
   *
   * Handle \( ... \)
   *
   * This is useful if an equation was inserted as
   * normal LaTeX delimiters instead of an equation span.
   * ---------------------------------------------------
   */
  html = html.replace(
    /\\\(([\s\S]*?)\\\)/g,
    (_, latex) => renderLatex(latex)
  );

  /*
   * ---------------------------------------------------
   * STEP 5
   *
   * Handle \[ ... \]
   * ---------------------------------------------------
   */
  html = html.replace(
    /\\\[([\s\S]*?)\\\]/g,
    (_, latex) => {
      try {
        const cleanLatex = decodeHtmlEntities(latex).trim();

        return convertLatexToMarkup(cleanLatex, {
          mathstyle: "displaystyle",
        });
      } catch {
        return decodeHtmlEntities(latex);
      }
    }
  );

  /*
   * ---------------------------------------------------
   * STEP 6
   *
   * Handle $$ ... $$
   * ---------------------------------------------------
   */
  html = html.replace(
    /\$\$([\s\S]*?)\$\$/g,
    (_, latex) => {
      try {
        const cleanLatex = decodeHtmlEntities(latex).trim();

        return convertLatexToMarkup(cleanLatex, {
          mathstyle: "displaystyle",
        });
      } catch {
        return decodeHtmlEntities(latex);
      }
    }
  );

  /*
   * ---------------------------------------------------
   * STEP 7
   *
   * Handle single-dollar equations.
   * ---------------------------------------------------
   */
  html = html.replace(
    /\$([^$]+)\$/g,
    (_, latex) => renderLatex(latex)
  );

  /*
   * ---------------------------------------------------
   * STEP 8
   *
   * Clean remaining non-breaking spaces.
   * ---------------------------------------------------
   */
  html = html.replace(/&nbsp;/gi, " ");

  /*
   * ---------------------------------------------------
   * STEP 9
   *
   * Remove unnecessary empty paragraphs generated by
   * the editor when they occur around images/content.
   * ---------------------------------------------------
   */
  html = html.replace(
    /<p>\s*<\/p>/gi,
    ""
  );

  return html;
}

function QuestionBankContents ({ category }) {
  const { showToast } = useToast();
  const createUrl =
  category === "COMMON_ENTRANCE"
    ? "/teacher/questions/common-entrance/create"
    : "/teacher/questions/school-students/create";

const importUrl =
  category === "COMMON_ENTRANCE"
    ? "/teacher/questions/common-entrance/import"
    : "/teacher/questions/school-students/import";


  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);

  const [stats, setStats] = useState({
    totalQuestions: 0,
    activeQuestions: 0,
    draftQuestions: 0,
    inactiveQuestions: 0,
  });

  const [loading, setLoading] = useState(true);
const [deleting, setDeleting] = useState(false);
const [activating, setActivating] = useState(false);

  const [search, setSearch] = useState("");
  const [session, setSession] = useState("");
  const [subject, setSubject] = useState("");
  const [classId, setClassId] = useState("");
  const [level, setLevel] = useState("");
  const [questionType, setQuestionType] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [status, setStatus] = useState("");

  const [showFilters, setShowFilters] = useState(false);
  const [showWordGuide, setShowWordGuide] = useState(false);

  const [deleteQuestion, setDeleteQuestion] = useState(null);
  const [showActivateModal, setShowActivateModal] =
  useState(false);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
  let cancelled = false;

  const fetchQuestions = async () => {
    try {
      const params = new URLSearchParams();

      params.set("category", category);

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (session) {
        params.set("session", session);
      }

      if (subject) {
        params.set("subject", subject);
      }

      if (classId) {
        params.set("classId", classId);
      }

      if (level) {
        params.set("level", level);
      }

      if (questionType) {
        params.set("questionType", questionType);
      }

      if (difficulty) {
        params.set("difficulty", difficulty);
      }

      if (status) {
        params.set("status", status);
      }

      const response = await fetch(
       `/api/teacher/questions?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("teacherToken") || ""}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load questions.");
      }

      if (cancelled) return;

      setQuestions(data.questions || []);
      setSubjects(data.subjects || []);
      setClasses(data.classes || []);
      setStats(
  data.stats || {
    totalQuestions: 0,
    activeQuestions: 0,
    draftQuestions: 0,
    inactiveQuestions: 0,
  }
);

      setLoading(false);
    } catch (error) {
      if (cancelled) return;

      setLoading(false);

      showToast(
        error.message || "Failed to load questions.",
        "error"
      );
    }
  };

  fetchQuestions();

  return () => {
    cancelled = true;
  };
}, [
  category,
  search,
  session,
  subject,
  classId,
  level,
  questionType,
  difficulty,
  status,
  refreshKey,
  showToast,
]);

  const sessions = useMemo(() => {
    return [
      ...new Set(
        questions
          .map((question) => question.session)
          .filter(Boolean)
      ),
    ].sort().reverse();
  }, [questions]);

  const clearFilters = () => {
    setSearch("");
    setSession("");
    setSubject("");
    setClassId("");
    setLevel("");
    setQuestionType("");
    setDifficulty("");
    setStatus("");
  };

  const hasFilters =
    search ||
    session ||
    subject ||
    classId ||
    level ||
    questionType ||
    difficulty ||
    status;

    const draftQuestionsCount = useMemo(() => {
  return questions.filter(
    (question) => question.status === "DRAFT"
  ).length;
}, [questions]);


  const getStatusBadge = (questionStatus) => {
    if (questionStatus === "ACTIVE") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
          <FaCheckCircle />
          Active
        </span>
      );
    }

    if (questionStatus === "DRAFT") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
          <FaClock />
          Draft
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
        Inactive
      </span>
    );
  };

  const getDifficultyBadge = (value) => {
    const difficultyClass = {
      EASY: "bg-green-50 text-green-700",
      MEDIUM: "bg-amber-50 text-amber-700",
      HARD: "bg-red-50 text-red-700",
    };

    return (
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
          difficultyClass[value] ||
          "bg-gray-100 text-gray-600"
        }`}
      >
        {DIFFICULTY_LABELS[value] || value || "—"}
      </span>
    );
  };

  const deleteSelectedQuestion = async () => {
    if (!deleteQuestion?._id) return;

    try {
      setDeleting(true);

      const response = await fetch(
        `/api/teacher/questions?id=${deleteQuestion._id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${getToken()}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to delete question."
        );
      }

      showToast(
        "Question deleted successfully.",
        "success"
      );

      setDeleteQuestion(null);
      setRefreshKey((value) => value + 1);
    } catch (error) {
      showToast(
        error.message || "Unable to delete question.",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  };

  const activateDraftQuestions = async () => {
  if (draftQuestionsCount <= 0) {
    showToast(
      "There are no draft questions to activate.",
      "error"
    );

    return;
  }

  try {
    setActivating(true);

    const response = await fetch(
      "/api/teacher/questions/bulk-activate",
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },

        body: JSON.stringify({
          category,

          session,

          subject,

          classId,

          level,

          questionType,

          difficulty,

          search,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.message ||
          "Unable to activate draft questions."
      );
    }

    const activatedCount =
      Number(data.activatedCount) || 0;

    setShowActivateModal(false);

    if (activatedCount > 0) {
      showToast(
        activatedCount === 1
          ? "1 question activated successfully."
          : `${activatedCount} questions activated successfully.`,
        "success"
      );
    } else {
      showToast(
        "No draft questions were activated.",
        "error"
      );
    }

    /*
     * Refresh the Question Bank so:
     *
     * - activated questions change from Draft to Active
     * - Draft count updates
     * - Active count updates
     */
    setRefreshKey((value) => value + 1);
  } catch (error) {
    showToast(
      error.message ||
        "Unable to activate draft questions.",
      "error"
    );
  } finally {
    setActivating(false);
  }
};

  const groupedClasses = useMemo(() => {
    const groups = {};

    classes.forEach((item) => {
      const levelName = getLevelFromClassName(item.name);

      if (!groups[levelName]) {
        groups[levelName] = [];
      }

      groups[levelName].push(item);
    });

    return groups;
  }, [classes]);

  return (
    <>
      <div className="space-y-6">

        {/* PAGE HEADER */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl text-[#a90000]">
                <FaBookOpen />
              </div>

              <div>
                <h1 className="text-xl font-bold text-gray-800 sm:text-2xl">
                {category === "COMMON_ENTRANCE"
                  ? "Common Entrance Question Bank"
                  : "School Students Question Bank"}
              </h1>

              <p className="mt-1 max-w-2xl text-sm text-gray-500">
                {category === "COMMON_ENTRANCE"
                  ? "Manage questions for Common Entrance examinations. Create questions manually or import multiple questions from a Word document."
                  : "Manage examination questions for School Students. Create questions manually or import multiple questions from a Word document."}
              </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
  {draftQuestionsCount > 0 && (
    <button
      type="button"
      onClick={() => setShowActivateModal(true)}
      disabled={activating}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-green-600 bg-green-50 px-5 py-3 text-sm font-semibold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FaCheck />

      {activating
        ? "Activating..."
        : `Activate Draft Questions (${draftQuestionsCount})`}
    </button>
  )}

  <Link
    href={createUrl}
    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#680000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
  >
    <FaPlus />
    Add Questions Manually
  </Link>

  <Link
    href={importUrl}
    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#680000] bg-white px-5 py-3 text-sm font-semibold text-[#680000] transition hover:bg-red-50"
  >
    <FaFileWord />
    Import Questions from Word
  </Link>
</div>
          </div>
        </div>

        {/* HOW TO ADD QUESTIONS */}
        <div className="rounded-2xl border border-red-100 bg-red-50/40 p-5 shadow-sm">
          <div className="mb-5">
            <div className="flex items-center gap-2">
              <FaInfoCircle className="text-[#a90000]" />

              <h2 className="font-bold text-gray-800">
                How would you like to add questions?
              </h2>
            </div>

            <p className="mt-1 text-sm text-gray-500">
          {category === "COMMON_ENTRANCE"
            ? "Choose one of the two methods below to add questions to the Common Entrance question bank."
            : "Choose one of the two methods below to add questions to the School Students question bank."}
        </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">

            {/* MANUAL CARD */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl text-[#a90000]">
                  <FaEdit />
                </div>

                <div>
                  <h3 className="font-bold text-gray-800">
                    Add Questions Manually
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    Create a question directly using the
                    question editor. Select the session, subject
                    and applicable classes, then enter the
                    question, answers, marks and explanation.
                  </p>

                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    You can also format your question, add
                    equations and include images where
                    necessary.
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <Link
                  href={createUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#850000]"
                >
                  <FaEdit />
                  Add Manually
                </Link>
              </div>
            </div>

            {/* WORD CARD */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">
                  <FaFileWord />
                </div>

                <div>
                  <h3 className="font-bold text-gray-800">
                    Import Questions from Word
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    Add several questions at once by preparing
                    them in a Microsoft Word (.docx) document
                    using the required format.
                  </p>

                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    The document must follow the sample format
                    and must not exceed{" "}
                    <strong className="text-gray-700">
                      500 KB
                    </strong>
                    . You can preview and validate the
                    questions before importing them.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setShowWordGuide(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
                >
                  <FaEye />
                  View Word Format
                </button>

                <Link
                  href={importUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
                >
                  <FaUpload />
                  Import Word
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* STATISTICS */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Total Questions
                </p>

                <h2 className="mt-2 text-2xl font-bold text-gray-800">
                  {stats.totalQuestions}
                </h2>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
                <FaQuestionCircle />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Active
                </p>

                <h2 className="mt-2 text-2xl font-bold text-green-700">
                  {stats.activeQuestions}
                </h2>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-600">
                <FaCheckCircle />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Draft
                </p>

                <h2 className="mt-2 text-2xl font-bold text-amber-600">
                  {stats.draftQuestions}
                </h2>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <FaClock />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Inactive
                </p>

                <h2 className="mt-2 text-2xl font-bold text-gray-600">
                  {stats.inactiveQuestions}
                </h2>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                <FaBookOpen />
              </div>
            </div>
          </div>
        </div>

        {/* SEARCH / FILTERS */}
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search question, topic, option or explanation..."
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-500 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setShowFilters((value) => !value)
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <FaFilter />
              Filters

              {showFilters ? (
                <FaChevronUp />
              ) : (
                <FaChevronDown />
              )}
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#a90000] transition hover:bg-red-50"
              >
                <FaTimes />
                Clear
              </button>
            )}
          </div>

          {showFilters && (
            <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Session
                </label>

                <select
                  value={session}
                  onChange={(event) =>
                    setSession(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Sessions
                  </option>

                  {sessions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Subject
                </label>

                <select
                  value={subject}
                  onChange={(event) =>
                    setSubject(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Subjects
                  </option>

                  {subjects.map((item) => (
                    <option
                      key={item._id}
                      value={item._id}
                    >
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Class
                </label>

                <select
                  value={classId}
                  onChange={(event) =>
                    setClassId(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Classes
                  </option>

                  {Object.entries(groupedClasses).map(
                    ([group, items]) => (
                      <optgroup
                        key={group}
                        label={group || "Other"}
                      >
                        {items.map((item) => (
                          <option
                            key={item._id}
                            value={item._id}
                          >
                            {item.name}
                          </option>
                        ))}
                      </optgroup>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Level
                </label>

                <select
                  value={level}
                  onChange={(event) =>
                    setLevel(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Levels
                  </option>
                  <option value="JSS1">JSS1</option>
                  <option value="JSS2">JSS2</option>
                  <option value="JSS3">JSS3</option>
                  <option value="SSS1">SSS1</option>
                  <option value="SSS2">SSS2</option>
                  <option value="SSS3">SSS3</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Question Type
                </label>

                <select
                  value={questionType}
                  onChange={(event) =>
                    setQuestionType(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Types
                  </option>

                  {Object.entries(
                    QUESTION_TYPE_LABELS
                  ).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Difficulty
                </label>

                <select
                  value={difficulty}
                  onChange={(event) =>
                    setDifficulty(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Difficulties
                  </option>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-gray-600">
                  Status
                </label>

                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">
                    All Statuses
                  </option>
                  <option value="ACTIVE">Active</option>
                  <option value="DRAFT">Draft</option>
                  <option value="INACTIVE">
                    Inactive
                  </option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* QUESTIONS */}
        <div className="rounded-2xl bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-4">
            <h2 className="font-bold text-gray-800">
              Questions
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {questions.length} question
              {questions.length !== 1 ? "s" : ""} displayed
            </p>
          </div>

          {loading ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />
            </div>
          ) : questions.length === 0 ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center px-5 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-2xl text-[#a90000]">
                <FaQuestionCircle />
              </div>

              <h3 className="mt-4 text-lg font-bold text-gray-800">
                No questions found
              </h3>

              <p className="mt-2 max-w-md text-sm text-gray-500">
                {category === "COMMON_ENTRANCE"
                  ? "Start building your Common Entrance question bank by creating a question manually or importing questions from Word."
                  : "Start building your School Students question bank by creating a question manually or importing questions from Word."}
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Link
                  href="/teacher/questions/school-students/create"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white"
                >
                  <FaPlus />
                  Add Question
                </Link>

                <Link
                  href="/teacher/questions/school-students/import"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700"
                >
                  <FaUpload />
                  Import Word
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1000px]">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      <th className="px-5 py-4">
                        Question
                      </th>
                      <th className="px-5 py-4">
                        Subject
                      </th>
                      <th className="px-5 py-4">
                        Classes
                      </th>
                      <th className="px-5 py-4">
                        Type
                      </th>
                      <th className="px-5 py-4">
                        Difficulty
                      </th>
                      <th className="px-5 py-4">
                        Status
                      </th>
                      <th className="px-5 py-4 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {questions.map((question, index) => {

                        return (
                            <tr
                            key={question._id}
                            className="border-b border-gray-100 transition hover:bg-gray-50"
                        >
                          <td className="max-w-[360px] px-5 py-4">
                            <div className="flex items-start gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-xs font-bold text-[#a90000]">
                                {index + 1}
                              </span>

                              <div className="min-w-0">
                                <div
                                className="line-clamp-2 text-sm font-semibold leading-6 text-gray-800"
                                dangerouslySetInnerHTML={{
                                    __html: renderQuestionContent(
                                    question.content
                                    ),
                                }}
                                />

                                <p className="mt-1 text-xs text-gray-400">
                                  {question.session ||
                                    "No session"}{" "}
                                  • {question.marks || 0}{" "}
                                  mark
                                  {question.marks !== 1
                                    ? "s"
                                    : ""}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-sm font-medium text-gray-700">
                              {question.subject?.name ||
                                "—"}
                            </p>

                            <p className="mt-1 text-xs text-gray-400">
                              {question.subject?.code ||
                                ""}
                            </p>
                          </td>

                          <td className="max-w-[180px] px-5 py-4">
                            <div className="flex flex-wrap gap-1">
                              {(question.classes || []).map(
                                (item) => (
                                  <span
                                    key={item._id}
                                    className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600"
                                  >
                                    {item.name}
                                  </span>
                                )
                              )}
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <span className="text-xs font-semibold text-gray-600">
                              {QUESTION_TYPE_LABELS[
                                question.questionType
                              ] ||
                                question.questionType}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            {getDifficultyBadge(
                              question.difficulty
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {getStatusBadge(
                              question.status
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              <Link
                                href={`/teacher/questions/${category === "COMMON_ENTRANCE" ? "common-entrance" : "school-students"}/${question._id}`}
                                title="View"
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-600 transition hover:bg-gray-200"
                              >
                                <FaEye />
                              </Link>

                              <Link
                                href={`/teacher/questions/${category === "COMMON_ENTRANCE" ? "common-entrance" : "school-students"}/${question._id}/edit`}
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-[#a90000]"
                                title="Edit Question"
                              >
                                <FaEdit />
                              </Link>

                              <button
                                type="button"
                                title="Delete"
                                onClick={() =>
                                  setDeleteQuestion(
                                    question
                                  )
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600 transition hover:bg-red-100"
                              >
                                <FaTrash />
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                        })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE */}
              <div className="space-y-3 p-4 lg:hidden">
                {questions.map(
                  (question, index) => (
                    <div
                      key={question._id}
                      className="rounded-xl border border-gray-100 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-xs font-bold text-[#a90000]">
                          {index + 1}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div
                            className="line-clamp-2 text-sm font-semibold leading-6 text-gray-800"
                            dangerouslySetInnerHTML={{
                                __html: renderQuestionContent(
                                question.content
                                ),
                            }}
                            />

                          <p className="mt-2 text-xs text-gray-400">
                            {question.session ||
                              "No session"}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-gray-50 p-2">
                          <span className="block text-gray-400">
                            Subject
                          </span>

                          <span className="mt-1 block font-semibold text-gray-700">
                            {question.subject?.name ||
                              "—"}
                          </span>
                        </div>

                        <div className="rounded-lg bg-gray-50 p-2">
                          <span className="block text-gray-400">
                            Type
                          </span>

                          <span className="mt-1 block font-semibold text-gray-700">
                            {QUESTION_TYPE_LABELS[
                              question.questionType
                            ] ||
                              question.questionType}
                          </span>
                        </div>

                        <div className="rounded-lg bg-gray-50 p-2">
                          <span className="block text-gray-400">
                            Classes
                          </span>

                          <span className="mt-1 block font-semibold text-gray-700">
                            {question.classes
                              ?.map(
                                (item) => item.name
                              )
                              .join(", ") || "—"}
                          </span>
                        </div>

                        <div className="rounded-lg bg-gray-50 p-2">
                          <span className="block text-gray-400">
                            Difficulty
                          </span>

                          <span className="mt-1 block">
                            {getDifficultyBadge(
                              question.difficulty
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                        {getStatusBadge(
                          question.status
                        )}

                        <div className="flex gap-2">
                          <Link
                            href={`/teacher/questions/school-students/${question._id}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-600"
                          >
                            <FaEye />
                          </Link>

                          <Link
                            href={`/teacher/questions/school-students/${question._id}/edit`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-[#a90000]"
                          >
                            <FaEdit />
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              setDeleteQuestion(
                                question
                              )
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-red-600"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}
        </div>
      </div>

  
{/* WORD FORMAT GUIDE MODAL */}
{showWordGuide && (
  <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-3 sm:p-5">
    <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

      {/* MODAL HEADER */}
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">
            <FaFileWord />
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-800">
              Word Import Format
            </h2>

            <p className="text-xs text-gray-500">
              How to prepare your .docx question file
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowWordGuide(false)}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 text-gray-500 transition hover:bg-gray-200"
        >
          <FaTimes />
        </button>
      </div>

      {/* MODAL CONTENT */}
      <div className="overflow-y-auto p-5">

        {/* INTRODUCTION */}
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
          <div className="flex items-start gap-3">
            <FaInfoCircle className="mt-1 shrink-0 text-blue-700" />

            <div>
              <h3 className="font-bold text-blue-900">
                Before you prepare your document
              </h3>

              <p className="mt-1 text-sm leading-6 text-blue-800">
                Prepare your Microsoft Word document using the
                format below. The importer uses the field names
                and question structure to identify the information
                in your document.
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-800">
                A Word document represents one question batch.
                The general information is provided once at the
                beginning of the document and applies to all
                questions contained in that document.
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-800">
                Therefore, all questions in one Word document
                should belong to the same subject, session and
                selected classes, just like when questions are
                created manually.
              </p>
            </div>
          </div>
        </div>

        {/* GENERAL INFORMATION */}
        <div className="mt-6">
          <h3 className="text-base font-bold text-gray-800">
            1. General Information
          </h3>

          <p className="mt-1 text-sm leading-6 text-gray-600">
            Enter the general information once at the beginning
            of the document. This information applies to all
            questions in the document.
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl bg-gray-950 p-4">
            <pre className="min-w-[650px] whitespace-pre-wrap font-mono text-xs leading-6 text-gray-100">
{`Session: 2026/2027
Subject: Mathematics
Classes: ${category === "COMMON_ENTRANCE" ? "JSS1" : "JSS1A, JSS1B, JSS1C"}
Topics: Algebra, Number System`}
            </pre>
          </div>

          <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p className="text-xs leading-5 text-gray-600">
              <strong>Important:</strong> Do not repeat the
              Session, Subject, Classes or Topics for every
              question. They are entered once and apply to the
              entire document.
            </p>
          </div>
        </div>

        {/* MULTIPLE CHOICE */}
        <div className="mt-6">
          <h3 className="text-base font-bold text-gray-800">
            2. Multiple Choice Question
          </h3>

          <p className="mt-1 text-sm leading-6 text-gray-600">
            A Multiple Choice question must contain exactly four
            options: A, B, C and D. The answer must identify one
            of these options.
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl bg-gray-950 p-4">
            <pre className="min-w-[650px] whitespace-pre-wrap font-mono text-xs leading-6 text-gray-100">
{`QUESTION 1

Type: Multiple Choice
Difficulty: Medium
Marks: 2

Question: What is 2 + 2?

A. 2
B. 3
C. 4
D. 5

Answer: C

Explanation: The sum of 2 and 2 is 4.`}
            </pre>
          </div>
        </div>

        {/* TRUE FALSE */}
        <div className="mt-6">
          <h3 className="text-base font-bold text-gray-800">
            3. True / False Question
          </h3>

          <p className="mt-1 text-sm leading-6 text-gray-600">
            The answer must be either True or False.
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl bg-gray-950 p-4">
            <pre className="min-w-[650px] whitespace-pre-wrap font-mono text-xs leading-6 text-gray-100">
{`QUESTION 2

Type: True/False
Difficulty: Easy
Marks: 1

Question: The number 10 is an even number.

Answer: True

Explanation: 10 is divisible by 2 without a remainder.`}
            </pre>
          </div>
        </div>

        {/* FILL GAP */}
        <div className="mt-6">
          <h3 className="text-base font-bold text-gray-800">
            4. Fill in the Gap Question
          </h3>

          <p className="mt-1 text-sm leading-6 text-gray-600">
            Provide one or more accepted answers. When multiple
            answers are accepted, separate them using the vertical
            bar character <strong>|</strong>.
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl bg-gray-950 p-4">
            <pre className="min-w-[650px] whitespace-pre-wrap font-mono text-xs leading-6 text-gray-100">
{`QUESTION 3

Type: Fill in the Gap
Difficulty: Easy
Marks: 1

Question: The square root of 25 is _____.

Accepted Answers: 5|five
Case Sensitive: false

Explanation: 5 × 5 = 25.`}
            </pre>
          </div>
        </div>

        {/* COMPLETE DOCUMENT EXAMPLE */}
        <div className="mt-6">
          <h3 className="text-base font-bold text-gray-800">
            Complete Word Document Example
          </h3>

          <p className="mt-1 text-sm leading-6 text-gray-600">
            The following shows how several questions can be
            placed in the same Word document. Notice that the
            general information appears only once.
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl bg-gray-950 p-4">
            <pre className="min-w-[650px] whitespace-pre-wrap font-mono text-xs leading-6 text-gray-100">
{`Session: 2026/2027
Subject: Mathematics
Classes: ${category === "COMMON_ENTRANCE" ? "JSS1" : "JSS1A, JSS1B, JSS1C"}
Topics: Algebra, Number System


QUESTION 1

Type: Multiple Choice
Difficulty: Medium
Marks: 2

Question: What is 2 + 2?

A. 2
B. 3
C. 4
D. 5

Answer: C

Explanation: The sum of 2 and 2 is 4.


QUESTION 2

Type: True/False
Difficulty: Easy
Marks: 1

Question: The number 10 is an even number.

Answer: True

Explanation: 10 is divisible by 2 without a remainder.


QUESTION 3

Type: Fill in the Gap
Difficulty: Easy
Marks: 1

Question: The square root of 25 is _____.

Accepted Answers: 5|five
Case Sensitive: false

Explanation: 5 × 5 = 25.`}
            </pre>
          </div>
        </div>

        {/* EQUATIONS */}
        <div className="mt-6 rounded-xl border border-purple-100 bg-purple-50 p-4">
          <div className="flex items-start gap-3">
            <div className="mt-1 text-purple-700">
              <FaCalculator />
            </div>

            <div>
              <h3 className="font-bold text-purple-900">
                Equations and Mathematical Expressions
              </h3>

              <p className="mt-1 text-sm leading-6 text-purple-800">
                Mathematical equations can be included where
                necessary. Keep the mathematical expression with
                the question or option where it belongs.
              </p>

              <p className="mt-2 text-sm leading-6 text-purple-800">
                Equations will be processed by the question system
                and displayed in a readable mathematical format.
              </p>
            </div>
          </div>
        </div>

        {/* QUESTION IMAGES */}
        <div className="mt-6 rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex items-start gap-3">
            <FaImage className="mt-1 shrink-0 text-green-700" />

            <div>
              <h3 className="font-bold text-green-900">
                Images in Questions
              </h3>

              <p className="mt-1 text-sm leading-6 text-green-800">
                Images may be used where a question requires a
                diagram, photograph, chart, illustration or other
                visual content.
              </p>

              <p className="mt-2 text-sm leading-6 text-green-800">
                Keep each image directly with the question it
                belongs to. Do not place unrelated images elsewhere
                in the document.
              </p>

              <p className="mt-2 text-sm leading-6 text-green-800">
                Each image must not exceed
                <strong> 500 KB</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* OPTION IMAGES */}
        <div className="mt-6 rounded-xl border border-orange-100 bg-orange-50 p-4">
          <div className="flex items-start gap-3">
            <FaImage className="mt-1 shrink-0 text-orange-700" />

            <div>
              <h3 className="font-bold text-orange-900">
                Images in Multiple Choice Options
              </h3>

              <p className="mt-1 text-sm leading-6 text-orange-800">
                A Multiple Choice option may contain text, an
                image, or both.
              </p>

              <p className="mt-2 text-sm leading-6 text-orange-800">
                Keep an option image directly with the option it
                belongs to. For example, an image belonging to
                option B must remain with option B.
              </p>

              <p className="mt-2 text-sm leading-6 text-orange-800">
                Each option image must not exceed
                <strong> 500 KB</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* IMPORTANT REQUIREMENTS */}
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="font-bold text-amber-900">
            Important Requirements
          </h3>

          <ul className="mt-3 space-y-2 text-sm leading-6 text-amber-800">
            <li>
              • The file must be a Microsoft Word{" "}
              <strong>.docx</strong> file.
            </li>

            <li>
              • Maximum Word file size is{" "}
              <strong>500 KB</strong>.
            </li>

            <li>
              • Use the field names exactly as shown.
            </li>

            <li>
              • General information should be provided once
              at the beginning of the document.
            </li>

            <li>
              • All questions in one document should belong to
              the same Subject, Session and Classes.
            </li>

            <li>
              • Each question should begin with
              <strong> QUESTION 1</strong>,
              <strong> QUESTION 2</strong>, etc.
            </li>

            <li>
            • The Subject must already exist in the{" "}
            {category === "COMMON_ENTRANCE"
              ? "Common Entrance subjects."
              : "School Students subjects."}
          </li>

          <li>
            • The Classes must already exist under{" "}
            {category === "COMMON_ENTRANCE"
              ? "Common Entrance."
              : "School Students."}
          </li>

            <li>
              • Multiple Choice questions require options
              A, B, C and D.
            </li>

            <li>
              • True / False questions require either
              <strong> True</strong> or <strong>False</strong>.
            </li>

            <li>
              • Fill in the Gap questions require at least
              one accepted answer.
            </li>

            <li>
              • An answer must be provided for every question.
            </li>

            <li>
              • Questions are validated before final import.
            </li>

            <li>
              • Images must not exceed the supported
              <strong> 500 KB</strong> image limit.
            </li>
          </ul>
        </div>

        {/* MANUAL GUIDE */}
        <div className="mt-6 rounded-xl border border-red-100 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <FaEdit className="mt-1 shrink-0 text-[#a90000]" />

            <div>
              <h3 className="font-bold text-gray-800">
                Prefer to enter questions manually?
              </h3>

              <p className="mt-1 text-sm leading-6 text-gray-600">
                Select the session, subject and all applicable
                classes. Add or select the relevant topics, then
                click Add Question to create each question.
                Choose the question type, difficulty and marks,
                then enter the question content and provide the
                required answer. You can also add explanations,
                equations and images where necessary.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
)}

      {/* DELETE MODAL */}
      {deleteQuestion && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
              <FaTrash />
            </div>

            <h3 className="mt-4 text-lg font-bold text-gray-800">
              Delete Question?
            </h3>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              This question will be permanently removed
              from the question bank. This action cannot
              be undone.
            </p>

            <div className="mt-4 rounded-xl bg-gray-50 p-3">
              <p className="line-clamp-3 text-sm font-medium text-gray-700">
                {stripHtml(deleteQuestion.content)}
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteQuestion(null)}
                className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={deleteSelectedQuestion}
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting
                  ? "Deleting..."
                  : "Delete Question"}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ACTIVATE DRAFT QUESTIONS MODAL */}
{showActivateModal && (
  <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">

      {/* ICON */}
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-xl text-green-600">
        <FaCheck />
      </div>

      {/* TITLE */}
      <h3 className="mt-4 text-xl font-bold text-gray-800">
        Activate Draft Questions?
      </h3>

      {/* MESSAGE */}
      <p className="mt-2 text-sm leading-6 text-gray-500">
        You are about to activate{" "}
        <strong className="text-gray-800">
          {draftQuestionsCount}
        </strong>{" "}
        draft question
        {draftQuestionsCount !== 1 ? "s" : ""}.
      </p>

      <p className="mt-3 text-sm leading-6 text-gray-500">
        These questions will become{" "}
        <strong className="text-green-700">
          Active
        </strong>{" "}
        and will be available for use when creating
        examinations.
      </p>

      {/* SCOPE INFORMATION */}
      <div className="mt-4 rounded-xl border border-green-100 bg-green-50 p-4">
        <div className="flex items-start gap-3">
          <FaInfoCircle className="mt-1 shrink-0 text-green-700" />

          <div>
            <p className="text-sm font-semibold text-green-800">
              What will be activated?
            </p>

            <p className="mt-1 text-xs leading-5 text-green-700">
              Only the draft questions matching your
              current Question Bank category and filters
              will be activated.
            </p>
          </div>
        </div>
      </div>

      {/* WARNING */}
      <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-4">
        <p className="text-xs leading-5 text-amber-700">
          Please make sure the questions have been
          reviewed and are ready for use before
          activating them.
        </p>
      </div>

      {/* ACTIONS */}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={activating}
          onClick={() =>
            setShowActivateModal(false)
          }
          className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          disabled={activating}
          onClick={activateDraftQuestions}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FaCheck />

          {activating
            ? "Activating..."
            : "Activate Questions"}
        </button>
      </div>
    </div>
  </div>
)}
    </>
  );
}

export default function QuestionBankContent ({
  category = "SCHOOL_STUDENTS",
}) {
  return (
    <TeacherLayout>
      <QuestionBankContents category={category} />
    </TeacherLayout>
  );
}