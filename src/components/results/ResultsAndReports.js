
"use client";

import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  FaSearch,
  FaFilter,
  FaSyncAlt,
  FaFileAlt,
  FaChartBar,
  FaEye,
  FaPrint,
  FaTimes,
  FaChevronDown,
  FaChevronUp,
  FaUserGraduate,
  FaBookOpen,
  FaClipboardList,
  FaCalendarAlt,
  FaGraduationCap,
  FaExclamationCircle,
  FaCheckCircle,
} from "react-icons/fa";

import DOMPurify from "isomorphic-dompurify";

import { useToast } from "@/context/ToastContext";

function RichText({ content, className = "" }) {
  if (content === null || content === undefined || content === "") {
    return null;
  }

  const sanitizedHTML = DOMPurify.sanitize(String(content));

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedHTML }}
    />
  );
}

export default function ResultsAndReports({
  role = "admin",
  category = "SCHOOL_STUDENTS",
  apiBase = "/api/admin/results",
}) {
  const { showToast } = useToast();

  const isSchoolStudents = category === "SCHOOL_STUDENTS";

  const [filters, setFilters] = useState({
    sessions: [],
    terms: [],
    classes: [],
    subjects: [],
  });

  
  const [selectedSession, setSelectedSession] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [search, setSearch] = useState("");

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [classStatistics, setClassStatistics] = useState([]);
  const [filtersLoading, setFiltersLoading] = useState(false);
  const [error, setError] = useState("");

 const [selectedResult, setSelectedResult] = useState(null);
const [selectedAttempt, setSelectedAttempt] = useState(null);
const [selectedStatement, setSelectedStatement] = useState(null);
const [selectedStudentStatement, setSelectedStudentStatement] = useState(null);
  const statementRef = useRef(null);
  const commonEntranceStatementRef = useRef(null);

  const [activeView, setActiveView] = useState("results");

  const tokenKey =
    role === "teacher" ? "teacherToken" : "adminToken";

  const request = useCallback(
    async (url, signal) => {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem(tokenKey)
          : null;

      if (!token) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to complete request."
        );
      }

      return data;
    },
    [tokenKey]
  );

  const availableSessions = useMemo(
    () => filters.sessions || [],
    [filters.sessions]
  );


const downloadStatementPDF = async () => {
  const element = statementRef.current;

  if (!element || !selectedStatement) {
    showToast("Statement is not ready for download.", "error");
    return;
  }

  const originalStyles = {
    overflow: element.style.overflow,
    height: element.style.height,
    maxHeight: element.style.maxHeight,
    flex: element.style.flex,
    minHeight: element.style.minHeight,
  };

  const originalScrollTop = element.scrollTop;

  try {
    showToast("Preparing your statement PDF...", "info");

    const html2pdf = (await import("html2pdf.js")).default;

    const studentName = selectedStatement.student.fullName
      .replace(/[^a-z0-9]/gi, "_");

    // Temporarily expand the statement to capture all its content.
    element.style.overflow = "visible";
    element.style.height = "auto";
    element.style.maxHeight = "none";
    element.style.flex = "none";
    element.style.minHeight = "0";
    element.scrollTop = 0;

    element.setAttribute("data-pdf-capture", "true");

    const options = {
      margin: [10, 10, 10, 10],
      filename: `St_Peter_Statement_${studentName}.pdf`,

      image: {
        type: "jpeg",
        quality: 0.98,
      },

      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",

      onclone: (clonedDocument) => {
  console.log("PDF STEP 3: Sanitizing cloned stylesheets");

  const clonedElement = clonedDocument.querySelector(
    '[data-pdf-capture="true"]'
  );

  if (!clonedElement) return;

  clonedElement.style.overflow = "visible";
  clonedElement.style.height = "auto";
  clonedElement.style.maxHeight = "none";
  clonedElement.style.flex = "none";

  const sanitizeRules = (rules) => {
    for (const rule of rules) {
      // Process nested CSS rules such as media queries.
      if (rule.cssRules) {
        sanitizeRules(rule.cssRules);
      }

      if (!rule.style) continue;

      const style = rule.style;

      for (let i = style.length - 1; i >= 0; i--) {
        const property = style[i];
        const value = style.getPropertyValue(property);

        if (/\b(lab|lch|oklab|oklch|color)\(/i.test(value)) {
          let fallback = "#555555";

          if (property.includes("background-image")) {
            fallback = "none";
          } else if (property.includes("background")) {
            fallback = "#ffffff";
          } else if (property.includes("border")) {
            fallback = "#d1d5db";
          }

          style.setProperty(property, fallback, "important");
        }
      }
    }
  };

  Array.from(clonedDocument.styleSheets).forEach((sheet) => {
    try {
      sanitizeRules(sheet.cssRules);
    } catch (error) {
      console.warn("Could not sanitize stylesheet:", error);
    }
  });

  console.log("PDF STEP 4: Stylesheet sanitization completed");
},
    },

      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      },

      pagebreak: {
        mode: ["css", "legacy"],
      },
    };

    console.log("PDF STEP 1: Starting PDF generation");

await html2pdf()
  .set(options)
  .from(element)
  .save();

console.log("PDF STEP 2: PDF generation completed");

    showToast("Statement downloaded successfully.", "success");
  } catch (error) {
    console.error("Statement PDF error:", error);
    showToast("Unable to download statement PDF.", "error");
  } finally {
    // Restore the original modal layout.
    element.style.overflow = originalStyles.overflow;
    element.style.height = originalStyles.height;
    element.style.maxHeight = originalStyles.maxHeight;
    element.style.flex = originalStyles.flex;
    element.style.minHeight = originalStyles.minHeight;

    element.scrollTop = originalScrollTop;
    element.removeAttribute("data-pdf-capture");
  }
};



