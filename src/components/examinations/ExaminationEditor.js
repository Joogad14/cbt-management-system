"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FaArrowLeft,
  FaBookOpen,
  FaCheckCircle,
  FaClock,
  FaExclamationCircle,
  FaGraduationCap,
  FaInfoCircle,
  FaRandom,
  FaSave,
  FaSpinner,
  FaTrash,
} from "react-icons/fa";
import { useToast } from "@/context/ToastContext";

const API_URL = "/api/admin/examinations";
const TIME_ZONE = "Africa/Lagos";

function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function getName(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.name || value.title || "";
}

function getRecords(result, key) {
  if (Array.isArray(result?.[key])) return result[key];
  if (Array.isArray(result?.data?.[key])) return result.data[key];
  if (Array.isArray(result?.data)) return result.data;
  return [];
}

function toLagosISO(date, time) {
  if (!date || !time) return "";
  const parsed = new Date(`${date}T${time}:00+01:00`);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
}

function newSection(subject = "") {
  return {
    localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    subject,
    classes: [],
    questionSourceSessions: [],
    topics: [],
    useAllTopics: true,
    questionCount: "10",
  };
}

function Field({ label, children, help }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-gray-800">
        {label}
      </label>
      {children}
      {help && (
        <p className="mt-1 text-xs font-medium text-gray-600">
          {help}
        </p>
      )}
    </div>
  );
}


function Input({
  label,
  value,
  onChange,
  type = "text",
  required,
  min,
  help,
  placeholder,
}) {
  return (
    <Field label={label} help={help}>
      <input
        type={type}
        value={value}
        required={required}
        min={min}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      />
    </Field>
  );
}


