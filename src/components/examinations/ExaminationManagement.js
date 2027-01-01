
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FaBookOpen,
  FaCalendarAlt,
  FaCheckCircle,
  FaClock,
  FaPlus,
  FaSearch,
  FaSyncAlt,
  FaTimesCircle,
  FaExclamationCircle,
  FaEye,
  FaFilter,
  FaGraduationCap,
  FaEdit,
  FaBullhorn,
  FaTrash,
  FaSpinner,
  FaSave,
} from "react-icons/fa";
import { useToast } from "@/context/ToastContext";

const API_URL = "/api/admin/examinations";
const TIME_ZONE = "Africa/Lagos";

const STATUS_OPTIONS = [
  "DRAFT",
  "PUBLISHED",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
];

const STATUS_STYLES = {
  DRAFT: "bg-gray-100 text-gray-700",
  PUBLISHED: "bg-green-100 text-green-800",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  COMPLETED: "bg-purple-100 text-purple-800",
  CLOSED: "bg-orange-100 text-orange-800",
  CANCELLED: "bg-red-100 text-red-800",
};

function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function getName(value, fallback = "—") {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  return value.name || value.title || fallback;
}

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

function formatDate(value) {
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  }).format(date);
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(date);
}

function getLagosDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function getLagosTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.hour}:${values.minute}`;
}

function toLagosISO(date, time) {
  if (!date || !time) return "";
  return new Date(`${date}T${time}:00+01:00`).toISOString();
}

function getExamSubjects(exam) {
  const sectionSubjects = (exam.subjectSections || [])
    .map((section) => getName(section.subject, ""))
    .filter(Boolean);

  if (sectionSubjects.length) return [...new Set(sectionSubjects)];

  const subject = getName(exam.subject, "");
  return subject ? [subject] : [];
}

function getAllExamClasses(exam) {
  const allClasses = [
    ...(exam.classes || []),
    ...(exam.subjectSections || []).flatMap(
      (section) => section.classes || []
    ),
  ];

  const uniqueClasses = new Map();

  allClasses.forEach((item) => {
    const id = getId(item);
    if (id) uniqueClasses.set(id, getName(item, "Unknown class"));
  });

  return [...uniqueClasses.values()];
}

function getExamClasses(exam) {
  const names = getAllExamClasses(exam);
  return names.length ? names.join(", ") : "All classes";
}

function getTotalExamQuestions(exam) {
  if (exam.questionCount != null) return exam.questionCount;

  return (exam.subjectSections || []).reduce(
    (total, section) => total + Number(section.questionCount || 0),
    0
  );
}

function getSourceSessionCount(exam) {
  const mainSessions = exam.questionSourceSessions || [];
  const sectionSessions = (exam.subjectSections || []).flatMap(
    (section) => section.questionSourceSessions || []
  );

  return new Set([...mainSessions, ...sectionSessions]).size;
}

function getEditForm(exam) {
  return {
    title: exam.title || "",
    description: exam.description || "",
    examinationSession: exam.examinationSession || "",
    examinationTerm: exam.examinationTerm || "FIRST_TERM",
    assessmentType: exam.assessmentType || "TEST",
    assessmentNumber: String(exam.assessmentNumber || 1),
    examDate: getLagosDate(exam.examDate),
    availabilityStartDate: getLagosDate(exam.availabilityStart),
    availabilityStartTime: getLagosTime(exam.availabilityStart),
    availabilityEndDate: getLagosDate(exam.availabilityEnd),
    availabilityEndTime: getLagosTime(exam.availabilityEnd),
    durationMinutes: String(exam.durationMinutes || 30),
    closingBehavior: exam.closingBehavior || "HARD_CLOSE",
    shuffleQuestions: exam.shuffleQuestions !== false,
    shuffleOptions: exam.shuffleOptions !== false,
    questionCount: String(getTotalExamQuestions(exam)),
  };
}

function SummaryCard({ title, value, icon: Icon, description, color }) {
  const colors = {
    red: "bg-red-50 text-[#a90000]",
    green: "bg-green-50 text-green-700",
    blue: "bg-blue-50 text-blue-700",
    purple: "bg-purple-50 text-purple-700",
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
          <p className="mt-1 text-xs text-gray-500">{description}</p>
        </div>
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            colors[color] || colors.red
          }`}
        >
          <Icon className="text-xl" />
        </div>
      </div>
    </div>
  );
}

function DetailItem({ label, children }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </p>
      <div className="mt-2 text-sm font-semibold text-gray-900">
        {children}
      </div>
    </div>
  );
}