const downloadCommonEntrancePDF = async () => {
  const element = commonEntranceStatementRef.current;

  console.log("PDF SELECTED ATTEMPT:", selectedAttempt);

console.log(
  "PDF REPORT IMAGE SOURCES:",
  Array.from(element?.querySelectorAll("img") || []).map((img) => ({
    src: img.getAttribute("src"),
    alt: img.getAttribute("alt"),
  }))
);

  if (!element || !selectedResult || !selectedAttempt) {
    showToast("Common Entrance report is not ready.", "error");
    return;
  }

  const originalStyles = {
    overflow: element.style.overflow,
    height: element.style.height,
    maxHeight: element.style.maxHeight,
  };

  const originalScrollTop = element.scrollTop;

  try {
    showToast("Preparing Common Entrance PDF...", "info");

    const html2pdf = (await import("html2pdf.js")).default;

    const studentName = (
      selectedResult.student?.fullName || "Student"
    ).replace(/[^a-z0-9]/gi, "_");

    element.style.overflow = "visible";
    element.style.height = "auto";
    element.style.maxHeight = "none";
    element.scrollTop = 0;

    element.setAttribute("data-pdf-capture", "true");

    const options = {
      margin: [8, 8, 8, 8],
      filename: `St_Peter_Common_Entrance_${studentName}.pdf`,

      image: {
        type: "jpeg",
        quality: 0.98,
      },

      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",

        onclone: (clonedDocument) => {
          const clonedElement = clonedDocument.querySelector(
            '[data-pdf-capture="true"]'
          );

          if (!clonedElement) return;

          clonedElement.style.overflow = "visible";
          clonedElement.style.height = "auto";
          clonedElement.style.maxHeight = "none";

          const sanitizeRules = (rules) => {
            for (const rule of rules) {
              if (rule.cssRules) {
                sanitizeRules(rule.cssRules);
              }

              if (!rule.style) continue;

              const style = rule.style;

              for (let i = style.length - 1; i >= 0; i--) {
                const property = style[i];
                const value = style.getPropertyValue(property);

                if (/\b(lab|lch|oklab|oklch|color)\(/i.test(value)) {
                  let fallback = "#555555";

                  if (property.includes("background-image")) {
                    fallback = "none";
                  } else if (property.includes("background")) {
                    fallback = "#ffffff";
                  } else if (property.includes("border")) {
                    fallback = "#d1d5db";
                  }

                  style.setProperty(property, fallback, "important");
                }
              }
            }
          };

          Array.from(clonedDocument.styleSheets).forEach((sheet) => {
            try {
              sanitizeRules(sheet.cssRules);
            } catch (error) {
              console.warn("Could not sanitize stylesheet:", error);
            }
          });
        },
      },

      jsPDF: {
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      },

      pagebreak: {
        mode: ["css", "legacy"],
      },
    };

    await html2pdf()
      .set(options)
      .from(element)
      .save();

    showToast("Common Entrance PDF downloaded successfully.", "success");
  } catch (error) {
    console.error("Common Entrance PDF error:", error);
    showToast("Unable to download Common Entrance PDF.", "error");
  } finally {
    element.style.overflow = originalStyles.overflow;
    element.style.height = originalStyles.height;
    element.style.maxHeight = originalStyles.maxHeight;

    element.scrollTop = originalScrollTop;
    element.removeAttribute("data-pdf-capture");
  }
};


    // Prepare grouped School Students statements of results.
 // Prepare grouped School Students statements of results.
const studentStatements = useMemo(() => {
  if (!isSchoolStudents) return [];

  const studentMap = new Map();

  results.forEach((result) => {
    const student = result.student;
    const examination = result.examination;
    const subject = examination?.subject;

    if (!student?._id || !examination?._id || !subject?._id) {
      return;
    }

    const studentId = String(student._id);
    const subjectId = String(subject._id);
    const examinationId = String(examination._id);

    // The API supplies the attempt history for each examination.
    // Use the latest attempt, not an older attempt.
    const attempts = result.attemptHistory?.length
      ? result.attemptHistory
      : [result];

    const latestAttempt = [...attempts].sort((a, b) => {
      const dateA = new Date(a.submittedAt || 0).getTime();
      const dateB = new Date(b.submittedAt || 0).getTime();

      if (dateA !== dateB) return dateB - dateA;

      return Number(b.attemptNumber || 0) -
        Number(a.attemptNumber || 0);
    })[0];

    if (!studentMap.has(studentId)) {
      studentMap.set(studentId, {
        student: {
          _id: student._id,
          studentId: student.studentId,
          fullName: student.fullName,
          currentClass: student.currentClass,
        },
        session: selectedSession,
        term: selectedTerm,
        subjects: new Map(),
      });
    }

    const studentStatement = studentMap.get(studentId);

    if (!studentStatement.subjects.has(subjectId)) {
      studentStatement.subjects.set(subjectId, {
        subject: {
          _id: subject._id,
          name: subject.name,
          code: subject.code,
        },
        assessments: new Map(),
        totalScore: 0,
        totalPossibleMarks: 0,
        percentage: 0,
      });
    }

    const subjectStatement = studentStatement.subjects.get(subjectId);

    const score = Number(latestAttempt.score) || 0;
    const totalPossibleMarks =
      Number(latestAttempt.totalPossibleMarks) || 0;

    // Keep separate examinations/assessments, but never count
    // the same examination more than once.
    const existingAssessment =
      subjectStatement.assessments.get(examinationId);

    if (
      existingAssessment &&
      new Date(existingAssessment.submittedAt || 0).getTime() >=
        new Date(latestAttempt.submittedAt || 0).getTime()
    ) {
      return;
    }

    subjectStatement.assessments.set(examinationId, {
  examinationId,
  title: examination.title,
  assessmentType: examination.assessmentType,
  assessmentNumber: examination.assessmentNumber,
  score,
  totalPossibleMarks,
  percentage: Number(latestAttempt.percentage) || 0,
  submittedAt: latestAttempt.submittedAt,

  // Preserve the original result and latest attempt for question review.
  result,
  latestAttempt,
});
  });

  return Array.from(studentMap.values()).map((studentStatement) => {
    const subjects = Array.from(
      studentStatement.subjects.values()
    ).map((subjectStatement) => {
      const assessments = Array.from(
        subjectStatement.assessments.values()
      );

      const totalScore = assessments.reduce(
        (total, assessment) => total + assessment.score,
        0
      );

      const totalPossibleMarks = assessments.reduce(
        (total, assessment) =>
          total + assessment.totalPossibleMarks,
        0
      );

      return {
        subject: subjectStatement.subject,
        assessments,
        totalScore,
        totalPossibleMarks,
        percentage:
          totalPossibleMarks > 0
            ? (totalScore / totalPossibleMarks) * 100
            : 0,
      };
    });

    const totalScore = subjects.reduce(
      (total, subject) => total + subject.totalScore,
      0
    );

    const totalPossibleMarks = subjects.reduce(
      (total, subject) => total + subject.totalPossibleMarks,
      0
    );

    return {
      student: studentStatement.student,
      session: studentStatement.session,
      term: studentStatement.term,
      subjects,
      totalScore,
      totalPossibleMarks,
      percentage:
        totalPossibleMarks > 0
          ? (totalScore / totalPossibleMarks) * 100
          : 0,
    };
  });
}, [results, isSchoolStudents, selectedSession, selectedTerm]);


// Build dynamic assessment columns for the selected student's statement.
const statementAssessmentColumns = useMemo(() => {
  if (!selectedStatement) return [];

  const assessments = selectedStatement.subjects.flatMap((subject) =>
    subject.assessments
  );

  const types = [
    { type: "TEST", label: "Test" },
    { type: "QUIZ", label: "Quiz" },
    { type: "MOCK_EXAMINATION", label: "Mock" },
    { type: "NORMAL_EXAMINATION", label: "Examination" },
  ];

  return types.flatMap(({ type, label }) => {
    const matchingAssessments = assessments.filter(
      (assessment) => assessment.assessmentType === type
    );

    if (matchingAssessments.length === 0) return [];

    const numbers = [
      ...new Set(
        matchingAssessments.map((assessment) =>
          Number(assessment.assessmentNumber) || 1
        )
      ),
    ].sort((a, b) => a - b);

    return numbers.map((number) => ({
      id: `${type}-${number}`,
      type,
      number,
      label: `${label} ${number}`,
    }));
  });
}, [selectedStatement]);


