"use client";

import ClassesPage from "@/components/admin/ClassesPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function CommonEntranceClassesPage() {
  return (
    <AdminPermissionGuard permission="classes">
      <ClassesPage category="COMMON_ENTRANCE" />
    </AdminPermissionGuard>
  );
}