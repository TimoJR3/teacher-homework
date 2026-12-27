import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { demoEnv as supabaseEnv } from "./demo";
export { supabaseEnv };

export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Вызов из серверного компонента: там куки менять нельзя.
          // Сессию обновляет src/proxy.ts, так что это безопасно игнорировать.
        }
      },
    },
  });
}
