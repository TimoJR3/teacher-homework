import { signIn } from "@/app/actions";
import { ErrorBanner } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export default async function LoginPage(props: PageProps<"/login">) {
  const { error, confirmed } = await props.searchParams;
  return (
    <main className="stack auth">
      <p className="demo-label">Закрытое демо</p>
      <h1>Тетрадь с пометками</h1>
      <p className="muted">Войдите с тестовой почтой и паролем. Для второго кабинета откройте отдельный профиль браузера.</p>
      <ErrorBanner error={error} />
      {confirmed ? (
        <p className="notice" role="status">
          Почта подтверждена. Войдите с почтой и паролем, которые указали при регистрации.
        </p>
      ) : null}

      <form action={signIn} className="panel">
        <h2>Вход</h2>
        <label>
          Почта
          <input type="email" name="email" id="login-email" required autoComplete="email" />
        </label>
        <label>
          Пароль
          <input type="password" name="password" id="login-password" required autoComplete="current-password" />
        </label>
        <SubmitButton className="btn primary" pendingText="Вхожу…">
          Войти
        </SubmitButton>
      </form>

      <p className="muted small">Используйте только вымышленные данные.</p>
    </main>
  );
}
