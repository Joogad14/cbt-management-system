"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaCloudUploadAlt,
  FaExclamationTriangle,
  FaFileWord,
  FaInfoCircle,
  FaTimes,
  FaUpload,
} from "react-icons/fa";
import { useToast } from "@/context/ToastContext";
import { convertLatexToMarkup } from "mathlive";


export default function QuestionImportPage({
  category = "SCHOOL_STUDENTS",
}) {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [importing, setImporting] = useState(false);

  const isCommonEntrance = category === "COMMON_ENTRANCE";

  const backUrl = isCommonEntrance
    ? "/teacher/questions/common-entrance"
    : "/teacher/questions/school-students";

  const pageTitle = isCommonEntrance
    ? "Import Common Entrance Questions"
    : "Import School Student Questions";


    const renderImportedContent = (content = "") => {
  if (!content) return "";

  let html = String(content);

  const renderLatex = (latex) => {
    const cleanLatex = String(latex ?? "").trim();

    if (!cleanLatex) {
      return "";
    }

    try {
      return convertLatexToMarkup(
        `\\displaystyle ${cleanLatex}`
      );
    } catch (error) {
      console.error(
        "DOCX equation rendering error:",
        error,
        "LaTeX:",
        cleanLatex
      );

      return `<span class="font-mono">${cleanLatex}</span>`;
    }
  };

  /* ==========================================================
     QUESTION-EQUATION SPANS
  ========================================================== */

  html = html.replace(
    /<span\s+class=["']question-equation["'][^>]*data-equation=["']([^"']+)["'][^>]*>[\s\S]*?<\/span>/gi,
    (_, encodedLatex) => {
      const latex = String(encodedLatex)
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");

      return renderLatex(latex);
    }
  );

  /* ==========================================================
     INLINE LATEX
     \( ... \)
  ========================================================== */

  html = html.replace(
    /\\\(([\s\S]*?)\\\)/g,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  /* ==========================================================
     DISPLAY LATEX
     \[ ... \]
  ========================================================== */

  html = html.replace(
    /\\\[([\s\S]*?)\\\]/g,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  /* ==========================================================
     DISPLAY LATEX
     $$ ... $$
  ========================================================== */

  html = html.replace(
    /\$\$([\s\S]*?)\$\$/g,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  /* ==========================================================
     SINGLE-DOLLAR LATEX
     $ ... $
  ========================================================== */

  html = html.replace(
    /\$([^$\n]+)\$/g,
    (_, latex) => {
      return renderLatex(latex);
    }
  );

  return html;
};

  /* ============================================================
     SAFE ERROR / MESSAGE FORMATTER
  ============================================================ */

  const formatValidationError = (error) => {
    if (error === null || error === undefined) {
      return "Unknown validation error.";
    }

    if (typeof error === "string") {
      return error;
    }

    if (typeof error === "number" || typeof error === "boolean") {
      return String(error);
    }

    if (Array.isArray(error)) {
      return error
        .map((item) => formatValidationError(item))
        .join(", ");
    }

    if (typeof error === "object") {
      /*
       * Most parser validation objects should have:
       *
       * {
       *   type,
       *   message
       * }
       */

      if (typeof error.message === "string") {
        return error.message;
      }

      /*
       * Other possible useful fields.
       */
      if (typeof error.error === "string") {
        return error.error;
      }

      if (typeof error.reason === "string") {
        return error.reason;
      }

      /*
       * If the object contains nested errors.
       */
      if (Array.isArray(error.errors)) {
        return error.errors
          .map((item) => formatValidationError(item))
          .join(", ");
      }

      /*
       * Final safe fallback.
       */
      try {
        return JSON.stringify(error);
      } catch {
        return "Unknown validation error.";
      }
    }

    return String(error);
  };

  const formatWarning = (warning) => {
    return formatValidationError(warning);
  };

  /* ============================================================
     FILE VALIDATION
  ============================================================ */

  const validateFile = (selectedFile) => {
    if (!selectedFile) return false;

    const isDocx =
      selectedFile.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      selectedFile.name.toLowerCase().endsWith(".docx");

    if (!isDocx) {
      showToast(
        "Please select a Microsoft Word .docx file.",
        "error"
      );

      return false;
    }

    const maxSize = 500 * 1024;

    if (selectedFile.size > maxSize) {
      showToast(
        "The Word file is too large. Maximum allowed size is 500 KB.",
        "error"
      );

      return false;
    }

    setFile(selectedFile);
    setPreviewData(null);

    return true;
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      validateFile(selectedFile);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (droppedFile) {
      validateFile(droppedFile);
    }
  };

  /* ============================================================
     PREVIEW
  ============================================================ */

  const handlePreview = async () => {
    if (!file) {
      showToast(
        "Please select a Word file first.",
        "error"
      );

      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();

      formData.append("file", file);
      formData.append("mode", "preview");
      formData.append("category", category);

      const response = await fetch(
        "/api/teacher/questions/import",
        {
          method: "POST",

          headers: {
            Authorization: `Bearer ${
              localStorage.getItem("teacherToken") || ""
            }`,
          },

          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to preview Word file."
        );
      }

      setPreviewData(data);

      if (data.valid) {
        showToast(
          `${data.questions?.length || 0} question(s) passed validation.`,
          "success"
        );
      } else {
        showToast(
          "The Word file contains validation errors. Review them below.",
          "error"
        );
      }
    } catch (error) {
      showToast(
        error.message ||
          "Unable to preview the Word file.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  /* ============================================================
     IMPORT
  ============================================================ */

  const handleImport = async () => {
    if (!file || !previewData?.valid) {
      showToast(
        "Please preview and successfully validate the Word file first.",
        "error"
      );

      return;
    }

    try {
      setImporting(true);

      const formData = new FormData();

      formData.append("file", file);
      formData.append("mode", "commit");
      formData.append("category", category);

      const response = await fetch(
        "/api/teacher/questions/import",
        {
          method: "POST",

          headers: {
            Authorization: `Bearer ${
              localStorage.getItem("teacherToken") || ""
            }`,
          },

          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "Failed to import questions."
        );
      }

      showToast(
        `${
          data.insertedCount ||
          data.questions?.length ||
          0
        } question(s) imported successfully.`,
        "success"
      );

      setFile(null);
      setPreviewData(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      showToast(
        error.message ||
          "Unable to import questions.",
        "error"
      );
    } finally {
      setImporting(false);
    }
  };

  /* ============================================================
     REMOVE FILE
  ============================================================ */

  const removeFile = () => {
    setFile(null);
    setPreviewData(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">

        {/* ======================================================
            HEADER
        ====================================================== */}

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href={backUrl}
              className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-[#680000] hover:text-[#a90000]"
            >
              <FaArrowLeft />
              Back to Question Bank
            </Link>

            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
              {pageTitle}
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Import multiple questions from a properly
              formatted Microsoft Word document.
            </p>
          </div>
        </div>

        {/* ======================================================
            IMPORTANT LIMITS
        ====================================================== */}

        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4">
          <div className="flex gap-3">
            <FaExclamationTriangle className="mt-1 shrink-0 text-red-700" />

            <div>
              <h2 className="font-bold text-red-900">
                Import requirements
              </h2>

              <ul className="mt-2 space-y-1 text-sm text-red-800">
                <li>
                  • File must be a .docx Word document.
                </li>

                <li>
                  • Maximum Word file size is 500 KB.
                </li>

                <li>
                  • Embedded images must not exceed 500 KB each.
                </li>

                <li>
                  • Subject and classes must already exist
                  in the Question Bank.
                </li>

                <li>
                  • The document must follow the approved format.
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* ======================================================
            UPLOAD
        ====================================================== */}

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-7">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() =>
              setDragging(false)
            }
            onDrop={handleDrop}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
              dragging
                ? "border-[#680000] bg-red-50"
                : "border-gray-300 hover:border-[#a90000]"
            }`}
          >
            <FaCloudUploadAlt className="mx-auto text-5xl text-[#680000]" />

            <h2 className="mt-4 text-lg font-bold text-gray-900">
              Upload Word Document
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-500">
              Drag and drop your .docx file here, or
              select it from your device.
            </p>

            <button
              type="button"
              onClick={() =>
                fileInputRef.current?.click()
              }
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#680000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000]"
            >
              <FaUpload />
              Choose Word File
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="hidden"
            />

            <p className="mt-4 text-xs text-gray-400">
              Microsoft Word (.docx) • Maximum 500 KB
            </p>
          </div>

          {/* ====================================================
              SELECTED FILE
          ==================================================== */}

          {file && (
            <div className="mt-5 flex flex-col gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-100">
                  <FaFileWord className="text-xl text-red-700" />
                </div>

                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-900">
                    {file.name}
                  </p>

                  <p className="text-xs text-gray-500">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={removeFile}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100"
              >
                <FaTimes />
                Remove
              </button>
            </div>
          )}

          {/* ====================================================
              PREVIEW BUTTON
          ==================================================== */}

          {file && !previewData && (
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={handlePreview}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#680000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Validating..."
                  : "Preview & Validate"}
              </button>
            </div>
          )}
        </div>

        {/* ======================================================
            VALIDATION RESULT
        ====================================================== */}

        {previewData && (
          <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-7">

            <div className="flex items-start gap-3">
              {previewData.valid ? (
                <FaCheckCircle className="mt-1 shrink-0 text-2xl text-green-600" />
              ) : (
                <FaExclamationTriangle className="mt-1 shrink-0 text-2xl text-red-600" />
              )}

              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {previewData.valid
                    ? "Validation Successful"
                    : "Validation Failed"}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {previewData.questions?.length || 0}{" "}
                  question(s) detected.
                </p>
              </div>
            </div>

            {/* ==================================================
                ERRORS
            ================================================== */}

            {previewData.invalidQuestions?.length > 0 && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                <h3 className="font-bold text-red-900">
                  Questions requiring attention
                </h3>

                <div className="mt-3 space-y-3">
                  {previewData.invalidQuestions.map(
                    (item, index) => (
                      <div
                        key={index}
                        className="rounded-lg bg-white p-3 text-sm"
                      >
                        <p className="font-semibold text-gray-900">
                          Question{" "}
                          {item.questionNumber ||
                            index + 1}
                        </p>

                        {Array.isArray(
                          item.errors
                        ) && (
                          <ul className="mt-1 list-disc pl-5 text-red-700">
                            {item.errors.map(
                              (
                                error,
                                errorIndex
                              ) => (
                                <li
                                  key={
                                    errorIndex
                                  }
                                >
                                  {formatValidationError(
                                    error
                                  )}
                                </li>
                              )
                            )}
                          </ul>
                        )}

                        {!Array.isArray(
                          item.errors
                        ) &&
                          item.errors && (
                            <p className="mt-1 text-red-700">
                              {formatValidationError(
                                item.errors
                              )}
                            </p>
                          )}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* ==================================================
                WARNINGS
            ================================================== */}

            {previewData.warnings?.length > 0 && (
              <div className="mt-5 rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                <h3 className="font-bold text-yellow-900">
                  Warnings
                </h3>

                <ul className="mt-2 space-y-1 text-sm text-yellow-800">
                  {previewData.warnings.map(
                    (warning, index) => (
                      <li key={index}>
                        •{" "}
                        {formatWarning(warning)}
                      </li>
                    )
                  )}
                </ul>
              </div>
            )}

            {/* ==================================================
                QUESTION PREVIEW
            ================================================== */}

            {previewData.questions?.length > 0 && (
              <div className="mt-6">
                <h3 className="mb-3 font-bold text-gray-900">
                  Question Preview
                </h3>

                <div className="space-y-4">
                  {previewData.questions.map(
                    (item, index) => (
                      <div
                        key={index}
                        className="rounded-xl border border-gray-200 p-4"
                      >
                        <div className="flex flex-wrap gap-2 text-xs">

                          <span className="rounded-full bg-gray-100 px-3 py-1 font-semibold text-gray-700">
                            Question{" "}
                            {item.questionNumber ||
                              item.number ||
                              index + 1}
                          </span>

                          {item.questionType && (
                            <span className="rounded-full bg-red-50 px-3 py-1 font-semibold text-[#680000]">
                              {item.questionType}
                            </span>
                          )}

                          {item.marks !== undefined &&
                            item.marks !== null && (          
                            <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                              {item.marks} mark(s)
                            </span>
                          )}
                        </div>

                        <div
                            className="mt-3 text-sm font-semibold text-gray-900 leading-7 overflow-x-auto"
                            dangerouslySetInnerHTML={{
                                __html: renderImportedContent(
                                typeof item.content === "string"
                                    ? item.content
                                    : item.question || ""
                                ),
                            }}
                            />

                        {item.options?.length >
                          0 && (
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {item.options.map(
                              (
                                option,
                                optionIndex
                              ) => (
                                <div
                                  key={
                                    optionIndex
                                  }
                                  className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700"
                                >
                                  {option.label ||
                                    String.fromCharCode(
                                      65 +
                                        optionIndex
                                    )}
                                  .{" "}

                                  <span
                                dangerouslySetInnerHTML={{
                                    __html: renderImportedContent(
                                    typeof option.content === "string"
                                        ? option.content
                                        : option.text ||
                                        option.value ||
                                        ""
                                    ),
                                }}
                                />
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* ==================================================
                IMPORT
            ================================================== */}

            <div className="mt-7 flex flex-col gap-3 border-t border-gray-200 pt-5 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={removeFile}
                className="rounded-xl border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-100"
              >
                Choose Another File
              </button>

              <button
                type="button"
                onClick={handleImport}
                disabled={
                  !previewData.valid ||
                  importing
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#680000] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#a90000] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importing
                  ? "Importing..."
                  : "Import Questions"}
              </button>
            </div>
          </div>
        )}

        {/* ======================================================
            FORMAT REMINDER
        ====================================================== */}

        <div className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex gap-3">
            <FaInfoCircle className="mt-1 shrink-0 text-blue-600" />

            <div>
              <h3 className="font-bold text-blue-900">
                Word document format
              </h3>

              <p className="mt-1 text-sm leading-6 text-blue-800">
                Your Word document must use the approved
                Question Bank format, including QUESTION
                numbering, Session, Subject, Classes, Topic,
                Type, Difficulty, Marks, Question, Answer,
                and Explanation.
              </p>

              <p className="mt-2 text-sm font-semibold text-blue-900">
                Use the “View Word Format” guide on the
                Question Bank page before preparing your
                document.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}