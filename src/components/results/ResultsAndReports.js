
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
import UniversalContentRenderer from "@/components/common/UniversalContentRenderer";

import { useToast } from "@/context/ToastContext";

function RichText({ content, className = "" }) {
  if (content === null || content === undefined || content === "") {
    return null;
  }

  return (
    <UniversalContentRenderer
      content={content}
      className={className}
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

    const studentName = (
      selectedStatement.student?.fullName || "Student"
    ).replace(/[^a-z0-9]/gi, "_");

    // Expand the complete statement before capturing it.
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
          console.log("PDF: Preparing cloned statement.");

          const clonedElement = clonedDocument.querySelector(
            '[data-pdf-capture="true"]'
          );

          if (!clonedElement) return;

          clonedElement.style.overflow = "visible";
          clonedElement.style.height = "auto";
          clonedElement.style.maxHeight = "none";
          clonedElement.style.flex = "none";
          clonedElement.style.minHeight = "0";

          // Safe Tailwind colour replacements.
          const colorFallbacks = {
            "--color-gray-50": "#f9fafb",
            "--color-gray-100": "#f3f4f6",
            "--color-gray-200": "#e5e7eb",
            "--color-gray-300": "#d1d5db",
            "--color-gray-400": "#9ca3af",
            "--color-gray-500": "#6b7280",
            "--color-gray-600": "#4b5563",
            "--color-gray-700": "#374151",
            "--color-gray-800": "#1f2937",
            "--color-gray-900": "#111827",

            "--color-red-50": "#fef2f2",
            "--color-red-100": "#fee2e2",
            "--color-red-200": "#fecaca",
            "--color-red-300": "#fca5a5",
            "--color-red-600": "#dc2626",
            "--color-red-700": "#b91c1c",

            "--color-green-50": "#f0fdf4",
            "--color-green-100": "#dcfce7",
            "--color-green-300": "#86efac",
            "--color-green-700": "#15803d",

            "--color-blue-50": "#eff6ff",
            "--color-blue-100": "#dbeafe",
            "--color-blue-800": "#1e40af",

            "--color-yellow-100": "#fef9c3",
            "--color-yellow-800": "#854d0e",

            "--color-white": "#ffffff",
            "--color-black": "#000000",
          };

          const safeColor = (property) => {
            const name = property.toLowerCase();

            if (name.includes("background-image")) {
              return "none";
            }

            if (name.includes("background")) {
              return "#ffffff";
            }

            if (name.includes("border") || name.includes("outline")) {
              return "#d1d5db";
            }

            if (
              name.includes("text-fill") ||
              name === "color" ||
              name.includes("decoration")
            ) {
              return "#555555";
            }

            return "#555555";
          };

          // Replace unsupported colour functions in stylesheet source.
          clonedDocument.querySelectorAll("style").forEach((styleElement) => {
            let cssText = styleElement.textContent || "";

            Object.entries(colorFallbacks).forEach(
              ([variable, fallback]) => {
                const escaped = variable.replace(
                  /[.*+?^${}()|[\]\\]/g,
                  "\\$&"
                );

                const pattern = new RegExp(
                  `(${escaped}\\s*:\\s*)lab\\([^)]*\\)`,
                  "gi"
                );

                cssText = cssText.replace(pattern, `$1${fallback}`);
              }
            );

            cssText = cssText.replace(
              /\b(?:lab|lch|oklab|oklch|color)\([^)]*\)/gi,
              "#555555"
            );

            styleElement.textContent = cssText;
          });

          // Also sanitize accessible stylesheet CSS rules.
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

                if (
                  /\b(?:lab|lch|oklab|oklch|color)\(/i.test(value)
                ) {
                  if (property.startsWith("--")) {
                    const fallback =
                      colorFallbacks[property] || "#555555";

                    style.setProperty(
                      property,
                      fallback,
                      "important"
                    );
                  } else {
                    style.setProperty(
                      property,
                      safeColor(property),
                      "important"
                    );
                  }
                }
              }
            }
          };

          Array.from(clonedDocument.styleSheets).forEach((sheet) => {
            try {
              sanitizeRules(sheet.cssRules);
            } catch (error) {
              console.warn(
                "Unable to access a stylesheet:",
                error
              );
            }
          });

          // Override any remaining unsupported values in inline styles.
          clonedDocument.querySelectorAll("[style]").forEach((el) => {
            const inlineStyle = el.getAttribute("style") || "";

            if (
              /\b(?:lab|lch|oklab|oklch|color)\(/i.test(inlineStyle)
            ) {
              el.setAttribute(
                "style",
                inlineStyle.replace(
                  /\b(?:lab|lch|oklab|oklch|color)\([^)]*\)/gi,
                  "#555555"
                )
              );
            }
          });

          // Sanitize computed styles on the actual report elements.
          // This catches inherited and browser-resolved colour values.
          const elements = [
            clonedDocument.documentElement,
            clonedDocument.body,
            ...clonedElement.querySelectorAll("*"),
          ];

          elements.forEach((el) => {
            const computed = clonedDocument.defaultView.getComputedStyle(el);

            for (let i = 0; i < computed.length; i++) {
              const property = computed[i];
              const value = computed.getPropertyValue(property);

              if (
                /\b(?:lab|lch|oklab|oklch|color)\(/i.test(value)
              ) {
                if (property.startsWith("--")) {
                  el.style.setProperty(
                    property,
                    colorFallbacks[property] || "#555555",
                    "important"
                  );
                } else {
                  el.style.setProperty(
                    property,
                    safeColor(property),
                    "important"
                  );
                }
              }
            }
          });

          // Ensure the report keeps a clean white PDF background.
          clonedElement.style.backgroundColor = "#ffffff";

          console.log("PDF: Cloned statement sanitization completed.");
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

    console.log("PDF: Starting statement generation.");

    await html2pdf()
      .set(options)
      .from(element)
      .save();

    console.log("PDF: Statement generation completed.");

    showToast("Statement downloaded successfully.", "success");
  } catch (error) {
    console.error("Statement PDF error:", error);
    showToast("Unable to download statement PDF.", "error");
  } finally {
    // Restore the original statement modal.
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

  console.log(
  "PDF DEBUG DATA:",
  JSON.stringify(
    {
      selectedAttempt: selectedAttempt
        ? {
            id: selectedAttempt._id,
            questionCount: selectedAttempt.reviewSnapshot?.length,
            questions: selectedAttempt.reviewSnapshot?.map((q) => ({
              content: q.content,
              images: q.images,
              options: q.options,
            })),
          }
        : null,

      reportImages: Array.from(
        element.querySelectorAll("img")
      ).map((img) => ({
        src: img.getAttribute("src"),
        alt: img.getAttribute("alt"),
      })),
    },
    null,
    2
  )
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
          // Sanitize computed styles on every cloned element.
              const clonedElements = clonedDocument.querySelectorAll("*");

              clonedElements.forEach((node) => {
                const computedStyle =
                  clonedDocument.defaultView.getComputedStyle(node);

                for (let i = 0; i < computedStyle.length; i++) {
                  const property = computedStyle[i];
                  const value = computedStyle.getPropertyValue(property);

                  if (/\b(lab|lch|oklab|oklch|color)\(/i.test(value)) {
                    let fallback = "#555555";

                    if (property.includes("background-image")) {
                      fallback = "none";
                    } else if (property.includes("background")) {
                      fallback = "#ffffff";
                    } else if (property.includes("border")) {
                      fallback = "#d1d5db";
                    }

                    node.style.setProperty(
                      property,
                      fallback,
                      "important"
                    );
                  }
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
            <label className="mb-2 block text-sm font-semibold text-gray-800">
              Examination Session
            </label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            >
              <option value="">Select session</option>
              {availableSessions.map((session) => (
                <option key={session} value={session}>{session}</option>
              ))}
            </select>
          </div>

          {isSchoolStudents && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-800">
                Examination Term
              </label>
              <select
                value={selectedTerm}
                onChange={(e) => setSelectedTerm(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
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
            <label className="mb-2 block text-sm font-semibold text-gray-800">
              Class
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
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
            <label className="mb-2 block text-sm font-semibold text-gray-800">
              Subject
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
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
            <label className="mb-2 block text-sm font-semibold text-gray-800">
              Search Student
            </label>
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Student name or ID"
                className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-3 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-500 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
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
            <h3 className="mt-3 font-semibold text-gray-800">No examination results found</h3>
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
                    <span className="font-semibold text-gray-800">Student ID:</span>{" "}
                    {statement.student.studentId || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-800">Class:</span>{" "}
                    {statement.student.currentClass?.name || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-800">Session:</span>{" "}
                    {statement.session || "—"}
                  </p>

                  <p>
                    <span className="font-semibold text-gray-800">Term:</span>{" "}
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
                        className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-800"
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
                        <p className="font-medium text-gray-800">{examination?.title || "Untitled Examination"}</p>
                        <p className="mt-1 text-xs text-gray-600">{examination?.examinationSession || ""}</p>
                      </td>
                      <td className="px-5 py-4 text-gray-800">{subjectName}</td>
                      <td className="px-5 py-4 text-gray-800">
                        {examination?.assessmentType
                          ? examination.assessmentType.replaceAll("_", " ")
                          : category === "COMMON_ENTRANCE" ? "COMMON ENTRANCE" : "EXAMINATION"}
                        {examination?.assessmentNumber ? ` ${examination.assessmentNumber}` : ""}
                      </td>
                      <td className="px-5 py-4 font-semibold text-gray-800">
                        {latestAttempt.score ?? 0}
                        <span className="text-gray-600"> / {latestAttempt.totalPossibleMarks ?? 0}</span>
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
            <p className="mt-1 font-semibold text-gray-800">
              {selectedStudentStatement.student.studentId || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Class
            </p>
            <p className="mt-1 font-semibold text-gray-800">
              {selectedStudentStatement.student.currentClass?.name || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Academic Session
            </p>
            <p className="mt-1 font-semibold text-gray-800">
              {selectedStudentStatement.session || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Examination Term
            </p>
            <p className="mt-1 font-semibold text-gray-800">
              {selectedStudentStatement.term?.replaceAll("_", " ") || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase text-gray-400">
              Subjects Recorded
            </p>
            <p className="mt-1 font-semibold text-gray-800">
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
                <p className="mt-1 text-sm font-medium text-gray-800">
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

                  const correctAnswers = [
                    question.correctAnswer,
                    ...(Array.isArray(question.acceptedAnswers)
                      ? question.acceptedAnswers
                      : []),
                  ]
                    .filter(
                      (answer) =>
                        answer !== undefined &&
                        answer !== null &&
                        answer !== ""
                    )
                    .map((answer) => formatAnswer(answer).trim())
                    .filter(Boolean);

                  const uniqueCorrectAnswers = [
                    ...new Map(
                      correctAnswers.map((answer) => [
                        answer.toLowerCase(),
                        answer,
                      ])
                    ).values(),
                  ];

                  const correctAnswer =
                    uniqueCorrectAnswers.join(" / ") || "Not available";

                  const images = Array.isArray(question.images)
                    ? question.images
                    : question.images
                      ? [question.images]
                      : [];

                  return (
                    <div
                        key={question.questionId || question._id || index}
                        className="overflow-hidden rounded-lg border border-gray-200"
                        style={{
                          breakInside: "avoid",
                          pageBreakInside: "avoid",
                        }}
                      >
                      {/* Question Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                         <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#680000] text-sm font-bold leading-none text-white">
                              {index + 1}
                            </span>

                          <span className="font-semibold text-gray-800">
                            Question {index + 1}
                          </span>
                        </div>

                        <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "5px 12px",
                          borderRadius: "9999px",
                          fontSize: "11px",
                          fontWeight: "700",
                          lineHeight: "16px",
                          whiteSpace: "nowrap",
                          verticalAlign: "middle",
                          backgroundColor: question.manualReview
                            ? "#fef3c7"
                            : question.isCorrect
                              ? "#dcfce7"
                              : question.isAnswered
                                ? "#fee2e2"
                                : "#e5e7eb",
                          color: question.manualReview
                            ? "#92400e"
                            : question.isCorrect
                              ? "#15803d"
                              : question.isAnswered
                                ? "#b91c1c"
                                : "#4b5563",
                        }}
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
                       {images.length > 0 &&
                        !/<img\b/i.test(question.content || "") && (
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
                          <h4 className="mb-3 text-sm font-bold text-gray-800">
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
                                   <span
                                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none"
                                      style={{
                                        backgroundColor: "#f3f4f6",
                                        color: "#374151",
                                      }}
                                    >
                                      {String.fromCharCode(65 + optionIndex)}
                                    </span>

                                    <div className="min-w-0 flex-1">
                                      <RichText
                                        className="text-sm text-gray-800 [&_p]:mb-1 [&_strong]:font-bold [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
                                        content={optionText}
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

                          <UniversalContentRenderer
                            content={studentAnswer}
                            className="mt-2 break-words text-sm font-semibold text-gray-800"
                          />
                        </div>

                        <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                          <p className="text-xs font-bold uppercase text-green-700">
                            Correct Answer
                          </p>

                          <UniversalContentRenderer
                            content={correctAnswer}
                            className="mt-2 break-words text-sm font-semibold text-gray-800"
                          />
                        </div>
                      </div>

                        {/* Explanation */}
                        {question.explanation && (
                          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                            <p className="text-xs font-bold uppercase text-gray-500">
                              Explanation
                            </p>
                           <RichText
                            className="mt-2 text-sm leading-6 text-gray-800 [&_p]:mb-2 [&_strong]:font-bold [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:ml-5 [&_ol]:list-decimal"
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
    {/* Student Details */}
<div
  className="mb-6 overflow-hidden rounded-lg border"
  style={{ borderColor: "#e5e7eb" }}
>
  <div
    className="px-4 py-3 font-bold text-white"
    style={{ backgroundColor: "#680000" }}
  >
    Student Information
  </div>

  <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 text-xs">
    <div>
      <p className="mb-1 font-semibold text-gray-500">Student Name</p>
      <p className="font-bold text-gray-800">
        {selectedResult.student?.fullName || "N/A"}
      </p>
    </div>

    <div>
      <p className="mb-1 font-semibold text-gray-500">Student ID</p>
      <p className="font-bold text-gray-800">
        {selectedResult.student?.studentId || "N/A"}
      </p>
    </div>

    <div>
      <p className="mb-1 font-semibold text-gray-500">Class</p>
      <p className="font-bold text-gray-800">
        {selectedResult.student?.class?.name ||
          selectedResult.student?.className ||
          "N/A"}
      </p>
    </div>

    <div>
      <p className="mb-1 font-semibold text-gray-500">Academic Session</p>
      <p className="font-bold text-gray-800">
        {selectedResult.examination?.examinationSession || "N/A"}
      </p>
    </div>

    <div className="col-span-2">
      <p className="mb-1 font-semibold text-gray-500">Examination</p>
      <p className="font-bold text-gray-800">
        {selectedResult.examination?.title || "N/A"}
      </p>
    </div>
  </div>
</div>

    {/* Question Snapshots */}
    <h3 className="mb-4 border-b border-gray-300 pb-2 text-base font-bold text-[#680000]">
      Question and Answer Review
    </h3>

    <div className="space-y-2">
      {(selectedAttempt.reviewSnapshot || []).map((question, index) => (
        <div
  key={question.originalQuestionId || index}
  className="mb-3 overflow-hidden rounded-lg border border-gray-200"
  style={{
    breakInside: "avoid",
    pageBreakInside: "avoid",
    borderColor: "#e5e7eb",
  }}
>
  <div
    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
    style={{
      backgroundColor: "#f9fafb",
      borderBottom: "1px solid #e5e7eb",
    }}
  >
    <span className="text-sm font-bold text-gray-800">
      Question {question.questionNumber || index + 1}
    </span>

    <div className="flex flex-wrap items-center gap-2">
                <svg
            width={
              question.manualReview
                ? 150
                : question.isCorrect
                  ? 66
                  : question.isAnswered
                    ? 76
                    : 82
            }
            height="28"
            viewBox={`0 0 ${
              question.manualReview
                ? 150
                : question.isCorrect
                  ? 66
                  : question.isAnswered
                    ? 76
                    : 82
            } 28`}
            xmlns="http://www.w3.org/2000/svg"
            style={{
              display: "block",
              flexShrink: 0,
            }}
          >
            <rect
              x="0"
              y="0"
              width="100%"
              height="28"
              rx="6"
              fill={
                question.manualReview
                  ? "#fef3c7"
                  : question.isCorrect
                    ? "#dcfce7"
                    : question.isAnswered
                      ? "#fee2e2"
                      : "#e5e7eb"
              }
            />
            <text
              x="50%"
              y="14"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight="700"
              fill={
                question.manualReview
                  ? "#92400e"
                  : question.isCorrect
                    ? "#15803d"
                    : question.isAnswered
                      ? "#b91c1c"
                      : "#4b5563"
              }
            >
              {question.manualReview
                ? "Pending Manual Review"
                : question.isCorrect
                  ? "Correct"
                  : question.isAnswered
                    ? "Incorrect"
                    : "Unanswered"}
            </text>
          </svg>
      <span className="text-xs font-bold text-gray-600">
        {question.marksAwarded ?? 0}/
        {question.marksAvailable ?? 0} marks
      </span>
    </div>
  </div>

          <div className="mb-4 text-sm leading-6 [&_p]:mb-3 [&_img]:mt-4 [&_img]:mb-4 [&_img]:block [&_img]:max-w-full [&_img]:h-auto">
            <RichText content={question.content} />
          </div>

          {question.images?.length > 0 &&
          !/<img\b/i.test(question.content || "") && (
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
  <div className="mb-4 space-y-2">
    {question.options.map((option, optionIndex) => {
      const optionText =
        typeof option === "object"
          ? option.optionText ||
            option.text ||
            option.content ||
            option.value ||
            option.label ||
            ""
          : option;

      const optionLetter = String.fromCharCode(65 + optionIndex);

      const studentAnswer = formatAnswer(question.studentAnswer).trim().toLowerCase();
      const correctAnswer = formatAnswer(question.correctAnswer).trim().toLowerCase();
      const currentOption = formatAnswer(optionText).trim().toLowerCase();

      const isSelected =
        studentAnswer === currentOption ||
        studentAnswer === optionLetter.toLowerCase();

      const isCorrectOption =
        correctAnswer === currentOption ||
        correctAnswer === optionLetter.toLowerCase();

      const optionImage =
        typeof option === "object"
          ? option.image?.url ||
            option.image?.src ||
            (typeof option.image === "string" ? option.image : null)
          : null;

      return (
        <div
          key={option._id || optionIndex}
          className="flex items-start gap-3 rounded-lg border px-3 py-3"
          style={{
            borderColor: isCorrectOption
              ? "#86efac"
              : isSelected
                ? "#93c5fd"
                : "#e5e7eb",
            backgroundColor: isCorrectOption
              ? "#f0fdf4"
              : isSelected
                ? "#eff6ff"
                : "#ffffff",
            breakInside: "avoid",
            pageBreakInside: "avoid",
          }}
        >
          <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              xmlns="http://www.w3.org/2000/svg"
              style={{
                display: "block",
                width: "28px",
                height: "28px",
                minWidth: "28px",
                flexShrink: 0,
              }}
            >
              <circle
                cx="14"
                cy="14"
                r="14"
                fill={
                  isCorrectOption
                    ? "#16a34a"
                    : isSelected
                      ? "#2563eb"
                      : "#e5e7eb"
                }
              />
              <text
                x="14"
                y="14"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="12"
                fontWeight="700"
                fill={
                  isCorrectOption || isSelected
                    ? "#ffffff"
                    : "#374151"
                }
              >
                {optionLetter}
              </text>
            </svg>

          <div className="min-w-0 flex-1 text-xs leading-5">
            <RichText content={optionText} />

            {optionImage && (
              <img
                src={optionImage}
                alt={`Option ${optionIndex + 1}`}
                className="mt-2 max-h-24 max-w-full object-contain"
              />
            )}
          </div>

          {(isCorrectOption || isSelected) && (
            <span
              className="shrink-0 text-[10px] font-bold"
              style={{
                color: isCorrectOption ? "#15803d" : "#1d4ed8",
              }}
            >
              {isCorrectOption && isSelected
                ? "Correct Answer"
                : isCorrectOption
                  ? "Correct"
                  : "Your Answer"}
            </span>
          )}
        </div>
      );
    })}
  </div>
)}
          <div className="space-y-3 border-t border-gray-200 pt-4 text-xs">
  <div
    className="rounded-lg border p-3"
    style={{
      borderColor: "#bfdbfe",
      backgroundColor: "#eff6ff",
    }}
  >
    <p className="mb-1 font-bold text-blue-800">
      Student&apos;s Answer
    </p>
    <UniversalContentRenderer
        content={formatAnswer(question.studentAnswer)}
        className="leading-5 text-gray-800"
      />
  </div>

  <div
    className="rounded-lg border p-3"
    style={{
      borderColor: "#bbf7d0",
      backgroundColor: "#f0fdf4",
    }}
  >
    <p className="mb-1 font-bold text-green-800">
      Correct Answer
    </p>
    <UniversalContentRenderer
  className="leading-5 text-gray-800"
  content={(() => {
    const correctAnswers = [
      question.correctAnswer,
      ...(Array.isArray(question.acceptedAnswers)
        ? question.acceptedAnswers
        : []),
    ]
      .filter(
        (answer) =>
          answer !== undefined &&
          answer !== null &&
          answer !== ""
      )
      .map((answer) => formatAnswer(answer).trim())
      .filter(Boolean);

    const uniqueCorrectAnswers = [
      ...new Map(
        correctAnswers.map((answer) => [
          answer.toLowerCase(),
          answer,
        ])
      ).values(),
    ];

    return uniqueCorrectAnswers.join(" / ") || "Not available";
  })()}
/>
  </div>

  {question.explanation && (
    <div
      className="rounded-lg border p-3"
      style={{
        borderColor: "#bfdbfe",
        backgroundColor: "#eff6ff",
      }}
    >
      <p className="mb-1 font-bold text-blue-800">
        Explanation
      </p>
      <RichText
        className="leading-5 text-gray-800"
        content={question.explanation}
      />
    </div>
  )}
</div>
        </div>
      ))}
    </div>

    {/* Final Score */}
<div
  className="mt-8 overflow-hidden rounded-xl border"
  style={{ borderColor: "#fecaca" }}
>
  <div
    className="px-5 py-3 text-center text-sm font-bold uppercase tracking-wider text-white"
    style={{ backgroundColor: "#680000" }}
  >
    Examination Summary
  </div>

  <div
    className="grid grid-cols-2 gap-4 p-5 text-center"
    style={{ backgroundColor: "#fff7f7" }}
  >
    <div>
      <p className="mb-2 text-xs font-semibold uppercase text-gray-500">
        Total Score
      </p>
      <p className="text-xl font-extrabold text-gray-800">
        {selectedAttempt.score ?? 0} /{" "}
        {selectedAttempt.totalPossibleMarks ?? 0}
      </p>
    </div>

    <div>
      <p className="mb-2 text-xs font-semibold uppercase text-gray-500">
        Percentage
      </p>
      <p className="text-2xl font-extrabold text-[#680000]">
        {Number(selectedAttempt.percentage || 0).toFixed(2)}%
      </p>
    </div>
  </div>

  <div
    className="px-4 py-2 text-center text-[10px] font-semibold text-gray-600"
    style={{ backgroundColor: "#fef2f2" }}
  >
    St. Peter Catholic College · For Faith • Knowledge • Service
  </div>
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

        <p className="mt-1 text-sm font-semibold text-gray-800">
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
                <p className="mt-1 font-semibold text-gray-800">
                  {selectedStatement.student.studentId}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-gray-400">
                  Class
                </p>
                <p className="mt-1 font-semibold text-gray-800">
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

                  const correctAnswers = [
                    question.correctAnswer,
                    ...(Array.isArray(question.acceptedAnswers)
                      ? question.acceptedAnswers
                      : []),
                  ]
                    .filter(
                      (answer) =>
                        answer !== undefined &&
                        answer !== null &&
                        answer !== ""
                    )
                    .map((answer) => formatAnswer(answer).trim())
                    .filter(Boolean);

                  const uniqueCorrectAnswers = [
                    ...new Map(
                      correctAnswers.map((answer) => [
                        answer.toLowerCase(),
                        answer,
                      ])
                    ).values(),
                  ];

                  const correctAnswer =
                    uniqueCorrectAnswers.join(" / ") || "Not available";
                  const images = Array.isArray(question.images)
                    ? question.images
                    : question.images
                      ? [question.images]
                      : [];

                  return (
                    <div
                        key={question.questionId || question._id || index}
                        className="overflow-hidden rounded-lg border border-gray-200"
                        style={{
                          breakInside: "avoid",
                          pageBreakInside: "avoid",
                        }}
                      >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-4 py-3">
                        <span className="font-bold text-gray-800">
                          Question {question.questionNumber || index + 1}
                        </span>

                        <svg
                            width={question.manualReview
                              ? 150
                              : question.isCorrect
                                ? 66
                                : question.isAnswered
                                  ? 76
                                  : 82}
                            height="28"
                            viewBox={`0 0 ${
                              question.manualReview
                                ? 150
                                : question.isCorrect
                                  ? 66
                                  : question.isAnswered
                                    ? 76
                                    : 82
                            } 28`}
                            xmlns="http://www.w3.org/2000/svg"
                            style={{
                              display: "block",
                              flexShrink: 0,
                            }}
                          >
                            <rect
                              x="0"
                              y="0"
                              width="100%"
                              height="28"
                              rx="6"
                              fill={
                                question.manualReview
                                  ? "#fef3c7"
                                  : question.isCorrect
                                    ? "#dcfce7"
                                    : question.isAnswered
                                      ? "#fee2e2"
                                      : "#e5e7eb"
                              }
                            />
                            <text
                              x="50%"
                              y="14"
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize="11"
                              fontWeight="700"
                              fill={
                                question.manualReview
                                  ? "#92400e"
                                  : question.isCorrect
                                    ? "#15803d"
                                    : question.isAnswered
                                      ? "#b91c1c"
                                      : "#4b5563"
                              }
                            >
                              {question.manualReview
                                ? "Pending Manual Review"
                                : question.isCorrect
                                  ? "Correct"
                                  : question.isAnswered
                                    ? "Incorrect"
                                    : "Unanswered"}
                            </text>
                          </svg>
                      </div>

                      <div className="space-y-4 p-4">
                        <RichText
                          className="mb-4 text-sm leading-6 text-gray-800 [&_p]:mb-3 [&_img]:mt-4 [&_img]:mb-4 [&_img]:block [&_img]:max-w-full [&_img]:h-auto"
                          content={
                            question.content ||
                            question.questionText ||
                            question.text ||
                            "Question content unavailable."
                          }
                        />

                       {images.length > 0 &&
                          !/<img\b/i.test(question.content || "") && (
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
                            <p className="mb-2 text-sm font-bold text-gray-800">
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

                               const isCorrectOption = uniqueCorrectAnswers.some(
                                (answer) =>
                                  answer.trim().toLowerCase() ===
                                  optionText.trim().toLowerCase()
                              );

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
                                     <svg
                                        width="28"
                                        height="28"
                                        viewBox="0 0 28 28"
                                        xmlns="http://www.w3.org/2000/svg"
                                        style={{
                                          display: "block",
                                          width: "28px",
                                          height: "28px",
                                          minWidth: "28px",
                                          flexShrink: 0,
                                        }}
                                      >
                                        <circle
                                          cx="14"
                                          cy="14"
                                          r="14"
                                          fill="#f3f4f6"
                                        />
                                        <text
                                          x="14"
                                          y="14"
                                          textAnchor="middle"
                                          dominantBaseline="central"
                                          fontSize="12"
                                          fontWeight="700"
                                          fill="#374151"
                                        >
                                          {String.fromCharCode(65 + optionIndex)}
                                        </text>
                                      </svg>

                                      <div className="min-w-0 flex-1">
                                        <RichText
                                          className="text-sm text-gray-800"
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
    <UniversalContentRenderer
      content={studentAnswer}
      className="break-words text-sm text-gray-800"
    />
  </div>

  <div>
    <p className="text-xs font-bold uppercase text-gray-500">
      Correct Answer
    </p>
    <UniversalContentRenderer
      content={correctAnswer}
      className="break-words text-sm text-gray-800"
    />
  </div>
</div>

{question.explanation && (
  <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3">
    <p className="mb-1 text-xs font-bold uppercase text-blue-800">
      Explanation
    </p>
    <RichText
      className="text-sm leading-6 text-gray-800"
      content={question.explanation}
    />
  </div>
)}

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