function ModalShell({ title, subtitle, onClose, children, footer }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-gray-100 bg-white p-5 sm:p-6">
          <div>
            <p className="text-sm font-semibold text-[#a90000]">
              Examination Management
            </p>
            <h2 className="mt-1 text-xl font-bold text-gray-900 sm:text-2xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-2 text-sm leading-6 text-gray-500">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-[#a90000]"
          >
            <FaTimesCircle className="text-xl" />
          </button>
        </div>

        <div className="p-5 sm:p-6">{children}</div>

        {footer && (
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-gray-100 bg-white p-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

function ExaminationDetailsModal({ exam, onClose }) {
  if (!exam) return null;

  const isCommonEntrance = exam.category === "COMMON_ENTRANCE";
  const sections = exam.subjectSections || [];
  const statusStyle =
    STATUS_STYLES[exam.status] || "bg-gray-100 text-gray-700";

  return (
    <ModalShell
      title={exam.title || "Untitled examination"}
      subtitle={`${exam.category === "COMMON_ENTRANCE" ? "Common Entrance" : "School Students"} · ${exam.examinationSession || "Session not specified"}`}
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#800000]"
        >
          Close
        </button>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="mb-2 text-sm font-semibold text-gray-700">
            Examination status
          </p>
          <span
            className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${statusStyle}`}
          >
            {(exam.status || "UNKNOWN").replaceAll("_", " ")}
          </span>
        </div>

        <div>
          <h3 className="mb-2 font-bold text-gray-900">Description</h3>
          <p className="whitespace-pre-wrap text-sm leading-6 text-gray-600">
            {exam.description || "No description provided."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DetailItem label="Examination date">
            {formatDate(exam.examDate)}
          </DetailItem>
          {!isCommonEntrance && (
  <>
    <DetailItem label="Academic Term">
      {formatTerm(exam.examinationTerm)}
    </DetailItem>

    <DetailItem label="Assessment Type">
      {formatAssessmentType(
        exam.assessmentType,
        exam.assessmentNumber
      )}
    </DetailItem>
  </>
)}
          <DetailItem label="Duration">
            {exam.durationMinutes
              ? `${exam.durationMinutes} minutes`
              : "Not specified"}
          </DetailItem>
          <DetailItem label="Availability starts">
            {formatDateTime(exam.availabilityStart)}
          </DetailItem>
          <DetailItem label="Availability ends">
            {formatDateTime(exam.availabilityEnd)}
          </DetailItem>
          <DetailItem label="Total configured questions">
            {getTotalExamQuestions(exam)}
          </DetailItem>
          <DetailItem label="Closing behaviour">
            {exam.closingBehavior === "HARD_CLOSE"
              ? "Close at the scheduled end time"
              : exam.closingBehavior === "FINISH_DURATION"
              ? "Allow students to finish their duration"
              : "Not specified"}
          </DetailItem>
        </div>

        <div className="rounded-xl border border-gray-100 p-4">
          <h3 className="font-bold text-gray-900">Subjects and classes</h3>

          {sections.length > 0 ? (
            <div className="mt-3 space-y-3">
              {sections.map((section, index) => (
                <div
                  key={getId(section.subject) || index}
                  className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="font-semibold text-gray-900">
                      {getName(section.subject, "Unknown subject")}
                    </p>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-gray-700">
                      {Number(section.questionCount || 0)} questions
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    Classes:{" "}
                    {(section.classes || []).map((item) => getName(item)).join(", ") ||
                      "All classes"}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Source sessions:{" "}
                    {(section.questionSourceSessions || []).join(", ") ||
                      "Not specified"}
                  </p>
                  <p className="mt-1 text-sm text-gray-600">
                    Topics:{" "}
                    {section.useAllTopics
                      ? "All topics"
                      : (section.topics || []).join(", ") || "Not specified"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-xl bg-gray-50 p-4">
              <p className="font-semibold text-gray-900">
                {getName(exam.subject, "No subject assigned")}
              </p>
              <p className="mt-2 text-sm text-gray-600">
                Classes: {getExamClasses(exam)}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Source sessions:{" "}
                {(exam.questionSourceSessions || []).join(", ") ||
                  "Not specified"}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Topics:{" "}
                {exam.useAllTopics
                  ? "All topics"
                  : (exam.topics || []).join(", ") || "Not specified"}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DetailItem label="Shuffle questions">
            {exam.shuffleQuestions ? "Enabled" : "Disabled"}
          </DetailItem>
          <DetailItem label="Shuffle options">
            {exam.shuffleOptions ? "Enabled" : "Disabled"}
          </DetailItem>
        </div>
      </div>
    </ModalShell>
  );
}

function ConfirmationModal({
  type,
  exam,
  busy,
  onCancel,
  onConfirm,
}) {
  if (!type || !exam) return null;

  const isPublish = type === "publish";
  const title = isPublish
    ? "Publish Examination?"
    : "Delete Examination?";
  const examTitle = exam.title || "Untitled examination";

  return (
    <ModalShell
      title={title}
      subtitle={
        isPublish
          ? "Review this examination before publishing it."
          : "This action permanently removes this draft examination."
      }
      onClose={busy ? () => {} : onCancel}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
              isPublish
                ? "bg-green-700 hover:bg-green-800"
                : "bg-red-700 hover:bg-red-800"
            }`}
          >
            {busy ? (
              <FaSpinner className="animate-spin" />
            ) : isPublish ? (
              <FaBullhorn />
            ) : (
              <FaTrash />
            )}
            {busy
              ? "Please wait..."
              : isPublish
              ? "Publish Examination"
              : "Delete Examination"}
          </button>
        </>
      }
    >
      <div
        className={`rounded-xl border p-4 ${
          isPublish
            ? "border-green-200 bg-green-50"
            : "border-red-200 bg-red-50"
        }`}
      >
        <div className="flex items-start gap-3">
          {isPublish ? (
            <FaBullhorn className="mt-1 shrink-0 text-lg text-green-700" />
          ) : (
            <FaTrash className="mt-1 shrink-0 text-lg text-red-700" />
          )}
          <div>
            <p className="font-bold text-gray-900">{examTitle}</p>
            <p className="mt-2 text-sm leading-6 text-gray-700">
              {isPublish
                ? "Publishing freezes the eligible question pool into a snapshot. Ensure the subjects, classes, schedule, and questions are correct before continuing."
                : "You cannot undo this deletion. Only this draft examination will be deleted."}
            </p>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function EditExaminationModal({
  exam,
  form,
  setForm,
  saving,
  onClose,
  onSave,
}) {
  if (!exam || !form) return null;

  const update = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10";
  
  const labelClass =
  "mb-2 block text-sm font-semibold text-gray-800";

  return (
    <ModalShell
      title="Edit Draft Examination"
      subtitle="Update the examination details below. Existing subject, class, topic, source-session, and question-count settings will be preserved."
      onClose={saving ? () => {} : onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#800000] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <FaSpinner className="animate-spin" />
            ) : (
              <FaSave />
            )}
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <div>
          <label className={labelClass}>Examination Title *</label>
          <input
            className={inputClass}
            value={form.title}
            onChange={(event) => update("title", event.target.value)}
            required
            maxLength={200}
            placeholder="Enter examination title"
          />
        </div>

        <div>
          <label className={labelClass}>Examination Session *</label>
          <input
            className={inputClass}
            value={form.examinationSession}
            onChange={(event) =>
              update("examinationSession", event.target.value)
            }
            required
            placeholder="e.g. 2026/2027"
          />
        </div>


      {exam.category !== "COMMON_ENTRANCE" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
  <div>
    <label className={labelClass}>Academic Term *</label>
    <select
      className={inputClass}
      value={form.examinationTerm}
      onChange={(event) =>
        update("examinationTerm", event.target.value)
      }
      required
    >
      <option value="FIRST_TERM">First Term</option>
      <option value="SECOND_TERM">Second Term</option>
      <option value="THIRD_TERM">Third Term</option>
      <option value="SUMMER_TERM">Summer Term</option>
    </select>
  </div>

  <div>
    <label className={labelClass}>Assessment Type *</label>
    <select
      className={inputClass}
      value={form.assessmentType}
      onChange={(event) =>
        update("assessmentType", event.target.value)
      }
      required
    >
      <option value="TEST">Test</option>
      <option value="QUIZ">Quiz</option>
      <option value="NORMAL_EXAMINATION">
        Normal Examination
      </option>
      <option value="MOCK_EXAMINATION">
        Mock Examination
      </option>
    </select>
  </div>

  {(form.assessmentType === "TEST" ||
    form.assessmentType === "QUIZ") && (
    <div>
      <label className={labelClass}>Assessment Number *</label>
      <input
        type="number"
        min="1"
        step="1"
        className={inputClass}
        value={form.assessmentNumber}
        onChange={(event) =>
          update("assessmentNumber", event.target.value)
        }
        required
      />
    </div>
  )}
</div>
)}

        <div>
          <label className={labelClass}>Description</label>
          <textarea
            className={inputClass}
            rows={3}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="Enter an optional description"
          />
        </div>

        <div className="rounded-xl border border-gray-100 p-4">
          <h3 className="mb-4 font-bold text-gray-900">Schedule</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Examination Date *</label>
              <input
                type="date"
                className={inputClass}
                value={form.examDate}
                onChange={(event) => {
                  const value = event.target.value;
                  setForm((previous) => ({
                    ...previous,
                    examDate: value,
                    availabilityStartDate: value,
                    availabilityEndDate: value,
                  }));
                }}
                required
              />
            </div>

            <div>
              <label className={labelClass}>Duration (minutes) *</label>
              <input
                type="number"
                min="1"
                step="1"
                className={inputClass}
                value={form.durationMinutes}
                onChange={(event) =>
                  update("durationMinutes", event.target.value)
                }
                required
              />
            </div>

            <div>
              <label className={labelClass}>Opening Time *</label>
              <input
                type="time"
                className={inputClass}
                value={form.availabilityStartTime}
                onChange={(event) =>
                  update("availabilityStartTime", event.target.value)
                }
                required
              />
            </div>

            <div>
              <label className={labelClass}>Closing Time *</label>
              <input
                type="time"
                className={inputClass}
                value={form.availabilityEndTime}
                onChange={(event) =>
                  update("availabilityEndTime", event.target.value)
                }
                required
              />
            </div>
          </div>
          <p className="mt-3 text-xs leading-5 text-gray-500">
            Times are interpreted in the Africa/Lagos time zone. The exam date
            and availability window must be on the same day.
          </p>
        </div>

        <div>
          <label className={labelClass}>Closing Behaviour</label>
          <select
            className={inputClass}
            value={form.closingBehavior}
            onChange={(event) =>
              update("closingBehavior", event.target.value)
            }
          >
            <option value="HARD_CLOSE">
              Close at the scheduled end time
            </option>
            <option value="FINISH_DURATION">
              Allow students to finish their duration
            </option>
          </select>
        </div>

        <div className="rounded-xl border border-gray-100 p-4">
          <h3 className="font-bold text-gray-900">Question Configuration</h3>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            The configured question count and existing question-source
            settings are retained. To change subjects, classes, topics, or the
            question pool, use the full examination editor.
          </p>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-50 p-3">
            <span className="text-sm text-gray-600">
              Configured question count
            </span>
            <span className="font-bold text-gray-900">
              {form.questionCount}
            </span>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-gray-100 p-4">
          <h3 className="font-bold text-gray-900">Display Settings</h3>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.shuffleQuestions}
              onChange={(event) =>
                update("shuffleQuestions", event.target.checked)
              }
              className="h-4 w-4 accent-[#a90000]"
            />
            Shuffle questions
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.shuffleOptions}
              onChange={(event) =>
                update("shuffleOptions", event.target.checked)
              }
              className="h-4 w-4 accent-[#a90000]"
            />
            Shuffle answer options
          </label>
        </div>
      </form>
    </ModalShell>
  );
}

