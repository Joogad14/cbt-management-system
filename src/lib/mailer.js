import nodemailer from "nodemailer";

const user =
  process.env.GMAIL_USER ||
  process.env.SMTP_USER ||
  process.env.EMAIL_USER;

const pass =
  process.env.GMAIL_APP_PASSWORD ||
  process.env.SMTP_PASS ||
  process.env.EMAIL_PASS;

if (!user || !pass) {
  throw new Error(
    "Email configuration is missing. Please check your Gmail SMTP environment variables."
  );
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user,
    pass,
  },
});

export default transporter;