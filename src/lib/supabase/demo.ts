// Fail closed. A connected developer or production project must never be used by accident.
export function demoEnv() {
  const local = process.env.NEXT_PUBLIC_NOTEBOOK_TEST_URL;
  const localKey = process.env.NEXT_PUBLIC_NOTEBOOK_TEST_KEY;
  if (!process.env.VERCEL && local === "http://127.0.0.1:57421" && localKey) {
    return { url: local, key: localKey };
  }
  const id = process.env.VERCEL_PROJECT_ID;
  const ref = process.env.SUPABASE_PROJECT_REF;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (typeof window === "undefined" && process.env.VERCEL_ENV === "preview" &&
      id && ref && process.env.NOTEBOOK_PREVIEW_BINDING === id + ":" + ref &&
      url === "https://" + ref + ".supabase.co" && key && key.startsWith("sb_publishable_")) {
    return { url, key };
  }
  throw new Error("Изолированная тестовая база не настроена.");
}
