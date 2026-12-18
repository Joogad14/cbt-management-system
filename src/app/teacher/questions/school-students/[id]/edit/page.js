import EditQuestionPage from "@/components/teacher/EditQuestionPage";
import TeacherLayout from "@/components/teacher/TeacherLayout";

export default function Page() {
  return (
        <TeacherLayout>
            <EditQuestionPage category="SCHOOL_STUDENTS" />
       </TeacherLayout>
  );
}


