"use client";

import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import PromotionPage from "@/components/admin/PromotionPage";

export default function Promotion() {
  return (
    <AdminPermissionGuard permission="students">
      <PromotionPage category="SCHOOL_STUDENTS" />
    </AdminPermissionGuard>
  );
}