function Section({ number, title, description, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex items-start gap-3 border-b border-gray-100 p-5 sm:p-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 font-bold text-[#a90000]">
          {number}
        </div>

        <div>
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>

          {description && (
            <p className="mt-1 text-sm leading-6 text-gray-600">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">{children}</div>
    </section>
  );
}

function CheckGrid({ items, selected, onToggle, emptyMessage }) {
  if (!items.length) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const isSelected = selected.includes(item.value);

        return (
          <label
            key={item.value}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
              isSelected
                ? "border-[#a90000] bg-red-50"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggle(item.value)}
              className="h-4 w-4 accent-[#a90000]"
            />

            <span className="text-sm text-gray-800">{item.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function SubjectSectionEditor({
  section,
  index,
  subjects,
  classes,
  category,
  onChange,
  requestJSON,
  lockSubject = false,
}) {
  const [loading, setLoading] = useState(false);
  const [sourceSessions, setSourceSessions] = useState([]);
  const [topics, setTopics] = useState([]);
  const [eligibleCount, setEligibleCount] = useState(0);
  const [optionsError, setOptionsError] = useState("");

  const update = (name, value) =>
    onChange({ ...section, [name]: value });

  const selectedSubject = subjects.find(
    (item) => getId(item) === section.subject
  );

  const subjectOptions = subjects
    .map((item) => ({
      value: getId(item),
      label: `${getName(item)}${item.code ? ` (${item.code})` : ""}`,
    }))
    .filter((item) => item.value);

  const classOptions = classes
    .map((item) => ({
      value: getId(item),
      label: `${getName(item)}${item.code ? ` (${item.code})` : ""}`,
    }))
    .filter((item) => item.value);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadOptions() {
      if (!section.subject) {
        if (!cancelled) {
          setSourceSessions([]);
          setTopics([]);
          setEligibleCount(0);
          setOptionsError("");
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setOptionsError("");

      try {
        const params = new URLSearchParams({
          category,
          mode: "options",
          subject: section.subject,
        });

        section.classes.forEach((id) =>
          params.append("classId", id)
        );

        section.questionSourceSessions.forEach((session) =>
          params.append("sourceSession", session)
        );
        params.set(
  "useAllTopics",
  String(section.useAllTopics)
);

section.topics.forEach((topic) =>
  params.append("topic", topic)
);

        const result = await requestJSON(
          `${API_URL}?${params.toString()}`,
          { signal: controller.signal }
        );

        if (cancelled) return;

        setSourceSessions(
          getRecords(result, "sourceSessions")
            .map((item) =>
              typeof item === "string"
                ? item
                : item.session || item.value || item.name || ""
            )
            .filter(Boolean)
        );

        setTopics(
          getRecords(result, "topics")
            .map((item) =>
              typeof item === "string"
                ? item
                : item.topic || item.name || item.value || ""
            )
            .filter(Boolean)
        );

        setEligibleCount(
          Number(
            result.eligibleQuestionCount ??
              result.data?.eligibleQuestionCount ??
              result.eligibleQuestions?.length ??
              result.data?.eligibleQuestions?.length ??
              0
          ) || 0
        );
      } catch (error) {
        if (!cancelled && error.name !== "AbortError") {
          setSourceSessions([]);
          setTopics([]);
          setEligibleCount(0);
          setOptionsError(
            error.message || "Unable to load question options."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadOptions();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
  category,
  section.subject,
  section.classes,
  section.questionSourceSessions,
  section.topics,
  section.useAllTopics,
  requestJSON,
]);

  function changeSubject(value) {
    onChange({
      ...section,
      subject: value,
      classes: [],
      questionSourceSessions: [],
      topics: [],
      useAllTopics: true,
    });
  }

  function toggleClass(id) {
    onChange({
      ...section,
      classes: section.classes.includes(id)
        ? section.classes.filter((item) => item !== id)
        : [...section.classes, id],
      questionSourceSessions: [],
      topics: [],
      useAllTopics: true,
    });
  }

  function toggleSession(session) {
    onChange({
      ...section,
      questionSourceSessions:
        section.questionSourceSessions.includes(session)
          ? section.questionSourceSessions.filter(
              (item) => item !== session
            )
          : [...section.questionSourceSessions, session],
      topics: [],
      useAllTopics: true,
    });
  }

  function toggleTopic(topic) {
    onChange({
      ...section,
      topics: section.topics.includes(topic)
        ? section.topics.filter((item) => item !== topic)
        : [...section.topics, topic],
    });
  }

  const topicOptions = topics.map((topic) => ({
    value: topic,
    label: topic,
  }));

  return (
    <div className="rounded-2xl border border-gray-200 p-4 sm:p-5">
      <div className="mb-5 flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#a90000]">
          <FaBookOpen />
        </div>

        <div className="min-w-0">
          <h3 className="font-bold text-gray-900">
            {lockSubject
              ? getName(selectedSubject) || `Subject section ${index + 1}`
              : `Subject section ${index + 1}`}
          </h3>

          <p className="mt-1 text-xs font-medium text-gray-600">
            Configure classes, question sources, topics and question
            count for this subject.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {lockSubject ? (
          <Field label="Selected subject">
            <div className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3">
              <FaCheckCircle className="shrink-0 text-[#a90000]" />

              <span className="text-sm font-semibold text-gray-800">
                {getName(selectedSubject) || "Selected subject"}
                {selectedSubject?.code
                  ? ` (${selectedSubject.code})`
                  : ""}
              </span>
            </div>
          </Field>
        ) : (
          <Field label="Subject">
            <select
              value={section.subject}
              required
              onChange={(e) => changeSubject(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            >
              <option value="">Select a subject</option>

              {subjectOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Classes / levels">
          <CheckGrid
            items={classOptions}
            selected={section.classes}
            onToggle={toggleClass}
            emptyMessage="No active classes are available for this category."
          />
        </Field>

        {!section.subject || section.classes.length === 0 ? (
          <div className="flex gap-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
            <FaInfoCircle className="mt-0.5 shrink-0" />

            <span>
              Select at least one class to load eligible Question Bank
              options for this subject.
            </span>
          </div>
        ) : loading ? (
          <div className="flex items-center gap-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            <FaSpinner className="animate-spin text-[#a90000]" />
            Loading eligible questions...
          </div>
        ) : (
          <>
            {optionsError && (
              <p className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                {optionsError}
              </p>
            )}

            <Field label="Question source sessions">
              <CheckGrid
                items={sourceSessions.map((item) => ({
                  value: item,
                  label: item,
                }))}
                selected={section.questionSourceSessions}
                onToggle={toggleSession}
                emptyMessage="No eligible active Question Bank sessions were found."
              />
            </Field>

            {section.questionSourceSessions.length > 0 && (
              <>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-3">
                  <input
                    type="checkbox"
                    checked={section.useAllTopics}
                    onChange={(e) =>
                      onChange({
                        ...section,
                        useAllTopics: e.target.checked,
                        topics: [],
                      })
                    }
                    className="h-4 w-4 accent-[#a90000]"
                  />

                  <span className="text-sm font-semibold text-gray-800">
                    Use all available topics
                  </span>
                </label>

                <Field label="Available topics">
  <CheckGrid
    items={topicOptions}
    selected={section.useAllTopics ? [] : section.topics}
    onToggle={toggleTopic}
    emptyMessage="No topics were found for the selected source sessions."
  />

  <p className="mt-2 text-xs font-medium text-gray-600">
    {section.useAllTopics
      ? "All available topics are included. Uncheck 'Use all available topics' to select specific topics."
      : "Select one or more topics to determine which questions are eligible."}
  </p>
</Field>

                <div className="rounded-xl border border-red-100 bg-red-50/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-gray-700">
                      Eligible active questions
                    </span>

                    <span className="text-2xl font-bold text-[#a90000]">
                      {eligibleCount}
                    </span>
                  </div>

                  <div className="mt-4">
                    <Input
                      label="Questions in this section"
                      type="number"
                      min="1"
                      required
                      value={section.questionCount}
                      onChange={(value) =>
                        update("questionCount", value)
                      }
                      help={`Maximum currently available: ${eligibleCount}.`}
                    />
                  </div>

                  {Number(section.questionCount) > eligibleCount && (
                    <p className="mt-2 text-sm text-red-700">
                      The requested question count exceeds the eligible
                      questions.
                    </p>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function ExaminationEditor({
  category = "SCHOOL_STUDENTS",
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const isCommonEntrance = category === "COMMON_ENTRANCE";

  const categoryLabel = isCommonEntrance
    ? "Common Entrance"
    : "School Students";

  const listPath = isCommonEntrance
    ? "/admin/examinations/common-entrance"
    : "/admin/examinations/school-students";

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initialError, setInitialError] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [originalExaminations, setOriginalExaminations] = useState([]);
const [loadingRetakeOptions, setLoadingRetakeOptions] = useState(false);

  const [form, setForm] = useState({
  title: "",
  description: "",
  examinationSession: "",
    ...(isCommonEntrance
    ? {}
    : {
        examinationTerm: "FIRST_TERM",
        assessmentType: "TEST",
        assessmentNumber: "1",
        isRetakeExamination: false,
        originalExamination: "",
      }),
  sections: isCommonEntrance ? [] : [newSection()],
    examDate: "",
    availabilityStartDate: "",
    availabilityStartTime: "08:00",
    availabilityEndDate: "",
    availabilityEndTime: "15:00",
    durationMinutes: "30",
    closingBehavior: "HARD_CLOSE",
    shuffleQuestions: true,
    shuffleOptions: true,
  });

  const updateForm = useCallback((name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }, []);

  const requestJSON = useCallback(async (url, options = {}) => {
    const token = localStorage.getItem("adminToken");

    if (!token) {
      window.location.assign("/admin/login");
      throw new Error(
        "Your admin session has expired. Please sign in again."
      );
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      cache: "no-store",
    });

    const result = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("admin");
      window.location.assign("/admin/login");

      throw new Error(
        result.message ||
          "You are not authorized to manage examinations."
      );
    }

    if (!response.ok || result.success === false) {
      throw new Error(
        result.message ||
          result.error ||
          "The request could not be completed."
      );
    }

    return result;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function loadInitialOptions() {
      try {
        const params = new URLSearchParams({
          category,
          mode: "options",
        });

        const result = await requestJSON(
          `${API_URL}?${params.toString()}`,
          { signal: controller.signal }
        );

        if (cancelled) return;

        setSubjects(
          getRecords(result, "subjects").filter(
            (item) => item.isActive !== false
          )
        );

        setClasses(
          getRecords(result, "classes").filter(
            (item) => item.isActive !== false
          )
        );
      } catch (error) {
        if (!cancelled && error.name !== "AbortError") {
          setInitialError(
            error.message || "Unable to load examination setup."
          );
        }
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    }

    loadInitialOptions();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [category, requestJSON]);

  useEffect(() => {
  if (isCommonEntrance) return;

  let cancelled = false;
  const controller = new AbortController();

  async function loadRetakeOptions() {
    setLoadingRetakeOptions(true);

    try {
      const params = new URLSearchParams({
        category: "SCHOOL_STUDENTS",
        mode: "retake-options",
      });

      const result = await requestJSON(
        `${API_URL}?${params.toString()}`,
        { signal: controller.signal }
      );

      if (cancelled) return;

      setOriginalExaminations(
        getRecords(result, "examinations")
      );
    } catch (error) {
      if (!cancelled && error.name !== "AbortError") {
        showToast(
          error.message || "Unable to load original examinations.",
          "error"
        );
      }
    } finally {
      if (!cancelled) {
        setLoadingRetakeOptions(false);
      }
    }
  }

  loadRetakeOptions();

  return () => {
    cancelled = true;
    controller.abort();
  };
}, [category, isCommonEntrance, requestJSON, showToast]);

  const selectedSubjectIds = useMemo(
    () => form.sections.map((section) => section.subject),
    [form.sections]
  );

  const totalQuestionCount = useMemo(
    () =>
      form.sections.reduce(
        (sum, section) =>
          sum + (Number(section.questionCount) || 0),
        0
      ),
    [form.sections]
  );

  function toggleCommonEntranceSubject(subjectId) {
    setForm((previous) => {
      const alreadySelected = previous.sections.some(
        (section) => section.subject === subjectId
      );

      if (alreadySelected) {
        return {
          ...previous,
          sections: previous.sections.filter(
            (section) => section.subject !== subjectId
          ),
        };
      }

      return {
        ...previous,
        sections: [
          ...previous.sections,
          newSection(subjectId),
        ],
      };
    });
  }

  function updateSection(index, nextSection) {
    setForm((previous) => ({
      ...previous,
      sections: previous.sections.map((section, i) =>
        i === index ? nextSection : section
      ),
    }));
  }

  function removeSchoolSection() {
    setForm((previous) => ({
      ...previous,
      sections: [newSection()],
    }));
  }

  function validateForm() {
    if (!form.title.trim()) {
      return "Enter an examination title.";
    }

    if (!form.examinationSession.trim()) {
      return "Enter the examination session.";
    }
    if (!isCommonEntrance && form.isRetakeExamination) {
  if (!form.originalExamination) {
    return "Select the original examination for this retake.";
  }

  if (
    !originalExaminations.some(
      (exam) => exam._id === form.originalExamination
    )
  ) {
    return "The selected original examination is no longer available.";
  }
}
    if (!isCommonEntrance) {
  if (!form.examinationTerm) {
    return "Select an academic term.";
  }

  if (
    ![
      "TEST",
      "QUIZ",
      "NORMAL_EXAMINATION",
      "MOCK_EXAMINATION",
    ].includes(form.assessmentType)
  ) {
    return "Select a valid assessment type.";
  }

  const assessmentNumber = Number(form.assessmentNumber);

  if (
    !Number.isInteger(assessmentNumber) ||
    assessmentNumber < 1
  ) {
    return "Enter a valid assessment number.";
  }

  if (
    ["NORMAL_EXAMINATION", "MOCK_EXAMINATION"].includes(
      form.assessmentType
    ) &&
    assessmentNumber !== 1
  ) {
    return "Normal examinations and mock examinations must use assessment number 1.";
  }
}

    if (isCommonEntrance && form.sections.length < 2) {
      return "Select at least two subjects for the Common Entrance examination.";
    }

    if (!isCommonEntrance && form.sections.length !== 1) {
      return "A School Examination must contain exactly one subject.";
    }

    const selectedSubjects = form.sections
      .map((section) => section.subject)
      .filter(Boolean);

    if (selectedSubjects.length !== form.sections.length) {
      return "Select a subject for every section.";
    }

    if (new Set(selectedSubjects).size !== selectedSubjects.length) {
      return "Each section must use a different subject.";
    }

    for (let i = 0; i < form.sections.length; i += 1) {
      const section = form.sections[i];
      const label = isCommonEntrance
        ? getName(
            subjects.find(
              (item) => getId(item) === section.subject
            )
          ) || `Subject ${i + 1}`
        : "School Examination";

      if (!section.classes.length) {
        return `${label}: select at least one class.`;
      }

      if (!section.questionSourceSessions.length) {
        return `${label}: select at least one source session.`;
      }

      const count = Number(section.questionCount);

      if (!Number.isInteger(count) || count < 1) {
        return `${label}: enter a valid question count.`;
      }

      if (!section.useAllTopics && !section.topics.length) {
        return `${label}: select at least one topic or choose all topics.`;
      }
    }

    if (!form.examDate) {
      return "Choose the examination date.";
    }

    if (
      !form.availabilityStartDate ||
      !form.availabilityEndDate
    ) {
      return "Choose both availability dates.";
    }

    if (
      !form.availabilityStartTime ||
      !form.availabilityEndTime
    ) {
      return "Choose both availability times.";
    }

    const duration = Number(form.durationMinutes);

    if (!Number.isInteger(duration) || duration < 1) {
      return "Enter a valid examination duration.";
    }

    const startISO = toLagosISO(
      form.availabilityStartDate,
      form.availabilityStartTime
    );

    const endISO = toLagosISO(
      form.availabilityEndDate,
      form.availabilityEndTime
    );

    const opens = new Date(startISO);
    const closes = new Date(endISO);

    if (
      !startISO ||
      !endISO ||
      Number.isNaN(opens.getTime()) ||
      Number.isNaN(closes.getTime())
    ) {
      return "One or more dates or times are invalid.";
    }

    if (closes <= opens) {
      return "The closing time must be after the opening time.";
    }

    return "";
  }

  async function handleSave(event) {
    event.preventDefault();

    const validationError = validateForm();

    if (validationError) {
      showToast(validationError, "error");
      return;
    }

    setSaving(true);

    try {
      const normalizedSections = form.sections.map((section) => ({
        subject: section.subject,
        classes: section.classes,
        questionSourceSessions: section.questionSourceSessions,
        topics: section.useAllTopics ? [] : section.topics,
        useAllTopics: section.useAllTopics,
        questionCount: Number(section.questionCount),
      }));

      const payload = {
        category,
        title: form.title.trim(),
        description: form.description.trim(),
        examinationSession: form.examinationSession.trim(),
        ...(!isCommonEntrance
  ? {
      examinationTerm: form.examinationTerm,
      assessmentType: form.assessmentType,
      isRetakeExamination: form.isRetakeExamination,
originalExamination: form.isRetakeExamination
  ? form.originalExamination
  : null,
      ...( ["TEST", "QUIZ"].includes(form.assessmentType)
        ? {
            assessmentNumber: Number(form.assessmentNumber),
          }
        : {}),
    }
  : {}),
        examDate: toLagosISO(form.examDate, "12:00"),
        availabilityStart: toLagosISO(
          form.availabilityStartDate,
          form.availabilityStartTime
        ),
        availabilityEnd: toLagosISO(
          form.availabilityEndDate,
          form.availabilityEndTime
        ),
        durationMinutes: Number(form.durationMinutes),
        timeZone: TIME_ZONE,
        closingBehavior: form.closingBehavior,
        shuffleQuestions: form.shuffleQuestions,
        shuffleOptions: form.shuffleOptions,
        questionCount: totalQuestionCount,
        ...(isCommonEntrance
          ? {
              subjectSections: normalizedSections,
            }
          : {
              subject: normalizedSections[0].subject,
              classes: normalizedSections[0].classes,
              questionSourceSessions:
                normalizedSections[0].questionSourceSessions,
              topics: normalizedSections[0].topics,
              useAllTopics: normalizedSections[0].useAllTopics,
              questionCount: normalizedSections[0].questionCount,
            }),
      };

      const result = await requestJSON(API_URL, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      showToast(
        result.message || "Examination draft created successfully.",
        "success"
      );

      router.push(listPath);
      router.refresh();
    } catch (error) {
      showToast(
        error.message || "Unable to save the examination.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadingInitial) {
    return (
      <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-gray-500">
        <FaSpinner className="animate-spin text-xl text-[#a90000]" />
        Loading examination setup...
      </div>
    );
  }

  if (initialError) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
        <FaExclamationCircle className="mx-auto mb-3 text-3xl text-red-600" />

        <h2 className="text-lg font-bold text-gray-900">
          Unable to load examination setup
        </h2>

        <p className="mt-2 text-sm text-gray-600">
          {initialError}
        </p>

        <Link
          href={listPath}
          className="mt-5 inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
        >
          <FaArrowLeft />
          Back to Examinations
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-7">
          <Link
            href={listPath}
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-[#a90000]"
          >
            <FaArrowLeft />
            Back to {categoryLabel} Examinations
          </Link>

          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-xl text-[#a90000]">
              {isCommonEntrance ? (
                <FaBookOpen />
              ) : (
                <FaGraduationCap />
              )}
            </div>

            <div>
              <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                Create Examination
              </h1>

              <p className="mt-2 text-sm text-gray-600">
                Configure a new examination for{" "}
                <strong>{categoryLabel}</strong>. It will be saved as a
                draft.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <Section
            number="01"
            title="Examination details"
            description="Set the title, academic session, and instructions."
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  label="Examination title"
                  value={form.title}
                  onChange={(value) => updateForm("title", value)}
                  required
                  placeholder="e.g. First Term Examination"
                />
              </div>

              <Input
                label="Examination session"
                value={form.examinationSession}
                onChange={(value) =>
                  updateForm("examinationSession", value)
                }
                required
                placeholder="e.g. 2026/2027"
              />

      {!isCommonEntrance && (
  <>
  <div className="sm:col-span-2 space-y-4 rounded-xl border border-red-100 bg-red-50/50 p-4">
  <label className="flex cursor-pointer items-start gap-3">
    <input
      type="checkbox"
      checked={form.isRetakeExamination}
      onChange={(e) => {
        setForm((previous) => ({
          ...previous,
          isRetakeExamination: e.target.checked,
          originalExamination: "",
        }));
      }}
      className="mt-1 h-4 w-4 accent-[#a90000]"
    />

    <span>
      <strong className="block text-sm text-gray-900">
        Create as a retake examination
      </strong>
      <span className="mt-1 block text-xs leading-5 text-gray-600">
        Link this examination to an existing School Students examination.
        Students selected for the retake will receive new examination passwords.
      </span>
    </span>
  </label>

  {form.isRetakeExamination && (
    <Field label="Original examination">
      <select
        value={form.originalExamination}
        onChange={(e) =>
          updateForm("originalExamination", e.target.value)
        }
        required
        disabled={loadingRetakeOptions}
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10 disabled:bg-gray-100 disabled:text-gray-500"
      >
        <option value="">
          {loadingRetakeOptions
            ? "Loading original examinations..."
            : "Select the original examination"}
        </option>

        {originalExaminations.map((exam) => (
          <option key={exam._id} value={exam._id}>
            {exam.title} — {exam.examinationSession}
            {exam.examinationTerm
              ? ` — ${exam.examinationTerm.replaceAll("_", " ")}`
              : ""}
          </option>
        ))}
      </select>

      {!loadingRetakeOptions &&
        originalExaminations.length === 0 && (
          <p className="mt-2 text-xs text-amber-700">
            No eligible original examinations are available.
          </p>
        )}
    </Field>
  )}
</div>


    <Field label="Academic term">
      <select
        value={form.examinationTerm}
        onChange={(e) =>
          updateForm("examinationTerm", e.target.value)
        }
        required
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      >
        <option value="FIRST_TERM">First Term</option>
        <option value="SECOND_TERM">Second Term</option>
        <option value="THIRD_TERM">Third Term</option>
        <option value="SUMMER_TERM">Summer Term</option>
      </select>
    </Field>

    <Field label="Assessment type">
      <select
        value={form.assessmentType}
        onChange={(e) => {
          const value = e.target.value;

          setForm((previous) => ({
            ...previous,
            assessmentType: value,
            assessmentNumber:
              value === "NORMAL_EXAMINATION" ||
              value === "MOCK_EXAMINATION"
                ? "1"
                : previous.assessmentNumber,
          }));
        }}
        required
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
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
    </Field>

    {(form.assessmentType === "TEST" ||
      form.assessmentType === "QUIZ") && (
      <Input
        label={
          form.assessmentType === "TEST"
            ? "Test number"
            : "Quiz number"
        }
        type="number"
        min="1"
        required
        value={form.assessmentNumber}
        onChange={(value) =>
          updateForm("assessmentNumber", value)
        }
        help="Enter the number assigned to this assessment."
      />
    )}
  </>
)}

              <Field label="Examination category">
                <div className="rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-900">
                   {categoryLabel}
                </div>
              </Field>

              <div className="sm:col-span-2">
                <Field label="Instructions / description">
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) =>
                      updateForm("description", e.target.value)
                    }
                    placeholder="Enter instructions students should read before starting..."
                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                  />
                </Field>
              </div>
            </div>
          </Section>

          <Section
            number="02"
            title={
              isCommonEntrance
                ? "Select examination subjects"
                : "Subject and Question Bank"
            }
            description={
              isCommonEntrance
                ? "Select at least two subjects. Each selected subject automatically receives its own question settings below."
                : "Choose the subject, eligible classes, source sessions, topics, and question count."
            }
          >
            {isCommonEntrance && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Available Common Entrance subjects
                    </h3>

                    <p className="mt-1 text-sm text-gray-600">
                      Tick a subject to include it. Untick it to remove
                      it from this examination.
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                      selectedSubjectIds.length >= 2
                        ? "bg-green-50 text-green-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {selectedSubjectIds.length} selected
                  </span>
                </div>

                {subjects.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
                    No active Common Entrance subjects are available.
                    Add or activate subjects for this category before
                    creating the examination.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {subjects.map((subject) => {
                      const subjectId = getId(subject);
                      const isSelected =
                        selectedSubjectIds.includes(subjectId);

                      return (
                        <label
                          key={subjectId}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                            isSelected
                              ? "border-[#a90000] bg-red-50 shadow-sm"
                              : "border-gray-200 bg-white hover:border-red-200 hover:bg-gray-50"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() =>
                              toggleCommonEntranceSubject(subjectId)
                            }
                            className="h-5 w-5 shrink-0 accent-[#a90000]"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-gray-900">
                              {getName(subject)}
                            </span>

                            {subject.code && (
                              <span className="mt-1 block text-xs font-medium text-gray-600">
                                Code: {subject.code}
                              </span>
                            )}
                          </span>

                          {isSelected && (
                            <FaCheckCircle className="shrink-0 text-[#a90000]" />
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}

                {selectedSubjectIds.length < 2 && (
                  <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <FaInfoCircle className="mt-0.5 shrink-0" />

                    <span>
                      Select at least two different subjects. Their
                      individual settings will appear below.
                    </span>
                  </div>
                )}
              </div>
            )}

            {!isCommonEntrance && (
              <>
              <SubjectSectionEditor
                key={form.sections[0]?.localId || "school-subject"}
                section={form.sections[0] || newSection()}
                index={0}
                subjects={subjects}
                classes={classes}
                category={category}
                requestJSON={requestJSON}
                onChange={(next) => updateSection(0, next)}
                lockSubject={false}
              />
              </>
            )}

            {isCommonEntrance && form.sections.length > 0 && (
              <div className="space-y-5 border-t border-gray-100 pt-5">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Subject-specific settings
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-gray-600">
                    Configure the classes, source sessions, topics and
                    number of questions separately for each selected
                    subject.
                  </p>
                </div>

                {form.sections.map((section, index) => (
                  <div key={section.localId}>
                    <SubjectSectionEditor
                      section={section}
                      index={index}
                      subjects={subjects}
                      classes={classes}
                      category={category}
                      requestJSON={requestJSON}
                      lockSubject
                      onChange={(next) =>
                        updateSection(index, next)
                      }
                    />

                    <button
                      type="button"
                      onClick={() =>
                        toggleCommonEntranceSubject(section.subject)
                      }
                      className="mt-2 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                    >
                      <FaTrash />
                      Remove {getName(
                        subjects.find(
                          (item) => getId(item) === section.subject
                        )
                      ) || "subject"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!isCommonEntrance &&
              form.sections.length === 0 && (
                <button
                  type="button"
                  onClick={removeSchoolSection}
                  className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700"
                >
                  Reset subject selection
                </button>
              )}

            <div className="rounded-2xl border border-red-100 bg-red-50/70 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    Total questions across the examination
                  </p>

                  <p className="mt-1 text-xs text-gray-600">
                    {isCommonEntrance
                      ? "Candidates navigate between selected subjects under one overall timer."
                      : "Total questions for the selected subject."}
                  </p>
                </div>

                <span className="text-3xl font-bold text-[#a90000]">
                  {totalQuestionCount}
                </span>
              </div>
            </div>
          </Section>

          
<Section
  number="03"
  title="Schedule and timing"
  description="Set the examination date and availability window."
>
  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
    <Input
      label="Examination date"
      type="date"
      value={form.examDate}
      onChange={(value) => updateForm("examDate", value)}
      required
    />

    <Input
      label="Duration (minutes)"
      type="number"
      min="1"
      value={form.durationMinutes}
      onChange={(value) =>
        updateForm("durationMinutes", value)
      }
      required
      help="One overall timer applies to the complete examination."
    />

    <Field label="Availability opens — date">
      <input
        type="date"
        required
        value={form.availabilityStartDate}
        onChange={(e) =>
          updateForm("availabilityStartDate", e.target.value)
        }
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      />

      <input
        type="time"
        required
        value={form.availabilityStartTime}
        onChange={(e) =>
          updateForm("availabilityStartTime", e.target.value)
        }
        className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      />
    </Field>

    <Field label="Availability closes — date">
      <input
        type="date"
        min={form.availabilityStartDate || undefined}
        required
        value={form.availabilityEndDate}
        onChange={(e) =>
          updateForm("availabilityEndDate", e.target.value)
        }
        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      />

      <input
        type="time"
        required
        value={form.availabilityEndTime}
        onChange={(e) =>
          updateForm("availabilityEndTime", e.target.value)
        }
        className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-900 outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
      />
    </Field>
  </div>

  <div className="flex gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
    <FaClock className="mt-0.5 shrink-0 text-blue-700" />

    <div>
      <p className="text-sm font-semibold text-blue-900">
        Time zone: Africa/Lagos (WAT)
      </p>

      <p className="mt-1 text-xs leading-5 text-blue-800">
        The availability window determines when students can
        start. The duration controls their examination
        countdown.
      </p>
    </div>
  </div>
</Section>


          <Section
            number="04"
            title="Examination settings"
            description="Configure randomization and behaviour when time expires."
          >
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4">
              <input
                type="checkbox"
                checked={form.shuffleQuestions}
                onChange={(e) =>
                  updateForm("shuffleQuestions", e.target.checked)
                }
                className="mt-1 h-4 w-4 accent-[#a90000]"
              />

              <span className="text-sm">
                <strong className="flex items-center gap-2 text-gray-900">
                  <FaRandom className="text-[#a90000]" />
                  Shuffle question order
                </strong>

                <span className="mt-1 block text-xs font-medium text-gray-700">
                  Randomize the selected question order when supported
                  by the attempt workflow.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4">
              <input
                type="checkbox"
                checked={form.shuffleOptions}
                onChange={(e) =>
                  updateForm("shuffleOptions", e.target.checked)
                }
                className="mt-1 h-4 w-4 accent-[#a90000]"
              />

              <span className="text-sm">
                <strong className="text-gray-900">Shuffle answer options</strong>

                <span className="mt-1 block text-xs font-medium text-gray-700">
                  Randomize options while preserving correct-answer
                  mapping.
                </span>
              </span>
            </label>

            <Field label="When time expires">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    value: "HARD_CLOSE",
                    label: "Close immediately",
                    detail:
                      "End the attempt when its time limit expires.",
                  },
                  {
                    value: "FINISH_DURATION",
                    label: "Allow current attempts to finish",
                    detail:
                      "Existing attempts may finish their allotted duration if the server supports this rule.",
                  },
                ].map((item) => (
                  <label
                    key={item.value}
                    className={`cursor-pointer rounded-xl border p-4 ${
                      form.closingBehavior === item.value
                        ? "border-[#a90000] bg-red-50"
                        : "border-gray-200"
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="closingBehavior"
                        checked={form.closingBehavior === item.value}
                        onChange={() =>
                          updateForm("closingBehavior", item.value)
                        }
                        className="mt-1 accent-[#a90000]"
                      />

                      <span>
                        <strong className="block text-sm text-gray-800">
                          {item.label}
                        </strong>

                        <span className="mt-1 block text-xs font-medium leading-5 text-gray-600">
                          {item.detail}
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </Field>
          </Section>

          <div className="sticky bottom-0 z-10 -mx-4 border-t border-gray-200 bg-white/95 p-4 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:rounded-2xl lg:border lg:bg-white lg:p-5">
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Link
                href={listPath}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#a90000] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#800000] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <FaSpinner className="animate-spin" />
                    Saving draft...
                  </>
                ) : (
                  <>
                    <FaSave />
                    Save Examination Draft
                  </>
                )}
              </button>
            </div>

            <p className="mt-3 flex items-start gap-2 text-xs font-medium leading-5 text-gray-600">
              <FaCheckCircle className="mt-0.5 shrink-0 text-green-600" />
              Saving creates a draft only. Students cannot access it
              until it is validated and published.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}