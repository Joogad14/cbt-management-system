
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaSearch,
  FaFilter,
  FaSyncAlt,
  FaEye,
  FaTimes,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaBook,
  FaUsers,
  FaChartBar,
} from "react-icons/fa";

import UniversalContentRenderer from "@/components/common/UniversalContentRenderer";

const API_BASE = "/api/teacher/result";

function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function getName(value, fallback = "N/A") {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  return (
    value.fullName ||
    value.name ||
    value.title ||
    value.subjectName ||
    value.className ||
    fallback
  );
}

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatPercentage(value) {
  const number = Number(value);

  return Number.isFinite(number) ? `${number.toFixed(2)}%` : "0.00%";
}

function getOptionLabel(option) {
  if (typeof option === "string") return option;

  if (!option || typeof option !== "object") return "";

  const value =
    option.content ??
    option.optionText ??
    option.text ??
    option.value ??
    option.option ??
    "";

  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

function getAnswerText(value) {
  if (value === null || value === undefined || value === "") {
    return "Not answered";
  }

  if (Array.isArray(value)) {
    return value.map(getAnswerText).join(", ");
  }

  if (typeof value === "object") {
    return (
      value.text ||
      value.label ||
      value.value ||
      value.answer ||
      JSON.stringify(value)
    );
  }

  return String(value);
}

function getAssessmentKey(result) {
  return (
    result.assessmentLabel ||
    `${result.assessmentType || "Assessment"} ${
      result.assessmentNumber || ""
    }`.trim()
  );
}

function getAssessmentSortValue(label) {
  const value = String(label || "").toUpperCase();

  const typeOrder = {
    QUIZ: 1,
    TEST: 2,
    NORMAL_EXAMINATION: 3,
    EXAMINATION: 3,
    MOCK_EXAMINATION: 4,
    MOCK: 4,
  };

  const type = Object.keys(typeOrder).find((key) =>
    value.includes(key)
  );

  const numberMatch = value.match(/(\d+)/);

  return (
    (type ? typeOrder[type] : 99) * 100 +
    (numberMatch ? Number(numberMatch[1]) : 0)
  );
}

function getCorrectAnswers(question) {
  const answers = [
    question.correctAnswer,
    ...(Array.isArray(question.acceptedAnswers)
      ? question.acceptedAnswers
      : []),
  ]
    .map(getAnswerText)
    .filter((answer) => answer && answer !== "Not answered");

  return [...new Map(
    answers.map((answer) => [
      answer.trim().toLowerCase(),
      answer,
    ])
  ).values()].join(" / ") || "Not available";
}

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

function getQuestionStatus(question) {
  if (question.manualReview || question.markingStatus === "PENDING") {
    return "Pending review";
  }

  if (question.isCorrect === true) return "Correct";

  if (question.isCorrect === false) return "Incorrect";

  return question.isAnswered ? "Answered" : "Not answered";
}

function getScoreColor(percentage) {
  const score = Number(percentage || 0);

  if (score >= 70) return "text-green-700";
  if (score >= 50) return "text-yellow-700";

  return "text-red-700";
}

function SelectField({
  label,
  value,
  onChange,
  options = [],
  placeholder = "Select",
  disabled = false,
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block text-sm font-semibold text-gray-700">
        {label}
      </label>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
      >
        <option value="">{placeholder}</option>

        {options.map((option, index) => {
          const optionValue =
            typeof option === "string"
              ? option
              : getId(option) || option.value || option.session;

          const optionLabel =
            typeof option === "string"
              ? option
              : option.label ||
                option.name ||
                option.fullName ||
                option.title ||
                option.session ||
                option.term ||
                optionValue;

          return (
            <option
              key={optionValue || index}
              value={optionValue}
            >
              {optionLabel}
            </option>
          );
        })}
      </select>
    </div>
  );
}

function QuestionReview({ questions = [] }) {
  if (!questions.length) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-5 text-center text-sm text-gray-500">
        No question review information is available for this result.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((question, index) => {
        const status = getQuestionStatus(question);

        const isCorrect = question.isCorrect === true;
        const isPending =
          question.manualReview ||
          question.markingStatus === "PENDING";

        return (
          <div
            key={
              question.originalQuestionId ||
              question.questionNumber ||
              index
            }
            className="overflow-hidden rounded-xl border border-gray-200 bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-4 py-3">
              <span className="font-semibold text-gray-800">
                Question {question.questionNumber || index + 1}
              </span>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  isPending
                    ? "bg-yellow-100 text-yellow-800"
                    : isCorrect
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                }`}
              >
                {status}
              </span>
            </div>

            <div className="space-y-4 p-4">
              <RichText
                content={question.content}
                className="prose prose-sm max-w-none break-words text-gray-800"
                />

              {Array.isArray(question.images) &&
                question.images.length > 0 &&
                !/<img\b/i.test(question.content || "") && (
                    <div className="flex flex-wrap gap-3">
                    {question.images.map((image, imageIndex) => {
                        const imageUrl =
                        typeof image === "string"
                            ? image
                            : image?.url || image?.src;

                        if (!imageUrl) return null;

                        return (
                        <img
                            key={imageIndex}
                            src={imageUrl}
                            alt={`Question ${index + 1}`}
                            className="max-h-64 max-w-full rounded-lg border border-gray-200 object-contain"
                        />
                        );
                    })}
                    </div>
                )}

              {Array.isArray(question.options) &&
                question.options.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                      Options
                    </p>

                    {question.options.map((option, optionIndex) => {
                        const optionLabel = getOptionLabel(option);

                        const optionImage =
                            option?.image?.url ||
                            option?.image?.src ||
                            (typeof option?.image === "string" ? option.image : null);

                        const correctAnswer = getCorrectAnswers(question);

                        const isCorrectOption = correctAnswer
                            .split(" / ")
                            .some(
                            (answer) =>
                                answer.trim().toLowerCase() ===
                                optionLabel.trim().toLowerCase()
                            );

                        return (
                            <div
                            key={optionIndex}
                            className={`flex flex-wrap items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                                isCorrectOption
                                ? "border-green-300 bg-green-50 text-green-800"
                                : "border-gray-200 bg-white text-gray-700"
                            }`}
                            >
                            <span className="shrink-0 font-semibold">
                                {String.fromCharCode(65 + optionIndex)}.
                            </span>

                            <div className="min-w-0 flex-1 break-words">
                                <RichText content={optionLabel} />
                            </div>

                            {isCorrectOption && (
                                <FaCheckCircle className="shrink-0 text-green-600" />
                            )}

                            {optionImage && (
                                <div className="basis-full pl-5">
                                <img
                                    src={optionImage}
                                    alt={`Option ${String.fromCharCode(65 + optionIndex)}`}
                                    className="max-h-40 max-w-full rounded-md object-contain"
                                />
                                </div>
                            )}
                            </div>
                        );
                        })}
                  </div>
                )}

                <div className="rounded-lg border border-purple-200 bg-purple-50 p-3">
                <p className="mb-1 text-xs font-bold uppercase text-purple-700">
                    Student Answer
                </p>

                <div className="break-words text-sm font-medium text-purple-900">
                    <RichText
                    content={
                        question.isAnswered
                        ? getAnswerText(question.studentAnswer)
                        : "Not answered"
                    }
                    />
                </div>
                </div>

             <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                <p className="mb-1 text-xs font-bold uppercase text-green-700">
                    Correct Answer
                </p>

                <div className="break-words text-sm font-medium text-green-800">
                    <RichText content={getCorrectAnswers(question)} />
                </div>
                </div>

              {question.explanation && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                  <p className="mb-1 text-xs font-bold uppercase text-blue-700">
                    Explanation
                  </p>

                  <RichText
                    content={question.explanation}
                    className="prose prose-sm max-w-none break-words text-blue-900"
                    />
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-600">
                <span>
                  Marks awarded:{" "}
                  <strong>
                    {question.marksAwarded ?? 0}
                  </strong>{" "}
                  / {question.marksAvailable ?? 0}
                </span>

                {question.topic && (
                  <span>Topic: {getName(question.topic)}</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function TeacherResultsAndReports({
  category = "SCHOOL_STUDENTS",
}) {
  const isSchoolStudents = category === "SCHOOL_STUDENTS";

  const [filters, setFilters] = useState({
    sessions: [],
    terms: [],
    classes: [],
    subjects: [],
    assignments: [],
  });

  const [selectedSession, setSelectedSession] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [search, setSearch] = useState("");

  const [results, setResults] = useState([]);
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);
  const [error, setError] = useState("");

  const [selectedResult, setSelectedResult] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const request = useCallback(async (url) => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("teacherToken")
        : null;

    if (!token) {
      throw new Error("Your teacher session has expired. Please log in again.");
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "Unable to load results.");
    }

    return data;
  }, []);

  // Load only the filter options assigned to this teacher.
  useEffect(() => {
    let cancelled = false;

    async function loadFilters() {
      setLoadingFilters(true);
      setError("");

      try {
        const params = new URLSearchParams({
          category,
          mode: "filters",
        });

        const data = await request(
          `${API_BASE}?${params.toString()}`
        );

        if (cancelled) return;

        const nextFilters = {
          sessions: data.filters?.sessions || [],
          terms: data.filters?.terms || [],
          classes: data.filters?.classes || [],
          subjects: data.filters?.subjects || [],
          assignments: data.filters?.assignments || [],
        };

        setFilters(nextFilters);

        setSelectedSession((current) =>
          current || ""
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load filter options.");
        }
      } finally {
        if (!cancelled) {
          setLoadingFilters(false);
        }
      }
    }

    loadFilters();

    return () => {
      cancelled = true;
    };
  }, [category, request, refreshKey]);

  // Load results after the required filters have been selected.
  useEffect(() => {
    let cancelled = false;

    async function loadResults() {
      setResults([]);
      setSelectedResult(null);
      setError("");

      if (
        !selectedSession ||
        !selectedClass ||
        !selectedSubject ||
        (isSchoolStudents && !selectedTerm)
      ) {
        setLoadingResults(false);
        return;
      }

      setLoadingResults(true);

      try {
        const params = new URLSearchParams({
          category,
          session: selectedSession,
          classId: selectedClass,
          subjectId: selectedSubject,
        });

        if (isSchoolStudents) {
          params.set("term", selectedTerm);
        }

        if (search.trim()) {
          params.set("search", search.trim());
        }

        const data = await request(
          `${API_BASE}?${params.toString()}`
        );

        if (cancelled) return;

        setResults(data.results || []);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load student results.");
        }
      } finally {
        if (!cancelled) {
          setLoadingResults(false);
        }
      }
    }

    loadResults();

    return () => {
      cancelled = true;
    };
  }, [
    category,
    selectedSession,
    selectedTerm,
    selectedClass,
    selectedSubject,
    search,
    isSchoolStudents,
    request,
    refreshKey,
  ]);

  const selectedClassName = getName(
    filters.classes.find(
      (item) => getId(item) === selectedClass
    ),
    "Selected Class"
  );

  const selectedSubjectName = getName(
    filters.subjects.find(
      (item) => getId(item) === selectedSubject
    ),
    "Selected Subject"
  );

  // Create assessment columns dynamically from actual database results.
  const assessmentColumns = useMemo(() => {
    if (!isSchoolStudents) return [];

    const unique = new Set();

    results.forEach((result) => {
      const label = getAssessmentKey(result);

      if (label) unique.add(label);
    });

    return [...unique].sort(
      (a, b) =>
        getAssessmentSortValue(a) -
        getAssessmentSortValue(b)
    );
  }, [results, isSchoolStudents]);

  // Build the School Students performance sheet.
  const performanceRows = useMemo(() => {
    if (!isSchoolStudents) return [];

    const students = new Map();

    results.forEach((result) => {
      const studentId = getId(result.student);

      if (!studentId) return;

      if (!students.has(studentId)) {
        students.set(studentId, {
          studentId,
          student: result.student,
          assessments: {},
          totalScore: 0,
          totalPossibleMarks: 0,
        });
      }

      const row = students.get(studentId);
      const label = getAssessmentKey(result);

      if (!label) return;

      const score = Number(result.score || 0);
      const possible = Number(result.totalPossibleMarks || 0);

      row.assessments[label] = {
        score,
        possible,
        result,
      };
    });

    return [...students.values()]
      .map((row) => {
        let totalScore = 0;
        let totalPossibleMarks = 0;

        assessmentColumns.forEach((column) => {
          const assessment = row.assessments[column];

          if (assessment) {
            totalScore += assessment.score;
            totalPossibleMarks += assessment.possible;
          }
        });

        return {
          ...row,
          totalScore,
          totalPossibleMarks,
          percentage:
            totalPossibleMarks > 0
              ? (totalScore / totalPossibleMarks) * 100
              : 0,
        };
      })
      .sort((a, b) =>
        getName(a.student).localeCompare(getName(b.student))
      );
  }, [results, assessmentColumns, isSchoolStudents]);

  const classTotals = useMemo(() => {
    const totalScore = performanceRows.reduce(
      (sum, row) => sum + row.totalScore,
      0
    );

    const totalPossibleMarks = performanceRows.reduce(
      (sum, row) => sum + row.totalPossibleMarks,
      0
    );

    return {
      totalStudents: performanceRows.length,
      totalScore,
      totalPossibleMarks,
      average:
        totalPossibleMarks > 0
          ? (totalScore / totalPossibleMarks) * 100
          : 0,
    };
  }, [performanceRows]);

  const commonEntranceRows = useMemo(() => {
    if (isSchoolStudents) return [];

    return [...results].sort((a, b) =>
      getName(a.student).localeCompare(getName(b.student))
    );
  }, [results, isSchoolStudents]);

  const hasRequiredFilters =
    selectedSession &&
    selectedClass &&
    selectedSubject &&
    (!isSchoolStudents || selectedTerm);

  function clearFilters() {
    setSelectedSession("");
    setSelectedTerm("");
    setSelectedClass("");
    setSelectedSubject("");
    setSearch("");
    setResults([]);
    setSelectedResult(null);
  }

  function openResult(result) {
    setSelectedResult(result);
  }

  function closeResult() {
    setSelectedResult(null);
  }

  const resultCount = isSchoolStudents
    ? performanceRows.length
    : commonEntranceRows.length;

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 px-6 py-3">
            {isSchoolStudents
              ? "School Students Results"
              : "Common Entrance Results"}
          </h1>

          <p className="mt-1 text-sm text-gray-500 px-6">
            View and review results for your assigned classes and subjects.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loadingFilters || loadingResults}
          className="inline-flex items-center gap-2 rounded-lg bg-[#680000] mx-4 my-2 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a90000] disabled:opacity-50"
        >
          <FaSyncAlt
            className={
              loadingFilters || loadingResults
                ? "animate-spin"
                : ""
            }
          />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:p-5">
        <div className="mb-4 flex items-center gap-2">
          <FaFilter className="text-[#a90000]" />
          <h2 className="font-bold text-gray-800">
            Result Filters
          </h2>
        </div>

        {loadingFilters ? (
          <div className="py-6 text-center text-sm text-gray-500">
            Loading your assigned classes and subjects...
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SelectField
                label="Academic Session"
                value={selectedSession}
                onChange={setSelectedSession}
                options={filters.sessions}
                placeholder="Select session"
              />

              {isSchoolStudents && (
                <SelectField
                  label="Term"
                  value={selectedTerm}
                  onChange={setSelectedTerm}
                  options={filters.terms}
                  placeholder="Select term"
                  disabled={!selectedSession}
                />
              )}

              <SelectField
                label="Class"
                value={selectedClass}
                onChange={setSelectedClass}
                options={filters.classes}
                placeholder="Select class"
              />

              <SelectField
                label="Subject"
                value={selectedSubject}
                onChange={setSelectedSubject}
                options={filters.subjects}
                placeholder="Select subject"
              />
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />

                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search student name or ID..."
                  className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-500 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                />
              </div>

              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
              >
                Clear Filters
              </button>
            </div>
          </>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary */}
      {hasRequiredFilters && !loadingResults && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-red-50 p-3 text-[#a90000]">
                <FaUsers size={20} />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Students with results
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {resultCount}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-3 text-blue-700">
                <FaBook size={20} />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Selected Subject
                </p>
                <p className="font-bold text-gray-900">
                  {selectedSubjectName}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-50 p-3 text-green-700">
                <FaChartBar size={20} />
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  {isSchoolStudents
                    ? "Class Average"
                    : "Results Available"}
                </p>

                <p className="text-2xl font-bold text-gray-900">
                  {isSchoolStudents
                    ? formatPercentage(classTotals.average)
                    : commonEntranceRows.length}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-200 px-4 py-4 md:px-5">
          <h2 className="font-bold text-gray-900">
            {isSchoolStudents
              ? "Class Performance Sheet"
              : "Common Entrance Student Results"}
          </h2>

          {hasRequiredFilters && (
            <p className="mt-1 text-xs text-gray-500">
              {selectedClassName} · {selectedSubjectName}
              {isSchoolStudents && selectedTerm
                ? ` · ${selectedTerm.replaceAll("_", " ")}`
                : ""}
              {" · "}
              {selectedSession}
            </p>
          )}
        </div>

        {!hasRequiredFilters ? (
          <div className="px-4 py-14 text-center">
            <FaFilter className="mx-auto mb-3 text-3xl text-gray-300" />

            <p className="font-semibold text-gray-700">
              Select your result filters
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Choose a session, class and subject
              {isSchoolStudents ? ", and term" : ""} to view results.
            </p>
          </div>
        ) : loadingResults ? (
          <div className="px-4 py-14 text-center text-sm text-gray-500">
            Loading student results...
          </div>
        ) : results.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <FaBook className="mx-auto mb-3 text-3xl text-gray-300" />

            <p className="font-semibold text-gray-700">
              No results found
            </p>

            <p className="mt-1 text-sm text-gray-500">
              There are no submitted results matching the selected filters.
            </p>
          </div>
        ) : isSchoolStudents ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-gray-50 px-4 py-3">
                    Student Name
                  </th>

                  {assessmentColumns.map((column) => (
                    <th
                      key={column}
                      className="px-4 py-3 text-center"
                    >
                      {column}
                    </th>
                  ))}

                  <th className="px-4 py-3 text-center">
                    Total
                  </th>

                  <th className="px-4 py-3 text-center">
                    Percentage
                  </th>

                  <th className="px-4 py-3 text-center">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {performanceRows.map((row) => (
                  <tr
                    key={row.studentId}
                    className="transition hover:bg-gray-50"
                  >
                    <td className="sticky left-0 z-10 bg-white px-4 py-3">
                      <p className="font-semibold text-gray-900">
                        {getName(row.student)}
                      </p>

                      <p className="mt-0.5 text-xs text-gray-500">
                        {row.student?.studentId || ""}
                      </p>
                    </td>

                    {assessmentColumns.map((column) => {
                      const assessment = row.assessments[column];

                      return (
                        <td
                          key={column}
                          className="px-4 py-3 text-center"
                        >
                          {assessment ? (
                            <span className="font-medium text-gray-800">
                              {assessment.score}
                              <span className="text-gray-400">
                                {" "}
                                / {assessment.possible}
                              </span>
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td className="px-4 py-3 text-center font-bold text-gray-900">
                      {row.totalScore}
                      <span className="font-normal text-gray-400">
                        {" "}
                        / {row.totalPossibleMarks}
                      </span>
                    </td>

                    <td
                      className={`px-4 py-3 text-center font-bold ${getScoreColor(
                        row.percentage
                      )}`}
                    >
                      {formatPercentage(row.percentage)}
                    </td>

                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          const studentResults = results.filter(
                            (result) =>
                              getId(result.student) === row.studentId
                          );

                          openResult({
                            type: "student",
                            student: row.student,
                            studentResults,
                          });
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a90000]"
                      >
                        <FaEye />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500">
              Assessment columns are generated from the assessments available for the selected session, term, class and subject. Only the latest official attempt is counted.
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Examination</th>
                  <th className="px-4 py-3 text-center">Score</th>
                  <th className="px-4 py-3 text-center">Percentage</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-center">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {commonEntranceRows.map((result, index) => {
                  const attempt =
                    result.attemptHistory?.[0] || result;

                  return (
                    <tr
                      key={result.attemptId || index}
                      className="transition hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">
                          {getName(result.student)}
                        </p>

                        <p className="text-xs text-gray-500">
                          {result.student?.studentId || ""}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">
                          {getName(result.examination)}
                        </p>

                        <p className="text-xs text-gray-500">
                          {selectedSubjectName}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-gray-900">
                            {result.score ?? 0}
                        </span>
                        <span className="font-medium text-gray-600">
                            {" "}
                            / {result.totalPossibleMarks ?? 0}
                        </span>
                        </td>

                      <td
                        className={`px-4 py-3 text-center font-bold ${getScoreColor(
                          result.percentage
                        )}`}
                      >
                        {formatPercentage(result.percentage)}
                      </td>

                      <td className="px-4 py-3 text-center">
                        {result.manualReviewCount > 0 ? (
                          <span className="rounded-full bg-yellow-100 px-2.5 py-1 text-xs font-semibold text-yellow-800">
                            Pending review
                          </span>
                        ) : (
                          <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
                            Completed
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {formatDate(
                          result.submittedAt || attempt.submittedAt
                        )}
                      </td>

                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => openResult(result)}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#680000] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#a90000]"
                        >
                          <FaEye />
                          Review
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

      {/* Individual result / student assessment review */}
      {selectedResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeResult();
            }
          }}
        >
          <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-[#680000] px-4 py-4 text-white sm:px-6">
              <div>
                <h2 className="text-lg font-bold">
                  {selectedResult.type === "student"
                    ? "Student Assessment Results"
                    : "Individual Result Review"}
                </h2>

                <p className="mt-1 text-xs text-red-100">
                  {getName(
                    selectedResult.type === "student"
                      ? selectedResult.student
                      : selectedResult.student
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={closeResult}
                className="rounded-lg p-2 transition hover:bg-white/10"
                aria-label="Close result review"
              >
                <FaTimes size={20} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              {selectedResult.type === "student" ? (
                <>
                  <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-gray-500">Student</p>
                      <p className="font-bold text-gray-900">
                        {getName(selectedResult.student)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Class</p>
                      <p className="font-bold text-gray-900">
                        {selectedClassName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Subject</p>
                      <p className="font-bold text-gray-900">
                        {selectedSubjectName}
                      </p>
                    </div>
                  </div>

                  {selectedResult.studentResults.map(
                    (result, index) => {
                      const attempt =
                        result.attemptHistory?.[0] || result;

                      return (
                        <div
                          key={result.attemptId || index}
                          className="overflow-hidden rounded-xl border border-gray-200"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-4 py-3">
                            <div>
                              <h3 className="font-bold text-gray-900">
                                {getAssessmentKey(result)}
                              </h3>

                              <p className="mt-1 text-xs text-gray-500">
                                {getName(result.examination)}
                              </p>
                            </div>

                            <div className="text-right">
                              <p className="text-lg font-bold text-gray-900">
                                {result.score} /{" "}
                                {result.totalPossibleMarks}
                              </p>

                              <p
                                className={`text-sm font-semibold ${getScoreColor(
                                  result.percentage
                                )}`}
                              >
                                {formatPercentage(result.percentage)}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-3 p-4">
                            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-500">
                              <span>
                                Attempt:{" "}
                                <strong>
                                  {result.attemptNumber || 1}
                                </strong>
                              </span>

                              <span>
                                Submitted:{" "}
                                <strong>
                                  {formatDate(
                                    result.submittedAt ||
                                      attempt.submittedAt
                                  )}
                                </strong>
                              </span>
                            </div>

                            <QuestionReview
                              questions={result.reviewSnapshot || []}
                            />
                          </div>
                        </div>
                      );
                    }
                  )}
                </>
              ) : (
                <>
                  <div className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-xs text-gray-500">Student</p>
                      <p className="font-bold text-gray-900">
                        {getName(selectedResult.student)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Student ID</p>
                      <p className="font-bold text-gray-900">
                        {selectedResult.student?.studentId || "N/A"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Subject</p>
                      <p className="font-bold text-gray-900">
                        {selectedSubjectName}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Examination</p>
                      <p className="font-bold text-gray-900">
                        {getName(selectedResult.examination)}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-gray-200 p-3">
                      <p className="text-xs text-gray-500">Score</p>
                      <p className="text-xl font-bold text-gray-900">
                        {selectedResult.score ?? 0} /{" "}
                        {selectedResult.totalPossibleMarks ?? 0}
                      </p>
                    </div>

                    <div className="rounded-lg border border-gray-200 p-3">
                      <p className="text-xs text-gray-500">Percentage</p>
                      <p
                        className={`text-xl font-bold ${getScoreColor(
                          selectedResult.percentage
                        )}`}
                      >
                        {formatPercentage(selectedResult.percentage)}
                      </p>
                    </div>

                    <div className="rounded-lg border border-gray-200 p-3">
                      <p className="text-xs text-gray-500">Correct Answers</p>
                      <p className="text-xl font-bold text-green-700">
                        {selectedResult.correctCount ?? 0}
                      </p>
                    </div>

                    <div className="rounded-lg border border-gray-200 p-3">
                      <p className="text-xs text-gray-500">Pending Review</p>
                      <p className="text-xl font-bold text-yellow-700">
                        {selectedResult.manualReviewCount ?? 0}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-2">
                      <FaClock />
                      Submitted:{" "}
                      {formatDate(selectedResult.submittedAt)}
                    </span>

                    <span>
                      Attempt:{" "}
                      {selectedResult.attemptNumber || 1}
                    </span>
                  </div>

                  <div>
                    <h3 className="mb-3 font-bold text-gray-900">
                      Question-by-Question Review
                    </h3>

                    <QuestionReview
                      questions={selectedResult.reviewSnapshot || []}
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end border-t border-gray-200 bg-gray-50 px-4 py-3">
              <button
                type="button"
                onClick={closeResult}
                className="rounded-lg bg-[#680000] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#a90000]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
