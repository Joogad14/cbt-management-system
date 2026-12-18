import AdminLayout from "@/components/admin/AdminLayout";
import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionEditor from "@/components/question-bank/QuestionEditor";

export default function CreateCommonEntranceQuestionPage() {
  return (
    <AdminPermissionGuard permission="questions">
      <AdminLayout>
        <QuestionEditor category="COMMON_ENTRANCE" />
      </AdminLayout>
    </AdminPermissionGuard>
  );
}