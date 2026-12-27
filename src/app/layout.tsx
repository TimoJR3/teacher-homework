import type { Metadata } from "next";
import { Caveat, PT_Sans, PT_Sans_Narrow, PT_Serif } from "next/font/google";
import "./globals.css";
import "./theme.css";

// Шрифты лежат на самом сайте: страница не ждёт ответа от Google и не прыгает при загрузке.
const sans = PT_Sans({ subsets: ["latin", "cyrillic"], weight: ["400", "700"], variable: "--font-sans" });
const narrow = PT_Sans_Narrow({ subsets: ["latin", "cyrillic"], weight: "700", variable: "--font-narrow" });
const serif = PT_Serif({ subsets: ["latin", "cyrillic"], weight: ["400", "700"], variable: "--font-serif" });
const hand = Caveat({ subsets: ["latin", "cyrillic"], weight: ["500", "700"], variable: "--font-hand" });

export const metadata: Metadata = {
  title: "Тетрадь с пометками",
  description: "Задания, проверка работ и темы для повторения",
};

// Run before the first paint. No user-provided strings are interpolated here.
const themeBoot = `(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    let choice;
    try { choice = localStorage.getItem("tetrad.theme"); } catch {}
    const next = choice === "light" || choice === "dark"
      ? choice : system.matches ? "dark" : "light";
    if (root.dataset.theme && root.dataset.theme !== next) {
      root.dataset.changingTheme = "";
      requestAnimationFrame(() => requestAnimationFrame(() => { delete root.dataset.changingTheme; }));
    }
    root.dataset.theme = next;
  }
  apply();
  system.addEventListener?.("change", apply);
  window.addEventListener("storage", event => {
    if (event.key === "tetrad.theme" || event.key === null) apply();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) apply(); });
})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" suppressHydrationWarning className={`${sans.variable} ${narrow.variable} ${serif.variable} ${hand.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: themeBoot }} /></head>
      <body>
        <div className="wrap">{children}</div>
      </body>
    </html>
  );
}
