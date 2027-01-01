"use client";

import { useEffect } from "react";
import {
  FaCheckCircle,
  FaTimesCircle,
  FaExclamationTriangle,
  FaInfoCircle,
  FaTimes,
} from "react-icons/fa";

const toastStyles = {
  success: {
    icon: FaCheckCircle,
    iconColor: "text-green-500",
    title: "Success",
    progress: "bg-green-500",
  },

  error: {
    icon: FaTimesCircle,
    iconColor: "text-red-500",
    title: "Error",
    progress: "bg-red-500",
  },

  warning: {
    icon: FaExclamationTriangle,
    iconColor: "text-amber-500",
    title: "Warning",
    progress: "bg-amber-500",
  },

  info: {
    icon: FaInfoCircle,
    iconColor: "text-blue-500",
    title: "Information",
    progress: "bg-blue-500",
  },
};

export default function Toast({
  type = "success",
  message,
  onClose,
  duration = 4000,
}) {
  const style = toastStyles[type] || toastStyles.success;
  const Icon = style.icon;

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  if (!message) return null;

  return (
    <div
      className="
        fixed
        right-4
        top-4
        z-[9999]
        w-[calc(100%-2rem)]
        max-w-[420px]
        overflow-hidden
        rounded-2xl
        border
        border-slate-200
        bg-white
        shadow-2xl
        animate-toast-in
      "
      role="alert"
    >
      <div className="flex items-start gap-3 p-4">
        {/* Icon */}
        <div className={`mt-0.5 shrink-0 text-xl ${style.iconColor}`}>
          <Icon />
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-800">
            {style.title}
          </p>

          <p className="mt-1 text-sm leading-5 text-slate-500">
            {message}
          </p>
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="
            shrink-0
            rounded-lg
            p-1.5
            text-slate-700
            transition
            hover:bg-slate-100
            hover:text-slate-900
          "
        >
          <FaTimes className="text-xs" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="h-1 w-full bg-slate-100">
        <div
          className={`h-full ${style.progress} animate-toast-progress`}
          style={{ animationDuration: `${duration}ms` }}
        />
      </div>
    </div>
  );
}