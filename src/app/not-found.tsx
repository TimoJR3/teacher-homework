import Link from "next/link";

export default function NotFound() {
  return (
    <main className="waiting panel" data-page="unavailable">
      <h1>Страница недоступна</h1>
      <p>Проверьте ссылку и убедитесь, что вошли в нужный кабинет.</p>
      <Link href="/" className="btn primary">В кабинет</Link>
    </main>
  );
}
