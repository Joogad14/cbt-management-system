import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionImportPage from "@/components/question-bank/QuestionImportPage";
import AdminLayout from "@/components/admin/AdminLayout";

export default function ImportCommonEntranceQuestionsPage() {
  return (
    <AdminPermissionGuard permission="questions">
        <AdminLayout>
      <QuestionImportPage category="COMMON_ENTRANCE" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}

