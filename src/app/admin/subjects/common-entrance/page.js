"use client";

import SubjectsPage from "@/components/admin/SubjectsPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function CommonEntranceSubjectsPage() {
  return (
    <AdminPermissionGuard permission="subjects">
      <SubjectsPage category="COMMON_ENTRANCE" />
    </AdminPermissionGuard>
  );
}