export default function ExaminationManagement({
  category = "SCHOOL_STUDENTS",
}) {
  const { showToast } = useToast();

  const isCommonEntrance = category === "COMMON_ENTRANCE";
  const categoryLabel = isCommonEntrance
    ? "Common Entrance"
    : "School Students";

  const createPath = isCommonEntrance
    ? "/admin/examinations/common-entrance/create"
    : "/admin/examinations/school-students/create";

  const [examinations, setExaminations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState("");

  const [search, setSearch] = useState("");
  const [sessionFilter, setSessionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [selectedExam, setSelectedExam] = useState(null);
  const [editingExam, setEditingExam] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmation, setConfirmation] = useState(null);

  const fetchExaminations = useCallback(
    async (isRefresh = false, options = {}) => {
      const { initial = false, signal } = options;

      if (!initial) {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
      }

      try {
        const token = localStorage.getItem("adminToken");

        if (!token) {
          window.location.assign("/admin/login");
          return;
        }

        const params = new URLSearchParams({ category });
        const response = await fetch(`${API_URL}?${params.toString()}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
          signal,
        });

        const result = await response.json();
        if (signal?.aborted) return;

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("adminToken");
          localStorage.removeItem("admin");
          window.location.assign("/admin/login");
          return;
        }

        if (!response.ok || result.success === false) {
          throw new Error(result.message || "Unable to load examinations.");
        }

        const records = Array.isArray(result.examinations)
          ? result.examinations
          : Array.isArray(result.data?.examinations)
          ? result.data.examinations
          : Array.isArray(result.data)
          ? result.data
          : [];

        setError("");
        setExaminations(records);

        if (isRefresh) {
          showToast("Examinations refreshed successfully.", "success");
        }
      } catch (err) {
        if (signal?.aborted || err.name === "AbortError") return;

        console.error("Fetch examinations error:", err);
        const message =
          err.message || "Something went wrong while loading examinations.";

        setError(message);
        if (isRefresh) showToast(message, "error");
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [category, showToast]
  );

useEffect(() => {
  const controller = new AbortController();

  const loadExaminations = () => {
    if (!controller.signal.aborted) {
      fetchExaminations(false, {
        initial: true,
        signal: controller.signal,
      });
    }
  };

  loadExaminations();

  const intervalId = setInterval(() => {
    loadExaminations();
  }, 30000);

  return () => {
    controller.abort();
    clearInterval(intervalId);
  };
}, [fetchExaminations]);

  function openEditModal(exam) {
    if (exam.status !== "DRAFT") {
      showToast("Only draft examinations can be edited.", "error");
      return;
    }

    setEditingExam(exam);
    setEditForm(getEditForm(exam));
  }

  function openEditModal(exam) {
    if (exam.status !== "DRAFT") {
      showToast("Only draft examinations can be edited.", "error");
      return;
    }

    setEditingExam(exam);
    setEditForm(getEditForm(exam));
  }

  function closeEditModal() {
    if (savingEdit) return;
    setEditingExam(null);
    setEditForm(null);
  }

  async function saveEdit() {
    if (!editingExam || !editForm || savingEdit) return;

    const examId = getId(editingExam);

    if (!examId) {
      showToast("Unable to identify this examination.", "error");
      return;
    }

    if (!editForm.title.trim() || !editForm.examinationSession.trim()) {
      showToast("Examination title and session are required.", "error");
      return;
    }

    const durationMinutes = Number(editForm.durationMinutes);
    const questionCount = Number(getTotalExamQuestions(editingExam));

    if (!Number.isInteger(durationMinutes) || durationMinutes < 1) {
      showToast("Duration must be a positive whole number.", "error");
      return;
    }

    if (!Number.isInteger(questionCount) || questionCount < 1) {
      showToast("The configured question count is invalid.", "error");
      return;
    }

    if (
      !editForm.examDate ||
      !editForm.availabilityStartTime ||
      !editForm.availabilityEndTime
    ) {
      showToast("Complete the examination date and availability times.", "error");
      return;
    }

    if (
      editForm.availabilityStartDate !== editForm.examDate ||
      editForm.availabilityEndDate !== editForm.examDate
    ) {
      showToast(
        "The examination date and availability window must be on the same day.",
        "error"
      );
      return;
    }

    let examDate;
    let availabilityStart;
    let availabilityEnd;

    try {
      examDate = toLagosISO(editForm.examDate, "12:00");
      availabilityStart = toLagosISO(
        editForm.availabilityStartDate,
        editForm.availabilityStartTime
      );
      availabilityEnd = toLagosISO(
        editForm.availabilityEndDate,
        editForm.availabilityEndTime
      );
    } catch {
      showToast("Enter a valid examination schedule.", "error");
      return;
    }

    if (
      !examDate ||
      !availabilityStart ||
      !availabilityEnd ||
      !Number.isFinite(new Date(examDate).getTime()) ||
      !Number.isFinite(new Date(availabilityStart).getTime()) ||
      !Number.isFinite(new Date(availabilityEnd).getTime())
    ) {
      showToast("Enter a valid examination schedule.", "error");
      return;
    }

    if (new Date(availabilityEnd) <= new Date(availabilityStart)) {
      showToast("Closing time must be later than opening time.", "error");
      return;
    }

    const currentTime = new Date();
    if (new Date(availabilityEnd) <= currentTime) {
      showToast("The closing time must be in the future.", "error");
      return;
    }

    /*
     * Preserve the existing question configuration. The API expects
     * the full subject/class/session/topic configuration for an update.
     */
    const payload = {
      examinationId: examId,
      category,
      action: "update",
      title: editForm.title.trim(),
      description: editForm.description.trim(),
      examinationSession: editForm.examinationSession.trim(),
      examDate,
      availabilityStart,
      availabilityEnd,
      durationMinutes,
      questionCount,
      closingBehavior: editForm.closingBehavior,
      shuffleQuestions: editForm.shuffleQuestions,
      shuffleOptions: editForm.shuffleOptions,
    };

  if (category === "SCHOOL_STUDENTS") {
  payload.examinationTerm = editForm.examinationTerm;
  payload.assessmentType = editForm.assessmentType;
  payload.assessmentNumber = Number(editForm.assessmentNumber);

  payload.subject = getId(editingExam.subject);
  payload.classes = (editingExam.classes || []).map(getId).filter(Boolean);
  payload.questionSourceSessions = (
    editingExam.questionSourceSessions || []
  );

  payload.topics = editingExam.topics || [];
  payload.useAllTopics = editingExam.useAllTopics !== false;

} else {
  payload.subjectSections = (editingExam.subjectSections || []).map(
    (section) => ({
      subject: getId(section.subject),
      classes: (section.classes || []).map(getId).filter(Boolean),
      questionSourceSessions: section.questionSourceSessions || [],
      topics: section.topics || [],
      useAllTopics: section.useAllTopics !== false,
      questionCount: Number(section.questionCount || 0),
      totalPossibleMarks: Number(section.totalPossibleMarks || 0),
    })
  );
}
    setSavingEdit(true);

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      const response = await fetch(API_URL, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("admin");
        window.location.assign("/admin/login");
        return;
      }

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || "Unable to update the draft examination."
        );
      }

      showToast(
        result.message || "Draft examination updated successfully.",
        "success"
      );

      setEditingExam(null);
      setEditForm(null);
      await fetchExaminations();
    } catch (err) {
      console.error("Edit examination error:", err);
      showToast(
        err.message || "Unable to update the draft examination.",
        "error"
      );
    } finally {
      setSavingEdit(false);
    }
  }

  function openConfirmation(exam, action) {
    if (exam.status !== "DRAFT") {
      showToast(
        "Only draft examinations can be published or deleted.",
        "error"
      );
      return;
    }

    setConfirmation({ exam, action });
  }

  async function performExamAction() {
    if (!confirmation || actionLoadingId) return;

    const { exam, action } = confirmation;
    const examId = getId(exam);

    if (!examId) {
      showToast("Unable to identify this examination.", "error");
      setConfirmation(null);
      return;
    }

    if (exam.status !== "DRAFT") {
      showToast("Only draft examinations can be changed this way.", "error");
      setConfirmation(null);
      return;
    }

    setActionLoadingId(examId);

    try {
      const token = localStorage.getItem("adminToken");

      if (!token) {
        window.location.assign("/admin/login");
        return;
      }

      let response;

      if (action === "delete") {
        const params = new URLSearchParams({
          examinationId: examId,
          category,
        });

        response = await fetch(`${API_URL}?${params.toString()}`, {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });
      } else {
        response = await fetch(API_URL, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            examinationId: examId,
            category,
            action,
          }),
        });
      }

      const result = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("adminToken");
        localStorage.removeItem("admin");
        window.location.assign("/admin/login");
        return;
      }

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || `Unable to ${action} this examination.`
        );
      }

      const successMessages = {
        publish: "Examination published successfully.",
        delete: "Draft examination deleted successfully.",
      };

      showToast(
        result.message || successMessages[action] || "Action completed.",
        "success"
      );

      if (selectedExam && getId(selectedExam) === examId) {
        setSelectedExam(null);
      }

      setConfirmation(null);
      await fetchExaminations();
    } catch (err) {
      console.error(`Examination ${action} error:`, err);
      showToast(
        err.message || `Unable to ${action} this examination.`,
        "error"
      );
    } finally {
      setActionLoadingId("");
    }
  }

  const sessions = useMemo(
    () =>
      [
        ...new Set(
          examinations.map((exam) => exam.examinationSession).filter(Boolean)
        ),
      ].sort((a, b) => b.localeCompare(a)),
    [examinations]
  );

  const subjects = useMemo(() => {
    const values = [];

    examinations.forEach((exam) => {
      if (exam.subject) {
        values.push({
          id: getId(exam.subject),
          name: getName(exam.subject, "Unknown subject"),
        });
      }

      (exam.subjectSections || []).forEach((section) => {
        if (section.subject) {
          values.push({
            id: getId(section.subject),
            name: getName(section.subject, "Unknown subject"),
          });
        }
      });
    });

    return [
      ...new Map(
        values.filter((item) => item.id).map((item) => [item.id, item])
      ).values(),
    ].sort((a, b) => a.name.localeCompare(b.name));
  }, [examinations]);

  const classes = useMemo(() => {
    const values = [];

    examinations.forEach((exam) => {
      const allClassItems = [
        ...(exam.classes || []),
        ...(exam.subjectSections || []).flatMap(
          (section) => section.classes || []
        ),
      ];

      allClassItems.forEach((item) => {
        const id = getId(item);
        if (id) values.push({ id, name: getName(item, "Unknown class") });
      });
    });

    return [...new Map(values.map((item) => [item.id, item])).values()].sort(
      (a, b) => a.name.localeCompare(b.name)
    );
  }, [examinations]);

  const filteredExaminations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return examinations.filter((exam) => {
      const searchableText = [
        exam.title,
        exam.description,
        exam.examinationSession,
        getExamSubjects(exam).join(" "),
        getExamClasses(exam),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);
      const matchesSession =
        !sessionFilter || exam.examinationSession === sessionFilter;
      const matchesStatus = !statusFilter || exam.status === statusFilter;

      const examSubjectIds = [
        getId(exam.subject),
        ...(exam.subjectSections || []).map((section) =>
          getId(section.subject)
        ),
      ];
      const matchesSubject =
        !subjectFilter || examSubjectIds.includes(subjectFilter);

      const examClassIds = [
        ...(exam.classes || []).map(getId),
        ...(exam.subjectSections || []).flatMap((section) =>
          (section.classes || []).map(getId)
        ),
      ];
      const matchesClass = !classFilter || examClassIds.includes(classFilter);

      const examDate = exam.examDate ? new Date(exam.examDate) : null;
      const fromDate = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
      const toDate = dateTo ? new Date(`${dateTo}T23:59:59.999`) : null;

      const matchesFromDate =
        !fromDate ||
        Boolean(
          examDate &&
            !Number.isNaN(examDate.getTime()) &&
            examDate >= fromDate
        );

      const matchesToDate =
        !toDate ||
        Boolean(
          examDate &&
            !Number.isNaN(examDate.getTime()) &&
            examDate <= toDate
        );

      return (
        matchesSearch &&
        matchesSession &&
        matchesStatus &&
        matchesSubject &&
        matchesClass &&
        matchesFromDate &&
        matchesToDate
      );
    });
  }, [
    examinations,
    search,
    sessionFilter,
    statusFilter,
    subjectFilter,
    classFilter,
    dateFrom,
    dateTo,
  ]);

  const stats = useMemo(
    () => ({
      total: examinations.length,
      published: examinations.filter((exam) => exam.status === "PUBLISHED")
        .length,
      upcoming: examinations.filter((exam) => {
        if (!exam.examDate) return false;
        const examTime = new Date(exam.examDate).getTime();

        return (
          !Number.isNaN(examTime) &&
          ["PUBLISHED", "DRAFT"].includes(exam.status)
        );
      }).length,
      completed: examinations.filter((exam) => exam.status === "COMPLETED")
        .length,
    }),
    [examinations]
  );

  function clearFilters() {
    setSearch("");
    setSessionFilter("");
    setStatusFilter("");
    setSubjectFilter("");
    setClassFilter("");
    setDateFrom("");
    setDateTo("");
  }

  const hasActiveFilters = Boolean(
    search ||
      sessionFilter ||
      statusFilter ||
      subjectFilter ||
      classFilter ||
      dateFrom ||
      dateTo
  );

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-gray-500">
              <FaGraduationCap className="text-[#a90000]" />
              <span>Administration</span>
              <span>/</span>
              <span className="text-gray-700">Examinations</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
              Examination Management
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Manage examinations for {categoryLabel}. Create schedules,
              monitor status, and review examination details.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => fetchExaminations(true)}
              disabled={refreshing || loading || Boolean(actionLoadingId)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
              Refresh
            </button>
            <Link
              href={createPath}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#800000]"
            >
              <FaPlus />
              Create Examination
            </Link>
          </div>
        </div>

        <div className="mb-7 flex flex-wrap gap-3">
          <Link
            href="/admin/examinations/school-students"
            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              !isCommonEntrance
                ? "border-[#a90000] bg-[#a90000] text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-[#a90000] hover:text-[#a90000]"
            }`}
          >
            <span className="flex items-center gap-2">
              <FaGraduationCap />
              School Students
            </span>
          </Link>
          <Link
            href="/admin/examinations/common-entrance"
            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              isCommonEntrance
                ? "border-[#a90000] bg-[#a90000] text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-[#a90000] hover:text-[#a90000]"
            }`}
          >
            <span className="flex items-center gap-2">
              <FaBookOpen />
              Common Entrance
            </span>
          </Link>
        </div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Examinations"
            value={stats.total}
            icon={FaBookOpen}
            description="All examinations in this category"
            color="red"
          />
          <SummaryCard
            title="Published"
            value={stats.published}
            icon={FaCheckCircle}
            description="Examinations currently published"
            color="green"
          />
          <SummaryCard
            title="Upcoming"
            value={stats.upcoming}
            icon={FaCalendarAlt}
            description="Draft or published examinations with a date"
            color="blue"
          />
          <SummaryCard
            title="Completed"
            value={stats.completed}
            icon={FaClock}
            description="Examinations marked completed"
            color="purple"
          />
        </div>

        <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by examination title, session, subject or class..."
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((previous) => !previous)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                showFilters
                  ? "border-[#a90000] bg-red-50 text-[#a90000]"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <FaFilter />
              Filters
              {hasActiveFilters && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#a90000] text-xs text-white">
                  !
                </span>
              )}
            </button>
          </div>

          {showFilters && (
            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Examination Session
                </label>
                <select
                  value={sessionFilter}
                  onChange={(event) => setSessionFilter(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">All sessions</option>
                  {sessions.map((session) => (
                    <option key={session} value={session}>
                      {session}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Subject
                </label>
                <select
                  value={subjectFilter}
                  onChange={(event) => setSubjectFilter(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">All subjects</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Class
                </label>
                <select
                  value={classFilter}
                  onChange={(event) => setClassFilter(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">All classes</option>
                  {classes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                >
                  <option value="">All statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Exam Date From
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Exam Date To
                </label>
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(event) => setDateTo(event.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                />
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
                >
                  <FaTimesCircle />
                  Clear Filters
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-gray-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {categoryLabel} Examinations
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Showing {filteredExaminations.length} of {examinations.length}{" "}
                examinations
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="self-start text-sm font-semibold text-[#a90000] hover:underline sm:self-auto"
              >
                Reset filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />
              <p className="text-sm text-gray-500">Loading examinations...</p>
            </div>
          ) : error ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
              <FaExclamationCircle className="mb-3 text-4xl text-red-500" />
              <h3 className="text-lg font-semibold text-gray-900">
                Unable to load examinations
              </h3>
              <p className="mt-2 max-w-lg text-sm text-gray-500">{error}</p>
              <button
                type="button"
                onClick={() => fetchExaminations()}
                className="mt-5 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white hover:bg-[#800000]"
              >
                Try Again
              </button>
            </div>
          ) : filteredExaminations.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-3xl text-[#a90000]">
                <FaBookOpen />
              </div>
              <h3 className="text-lg font-bold text-gray-900">
                {hasActiveFilters
                  ? "No matching examinations"
                  : "No examinations yet"}
              </h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-gray-500">
                {hasActiveFilters
                  ? "Try changing your search or filters to find an examination."
                  : `Create the first examination for ${categoryLabel}. Your examinations will appear here once created.`}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Clear Filters
                </button>
              ) : (
                <Link
                  href={createPath}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#a90000] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#800000]"
                >
                  <FaPlus />
                  Create First Examination
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
             <table className="w-full min-w-[1450px] border-collapse text-left">
                <thead>
                    <tr className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-5 py-4 font-semibold">Examination</th>
                      <th className="px-5 py-4 font-semibold">Session</th>
                     {!isCommonEntrance && (
                      <>
                        <th className="px-5 py-4 font-semibold">Term</th>
                        <th className="px-5 py-4 font-semibold">Assessment</th>
                      </>
                    )}
                      <th className="px-5 py-4 font-semibold">Subject / Classes</th>
                      <th className="px-5 py-4 font-semibold">Exam Date</th>
                      <th className="px-5 py-4 font-semibold">Availability</th>
                      <th className="px-5 py-4 font-semibold">Duration</th>
                      <th className="px-5 py-4 font-semibold">Questions</th>
                      <th className="px-5 py-4 font-semibold">Status</th>
                      <th className="px-5 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredExaminations.map((exam) => {
                    const status =
                      STATUS_STYLES[exam.status] || "bg-gray-100 text-gray-700";
                    const examId = getId(exam);
                    const isDraft = exam.status === "DRAFT";
                    const isBusy = actionLoadingId === examId;

                    return (
                      <tr
                        key={examId}
                        className="transition hover:bg-gray-50/80"
                      >
                        <td className="px-5 py-5">
                          <p className="max-w-[240px] font-semibold text-gray-900">
                            {exam.title || "Untitled examination"}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {getSourceSessionCount(exam)} source session(s)
                          </p>
                        </td>
                        <td className="px-5 py-5 text-sm text-gray-700">
                          {exam.examinationSession || "—"}
                        </td>
                        {!isCommonEntrance && (
                          <>
                            <td className="px-5 py-5 text-sm text-gray-700">
                              {formatTerm(exam.examinationTerm)}
                            </td>

                            <td className="px-5 py-5">
                              <span className="inline-flex whitespace-nowrap rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-[#a90000]">
                                {formatAssessmentType(
                                  exam.assessmentType,
                                  exam.assessmentNumber
                                )}
                              </span>
                            </td>
                          </>
                        )}
                        <td className="px-5 py-5">
                          <p className="max-w-[260px] font-medium text-gray-800">
                            {getExamSubjects(exam).join(", ") || "No subject"}
                          </p>
                          <p className="mt-1 max-w-[260px] text-xs text-gray-500">
                            {getExamClasses(exam)}
                          </p>
                        </td>
                        <td className="px-5 py-5 text-sm text-gray-700">
                          {formatDate(exam.examDate)}
                        </td>
                        <td className="px-5 py-5">
                          <p className="text-sm font-medium text-gray-700">
                            {formatDateTime(exam.availabilityStart)}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            to {formatDateTime(exam.availabilityEnd)}
                          </p>
                        </td>
                        <td className="px-5 py-5 text-sm text-gray-700">
                          {exam.durationMinutes
                            ? `${exam.durationMinutes} min`
                            : "—"}
                        </td>
                        <td className="px-5 py-5 text-sm font-semibold text-gray-800">
                          {getTotalExamQuestions(exam)}
                        </td>
                        <td className="px-5 py-5">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${status}`}
                          >
                            {(exam.status || "UNKNOWN").replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-5 py-5">
                          <div className="flex min-w-[190px] flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedExam(exam)}
                              title="View examination details"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-[#a90000] hover:bg-red-50 hover:text-[#a90000]"
                            >
                              <FaEye />
                              View
                            </button>

                            {isDraft ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(exam)}
                                  disabled={Boolean(actionLoadingId) || savingEdit}
                                  title="Edit draft examination"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                                >
                                  <FaEdit />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openConfirmation(exam, "publish")}
                                  disabled={Boolean(actionLoadingId)}
                                  title="Publish examination"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-semibold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <FaSpinner className="animate-spin" />
                                  ) : (
                                    <FaBullhorn />
                                  )}
                                  Publish
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openConfirmation(exam, "delete")}
                                  disabled={Boolean(actionLoadingId)}
                                  title="Delete draft examination"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <FaSpinner className="animate-spin" />
                                  ) : (
                                    <FaTrash />
                                  )}
                                  Delete
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-gray-400">
                                No draft actions
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="mt-5 text-xs leading-5 text-gray-500">
          Examination availability and student access must be enforced by the
          server. Only draft examinations can be edited, published, or deleted
          from this listing.
        </p>
      </div>

      {selectedExam && (
        <ExaminationDetailsModal
          exam={selectedExam}
          onClose={() => setSelectedExam(null)}
        />
      )}

      {editingExam && editForm && (
        <EditExaminationModal
          exam={editingExam}
          form={editForm}
          setForm={setEditForm}
          saving={savingEdit}
          onClose={closeEditModal}
          onSave={saveEdit}
        />
      )}

      {confirmation && (
        <ConfirmationModal
          type={confirmation.action}
          exam={confirmation.exam}
          busy={actionLoadingId === getId(confirmation.exam)}
          onCancel={() => {
            if (!actionLoadingId) setConfirmation(null);
          }}
          onConfirm={performExamAction}
        />
      )}
    </div>
  );
}
