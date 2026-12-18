"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionBankPage from "@/components/question-bank/QuestionBankPage";

export default function CommonEntrancePage() {
  return (
    <AdminPermissionGuard permission="classes">
    <QuestionBankPage
      category="COMMON_ENTRANCE"
      title="Common Entrance Question Bank"
    />
    </AdminPermissionGuard>
  );
}
