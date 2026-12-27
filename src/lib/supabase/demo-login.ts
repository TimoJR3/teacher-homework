import "server-only";
import { demoEnv } from "./demo";

export function hasDemoLogin() {
  demoEnv();
  return Boolean(process.env.NOTEBOOK_TEACHER_PASSWORD && process.env.NOTEBOOK_STUDENT_PASSWORD);
}

export function demoAccount(role: FormDataEntryValue | null) {
  if (!hasDemoLogin() || (role !== "teacher" && role !== "student")) return null;
  const password = role === "teacher"
    ? process.env.NOTEBOOK_TEACHER_PASSWORD
    : process.env.NOTEBOOK_STUDENT_PASSWORD;
  if (!password || password.length < 20) return null;
  return { email: role + "@example.test", password };
}
