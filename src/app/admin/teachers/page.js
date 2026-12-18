"use client";

import TeachersPage from "@/components/admin/TeachersPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function Teachers() {
  return (
    <AdminPermissionGuard permission="teachers">
      <TeachersPage />
    </AdminPermissionGuard>
  );
}