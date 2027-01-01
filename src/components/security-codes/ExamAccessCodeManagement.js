
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaKey,
  FaSearch,
  FaSyncAlt,
  FaShieldAlt,
  FaClipboardList,
  FaUsers,
  FaExclamationCircle,
  FaTimes,
  FaCopy,
  FaEye,
  FaEyeSlash,
  FaRedo,
  FaDownload,
  FaCalendarAlt,
  FaCheckCircle,
  FaInfoCircle,
  FaLock,
  FaUserCheck,
  FaCheck,
} from "react-icons/fa";
import { useToast } from "@/context/ToastContext";

const API_URL = "/api/admin/security-codes";
const FINISHED_ATTEMPT_STATUSES = ["SUBMITTED", "EXPIRED", "VOIDED"];

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status) {
  const value = String(status || "").toUpperCase();

  if (["PUBLISHED", "IN_PROGRESS", "ONGOING"].includes(value)) {
    return "bg-green-100 text-green-800";
  }

  if (["COMPLETED", "CLOSED", "ENDED"].includes(value)) {
    return "bg-gray-100 text-gray-700";
  }

  if (["DRAFT", "SCHEDULED"].includes(value)) {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-gray-100 text-gray-700";
}

function statusLabel(status) {
  return String(status || "UNKNOWN")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function downloadCSV(filename, rows) {
  if (!rows?.length) return;

  const escapeCSV = (value) => {
    const text = String(value ?? "");
    return `"${text.replaceAll('"', '""')}"`;
  };

  const csv = rows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function hasDisplayedAttempt(student) {
  if (student?.isRetakeExamination && student?.hasRetakeAttempt) {
    return true;
  }

  return Boolean(student?.hasPreviousAttempt);
}

function getDisplayedAttemptStatus(student) {
  if (student?.isRetakeExamination && student?.hasRetakeAttempt) {
    return student?.retakeAttemptStatus;
  }

  return student?.previousAttemptStatus;
}

function getAttemptLabel(student) {
  if (!hasDisplayedAttempt(student)) {
    return "No previous attempt";
  }

  return statusLabel(getDisplayedAttemptStatus(student) || "UNKNOWN");
}

function getDisplayedAttemptNumber(student) {
  if (student?.isRetakeExamination && student?.hasRetakeAttempt) {
    return student?.retakeAttemptNumber;
  }

  return student?.previousAttemptNumber;
}

function getDisplayedScore(student) {
  if (student?.isRetakeExamination && student?.hasRetakeAttempt) {
    return student?.retakeScore;
  }

  return student?.previousScore;
}

function getDisplayedPercentage(student) {
  if (student?.isRetakeExamination && student?.hasRetakeAttempt) {
    return student?.retakePercentage;
  }

  return student?.previousPercentage;
}

function isFinishedAttempt(student) {
  return (
    hasDisplayedAttempt(student) &&
    FINISHED_ATTEMPT_STATUSES.includes(
      String(getDisplayedAttemptStatus(student) || "").toUpperCase()
    )
  );
}

function shouldShowAuthorizationControl(student, category) {
  if (category === "COMMON_ENTRANCE") {
    return (
      student?.hasPreviousCommonEntranceAttempt === true ||
      student?.hasCompletedAttemptInCurrentExamWindow === true
    );
  }

  return isFinishedAttempt(student);
}


function isAuthorizedForSelectedExamination(student, category) {
  if (category === "COMMON_ENTRANCE") {
    return student?.isAuthorizedForCurrentExamination === true;
  }

  return student?.retakeAuthorized === true;
}

function isWithinAccessWindow(exam) {
  if (!exam) return false;

  const status = String(exam.status || "").toUpperCase();

  if (!["PUBLISHED", "IN_PROGRESS", "ONGOING"].includes(status)) {
    return false;
  }

  const now = Date.now();
  const start = exam.availabilityStart
    ? new Date(exam.availabilityStart).getTime()
    : null;
  const end = exam.availabilityEnd
    ? new Date(exam.availabilityEnd).getTime()
    : null;

  if (start !== null && !Number.isFinite(start)) return false;
  if (end !== null && !Number.isFinite(end)) return false;

  return (
    (start === null || now >= start) &&
    (end === null || now < end)
  );
}

export default function ExamAccessCodeManagement({ category }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [examinations, setExaminations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const [selectedExam, setSelectedExam] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [activeAction, setActiveAction] = useState("");

  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  const [credentials, setCredentials] = useState([]);
  const [credentialTitle, setCredentialTitle] = useState("");
  const [showCredentials, setShowCredentials] = useState(false);
  const [revealedPasswords, setRevealedPasswords] = useState({});

  const [confirmation, setConfirmation] = useState(null);

  const [retakeStudent, setRetakeStudent] = useState(null);
  const [retakeReason, setRetakeReason] = useState("");
  const [retakeConfirmed, setRetakeConfirmed] = useState(false);

  const [sessionExpired, setSessionExpired] = useState(false);

  const categoryLabel =
    category === "COMMON_ENTRANCE" ? "Common Entrance" : "School Students";

  const expireSession = useCallback(() => {
  setSessionExpired(true);

  if (typeof window !== "undefined") {
    window.localStorage.removeItem("adminToken");
    window.localStorage.removeItem("admin");

    // Avoid dispatching a router action before initialization.
    window.location.replace("/admin/login");
  }
}, []);

  const getAdminToken = useCallback(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("adminToken");
  }, []);

  const handleUnauthorized = useCallback(
    (response) => {
      if (response.status === 401 || response.status === 403) {
        expireSession();
        return true;
      }

      return false;
    },
    [expireSession]
  );

  const requestJSON = useCallback(
    async (url, options = {}) => {
      const token = getAdminToken();

      if (!token) {
        expireSession();
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.body ? { "Content-Type": "application/json" } : {}),
          ...options.headers,
        },
        cache: "no-store",
      });

      if (handleUnauthorized(response)) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "The request could not be completed.");
      }

      return data;
    },
    [expireSession, getAdminToken, handleUnauthorized]
  );

  const loadExaminations = useCallback(
    async (isRefresh = false) => {
      if (sessionExpired) return;

      if (isRefresh) setRefreshing(true);

      try {
        const data = await requestJSON(
          `${API_URL}?category=${encodeURIComponent(category)}`,
          { method: "GET" }
        );

        setExaminations(Array.isArray(data.examinations) ? data.examinations : []);
      } catch (error) {
        if (!sessionExpired) {
          showToast(
            error.message || "Unable to load examinations.",
            "error"
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category, requestJSON, sessionExpired, showToast]
  );

  const loadStudents = useCallback(
    async (exam) => {
      if (!exam || sessionExpired) return;

      setStudentsLoading(true);
      setStudents([]);
      setSelectedStudentIds([]);
      setStudentSearch("");

      try {
        const data = await requestJSON(
          `${API_URL}?category=${encodeURIComponent(
            category
          )}&examinationId=${encodeURIComponent(exam._id)}`,
          { method: "GET" }
        );

       const loadedStudents = Array.isArray(data.students)
  ? data.students.map((student) => ({
      ...student,
      isRetakeExamination:
        exam.isRetakeExamination === true,
    }))
  : [];

setStudents(loadedStudents);

const shouldAutoSelectSchoolRetake =
  category === "SCHOOL_STUDENTS" &&
  exam.isRetakeExamination === true;

const shouldAutoSelectCommonEntrance =
  category === "COMMON_ENTRANCE";

if (shouldAutoSelectSchoolRetake) {
  setSelectedStudentIds(
    loadedStudents
      .filter((student) => !student.hasPreviousAttempt)
      .map((student) => String(student._id))
  );
} else if (shouldAutoSelectCommonEntrance) {
  setSelectedStudentIds(
    loadedStudents
      .filter(
        (student) =>
          student.hasPreviousCommonEntranceAttempt !== true
      )
      .map((student) => String(student._id))
  );
} else {
  setSelectedStudentIds([]);
}
      } catch (error) {
        if (!sessionExpired) {
          showToast(error.message || "Unable to load students.", "error");
        }
      } finally {
        setStudentsLoading(false);
      }
    },
    [category, requestJSON, sessionExpired, showToast]
  );

 useEffect(() => {
  let cancelled = false;

  async function initialize() {
    setLoading(true);

    try {
      const token = window.localStorage.getItem("adminToken");

      if (!token) {
        window.localStorage.removeItem("admin");
        window.location.replace("/admin/login");
        return;
      }

      const response = await fetch(
        `${API_URL}?category=${encodeURIComponent(category)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        }
      );

      if (response.status === 401 || response.status === 403) {
        window.localStorage.removeItem("adminToken");
        window.localStorage.removeItem("admin");
        window.location.replace("/admin/login");
        return;
      }

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Unable to load examinations."
        );
      }

      if (!cancelled) {
        setExaminations(
          Array.isArray(data.examinations)
            ? data.examinations
            : []
        );
      }
    } catch (error) {
      if (!cancelled) {
        showToast(
          error.message || "Unable to load examinations.",
          "error"
        );
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  initialize();

  return () => {
    cancelled = true;
  };
}, [category, showToast]);

  const postAction = useCallback(
    async (payload) => {
      return requestJSON(API_URL, {
        method: "POST",
        body: JSON.stringify({
          category,
          ...payload,
        }),
      });
    },
    [category, requestJSON]
  );

  const filteredExaminations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return examinations;

    return examinations.filter((exam) => {
      const searchable = [
        exam.title,
        exam.subjectName,
        exam.examinationSession,
        exam.status,
        ...(Array.isArray(exam.classNames) ? exam.classNames : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [examinations, search]);

  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();

    if (!query) return students;

    return students.filter((student) =>
      [
        student.studentId,
        student.fullName,
        student.currentClass,
        student.previousAttemptStatus,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [students, studentSearch]);

 const eligibleFilteredStudents = useMemo(() => {
  if (!selectedExam || !isWithinAccessWindow(selectedExam)) {
    return [];
  }

  return filteredStudents;
}, [filteredStudents, selectedExam]);

const allVisibleSelected =
  eligibleFilteredStudents.length > 0 &&
  eligibleFilteredStudents.every((student) =>
    selectedStudentIds.includes(String(student._id))
  );

  const stats = useMemo(() => {
    const published = examinations.filter((exam) =>
      ["PUBLISHED", "IN_PROGRESS", "ONGOING"].includes(
        String(exam.status || "").toUpperCase()
      )
    ).length;

    const activeCodes = examinations.filter(
      (exam) => exam.hasSecurityCode
    ).length;

    const issuedPasswords = examinations.reduce(
      (total, exam) =>
        total + Number(exam.generatedStudentPasswordCount || 0),
      0
    );

    return {
      total: examinations.length,
      published,
      activeCodes,
      issuedPasswords,
    };
  }, [examinations]);

  const openManage = (exam) => {
    setSelectedExam(exam);
    setStudents([]);
    setSelectedStudentIds([]);
    setStudentSearch("");
    loadStudents(exam);
  };

  const closeManage = () => {
    if (processing) return;

    setSelectedExam(null);
    setStudents([]);
    setSelectedStudentIds([]);
  };

  const handleGenerateCode = (exam) => {
    if (!exam) return;

    if (exam.hasSecurityCode) {
      showToast(
        "An active security code already exists. The current API does not allow replacing it.",
        "warning"
      );
      return;
    }

    if (!isWithinAccessWindow(exam)) {
      showToast(
        "The examination must be published and within its availability window.",
        "warning"
      );
      return;
    }

    setConfirmation({
      type: "generateCode",
      exam,
      title: "Generate examination security code?",
      message:
        "A new security code will be generated for this examination. Share it only with authorized students.",
      buttonLabel: "Generate Code",
    });
  };

  const handleGenerateStudentPasswords = (exam, selectedOnly = false) => {
    if (!exam) return;

    if (!isWithinAccessWindow(exam)) {
      showToast(
        "Student passwords can only be generated while the examination access window is open.",
        "warning"
      );
      return;
    }

    const ids = selectedOnly
      ? selectedStudentIds.filter((id) =>
          students.some((student) => String(student._id) === id)
        )
      : [];

    if (selectedOnly && ids.length === 0) {
      showToast("Select at least one student first.", "warning");
      return;
    }

    setConfirmation({
      type: "generateStudentPasswords",
      exam,
      studentIds: selectedOnly ? ids : null,
      title: selectedOnly
        ? `Generate passwords for ${ids.length} selected student(s)?`
        : "Generate passwords for all eligible students?",
      message: selectedOnly
        ? "Only the selected eligible students will be processed. Existing active passwords will be preserved."
        : "All eligible active students for this examination will be processed. Existing active passwords will be preserved.",
      buttonLabel: "Generate Passwords",
    });
  };

   const recoverExistingCredentials = async (
    exam,
    studentIds = null
  ) => {
    if (!exam) return;

    setProcessing(true);
    setActiveAction("recoverCredentials");

    try {
      const payload = {
        action: "recoverCredentials",
        examinationId: exam._id,
      };

      if (Array.isArray(studentIds) && studentIds.length > 0) {
        payload.studentIds = studentIds;
      }

      const data = await postAction(payload);
      const recovered = [];

      // Recover the existing shared examination security code.
      if (data.securityCode) {
        recovered.push({
          studentId: "EXAMINATION",
          fullName: exam.title,
          examinationPassword: data.securityCode,
        });
      }

      // Recover existing individual passwords for School Students.
      if (Array.isArray(data.credentials)) {
        recovered.push(
          ...data.credentials.map((item) => ({
            studentId: item.studentId,
            fullName: item.fullName,
            examinationPassword: item.examinationPassword,
          }))
        );
      }

      setCredentials(recovered);
      setCredentialTitle(`${exam.title} — Recovered Credentials`);
      setRevealedPasswords({});
      setShowCredentials(true);

     if (
  data.securityCodeUnavailable ||
  Number(data.unavailablePasswordCount || 0) > 0
) {
  showToast(
    data.warning ||
      `${data.unavailablePasswordCount || 0} password(s) could not be recovered. Some credentials may have been created before encryption was enabled.`,
    "warning"
  );
} else if (recovered.length === 0) {
  showToast(
    data.message || "No recoverable credentials were found.",
    "info"
  );
} else {
  showToast(
  `${recovered.length} existing credential(s) recovered successfully.`,
  "success"
);
}
    } catch (error) {
      showToast(
        error.message || "Unable to recover existing credentials.",
        "error"
      );
    } finally {
      setProcessing(false);
      setActiveAction("");
    }
  };

  const executeGenerateStudentPasswords = async (exam, studentIds = null) => {
    setProcessing(true);
    setActiveAction("generateStudentPasswords");

    try {
      const payload = {
        action: "generateStudentPasswords",
        examinationId: exam._id,
      };

      if (Array.isArray(studentIds) && studentIds.length > 0) {
        payload.studentIds = studentIds;
      }

      const data = await postAction(payload);
      const generated = Array.isArray(data.credentials) ? data.credentials : [];

      if (generated.length > 0) {
        setCredentials(
          generated.map((item) => ({
            studentId: item.studentId,
            fullName: item.fullName,
            examinationPassword: item.examinationPassword,
          }))
        );
        setCredentialTitle(`${exam.title} — Student Examination Passwords`);
        setRevealedPasswords({});
        setShowCredentials(true);
      }

      if (generated.length === 0 && Number(data.skippedCount || 0) > 0) {
        showToast(
          data.message ||
            "No new passwords were generated. Eligible students may already have active passwords.",
          "info"
        );
      } else {
        showToast(
          data.message ||
            `Generated ${generated.length} student password(s).`,
          "success"
        );
      }

      await loadExaminations(true);

      if (selectedExam?._id === exam._id) {
        await loadStudents(exam);
      }
    } catch (error) {
      showToast(
        error.message || "Unable to generate student passwords.",
        "error"
      );
    } finally {
      setProcessing(false);
      setActiveAction("");
    }
  };

  const executeGenerateCode = async (exam) => {
  setProcessing(true);

  try {
    const data = await postAction({
      action: "generate",
      examinationId: exam._id,
    });

    const newCredential = {
      studentId: "EXAMINATION",
      fullName: exam.title,
      examinationPassword: data.securityCode,
    };

    setCredentials([newCredential]);
    setCredentialTitle(`${exam.title} — Security Code`);
    setShowCredentials(true);

    showToast(
      data.message || "Examination security code generated successfully.",
      "success"
    );

    await loadExaminations();
  } catch (error) {
    showToast(
      error.message || "Unable to generate the security code.",
      "error"
    );
  } finally {
    setProcessing(false);
    setActiveAction("");
  }
};


  const confirmPendingAction = async () => {
    if (!confirmation) return;

    const pending = confirmation;
    setConfirmation(null);

    if (pending.type === "generateCode") {
      await executeGenerateCode(pending.exam);
    } else if (pending.type === "generateStudentPasswords") {
      await executeGenerateStudentPasswords(
        pending.exam,
        pending.studentIds || null
      );
    }
  };

  const openRetakeModal = (student) => {
  if (!selectedExam || !isWithinAccessWindow(selectedExam)) {
    showToast(
      category === "COMMON_ENTRANCE"
        ? "Common Entrance authorization is only available while the examination access window is open."
        : "Retake authorization is only available while the examination access window is open.",
      "warning"
    );
    return;
  }

  if (category === "COMMON_ENTRANCE") {
    if (
      student.hasPreviousCommonEntranceAttempt !== true &&
      student.hasCompletedAttemptInCurrentExamWindow !== true
    ) {
      showToast(
        "This student has no previous completed Common Entrance examination eligible for authorization.",
        "warning"
      );
      return;
    }

    if (isAuthorizedForSelectedExamination(student, category)) {
      showToast(
        "This student has already been authorized for this Common Entrance examination.",
        "warning"
      );
      return;
    }
  } else {
    if (!isFinishedAttempt(student)) {
      showToast(
        "This student does not have a finished attempt eligible for retake authorization.",
        "warning"
      );
      return;
    }

    if (student.retakeAuthorized) {
      showToast(
        "A retake has already been authorized for this attempt.",
        "warning"
      );
      return;
    }

    if (!student.hasExaminationPassword) {
      showToast(
        "This student does not have an active examination password.",
        "warning"
      );
      return;
    }
  }

  setRetakeStudent(student);
  setRetakeReason("");
  setRetakeConfirmed(false);
};

  const closeRetakeModal = () => {
    if (processing) return;

    setRetakeStudent(null);
    setRetakeReason("");
    setRetakeConfirmed(false);
  };
const handleAuthorizeRetake = async () => {
  if (!selectedExam || !retakeStudent) return;

  const isCommonEntrance = category === "COMMON_ENTRANCE";
  const reason = retakeReason.trim();

  if (reason.length < 5 || reason.length > 500) {
    showToast(
      "Enter a reason containing between 5 and 500 characters.",
      "warning"
    );
    return;
  }

  if (!retakeConfirmed) {
    showToast(
      isCommonEntrance
        ? "Confirm the Common Entrance authorization before proceeding."
        : "Confirm the retake authorization before proceeding.",
      "warning"
    );
    return;
  }

  setProcessing(true);
  setActiveAction("authorizeRetake");

  try {
    const data = await postAction({
      action: "authorizeRetake",
      examinationId: selectedExam._id,
      studentId: retakeStudent._id,
      reason,
      confirmed: true,
    });

    if (!isCommonEntrance && data.examinationPassword) {
      setCredentials([
        {
          studentId: retakeStudent.studentId,
          fullName: retakeStudent.fullName,
          examinationPassword: data.examinationPassword,
        },
      ]);

      setCredentialTitle(
        `${retakeStudent.fullName} — Updated Examination Password`
      );

      setRevealedPasswords({});
      setShowCredentials(true);
    }

    setRetakeStudent(null);
    setRetakeReason("");
    setRetakeConfirmed(false);

    showToast(
      data.message ||
        (isCommonEntrance
          ? "Common Entrance authorization recorded successfully."
          : "Retake authorization recorded successfully."),
      "success"
    );

    await loadExaminations(true);
    await loadStudents(selectedExam);
  } catch (error) {
    showToast(
      error.message ||
        (isCommonEntrance
          ? "Unable to authorize Common Entrance access."
          : "Unable to authorize retake."),
      "error"
    );
  } finally {
    setProcessing(false);
    setActiveAction("");
  }
};

 const toggleStudentSelection = (studentId) => {
  const id = String(studentId);

  setSelectedStudentIds((current) =>
    current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]
  );
};

  
const toggleSelectAllVisible = () => {
  const visibleIds = eligibleFilteredStudents.map((student) =>
    String(student._id)
  );

  if (allVisibleSelected) {
    setSelectedStudentIds((current) =>
      current.filter((id) => !visibleIds.includes(id))
    );
  } else {
    setSelectedStudentIds((current) =>
      Array.from(new Set([...current, ...visibleIds]))
    );
  }
};

  const authorizeSelectedRetakes = async () => {
  if (category !== "COMMON_ENTRANCE") return;

  if (!selectedExam?._id) {
    showToast("Please select an examination first.", "warning");
    return;
  }

  if (!isWithinAccessWindow(selectedExam)) {
    showToast(
      "Common Entrance authorization is only available while the examination access window is open.",
      "warning"
    );
    return;
  }

  const eligibleStudentIds = selectedStudentIds.filter((id) => {
    const student = students.find(
      (item) => String(item._id) === String(id)
    );

    return (
      student?.hasPreviousCommonEntranceAttempt === true &&
      !isAuthorizedForSelectedExamination(student, category)
    );
  });

  if (eligibleStudentIds.length === 0) {
    showToast(
      "Select returning Common Entrance students who have not already been authorized for this examination.",
      "warning"
    );
    return;
  }

  try {
    setLoading(true);

    const result = await postAction({
      action: "authorizeSelectedRetakes",
      category: "COMMON_ENTRANCE",
      examinationId: selectedExam._id,
      studentIds: eligibleStudentIds,
      confirmed: true,
    });

    showToast(
      result.message ||
        "Selected students have been authorized successfully.",
      "success"
    );

    setSelectedStudentIds([]);
    await loadStudents(selectedExam);
  } catch (error) {
    showToast(
      error.message || "Unable to authorize selected students.",
      "error"
    );
  } finally {
    setLoading(false);
  }
};

  const copyCredentials = async () => {
    if (!credentials.length) return;

    const text = [
      credentialTitle,
      "",
      ...credentials.map(
        (item) =>
          `${item.fullName} (${item.studentId}): ${item.examinationPassword}`
      ),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      showToast("Credentials copied to clipboard.", "success");
    } catch {
      showToast(
        "Unable to copy automatically. Please select and copy the credentials manually.",
        "error"
      );
    }
  };

  const exportCredentials = () => {
    if (!credentials.length) {
      showToast("There are no credentials to export.", "warning");
      return;
    }

    downloadCSV("examination-credentials.csv", [
      ["Name", "Student ID", "Examination Password / Security Code"],
      ...credentials.map((item) => [
        item.fullName,
        item.studentId,
        item.examinationPassword,
      ]),
    ]);
  };

  const togglePasswordVisibility = (index) => {
    setRevealedPasswords((current) => ({
      ...current,
      [index]: !current[index],
    }));
  };

  const closeCredentials = () => {
    setShowCredentials(false);
    setCredentials([]);
    setRevealedPasswords({});
  };

 const currentExamCanPrepare = ["PUBLISHED", "IN_PROGRESS"].includes(
  String(selectedExam?.status || "").toUpperCase()
);

const currentExamWithinAccessWindow = isWithinAccessWindow(selectedExam);

  return (
    <div className="relative min-h-screen space-y-6 bg-gray-50 p-4 sm:p-6 lg:p-8">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-red-100 p-3 text-red-800">
              <FaShieldAlt className="text-2xl" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Exam Access Codes
              </h1>
              <p className="mt-1 text-sm text-gray-700">
                Manage examination security codes and retake permissions
                for {categoryLabel} examinations.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => loadExaminations(true)}
          disabled={refreshing || loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FaSyncAlt className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Examinations",
            value: stats.total,
            icon: FaClipboardList,
            color: "text-blue-700",
            bg: "bg-blue-100",
          },
          {
            label: "Published / Ongoing",
            value: stats.published,
            icon: FaCalendarAlt,
            color: "text-green-700",
            bg: "bg-green-100",
          },
          {
            label: "Active Security Codes",
            value: stats.activeCodes,
            icon: FaKey,
            color: "text-red-800",
            bg: "bg-red-100",
          },
          {
            label: "Issued Student Passwords",
            value: stats.issuedPasswords,
            icon: FaUsers,
            color: "text-purple-700",
            bg: "bg-purple-100",
          },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-gray-500">{item.label}</p>
                  <p className="mt-2 text-3xl font-bold text-gray-900">
                    {item.value}
                  </p>
                </div>
                <div className={`rounded-xl p-3 ${item.bg} ${item.color}`}>
                  <Icon className="text-xl" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Examinations */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Examination List
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Select an examination to manage its access credentials.
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search examinations..."
              className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 p-12 text-gray-500">
            <FaSyncAlt className="animate-spin text-red-700" />
            Loading examinations...
          </div>
        ) : filteredExaminations.length === 0 ? (
          <div className="p-12 text-center">
            <FaClipboardList className="mx-auto text-4xl text-gray-300" />
            <p className="mt-3 font-semibold text-gray-700">
              No examinations found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {search
                ? "Try a different search term."
                : "Examinations will appear here when they are available."}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Examination
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Session / Class
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Status
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Security Code
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredExaminations.map((exam) => (
                    <tr key={exam._id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-gray-900">
                          {exam.title}
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                          {exam.subjectName || "No subject specified"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-700">
                        <p>{exam.examinationSession || "—"}</p>
                        <p className="mt-1 text-xs text-gray-500">
                          {Array.isArray(exam.classNames) &&
                          exam.classNames.length
                            ? exam.classNames.join(", ")
                            : "All eligible classes"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(
                            exam.status
                          )}`}
                        >
                          {statusLabel(exam.status)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {exam.hasSecurityCode ? (
                          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-green-700">
                            <FaCheckCircle />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-sm text-gray-500">
                            <FaExclamationCircle />
                            Not generated
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openManage(exam)}
                          className="rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-900"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 p-4 md:hidden">
              {filteredExaminations.map((exam) => (
                <div
                  key={exam._id}
                  className="rounded-xl border border-gray-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-gray-900">
                        {exam.title}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {exam.subjectName || "No subject specified"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${statusClass(
                        exam.status
                      )}`}
                    >
                      {statusLabel(exam.status)}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-gray-700">
                    <p>
                      <span className="font-medium">Session:</span>{" "}
                      {exam.examinationSession || "—"}
                    </p>
                    <p>
                      <span className="font-medium">Classes:</span>{" "}
                      {Array.isArray(exam.classNames) &&
                      exam.classNames.length
                        ? exam.classNames.join(", ")
                        : "All eligible classes"}
                    </p>
                    <p>
                      <span className="font-medium">Security code:</span>{" "}
                      {exam.hasSecurityCode ? "Active" : "Not generated"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openManage(exam)}
                    className="mt-4 w-full rounded-lg bg-red-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-900"
                  >
                    Manage Examination
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <FaInfoCircle className="mt-0.5 shrink-0 text-lg" />
        <div>
          <p className="font-semibold">Important information</p>
          <p className="mt-1 leading-6">
            The backend permits credential generation and retake authorization
            only during the examination access window. An active security code
            cannot be replaced through this API. Newly generated passwords
            should be copied or exported securely because they may not be
            displayed again.
          </p>
        </div>
      </div>

      {/* Examination management modal */}
{selectedExam && (
  <div
    className="fixed inset-y-0 left-0 right-0 z-40 flex items-center justify-center overflow-y-auto bg-black/60 p-3 pt-[90px] sm:p-6 sm:pt-[90px] lg:left-[280px]"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) {
        closeManage();
      }
    }}
  >
    <section className="my-auto flex max-h-[calc(100vh-110px)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-gray-200 bg-red-800 p-5 text-white sm:p-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm text-red-100">
                  <FaShieldAlt />
                  Examination Access Management
                </div>
                <h2 className="mt-2 break-words text-xl font-bold sm:text-2xl">
                  {selectedExam.title}
                </h2>
                <p className="mt-1 text-sm text-red-100">
                  {selectedExam.subjectName || categoryLabel}
                  {selectedExam.examinationSession
                    ? ` • ${selectedExam.examinationSession}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={closeManage}
                disabled={processing}
                aria-label="Close management window"
                className="rounded-lg p-2 text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                <FaTimes className="text-xl" />
              </button>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
              {/* Examination security code */}
              <div className="rounded-xl border border-gray-200 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-red-100 p-3 text-red-800">
                      <FaKey className="text-xl" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">
                        Examination Security Code
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-gray-700">
                        A shared access code used by students to enter this
                        examination.
                      </p>
                      <p className="mt-2 text-sm text-gray-700">
                        Status:{" "}
                        <span
                          className={
                            selectedExam.hasSecurityCode
                              ? "font-semibold text-green-700"
                              : "font-semibold text-amber-700"
                          }
                        >
                          {selectedExam.hasSecurityCode
                            ? "Active code exists"
                            : "No active code"}
                        </span>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={
                      processing ||
                      selectedExam.hasSecurityCode ||
                      !currentExamCanPrepare
                    }
                    onClick={() => handleGenerateCode(selectedExam)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-900 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-700"
                  >
                    <FaKey />
                    {selectedExam.hasSecurityCode
                      ? "Code Already Exists"
                      : "Generate Security Code"}
                  </button>
                  <button
  type="button"
  disabled={processing || studentsLoading || !selectedExam.hasSecurityCode}
  onClick={() => recoverExistingCredentials(selectedExam, null)}
  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-800 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
>
  <FaEye />
  Recover Security Code
</button>
                </div>

           {!currentExamCanPrepare && (
  <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-800">
    Publish this examination before generating its security code.
  </p>
)}

{category === "SCHOOL_STUDENTS" &&
  !currentExamWithinAccessWindow && (
    <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-800">
      The examination access window is not currently open.
      Individual student passwords can only be generated while
      the examination access window is open.
    </p>
  )}

                {selectedExam.hasSecurityCode && (
                  <p className="mt-3 text-xs leading-5 text-gray-500">
                    The existing code is not returned by the listing API.
                    Generating another code is disabled because the backend
                    rejects replacement of an active code.
                  </p>
                )}
              </div>

              {/* Individual examination passwords */}
              
{/* Individual examination passwords — School Students only */}
{category === "SCHOOL_STUDENTS" && (
  <div className="rounded-xl border border-gray-200 p-4 sm:p-5">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-purple-100 p-3 text-purple-700">
          <FaLock className="text-xl" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900">
            Individual Student Examination Passwords
          </h3>
          <p className="mt-1 text-sm leading-6 text-gray-700">
            Generate examination passwords for eligible School Students.
            Existing active passwords are preserved.
          </p>
          <p className="mt-1 text-xs leading-5 text-gray-500">
            Newly generated passwords can be copied or exported securely.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
  <button
    type="button"
    disabled={processing || studentsLoading}
    onClick={() => recoverExistingCredentials(selectedExam, null)}
    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-purple-200 bg-white px-4 py-2.5 text-sm font-semibold text-purple-800 transition hover:bg-purple-50 disabled:cursor-not-allowed disabled:opacity-50"
  >
    <FaEye />
    Recover All Passwords
  </button>

  <button
    type="button"
    disabled={processing || !currentExamWithinAccessWindow}
    onClick={() =>
      handleGenerateStudentPasswords(selectedExam, false)
    }
    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-700"
  >
    <FaUsers />
    Generate for All Eligible
  </button>
</div>
    </div>
  </div>
)}

              {/* Student list */}
              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="flex flex-col gap-4 border-b border-gray-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h3 className="font-bold text-gray-900">
                      Eligible Students
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                      {students.length} student(s) returned for this
                      examination.
                    </p>
                  </div>

                  <div className="relative w-full lg:max-w-xs">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="search"
                      value={studentSearch}
                      onChange={(event) => setStudentSearch(event.target.value)}
                      placeholder="Search students..."
                      className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-gray-900 placeholder:text-gray-500 placeholder:font-normal outline-none transition focus:border-[#a90000] focus:ring-2 focus:ring-[#a90000]/10"
                    />
                  </div>
                </div>

                {studentsLoading ? (
                  <div className="flex items-center justify-center gap-3 p-10 text-gray-500">
                    <FaSyncAlt className="animate-spin text-red-700" />
                    Loading students...
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="p-10 text-center">
                    <FaUsers className="mx-auto text-3xl text-gray-300" />
                    <p className="mt-3 font-semibold text-gray-700">
                      No students found
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      {studentSearch
                        ? "Try a different search."
                        : "No eligible students were returned for this examination."}
                    </p>
                  </div>
                ) : (
                  <>
                  
                  <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <label className="inline-flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        disabled={
                          !currentExamCanPrepare ||
                          eligibleFilteredStudents.length === 0
                        }
                        className="h-4 w-4 rounded border-gray-300 accent-red-800"
                      />
                      Select all visible students
                    </label>

                    {category === "SCHOOL_STUDENTS" && (
                      <button
                        type="button"
                        disabled={
                          processing ||
                          !currentExamCanPrepare ||
                          selectedStudentIds.length === 0
                        }
                        onClick={() =>
                          handleGenerateStudentPasswords(selectedExam, true)
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-purple-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-700"
                      >
                        <FaKey />
                        Generate for Selected ({selectedStudentIds.length})
                      </button>
                    )}

                    {category === "COMMON_ENTRANCE" && (
                      <button
                        type="button"
                        disabled={
                          processing ||
                          !currentExamCanPrepare ||
                          selectedStudentIds.length === 0
                        }
                        onClick={authorizeSelectedRetakes}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-700"
                      >
                        <FaCheckCircle />
                        Authorize Selected Students ({selectedStudentIds.length})
                      </button>
                    )}
                  </div>


                    {/* Desktop student table */}
                    <div className="hidden overflow-x-auto lg:block">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-white">
                          <tr>
                            <th className="w-10 px-4 py-3" />
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                              Student
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                              Previous Attempt
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                              Exam Password
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                              Retake
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                          {filteredStudents.map((student) => {
                            const id = String(student._id);
                           const canRetake =
                            currentExamCanPrepare &&
                            shouldShowAuthorizationControl(student, category) &&
                            !isAuthorizedForSelectedExamination(student, category) &&
                            (category !== "SCHOOL_STUDENTS" ||
                              student.hasExaminationPassword);

                            return (
                              <tr key={id} className="hover:bg-gray-50">
                                <td className="px-4 py-4">
                                  <input
                                    type="checkbox"
                                    checked={selectedStudentIds.includes(id)}
                                    onChange={() =>
                                      toggleStudentSelection(id)
                                    }
                                    disabled={!currentExamCanPrepare}
                                    aria-label={`Select ${student.fullName}`}
                                    className="h-4 w-4 rounded border-gray-300 accent-red-800 disabled:opacity-50"
                                  />
                                </td>
                                <td className="px-4 py-4">
                                  <p className="text-xs font-semibold text-gray-900">
                                    {student.fullName}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-500">
                                    {student.studentId}
                                    {student.currentClass
                                      ? ` • ${student.currentClass}`
                                      : ""}
                                  </p>
                                </td>
                                <td className="px-4 py-4">
                                  <span
                                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                      !hasDisplayedAttempt(student)
                                        ? "bg-gray-100 text-gray-700"
                                        : student.retakeAuthorized
                                        ? "bg-blue-100 text-blue-800"
                                        : isFinishedAttempt(student)
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-green-100 text-green-800"
                                    }`}
                                  >
                                    {getAttemptLabel(student)}
                                  </span>

                                
                                    {hasDisplayedAttempt(student) && (
                                    <div className="mt-2 space-y-1 text-xs text-gray-500">
                                      {getDisplayedAttemptNumber(student) && (
                                        <p>Attempt: {getDisplayedAttemptNumber(student)}</p>
                                      )}

                                      {getDisplayedScore(student) !== null &&
                                        getDisplayedScore(student) !== undefined && (
                                          <p>Score: {getDisplayedScore(student)}</p>
                                        )}

                                      {getDisplayedPercentage(student) !== null &&
                                        getDisplayedPercentage(student) !== undefined && (
                                          <p>Percentage: {getDisplayedPercentage(student)}%</p>
                                        )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-4 text-sm">
                                  {student.hasExaminationPassword ? (
                                    <span className="inline-flex items-center gap-1.5 font-medium text-green-700">
                                      <FaCheckCircle />
                                      Active
                                    </span>
                                  ) : (
                                    <span className="text-gray-500">
                                      Not generated
                                    </span>
                                  )}
                                </td>
                                
                            <td className="px-4 py-4">
                                {shouldShowAuthorizationControl(student, category) && (
                                  isAuthorizedForSelectedExamination(student, category) ? (
                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                                      <FaCheckCircle />
                                      Authorized
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={!canRetake || processing}
                                      onClick={() => openRetakeModal(student)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-800 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
                                    >
                                      <FaRedo />
                                      Authorize
                                    </button>
                                  )
                                )}
                              </td>
                              
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile / tablet student cards */}
                    <div className="space-y-3 p-3 lg:hidden">
                      {filteredStudents.map((student) => {
                        const id = String(student._id);
                        const canRetake =
                        currentExamCanPrepare &&
                        shouldShowAuthorizationControl(student, category) &&
                        !isAuthorizedForSelectedExamination(student, category) &&
                        (category !== "SCHOOL_STUDENTS" ||
                          student.hasExaminationPassword);

                        return (
                          <div
                            key={id}
                            className="rounded-xl border border-gray-200 p-4"
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={selectedStudentIds.includes(id)}
                                onChange={() => toggleStudentSelection(id)}
                                disabled={!currentExamCanPrepare}
                                aria-label={`Select ${student.fullName}`}
                                className="mt-1 h-4 w-4 rounded border-gray-300 accent-red-800"
                              />

                              <div className="min-w-0 flex-1">
                                <p className="break-words font-semibold text-gray-900">
                                  {student.fullName}
                                </p>
                                <p className="mt-1 text-sm text-gray-500">
                                  {student.studentId}
                                  {student.currentClass
                                    ? ` • ${student.currentClass}`
                                    : ""}
                                </p>
                              </div>
                            </div>

                            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div className="rounded-lg bg-gray-50 p-3">
                              <p className="text-xs font-semibold uppercase text-gray-500">
                                Previous Attempt
                              </p>

                              <p className="mt-1 text-sm font-medium text-gray-800">
                                {getAttemptLabel(student)}
                              </p>

                              {hasDisplayedAttempt(student) && (
                                  <div className="mt-2 space-y-1 text-xs text-gray-500">
                                    {getDisplayedAttemptNumber(student) && (
                                      <p>Attempt: {getDisplayedAttemptNumber(student)}</p>
                                    )}

                                    {getDisplayedScore(student) !== null &&
                                      getDisplayedScore(student) !== undefined && (
                                        <p>Score: {getDisplayedScore(student)}</p>
                                      )}

                                    {getDisplayedPercentage(student) !== null &&
                                      getDisplayedPercentage(student) !== undefined && (
                                        <p>Percentage: {getDisplayedPercentage(student)}%</p>
                                      )}
                                  </div>
                                )}
                            </div>
                              <div className="rounded-lg bg-gray-50 p-3">
                                <p className="text-xs font-semibold uppercase text-gray-500">
                                  Examination Password
                                </p>
                                <p
                                  className={`mt-1 text-sm font-medium ${
                                    student.hasExaminationPassword
                                      ? "text-green-700"
                                      : "text-gray-500"
                                  }`}
                                >
                                  {student.hasExaminationPassword
                                    ? "Active"
                                    : "Not generated"}
                                </p>
                              </div>
                            </div>

                            {shouldShowAuthorizationControl(student, category) && (
                              <div className="mt-3">
                                {isAuthorizedForSelectedExamination(student, category) ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">
                                    <FaCheckCircle />
                                    {category === "COMMON_ENTRANCE" ? "Access authorized" : "Retake authorized"}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!canRetake || processing}
                                    onClick={() => openRetakeModal(student)}
                                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-800 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
                                  >
                                    <FaRedo />
                                    {category === "COMMON_ENTRANCE" ? "Authorize Access" : "Authorize Retake"}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                <FaInfoCircle className="mt-1 shrink-0" />

                <p>
                  {category === "COMMON_ENTRANCE" ? (
                    <>
                      Students who have never participated in a Common Entrance
                      examination are eligible by default. Students with previous
                      Common Entrance participation must be authorized specifically
                      for the selected examination before they can access it.
                      All eligible students use the shared examination access code.
                      Authorization does not generate a replacement password or
                      automatically grant access to other Common Entrance examinations.
                    </>
                  ) : (
                    <>
                      A retake authorization marks an eligible finished attempt as
                      authorized; it does not create a new attempt by itself.
                      For School Students, authorization also rotates the active
                      examination password.
                    </>
                  )}
                </p>
              </div>
            </div>

            <footer className="flex justify-end border-t border-gray-200 bg-gray-50 p-4">
  <button
    type="button"
    onClick={closeManage}
    disabled={processing}
    className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
  >
    Close
  </button>
</footer>
          </section>
        </div>
      )}

      {/* Action confirmation modal */}
      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-amber-100 p-3 text-amber-700">
                <FaExclamationCircle className="text-xl" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold text-gray-900">
                  {confirmation.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-gray-700">
                  {confirmation.message}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                disabled={processing}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPendingAction}
                disabled={processing}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-50"
              >
                {processing ? (
                  <FaSyncAlt className="animate-spin" />
                ) : (
                  <FaCheck />
                )}
                {confirmation.buttonLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      
{/* Retake / Common Entrance authorization modal */}
{retakeStudent && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4">
    <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

      {/* Modal Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 bg-red-800 p-4 sm:p-5 text-white">
        <div>
          <h3 className="text-lg font-bold">
            {category === "COMMON_ENTRANCE"
              ? "Authorize Common Entrance Access"
              : "Authorize Examination Retake"}
          </h3>
          <p className="mt-1 text-sm text-red-100">
            Review the student and provide a reason.
          </p>
        </div>

        <button
          type="button"
          onClick={closeRetakeModal}
          disabled={processing}
          aria-label="Close authorization"
          className="shrink-0 rounded-lg p-2 hover:bg-red-700 disabled:opacity-50"
        >
          <FaTimes />
        </button>
      </div>

      {/* Scrollable Modal Content */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-5">

        <div className="rounded-lg bg-gray-50 p-4">
          <p className="text-sm font-semibold text-gray-900">
            {retakeStudent.fullName}
          </p>
          <p className="mt-1 text-sm text-gray-700">
            {retakeStudent.studentId}
            {retakeStudent.currentClass
              ? ` • ${retakeStudent.currentClass}`
              : ""}
          </p>
          <p className="mt-2 text-sm text-gray-700">
            Previous attempt:{" "}
            <span className="font-semibold text-gray-900">
              {getAttemptLabel(retakeStudent)}
            </span>
          </p>
        </div>

        <div>
          <label
            htmlFor="retake-reason"
            className="mb-2 block text-sm font-semibold text-gray-800"
          >
            {category === "COMMON_ENTRANCE"
              ? "Reason for Common Entrance access authorization"
              : "Reason for retake authorization"}
            <span className="ml-1 text-red-700">*</span>
          </label>

          <textarea
            id="retake-reason"
            value={retakeReason}
            onChange={(event) => setRetakeReason(event.target.value)}
            rows={4}
            maxLength={500}
            placeholder={
              category === "COMMON_ENTRANCE"
                ? "Explain why this returning student should be allowed to participate in this examination..."
                : "Explain why this student should be allowed to retake the examination..."
            }
            className="w-full resize-y rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-red-700 focus:ring-2 focus:ring-red-100"
          />

          <div className="mt-1 flex justify-between gap-3 text-xs text-gray-500">
            <span>Minimum 5 characters; maximum 500.</span>
            <span>{retakeReason.trim().length}/500</span>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
          <input
            type="checkbox"
            checked={retakeConfirmed}
            onChange={(event) =>
              setRetakeConfirmed(event.target.checked)
            }
            className="mt-1 h-4 w-4 shrink-0 accent-red-800"
          />

          <span>
            {category === "COMMON_ENTRANCE"
              ? "I confirm that I am authorizing this student to participate in the selected Common Entrance examination. I understand that this authorization applies only to this examination and does not automatically authorize access to other Common Entrance examinations."
              : "I confirm that I am authorizing this student to retake the examination. I understand this records the authorization and does not itself create a new examination attempt."}
          </span>
        </label>

        {category === "SCHOOL_STUDENTS" && (
          <p className="text-xs leading-5 text-gray-700">
            The backend will rotate the student&apos;s active examination
            password and return the new password if authorization succeeds.
          </p>
        )}

        {category === "COMMON_ENTRANCE" && (
          <p className="text-xs leading-5 text-gray-700">
            Authorization will be recorded specifically for this Common
            Entrance examination. No replacement password will be generated.
            The student must still use the shared examination access code.
          </p>
        )}
      </div>

      {/* Fixed Modal Footer */}
      <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-gray-200 bg-white p-4 sm:flex-row sm:justify-end sm:p-5">
        <button
          type="button"
          onClick={closeRetakeModal}
          disabled={processing}
          className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={handleAuthorizeRetake}
          disabled={
            processing ||
            !retakeConfirmed ||
            retakeReason.trim().length < 5 ||
            retakeReason.trim().length > 500
          }
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-900 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-700"
        >
          {processing ? (
            <FaSyncAlt className="animate-spin" />
          ) : (
            <FaUserCheck />
          )}
          {processing
            ? "Authorizing..."
            : category === "COMMON_ENTRANCE"
              ? "Authorize Access"
              : "Confirm Authorization"}
        </button>
      </div>

    </div>
  </div>
)}

      {/* Generated credentials modal */}
      {showCredentials && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 sm:p-5">
          <section className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between gap-3 bg-green-700 p-5 text-white">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-white/15 p-3">
                  <FaCheckCircle className="text-xl" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">
                  {credentialTitle.includes("Recovered")
                    ? "Credentials Recovered"
                    : "Credentials"}
                </h3>
                  <p className="mt-1 text-sm text-green-100">
                    {credentialTitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeCredentials}
                aria-label="Close credentials"
                className="rounded-lg p-2 hover:bg-green-600"
              >
                <FaTimes className="text-xl" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                <FaExclamationCircle className="mt-1 shrink-0" />
                <p>
                    Keep these credentials secure. Existing credentials are retrieved
                    without generating new ones. Credentials created before encryption
                    was enabled may not be recoverable.
                  </p>
              </div>

              <div className="overflow-hidden rounded-xl border border-gray-200">
                <div className="hidden grid-cols-[1fr_0.7fr_1fr] gap-3 bg-gray-50 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 sm:grid">
                  <span>Name</span>
                  <span>Student ID</span>
                  <span>Password / Code</span>
                </div>

                <div className="divide-y divide-gray-100">
                  {credentials.map((item, index) => (
                    <div
                      key={`${item.studentId}-${index}`}
                      className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_0.7fr_1fr] sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase text-gray-500 sm:hidden">
                          Name
                        </p>
                        <p className="break-words text-sm font-semibold text-gray-900">
                          {item.fullName}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase text-gray-500 sm:hidden">
                          Student ID
                        </p>
                        <p className="break-words text-sm text-gray-700">
                          {item.studentId}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="mb-1 text-xs font-semibold uppercase text-gray-500 sm:hidden">
                          Password / Code
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="min-w-0 flex-1 break-all rounded-md bg-gray-100 px-2.5 py-2 text-sm font-semibold text-gray-900">
                            {revealedPasswords[index]
                              ? item.examinationPassword
                              : "••••••••••••"}
                          </code>
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility(index)}
                            title={
                              revealedPasswords[index]
                                ? "Hide credential"
                                : "Reveal credential"
                            }
                            aria-label={
                              revealedPasswords[index]
                                ? "Hide credential"
                                : "Reveal credential"
                            }
                            className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-100"
                          >
                            {revealedPasswords[index] ? (
                              <FaEyeSlash />
                            ) : (
                              <FaEye />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {credentials.length === 0 && (
                <p className="py-6 text-center text-sm text-gray-500">
                  No credentials are available to display.
                </p>
              )}
            </div>

           <footer className="flex flex-col gap-3 border-t border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
  <p className="self-center text-sm text-gray-500">
    {credentials.length} credential(s)
  </p>

  <div className="flex flex-col gap-2 sm:flex-row">
    <button
      type="button"
      onClick={copyCredentials}
      disabled={!credentials.length}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FaCopy />
      Copy Credentials
    </button>

    <button
      type="button"
      onClick={exportCredentials}
      disabled={!credentials.length}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <FaDownload />
      Download Excel-Compatible File
    </button>

    <button
      type="button"
      onClick={closeCredentials}
      className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100"
    >
      Close
    </button>
  </div>
</footer>
          </section>
        </div>
      )}
    </div>
  );
}
