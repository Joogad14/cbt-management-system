"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ExamAccessCodeManagement from "@/components/security-codes/ExamAccessCodeManagement";
import AdminLayout from "@/components/admin/AdminLayout";

export default function CommonEntranceSecurityCodesPage() {
  return (
    <AdminPermissionGuard permission="securityCodes">
        <AdminLayout>
      <ExamAccessCodeManagement category="COMMON_ENTRANCE" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}