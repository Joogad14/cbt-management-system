import AdminPermissionGuard from "@/components/admin/AdminPermissionGuard";
import QuestionBankPage from "@/components/question-bank/QuestionBankPage";

export default function StudentQuestionPage() {
  return (
    <AdminPermissionGuard permission="questions">
      <QuestionBankPage category="SCHOOL_STUDENTS" />
    </AdminPermissionGuard>
  );
}