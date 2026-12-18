"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import CommonEntrancePage from "@/components/admin/CommonEntrancePage";

export default function CommonEntranceStudents() {
  return (
    <AdminPermissionGuard permission="students">
      <CommonEntrancePage />
    </AdminPermissionGuard>
  );
}