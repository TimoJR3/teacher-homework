// Branch isolation. Never fall back to a project's ordinary Supabase credentials.
export function demoEnv() {
  const url = process.env.NEXT_PUBLIC_NOTEBOOK_TEST_URL;
  const key = process.env.NEXT_PUBLIC_NOTEBOOK_TEST_KEY;
  if (!key || url !== "http://127.0.0.1:57421") throw new Error("Изолированная тестовая база не настроена.");
  return { url, key };
}
