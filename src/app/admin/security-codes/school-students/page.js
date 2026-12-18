"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import ExamAccessCodeManagement from "@/components/security-codes/ExamAccessCodeManagement";
import AdminLayout from "@/components/admin/AdminLayout";

export default function SchoolStudentsSecurityCodesPage() {
  return (
    <AdminPermissionGuard permission="securityCodes">
        <AdminLayout>
      <ExamAccessCodeManagement category="SCHOOL_STUDENTS" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}