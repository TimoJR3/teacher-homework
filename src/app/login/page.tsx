import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { enterDemo, signIn } from "@/app/actions";
import { hasDemoLogin } from "@/lib/supabase/demo-login";
import { ErrorBanner } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { Entrance } from "@/components/atelier/entrance";

export default async function LoginPage(props: PageProps<"/login">) {
  const { error, confirmed, manual, book } = await props.searchParams;
  const quick = hasDemoLogin() && manual !== "1";
  const profiles = [
    {role:"teacher",name:"София",label:"Преподаватель",action:"Назначить задание и проверить ответы"},
    {role:"student",name:"Анна",label:"Ученица",action:"Исправить ошибку и повторить тему"},
    {role:"secondStudent",name:"Михаил",label:"Ученик",action:"Открыть задание и сдать работу"},
  ];
  if (quick && book !== "1" && !error && !confirmed) return (
    <main className="choose-account">
      <ThemeToggle />
      <div className="account-head">
        <p>Тетрадь с пометками</p>
        <h1>Выберите кабинет</h1>
        <p>Демо с вымышленными профилями и заданиями</p>
      </div>
      <div className="account-list">
        {profiles.map(({role,name,label,action}) => (
          <form action={enterDemo} key={role}>
            <SubmitButton className="account-row" data-profile={role} name="role" value={role}>
              <span className="initial" aria-hidden="true">{name[0]}</span>
              <span><strong>{name}</strong><span className="role-name">{label}</span>
                <span className="account-action">{action}</span>
              </span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
            </SubmitButton>
          </form>
        ))}
      </div>
      <p className="how-switch">Для смены кабинета нажмите «Выйти». Чтобы открыть два кабинета одновременно, используйте разные профили браузера.</p>
      <Link href="/login?book=1" className="book-option">
        <span aria-hidden="true" className="small-cover" />
        <span>Вход через тетрадь</span>
      </Link>
    </main>
  );
  return (
    <main className="notebook-auth">
      <div className="login-banner">
        <ErrorBanner error={error} />
        {confirmed ? <p role="status">Почта подтверждена. Войдите в кабинет.</p> : null}
      </div>
      <Entrance direct={!!error || !!confirmed || !!manual}>
        <form action={quick ? enterDemo : signIn} aria-labelledby="entry-title">
          <div className="entry-title">
            <p>Тетрадь с пометками</p>
            <h1 id="entry-title">Вход в кабинет</h1>
          </div>
          {quick ? (
            <>
              <div className="role-choices">
                <SubmitButton className="btn primary" name="role" value="teacher" id="demo-teacher">
                  София · преподаватель
                </SubmitButton>
                <SubmitButton className="btn" name="role" value="student">
                  Анна · ученица
                </SubmitButton>
                <SubmitButton className="btn" name="role" value="secondStudent">
                  Михаил · ученик
                </SubmitButton>
              </div>
              <p className="entry-tip demo-tip">Демо · вымышленные профили</p>
            </>
          ) : (
            <>
              <label>Почта
                <input type="email" name="email" id="login-email" required autoCapitalize="none" autoComplete="username" />
              </label>
              <label>Пароль
                <input type="password" name="password" id="login-password" required autoComplete="current-password" />
              </label>
              <SubmitButton className="btn primary" pendingText="Вхожу…">Войти</SubmitButton>
              <p className="entry-tip">Используйте тестовый аккаунт преподавателя или ученика.</p>
            </>
          )}
        </form>
      </Entrance>
      <ThemeToggle />
    </main>
  );
}
