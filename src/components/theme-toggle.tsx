"use client";

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  // Don't tween pale backgrounds through pale text during a palette change.
  root.dataset.changingTheme = "";
  root.dataset.theme = next;
  requestAnimationFrame(() => requestAnimationFrame(() => { delete root.dataset.changingTheme; }));
  try { localStorage.setItem("tetrad.theme", next); } catch {
    // When storage is disabled the selection still applies to the current document.
  }
}

export function ThemeToggle() {
  return (
    <button type="button" className="theme-toggle" onClick={toggleTheme}>
      <span className="to-dark" title="Включить тёмную тему">
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
          <path d="M20.9 13.1A9 9 0 0 1 10.9 3a9 9 0 1 0 10 10.1Z" />
        </svg>
        <span className="theme-label">Включить тёмную тему</span>
      </span>
      <span className="to-light" title="Включить светлую тему">
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
        </svg>
        <span className="theme-label">Включить светлую тему</span>
      </span>
    </button>
  );
}