const getResultGrade = (percentage) => {
  if (percentage >= 70) return "A";
  if (percentage >= 60) return "B";
  if (percentage >= 50) return "C";
  if (percentage >= 45) return "D";
  if (percentage >= 40) return "E";
  return "F";
};

  // Load filter options.
  useEffect(() => {
    const controller = new AbortController();

    const fetchFilters = async () => {
      setFiltersLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          category,
          mode: "filters",
        });

        if (selectedSession) {
          params.set("session", selectedSession);
        }

        const data = await request(
          `${apiBase}?${params.toString()}`,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const nextFilters = data.filters || {
          sessions: [],
          terms: [],
          classes: [],
          subjects: [],
        };

        setFilters(nextFilters);

        if (!selectedSession && nextFilters.sessions.length) {
          setSelectedSession(nextFilters.sessions[0]);
        }

        if (isSchoolStudents) {
          setSelectedTerm((current) =>
            nextFilters.terms.includes(current)
              ? current
              : nextFilters.terms[0] || ""
          );
        } else {
          setSelectedTerm("");
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setFiltersLoading(false);
        }
      }
    };

    fetchFilters();

    return () => controller.abort();
  }, [
    apiBase,
    category,
    isSchoolStudents,
    request,
    selectedSession,
  ]);

  // Load examination results whenever filters change.
  useEffect(() => {
    const controller = new AbortController();

    const fetchResults = async () => {
      if (!selectedSession || (isSchoolStudents && !selectedTerm)) {
        setResults([]);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          category,
          session: selectedSession,
        });

        if (isSchoolStudents) {
          params.set("term", selectedTerm);
        }

        if (selectedClass) {
          params.set("classId", selectedClass);
        }

        if (selectedSubject) {
          params.set("subjectId", selectedSubject);
        }

        if (search.trim()) {
          params.set("search", search.trim());
        }

        const data = await request(
          `${apiBase}?${params.toString()}`,
          controller.signal
        );

        if (controller.signal.aborted) return;

        setResults(data.results || []);
        setClassStatistics(data.classStatistics || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setResults([]);
        setClassStatistics([]);
        setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchResults();

    return () => controller.abort();
  }, [
    apiBase,
    category,
    isSchoolStudents,
    request,
    selectedSession,
    selectedTerm,
    selectedClass,
    selectedSubject,
    search,
  ]);

  const formatAnswer = (value) => {
  if (value === undefined || value === null || value === "") {
    return "Not answered";
  }

  if (Array.isArray(value)) {
    return value.map((item) => formatAnswer(item)).join(", ");
  }

  if (typeof value === "object") {
    return (
      value.optionText ||
      value.text ||
      value.label ||
      value.value ||
      JSON.stringify(value)
    );
  }

  return String(value);
};
console.log(
  "QUESTION IMAGE DATA:",
  selectedAttempt?.reviewSnapshot?.map((q) => ({
    images: q.images,
    options: q.options,
  }))
);

    
  return (
    <div className="space-y-6">
      {/* Results Filters */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-red-50 p-3 text-[#a90000]">
            <FaFilter />
          </div>
          <div>
            <h2 className="font-bold text-gray-800">Results Filters</h2>
            <p className="text-sm text-gray-500">
              Filter examination results by session, class and subject.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Examination Session
            </label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#a90000]"
            >
              <option value="">Select session</option>
              {availableSessions.map((session) => (
                <option key={session} value={session}>{session}</option>
              ))}
            </select>
          </div>

          {isSchoolStudents && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Examination Term
              </label>
              <select
                value={selectedTerm}
                onChange={(e) => setSelectedTerm(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#a90000]"
              >
                <option value="">Select term</option>
                {filters.terms.map((term) => (
                  <option key={term} value={term}>
                    {term.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Class
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#a90000]"
            >
              <option value="">All classes</option>
              {filters.classes.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Subject
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#a90000]"
            >
              <option value="">All subjects</option>
              {filters.subjects.map((subject) => (
                <option key={subject._id} value={subject._id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Search Student
            </label>
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Student name or ID"
                className="w-full rounded-lg border border-gray-300 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#a90000]"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-gray-500">
            {filtersLoading ? "Loading filter options..." : "Filters update results automatically."}
          </p>

          <button
            type="button"
            onClick={() => {
              setSelectedClass("");
              setSelectedSubject("");
              setSearch("");
              setSelectedTerm(isSchoolStudents ? filters.terms[0] || "" : "");
              showToast?.("Filters cleared", "success");
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gray-800">Examination Results</h2>
            <p className="mt-1 text-sm text-gray-500">
              View submitted examination results and student performance.
            </p>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-[#a90000]">
            {isSchoolStudents
                ? `${studentStatements.length} Students`
                : `${results.length} Records`}
            </span>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <FaSyncAlt className="mx-auto animate-spin text-2xl text-[#a90000]" />
            <p className="mt-3 text-sm text-gray-500">Loading examination results...</p>
          </div>
        ) : error ? (
          <div className="px-5 py-10 text-center text-red-600">
            <FaExclamationCircle className="mx-auto text-3xl" />
            <p className="mt-3 text-sm">{error}</p>
          </div>
        ) : results.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <FaClipboardList className="mx-auto text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-700">No examination results found</h3>
            <p className="mt-1 text-sm text-gray-500">
              Try changing your filters or search criteria.
            </p>
          </div>
               ) : isSchoolStudents ? (
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {studentStatements.map((statement) => (
              <div
                key={statement.student._id}
                className="rounded-xl border border-gray-200 bg-white p-5 transition hover:border-red-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl text-[#680000]">
                    <FaUserGraduate />
                  </div>

                  <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                    {statement.percentage.toFixed(1)}%
                  </span>
                </div>

                <h3 className="mt-4 text-lg font-bold text-gray-800">
                  {statement.student.fullName}
                </h3>

                <div className="mt-2 space-y-1 text-sm text-gray-500">
                  <p>
                    <span className="font-semibold text-gray-700">Student ID:</span>{" "}
                    {statement.student.studentId || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-700">Class:</span>{" "}
                    {statement.student.currentClass?.name || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-700">Session:</span>{" "}
                    {statement.session || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-700">Term:</span>{" "}
                    {statement.term?.replaceAll("_", " ") || "—"}
                  </p>
                </div>

                <div className="mt-4 border-t border-gray-100 pt-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase text-gray-500">
                      Subjects Taken
                    </p>
                    <span className="text-xs font-semibold text-gray-500">
                      {statement.subjects.length} Subjects
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {statement.subjects.map((subject) => (
                      <span
                        key={subject.subject._id}
                        className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700"
                      >
                        {subject.subject.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                  <div>
                    <p className="text-xs text-gray-500">Overall Average</p>
                    <p className="text-xl font-extrabold text-[#680000]">
                      {statement.percentage.toFixed(1)}%
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedStudentStatement(statement)}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a90000]"
                  >
                    <FaEye />
                    View Full Results
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                <tr>
                  <th className="px-5 py-4">Student</th>
                  <th className="px-5 py-4">Examination</th>
                  <th className="px-5 py-4">Subject</th>
                  <th className="px-5 py-4">Assessment</th>
                  <th className="px-5 py-4">Score</th>
                  <th className="px-5 py-4">Percentage</th>
                  <th className="px-5 py-4">Submitted</th>
                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((result) => {
                  const student = result.student;
                  const examination = result.examination;
                  const subjectName = examination?.subject?.name ||
                    examination?.subjectSections?.map((section) => section.subject?.name).filter(Boolean).join(", ") ||
                    "Multiple Subjects";
                  const latestAttempt = result.attemptHistory?.[0] || result;

                  return (
                    <tr key={`${examination?._id}-${student?._id}`} className="transition hover:bg-red-50/30">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-800">{student?.fullName || "Unknown Student"}</p>
                        <p className="mt-1 text-xs text-gray-500">{student?.studentId || "No Student ID"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-700">{examination?.title || "Untitled Examination"}</p>
                        <p className="mt-1 text-xs text-gray-500">{examination?.examinationSession || ""}</p>
                      </td>
                      <td className="px-5 py-4 text-gray-600">{subjectName}</td>
                      <td className="px-5 py-4">
                        {examination?.assessmentType
                          ? examination.assessmentType.replaceAll("_", " ")
                          : category === "COMMON_ENTRANCE" ? "COMMON ENTRANCE" : "EXAMINATION"}
                        {examination?.assessmentNumber ? ` ${examination.assessmentNumber}` : ""}
                      </td>
                      <td className="px-5 py-4 font-semibold text-gray-700">
                        {latestAttempt.score ?? 0}
                        <span className="text-gray-400"> / {latestAttempt.totalPossibleMarks ?? 0}</span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                          {Number(latestAttempt.percentage || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-5 py-4 text-gray-500">
                        {latestAttempt.submittedAt ? new Date(latestAttempt.submittedAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedResult(result);
                            setSelectedAttempt(latestAttempt);
                          }}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a90000]"
                        >
                          <FaEye /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>


{/* Student Full Results Modal */}
{selectedStudentStatement && !selectedResult && isSchoolStudents && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6">
    <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

      {/* Modal Header */}
      <div className="flex items-center justify-between gap-3 bg-[#680000] p-5 text-white">
        <div>
          <h2 className="text-lg font-bold sm:text-xl">
            Student Full Results
          </h2>
          <p className="mt-1 text-sm text-white/80">
            Academic performance and subject assessments
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedStudentStatement(null)}
          className="rounded-lg p-2 transition hover:bg-white/20"
          title="Close results"
        >
          <FaTimes className="text-xl" />
        </button>
      </div>

      {/* Scrollable Modal Content */}
      <div className="overflow-y-auto p-5">

        {/* Student Information */}
        <div className="grid gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Student Name
            </p>
            <p className="mt-1 font-bold text-gray-800">
              {selectedStudentStatement.student.fullName}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Admission Number
            </p>
            <p className="mt-1 font-semibold text-gray-700">
              {selectedStudentStatement.student.studentId || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Class
            </p>
            <p className="mt-1 font-semibold text-gray-700">
              {selectedStudentStatement.student.currentClass?.name || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Academic Session
            </p>
            <p className="mt-1 font-semibold text-gray-700">
              {selectedStudentStatement.session || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Examination Term
            </p>
            <p className="mt-1 font-semibold text-gray-700">
              {selectedStudentStatement.term?.replaceAll("_", " ") || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Subjects Recorded
            </p>
            <p className="mt-1 font-semibold text-gray-700">
              {selectedStudentStatement.subjects.length}
            </p>
          </div>
        </div>

        {/* Overall Performance */}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-red-50 p-4">
            <p className="text-sm text-gray-500">Overall Score</p>
            <p className="mt-2 text-xl font-extrabold text-[#680000]">
              {selectedStudentStatement.totalScore} / {selectedStudentStatement.totalPossibleMarks}
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <p className="text-sm text-gray-500">Overall Average</p>
            <p className="mt-2 text-2xl font-extrabold text-gray-800">
              {selectedStudentStatement.percentage.toFixed(1)}%
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <p className="text-sm text-gray-500">Subjects Taken</p>
            <p className="mt-2 text-2xl font-extrabold text-gray-800">
              {selectedStudentStatement.subjects.length}
            </p>
          </div>
        </div>

        {/* Subject Results */}
        <div className="mt-7">
          <h3 className="text-lg font-bold text-gray-800">
            Subject Performance
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Select an assessment to inspect the student&apos;s answers and question review.
          </p>

          <div className="mt-4 space-y-4">
            {selectedStudentStatement.subjects.map((subject) => (
              <div
                key={subject.subject._id}
                className="rounded-xl border border-gray-200 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-bold text-gray-800">
                      {subject.subject.name}
                    </h4>
                    <p className="mt-1 text-xs text-gray-500">
                      {subject.assessments.length} Assessment(s)
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-gray-500">Subject Average</p>
                    <p className="text-lg font-extrabold text-[#680000]">
                      {subject.percentage.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {subject.assessments.map((assessment) => (
                    <button
                      key={assessment.examinationId}
                      type="button"
                      onClick={() => {
                        setSelectedResult(assessment.result);
                        setSelectedAttempt(assessment.latestAttempt);
                      }}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 text-left transition hover:border-[#a90000] hover:bg-red-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-800">
                          {assessment.assessmentType?.replaceAll("_", " ") || "EXAMINATION"}
                          {assessment.assessmentNumber
                            ? ` ${assessment.assessmentNumber}`
                            : ""}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {assessment.title}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-800">
                            {assessment.score} / {assessment.totalPossibleMarks}
                          </p>
                          <p className="text-xs font-semibold text-[#a90000]">
                            {assessment.percentage.toFixed(1)}%
                          </p>
                        </div>
                        <FaEye className="text-[#680000]" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Statement Button */}
        <div className="mt-6 flex justify-end border-t border-gray-200 pt-5">
          <button
            type="button"
            onClick={() => setSelectedStatement(selectedStudentStatement)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
          >
            <FaFileAlt />
            View Statement of Results
          </button>
        </div>
      </div>
    </div>
  </div>
)}

      {/* Student Result Details */}
      {selectedResult && selectedAttempt && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#680000] px-5 py-4 text-white">
  <div>
    <h2 className="text-lg font-bold">Student Result Details</h2>
    <p className="text-sm text-red-100">
      {selectedResult.student?.fullName} — {selectedResult.examination?.title}
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-2">
    {!isSchoolStudents && (
      <button
        type="button"
        onClick={downloadCommonEntrancePDF}
        className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#680000] transition hover:bg-red-50"
      >
        <FaFileAlt />
        Download PDF
      </button>
    )}

    {selectedStudentStatement && isSchoolStudents && (
      <button
        type="button"
        onClick={() => {
          setSelectedResult(null);
          setSelectedAttempt(null);
        }}
        className="rounded-lg border border-white/40 px-3 py-2 text-sm font-semibold transition hover:bg-white/10"
      >
        Back to Subjects
      </button>
    )}

    <button
      type="button"
      onClick={() => {
        setSelectedResult(null);
        setSelectedAttempt(null);
        setSelectedStudentStatement(null);
      }}
      className="rounded-lg border border-white/40 px-3 py-2 text-sm font-semibold transition hover:bg-white/10"
    >
      Close
    </button>
  </div>
</div>
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-sm font-medium text-gray-500">Score</p>
              <p className="mt-2 text-2xl font-bold text-[#680000]">
                {selectedAttempt.score ?? 0}
                <span className="text-base font-medium text-gray-400"> / {selectedAttempt.totalPossibleMarks ?? 0}</span>
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-sm font-medium text-gray-500">Percentage</p>
              <p className="mt-2 text-2xl font-bold text-gray-800">
                {Number(selectedAttempt.percentage || 0).toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-sm font-medium text-gray-500">Attempt Number</p>
              <p className="mt-2 text-2xl font-bold text-gray-800">{selectedAttempt.attemptNumber || 1}</p>
            </div>
          </div>

          <div className="mx-5 mb-5 rounded-lg border border-gray-100 p-4">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">Submitted Date</p>
                <p className="mt-1 text-sm font-medium text-gray-700">
                  {selectedAttempt.submittedAt ? new Date(selectedAttempt.submittedAt).toLocaleString() : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">Attempt Status</p>
                <span className="mt-1 inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                  {selectedAttempt.status || "SUBMITTED"}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-gray-100 p-5">
            <h3 className="font-bold text-gray-800">Examination Attempt History</h3>
            <p className="mt-1 text-sm text-gray-500">Select an attempt to view its recorded result.</p>
            <div className="mt-4 space-y-3">
              {(selectedResult.attemptHistory || [selectedResult]).map((attempt) => (
                <button
                  key={attempt._id}
                  type="button"
                  onClick={() => setSelectedAttempt(attempt)}
                  className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-left transition ${
                    selectedAttempt._id === attempt._id
                      ? "border-[#680000] bg-red-50"
                      : "border-gray-200 hover:border-red-300"
                  }`}
                >
                  <div>
                    <p className="font-semibold text-gray-800">Attempt {attempt.attemptNumber || 1}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleString() : "Submission date unavailable"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-800">{attempt.score ?? 0} / {attempt.totalPossibleMarks ?? 0}</p>
                    <p className="text-xs font-semibold text-[#a90000]">{Number(attempt.percentage || 0).toFixed(1)}%</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

        
                    {/* Question-by-Question Review */}
          <div className="border-t border-gray-200 p-5">
            <div className="mb-5">
              <h3 className="text-lg font-bold text-gray-800">
                Question and Answer Review
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                Review the student&apos;s responses against the saved correct answers.
              </p>
            </div>

            {selectedAttempt.reviewSnapshot?.length > 0 ? (
              <div className="space-y-2">
                {selectedAttempt.reviewSnapshot.map((question, index) => {
                  const formatAnswer = (value) => {
                    if (value === undefined || value === null || value === "") {
                      return "Not answered";
                    }

                    if (typeof value === "object") {
                      return (
                        value.text ||
                        value.label ||
                        value.value ||
                        JSON.stringify(value)
                      );
                    }

                    return String(value);
                  };

                  const studentAnswer = formatAnswer(question.studentAnswer);
                  const correctAnswer = formatAnswer(question.correctAnswer);

                  const images = Array.isArray(question.images)
                    ? question.images
                    : question.images
                      ? [question.images]
                      : [];

                  return (
                    <div
                      key={question.questionId || question._id || index}
                      className="overflow-hidden rounded-xl border border-gray-200"
                    >
                      {/* Question Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#680000] text-sm font-bold text-white">
                            {index + 1}
                          </span>

                          <span className="font-semibold text-gray-700">
                            Question {index + 1}
                          </span>
                        </div>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            question.manualReview
                              ? "bg-yellow-100 text-yellow-800"
                              : question.isCorrect
                                ? "bg-green-100 text-green-700"
                                : question.isAnswered
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {question.manualReview
                            ? "Pending Manual Review"
                            : question.isCorrect
                              ? "Correct"
                              : question.isAnswered
                                ? "Incorrect"
                                : "Unanswered"}
                        </span>
                      </div>

                      {/* Question Content */}
                      <div className="space-y-4 p-4">
                       <RichText
                        className="text-sm leading-7 text-gray-800 [&_p]:mb-2 [&_strong]:font-bold [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
                        content={
                            question.content ||
                            question.questionText ||
                            question.text ||
                            "Question content unavailable."
                        }
                        />

                        {/* Question Images */}
                        {images.length > 0 && (
                          <div className="flex flex-wrap gap-3">
                            {images.map((image, imageIndex) => {
                              const imageUrl =
                                typeof image === "string"
                                  ? image
                                  : image?.url || image?.src;

                              return imageUrl ? (
                                <img
                                  key={imageIndex}
                                  src={imageUrl}
                                  alt={`Question ${index + 1} image ${imageIndex + 1}`}
                                  className="max-h-64 max-w-full rounded-lg border border-gray-200 object-contain"
                                />
                              ) : null;
                            })}
                          </div>
                        )}

                        {/* All Answer Options */}
                        <div>
                          <h4 className="mb-3 text-sm font-bold text-gray-700">
                            Answer Options
                          </h4>

                          <div className="space-y-2">
                            {(question.options || []).map((option, optionIndex) => {
                              const optionText = formatAnswer(
                                typeof option === "object"
                                  ? option.text || option.content || option.value || option.label
                                  : option
                              );

                              const isSelected =
                                studentAnswer !== "Not answered" &&
                                studentAnswer.trim().toLowerCase() ===
                                  optionText.trim().toLowerCase();

                              const optionImage =
                                typeof option === "object"
                                  ? option.image?.url ||
                                    option.image?.src ||
                                    (typeof option.image === "string"
                                      ? option.image
                                      : null)
                                  : null;

                              return (
                                <div
                                  key={option._id || optionIndex}
                                  className={`rounded-lg border p-3 ${
                                    isSelected
                                      ? "border-blue-300 bg-blue-50"
                                      : "border-gray-200 bg-white"
                                  }`}
                                >
                                  <div className="flex items-start gap-3">
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-700">
                                      {String.fromCharCode(65 + optionIndex)}
                                    </span>

                                    <div className="min-w-0 flex-1">
                                      <RichText
                                        className="text-sm text-gray-700 [&_p]:mb-1 [&_strong]:font-bold [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
                                        content={option.optionText}
                                        />

                                      {optionImage && (
                                        <img
                                          src={optionImage}
                                          alt={`Option ${String.fromCharCode(65 + optionIndex)}`}
                                          className="mt-2 max-h-48 max-w-full rounded-lg border object-contain"
                                        />
                                      )}

                                      {isSelected && (
                                        <span className="mt-2 inline-block rounded-full bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700">
                                          Student&apos;s Selection
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Student Answer and Correct Answer */}
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                            <p className="text-xs font-bold uppercase text-blue-700">
                              Student&apos;s Answer
                            </p>
                            <p className="mt-2 text-sm font-semibold text-gray-800">
                              {studentAnswer}
                            </p>
                          </div>

                          <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                            <p className="text-xs font-bold uppercase text-green-700">
                              Correct Answer
                            </p>
                            <p className="mt-2 text-sm font-semibold text-gray-800">
                              {correctAnswer}
                            </p>
                          </div>
                        </div>

                        {/* Explanation */}
                        {question.explanation && (
                          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Explanation
                            </p>
                           <RichText
                            className="mt-2 text-sm leading-6 text-gray-700 [&_p]:mb-2 [&_strong]:font-bold [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
                            content={question.explanation}
                            />
                          </div>
                        )}

                        {/* Marks */}
                        <div className="flex flex-wrap justify-between gap-3 border-t border-gray-100 pt-3 text-sm">
                          <p className="text-gray-500">
                            Marks Available:{" "}
                            <strong className="text-gray-800">
                              {question.marksAvailable ?? 0}
                            </strong>
                          </p>

                          <p className="text-gray-500">
                            Marks Awarded:{" "}
                            <strong className="text-[#680000]">
                              {question.marksAwarded ?? 0}
                            </strong>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-lg bg-gray-50 py-10 text-center">
                <FaClipboardList className="mx-auto text-3xl text-gray-300" />
                <p className="mt-3 text-sm text-gray-500">
                  No question review snapshot is available for this attempt.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Common Entrance PDF Report */}
{selectedResult && selectedAttempt && !isSchoolStudents && (
  <div
  ref={commonEntranceStatementRef}
  className="mt-6 box-border bg-white p-5 text-[11px] text-gray-800"
  style={{
    width: "700px",
    maxWidth: "100%",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  }}
>
    {/* School Letterhead */}
    <div className="mb-6 border-b-4 border-[#680000] pb-5 text-center">
      <img
        src="/images/school-logo.jpeg"
        alt="St. Peter Catholic College Logo"
        className="mx-auto mb-3 h-20 w-20 object-contain"
      />

      <h1 className="text-2xl font-extrabold uppercase text-[#680000]">
        St. Peter Catholic College
      </h1>

      <p className="mt-1 text-sm font-semibold">
        For Faith • Knowledge • Service
      </p>

      <p className="mt-1 text-xs text-gray-600">
        Opposite Government College, Apata, Ibadan 200131, Oyo State
      </p>

      <h2 className="mt-5 text-lg font-bold uppercase tracking-wide">
        Common Entrance Examination Report
      </h2>
    </div>

    {/* Student Details */}
    <div className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-gray-300 p-4 text-sm">
      <p>
        <strong>Student Name:</strong>{" "}
        {selectedResult.student?.fullName || "N/A"}
      </p>
      <p>
        <strong>Student ID:</strong>{" "}
        {selectedResult.student?.studentId || "N/A"}
      </p>
      <p>
        <strong>Class:</strong>{" "}
        {selectedResult.student?.class?.name ||
          selectedResult.student?.className ||
          "N/A"}
      </p>
      <p>
        <strong>Academic Session:</strong>{" "}
        {selectedResult.examination?.examinationSession || "N/A"}
      </p>
      <p className="col-span-2">
        <strong>Examination:</strong>{" "}
        {selectedResult.examination?.title || "N/A"}
      </p>
    </div>

    {/* Question Snapshots */}
    <h3 className="mb-4 border-b border-gray-300 pb-2 text-base font-bold text-[#680000]">
      Question and Answer Review
    </h3>

    <div className="space-y-2">
      {(selectedAttempt.reviewSnapshot || []).map((question, index) => (
        <div
          key={question.originalQuestionId || index}
          className="break-inside-avoid rounded-lg border border-gray-300 p-4"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <p className="text-sm font-bold">
              Question {question.questionNumber || index + 1}
            </p>

            <span className="text-xs font-semibold">
              {question.isCorrect ? "Correct" : "Incorrect"} ·{" "}
              {question.marksAwarded ?? 0}/
              {question.marksAvailable ?? 0} marks
            </span>
          </div>

          <div className="mb-3 text-sm">
            <RichText content={question.content} />
          </div>

          {question.images?.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-3">
              {question.images.map((image, imageIndex) => (
                <img
                  key={imageIndex}
                  src={image.url || image}
                  alt={`Question ${index + 1} image`}
                  className="max-h-40 max-w-full object-contain"
                />
              ))}
            </div>
          )}

          {question.options?.length > 0 && (
            <div className="mb-3 space-y-2">
              {question.options.map((option, optionIndex) => (
                <div
                  key={option._id || optionIndex}
                  className="rounded border border-gray-200 px-3 py-2 text-xs"
                >
                  <strong>
                    {String.fromCharCode(65 + optionIndex)}.
                  </strong>{" "}
                  <RichText
                    content={
                      option.optionText ||
                      option.text ||
                      option.content ||
                      option.value ||
                      option.label ||
                      ""
                    }
                  />
                  {option.image && (
                    <img
                      src={option.image.url || option.image}
                      alt={`Option ${optionIndex + 1}`}
                      className="mt-2 max-h-24 object-contain"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-gray-200 pt-3 text-xs">
            <p>
              <strong>Student&apos;s Answer:</strong>{" "}
              {formatAnswer(question.studentAnswer)}
            </p>
            <p>
              <strong>Correct Answer:</strong>{" "}
              {formatAnswer(question.correctAnswer)}
            </p>

            {question.explanation && (
              <div>
                <strong>Explanation:</strong>
                <div className="mt-1">
                  <RichText content={question.explanation} />
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>

    {/* Final Score */}
    <div className="mt-8 border-t-4 border-[#680000] bg-red-50 p-5 text-center">
      <h3 className="text-base font-bold uppercase text-[#680000]">
        Examination Summary
      </h3>

      <p className="mt-3 text-sm">
        Total Score:{" "}
        <strong>
          {selectedAttempt.score ?? 0} /{" "}
          {selectedAttempt.totalPossibleMarks ?? 0}
        </strong>
      </p>

      <p className="mt-1 text-lg font-extrabold text-[#680000]">
        {Number(selectedAttempt.percentage || 0).toFixed(2)}%
      </p>
    </div>
  </div>
)}

            {/* School Student Statement of Results */}
      {selectedStatement && isSchoolStudents && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-6">
         <div className="mx-auto my-3 flex max-h-[calc(100vh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:my-0 sm:max-h-[calc(100vh-3rem)]">
            {/* Statement Header */}
            {/* Statement Header */}
<div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white p-5">
  <div>
    <h2 className="text-xl font-bold text-[#680000]">
      Statement of Results
    </h2>
    <p className="mt-1 text-sm text-gray-500">
      Official academic performance report
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-2">
    <button
      type="button"
      onClick={downloadStatementPDF}
      className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#a90000]"
    >
      <FaFileAlt />
      Download PDF
    </button>

    <button
      type="button"
      onClick={() => setSelectedStatement(null)}
      className="rounded-lg p-2 text-gray-500 transition hover:bg-red-50 hover:text-red-700"
      title="Close statement"
    >
      <FaTimes className="text-xl" />
    </button>
  </div>
</div>

            {/* PDF Statement Content */}
<div
  ref={statementRef}
  className="min-h-0 flex-1 overflow-y-auto bg-white text-gray-800"
>

  {/* School Letterhead */}
  <div className="border-b-4 border-[#680000] px-6 py-7">
    <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:text-left">
      <img
        src="/images/school-logo.jpeg"
        alt="St. Peter Catholic College Logo"
        className="h-20 w-20 object-contain"
        crossOrigin="anonymous"
      />

      <div className="flex-1">
        <h1 className="text-2xl font-extrabold uppercase tracking-wide text-[#680000]">
          St. Peter Catholic College
        </h1>

        <p className="mt-1 text-sm font-semibold text-gray-700">
          For Faith • Knowledge • Service
        </p>

        <p className="mt-1 text-sm text-gray-600">
          Opposite Government College, Apata, Ibadan 200131, Oyo State
        </p>
      </div>
    </div>

    <div className="mt-6 border-t border-gray-200 pt-4 text-center">
      <h3 className="text-lg font-bold uppercase text-gray-800">
        Student Statement of Results
      </h3>

      <p className="mt-1 text-sm text-gray-600">
        {selectedSession} Academic Session
      </p>

      <p className="text-sm font-semibold text-gray-600">
        {selectedTerm.replaceAll("_", " ")}
      </p>
    </div>
  </div>

            {/* Student Details */}
            <div className="grid gap-4 border-b border-gray-200 p-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">
                  Student Name
                </p>
                <p className="mt-1 font-bold text-gray-800">
                  {selectedStatement.student.fullName}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">
                  Admission Number
                </p>
                <p className="mt-1 font-semibold text-gray-700">
                  {selectedStatement.student.studentId}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">
                  Class
                </p>
                <p className="mt-1 font-semibold text-gray-700">
                  {selectedStatement.student.currentClass?.name || "—"}
                </p>
              </div>
            </div>

            {/* Subject Results */}
            <div className="p-5">
              <h3 className="mb-4 font-bold text-gray-800">
                Academic Performance
              </h3>

              
<div className="overflow-x-auto">
  <table className="w-full min-w-max border-collapse text-[10px]">
    <thead>
      <tr className="bg-[#680000] text-white">
        <th className="border border-gray-300 px-2 py-2 text-left">
          Subject
        </th>

        {statementAssessmentColumns.map((column) => (
          <th
            key={column.id}
            className="border border-gray-300 px-2 py-2 text-center"
          >
            {column.label}
          </th>
        ))}

        <th className="border border-gray-300 px-2 py-2 text-center">
          Total
        </th>
        <th className="border border-gray-300 px-2 py-2 text-center">
          %
        </th>
        <th className="border border-gray-300 px-2 py-2 text-center">
          Grade
        </th>
      </tr>
    </thead>

    <tbody>
      {selectedStatement.subjects.map((subject) => (
        <tr key={subject.subject._id}>
          <td className="border border-gray-300 px-2 py-2 font-semibold">
            {subject.subject.name}
          </td>

          {statementAssessmentColumns.map((column) => {
            const assessment = subject.assessments.find(
              (item) =>
                item.assessmentType === column.type &&
                (Number(item.assessmentNumber) || 1) === column.number
            );

            return (
              <td
                key={column.id}
                className="border border-gray-300 px-2 py-2 text-center"
              >
                {assessment ? assessment.score : "—"}
              </td>
            );
          })}

          <td className="border border-gray-300 px-2 py-2 text-center font-semibold">
            {subject.totalScore}/{subject.totalPossibleMarks}
          </td>

          <td className="border border-gray-300 px-2 py-2 text-center">
            {subject.percentage.toFixed(1)}%
          </td>

          <td className="border border-gray-300 px-2 py-2 text-center font-bold">
            {getResultGrade(subject.percentage)}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>


              
{/* Grading Scale */}
<div className="mt-5">
  <h3 className="mb-2 text-xs font-bold uppercase text-gray-800">
    Grading Scale
  </h3>

  <table className="w-full max-w-sm border-collapse text-[10px]">
    <thead>
      <tr className="bg-gray-100">
        <th className="border border-gray-300 px-3 py-2 text-left">
          Grade
        </th>
        <th className="border border-gray-300 px-3 py-2 text-left">
          Percentage Range
        </th>
      </tr>
    </thead>

    <tbody>
      {[
        ["A", "70–100%"],
        ["B", "60–69%"],
        ["C", "50–59%"],
        ["D", "45–49%"],
        ["E", "40–44%"],
        ["F", "0–39%"],
      ].map(([grade, range]) => (
        <tr key={grade}>
          <td className="border border-gray-300 px-3 py-1.5 font-bold">
            {grade}
          </td>
          <td className="border border-gray-300 px-3 py-1.5">
            {range}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>


{/* Examination Question Snapshots */}
<div className="mt-8 border-t border-gray-200 pt-6">
  <h3 className="mb-2 text-lg font-bold text-[#680000]">
    Examination Questions and Answers
  </h3>

  <p className="mb-5 text-sm text-gray-500">
    Detailed record of the questions, answer options, and responses for each assessment.
  </p>

  {selectedStatement.subjects.map((subject) => (
    <div key={subject.subject._id} className="mb-8">
      <h4 className="mb-4 border-l-4 border-[#680000] bg-red-50 px-4 py-3 font-bold text-[#680000]">
        {subject.subject.name}
      </h4>

      {subject.assessments.map((assessment) => {
        const questions = assessment.latestAttempt?.reviewSnapshot || [];

        return (
          <div
            key={assessment.examinationId}
            className="mb-6"
          >
            <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
              <h5 className="font-bold text-gray-800">
                {assessment.title ||
                  `${assessment.assessmentType?.replaceAll("_", " ") || "EXAMINATION"} ${assessment.assessmentNumber || ""}`}
              </h5>

              <p className="mt-1 text-sm text-gray-600">
                Score: {assessment.score} / {assessment.totalPossibleMarks}
                {" • "}
                {assessment.percentage.toFixed(1)}%
              </p>
            </div>

            {questions.length > 0 ? (
              <div className="space-y-2">
                {questions.map((question, index) => {
                  const formatAnswer = (value) => {
                    if (
                      value === undefined ||
                      value === null ||
                      value === ""
                    ) {
                      return "Not answered";
                    }

                    if (Array.isArray(value)) {
                      return value.map((item) =>
                        typeof item === "object"
                          ? item.text || item.label || item.value || JSON.stringify(item)
                          : String(item)
                      ).join(", ");
                    }

                    if (typeof value === "object") {
                      return (
                        value.text ||
                        value.label ||
                        value.value ||
                        JSON.stringify(value)
                      );
                    }

                    return String(value);
                  };

                  const studentAnswer = formatAnswer(question.studentAnswer);
                  const correctAnswer = formatAnswer(question.correctAnswer);

                  const images = Array.isArray(question.images)
                    ? question.images
                    : question.images
                      ? [question.images]
                      : [];

                  return (
                    <div
                      key={question.questionId || question._id || index}
                      className="overflow-hidden rounded-lg border border-gray-200"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-4 py-3">
                        <span className="font-bold text-gray-700">
                          Question {question.questionNumber || index + 1}
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            question.manualReview
                              ? "bg-yellow-100 text-yellow-800"
                              : question.isCorrect
                                ? "bg-green-100 text-green-700"
                                : question.isAnswered
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {question.manualReview
                            ? "Pending Manual Review"
                            : question.isCorrect
                              ? "Correct"
                              : question.isAnswered
                                ? "Incorrect"
                                : "Unanswered"}
                        </span>
                      </div>

                      <div className="space-y-4 p-4">
                        <RichText
                          className="text-sm leading-7 text-gray-800"
                          content={
                            question.content ||
                            question.questionText ||
                            question.text ||
                            "Question content unavailable."
                          }
                        />

                        {images.length > 0 && (
                          <div className="flex flex-wrap gap-3">
                            {images.map((image, imageIndex) => {
                              const imageUrl =
                                typeof image === "string"
                                  ? image
                                  : image?.url || image?.src;

                              return imageUrl ? (
                                <img
                                  key={imageIndex}
                                  src={imageUrl}
                                  alt={`Question ${index + 1} image ${imageIndex + 1}`}
                                  className="max-h-56 max-w-full rounded-lg border border-gray-200 object-contain"
                                />
                              ) : null;
                            })}
                          </div>
                        )}

                        {question.options?.length > 0 && (
                          <div>
                            <p className="mb-2 text-sm font-bold text-gray-700">
                              Answer Options
                            </p>

                            <div className="space-y-2">
                              {question.options.map((option, optionIndex) => {
                                const optionText = formatAnswer(
                                  typeof option === "object"
                                    ? option.optionText ||
                                      option.text ||
                                      option.content ||
                                      option.value ||
                                      option.label
                                    : option
                                );

                                const isSelected =
                                  studentAnswer !== "Not answered" &&
                                  studentAnswer.trim().toLowerCase() ===
                                    optionText.trim().toLowerCase();

                                const isCorrectOption =
                                  correctAnswer !== "Not answered" &&
                                  correctAnswer.trim().toLowerCase() ===
                                    optionText.trim().toLowerCase();

                                const optionImage =
                                  typeof option === "object"
                                    ? option.image?.url ||
                                      option.image?.src ||
                                      (typeof option.image === "string"
                                        ? option.image
                                        : null)
                                    : null;

                                return (
                                  <div
                                    key={option._id || optionIndex}
                                    className={`rounded-lg border p-3 ${
                                      isCorrectOption
                                        ? "border-green-300 bg-green-50"
                                        : isSelected
                                          ? "border-blue-300 bg-blue-50"
                                          : "border-gray-200"
                                    }`}
                                  >
                                    <div className="flex items-start gap-3">
                                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-700">
                                        {String.fromCharCode(65 + optionIndex)}
                                      </span>

                                      <div className="min-w-0 flex-1">
                                        <RichText
                                          className="text-sm text-gray-700"
                                          content={
                                            typeof option === "object"
                                              ? option.optionText ||
                                                option.text ||
                                                option.content ||
                                                option.value ||
                                                option.label ||
                                                ""
                                              : String(option)
                                          }
                                        />

                                        {optionImage && (
                                          <img
                                            src={optionImage}
                                            alt={`Option ${String.fromCharCode(65 + optionIndex)}`}
                                            className="mt-2 max-h-40 max-w-full rounded-lg border object-contain"
                                          />
                                        )}

                                        <div className="mt-2 flex flex-wrap gap-2">
                                          {isSelected && (
                                            <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-bold text-blue-700">
                                              Student&apos;s Selection
                                            </span>
                                          )}

                                          {isCorrectOption && (
                                            <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-bold text-green-700">
                                              Correct Answer
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Student&apos;s Answer
                            </p>
                            <p className="mt-1 break-words text-sm font-semibold text-gray-800">
                              {studentAnswer}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Correct Answer
                            </p>
                            <p className="mt-1 break-words text-sm font-semibold text-green-700">
                              {correctAnswer}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
                          <span>
                            Marks Awarded: {question.marksAwarded ?? 0} / {question.marksAvailable ?? 0}
                          </span>

                          <span>
                            {question.manualReview
                              ? "Awaiting manual marking"
                              : question.isCorrect
                                ? "Answer marked correct"
                                : question.isAnswered
                                  ? "Answer marked incorrect"
                                  : "No answer submitted"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-gray-300 p-4 text-sm text-gray-500">
                No question snapshot is available for this assessment.
              </p>
            )}
          </div>
        );
      })}
    </div>
  ))}
</div>

             
{/* Overall Performance */}
<div className="mt-5">
  <h3 className="mb-2 text-xs font-bold uppercase text-gray-800">
    Overall Performance
  </h3>

  <div className="overflow-x-auto">
    <table className="w-full border-collapse text-[10px]">
      <thead>
        <tr className="bg-[#680000] text-white">
          <th className="border border-gray-300 px-2 py-2">
            Total Marks Obtained
          </th>
          <th className="border border-gray-300 px-2 py-2">
            Maximum Marks
          </th>
          <th className="border border-gray-300 px-2 py-2">
            Overall Percentage
          </th>
          <th className="border border-gray-300 px-2 py-2">
            Overall Grade
          </th>
          <th className="border border-gray-300 px-2 py-2">
            Subjects Recorded
          </th>
        </tr>
      </thead>

      <tbody>
        <tr className="text-center font-bold text-gray-800">
          <td className="border border-gray-300 px-2 py-2">
            {selectedStatement.totalScore}
          </td>
          <td className="border border-gray-300 px-2 py-2">
            {selectedStatement.totalPossibleMarks}
          </td>
          <td className="border border-gray-300 px-2 py-2">
            {selectedStatement.percentage.toFixed(1)}%
          </td>
          <td className="border border-gray-300 px-2 py-2">
            {getResultGrade(selectedStatement.percentage)}
          </td>
          <td className="border border-gray-300 px-2 py-2">
            {selectedStatement.subjects.length}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
</div>

            {/* Statement Footer */}
            <div className="border-t border-gray-200 p-5 text-center text-xs text-gray-500">
              Official student performance statement — St. Peter Catholic College.
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

