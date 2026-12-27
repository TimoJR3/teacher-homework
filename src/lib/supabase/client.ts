import { demoEnv } from "./demo";
import { createBrowserClient } from "@supabase/ssr";

// Клиент для браузера: файлы загружаются в хранилище напрямую,
// минуя сервер сайта (у Vercel ограничение на размер запроса).
export function createClient() {
  const { url, key } = demoEnv();
  return createBrowserClient(url, key);
}
