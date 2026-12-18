"use client";

import AdministratorsPage from "@/components/admin/AdministratorsPage";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";

export default function Administrators() {
  return (
    <AdminPermissionGuard permission="administrators">
      <AdministratorsPage />
    </AdminPermissionGuard>
  );
}