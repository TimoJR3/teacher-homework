"use client";

export default function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <main className="waiting panel">
      <h1>Не удалось открыть страницу</h1>
      <p role="alert">Проверьте подключение и повторите попытку.</p>
      <button type="button" className="btn primary" onClick={reset}>Попробовать снова</button>
    </main>
  );
}
