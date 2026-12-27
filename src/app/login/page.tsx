import { signIn } from "@/app/actions";
import { ErrorBanner } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { Entrance } from "@/components/atelier/entrance";

export default async function LoginPage(props: PageProps<"/login">) {
  const { error, confirmed } = await props.searchParams;
  return (
    <main className="notebook-auth">
      <div className="login-banner">
        <ErrorBanner error={error} />
        {confirmed ? <p role="status">Почта подтверждена. Войдите в кабинет.</p> : null}
      </div>
      <Entrance direct={!!error || !!confirmed}>
        <form action={signIn} aria-labelledby="entry-title">
          <div className="entry-title">
            <p>Тетрадь с пометками</p>
            <h1 id="entry-title">Вход в кабинет</h1>
          </div>
          <label>Почта
            <input type="email" name="email" id="login-email" required autoCapitalize="none" autoComplete="username" />
          </label>
          <label>Пароль
            <input type="password" name="password" id="login-password" required autoComplete="current-password" />
          </label>
          <SubmitButton className="btn primary" pendingText="Вхожу…">Войти</SubmitButton>
          <p className="entry-tip">Используйте тестовый аккаунт преподавателя или ученика.</p>
        </form>
      </Entrance>
    </main>
  );
}
