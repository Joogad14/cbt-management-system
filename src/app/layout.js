import { ToastProvider } from "@/context/ToastContext";
import "./globals.css";

export const metadata = {
  title: "St. Peter Catholic College | CBT Management System",
  description:
    "St. Peter Catholic College Computer-Based Testing Management System.",
  icons: {
    icon: "/images/school-logo.jpeg",
    shortcut: "/images/school-logo.jpeg",
    apple: "/images/school-logo.jpeg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}