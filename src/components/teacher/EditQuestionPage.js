
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { FaArrowLeft, FaExclamationCircle } from "react-icons/fa";
import QuestionEditor from "@/components/teacher/QuestionEditor";
import { useToast } from "@/context/ToastContext";

export default function EditQuestionPage({ category = "SCHOOL_STUDENTS" }) {
  const params = useParams();
  const { showToast } = useToast();

  const questionId = params?.id;

  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const backUrl =
    category === "COMMON_ENTRANCE"
      ? "/teacher/questions/common-entrance"
      : "/teacher/questions/school-students";

  useEffect(() => {
    if (!questionId) return;

    let cancelled = false;

    async function loadQuestion() {
      setLoading(true);
      setNotFound(false);

      try {
        const token = localStorage.getItem("teacherToken");

        if (!token) {
          window.location.assign("/teacher/login");
          return;
        }

        const response = await fetch(
          `/api/teacher/questions/${encodeURIComponent(questionId)}?category=${encodeURIComponent(category)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (response.status === 401) {
          localStorage.removeItem("teacherToken");
          localStorage.removeItem("teacher");
          window.location.assign("/teacher/login");
          return;
        }

        if (response.status === 403) {
          throw new Error(
            data.message || "You do not have permission to edit this question."
          );
        }

        if (!response.ok || !data.success) {
          if (response.status === 404) {
            if (!cancelled) setNotFound(true);
            return;
          }

          throw new Error(data.message || "Unable to load this question.");
        }

        if (data.question?.category !== category) {
          if (!cancelled) setNotFound(true);
          return;
        }

        if (!cancelled) {
          setQuestion(data.question);
        }
      } catch (error) {
        console.error("Load question for editing:", error);

        if (!cancelled) {
          showToast(
            error.message || "Unable to load the question.",
            "error"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadQuestion();

    return () => {
      cancelled = true;
    };
  }, [questionId, category, showToast]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-gray-50 px-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-red-100 border-t-[#a90000]" />
          <p className="mt-4 text-sm font-semibold text-gray-700">
            Loading question...
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Retrieving the saved question details.
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !question) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-gray-50 p-4">
        <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#a90000]">
            <FaExclamationCircle className="text-xl" />
          </div>

          <h1 className="mt-4 text-lg font-bold text-gray-800">
            Question not found
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            This question may have been deleted or may belong to another
            Question Bank category.
          </p>

          <Link
            href={backUrl}
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#a90000] px-5 text-sm font-semibold text-white transition hover:bg-[#8d0000]"
          >
            <FaArrowLeft />
            Back to Question Bank
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8">
        <Link
          href={backUrl}
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#a90000] transition hover:text-[#680000]"
        >
          <FaArrowLeft />
          Back to Question Bank
        </Link>

        <div className="mb-5 rounded-2xl border border-red-100 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#a90000]">
            {category === "COMMON_ENTRANCE"
              ? "Common Entrance"
              : "School Students"}
          </p>

          <h1 className="mt-1 text-xl font-bold text-gray-800">
            Edit Question
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Update the question details, answers, images, or status.
            Your changes will be saved to this existing question.
          </p>
        </div>

        <QuestionEditor
          key={`${question._id}-${category}`}
          category={category}
          question={question}
        />
      </div>
    </div>
  );
}
