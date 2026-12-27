import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import "@/app/desks.css";
import { signOut } from "@/app/actions";
import { countTopics, segment } from "@/lib/text";
import { STATUS_LABEL, type Mark, type Profile, type Status, type Topic } from "@/lib/types";
import { displayName } from "@/lib/format";
import { safeMessage } from "@/lib/limits";
import { SubmitButton } from "@/components/submit-button";
import { NavLinks } from "@/components/nav-links";

const NAV = {
  teacher: [
    { href: "/teacher", label: "Работы" },
  ],
  student: [
    { href: "/student", label: "Главная" },
    { href: "/student/mistakes", label: "Мои ошибки" },
    { href: "/student/cards", label: "Словарь" },
    { href: "/student#notebook", label: "Блокнот" },
  ],
};

function initials(name: string): string {
  const parts = name.split(/[\s@.]+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function Header({ profile }: { profile: Profile }) {
  const home = profile.role === "teacher" ? "/teacher" : "/student";
  const name = displayName(profile);
  return (
    <header className="topbar desk-header">
      <div className="desk-brand">
        <Link href={home} className="brand">Тетрадь с пометками</Link>
        <span className="desk-demo"><span className="short-name">{name} · </span>Демо · вымышленные данные</span>
      </div>
      <NavLinks links={NAV[profile.role]} />
      <div className="user">
        <span className="avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="user-name">
          <b>{name}</b>
          <small>{profile.role === "teacher" ? "преподаватель" : "ученик"}</small>
        </span>
        <ThemeToggle />
        <form action={signOut}>
          <SubmitButton className="logout" title="Выйти из аккаунта">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
              <path d="M10 17l-5-5 5-5" />
              <path d="M5 12h11" />
            </svg>
            <span>Выйти</span>
          </SubmitButton>
        </form>
      </div>
    </header>
  );
}

export function StatusPill({ status }: { status: Status | null }) {
  if (!status) return <span className="pill s-none">Не сдано</span>;
  return <span className={`pill s-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function ErrorBanner({ error }: { error?: string | string[] }) {
  const msg = safeMessage(Array.isArray(error) ? error[0] : error);
  if (!msg) return null;
  return (
    <p className="banner" role="alert">
      {msg}
    </p>
  );
}

export function TopicStats({ marks, topics }: { marks: Pick<Mark, "topic_id">[]; topics: Topic[] }) {
  const counts = countTopics(marks);
  if (!counts.length)
    return (
      <div className="topics empty">
        <span className="topic">Пока ошибок не отмечено</span>
        <small className="muted">Когда преподаватель проверит работу, здесь появятся темы, которые стоит повторить.</small>
      </div>
    );
  const max = counts[0].count;
  const byId = new Map(topics.map((t) => [t.id, t]));
  return (
    <div className="topics">
      {counts.map(({ topicId, count }) => {
        const t = byId.get(topicId);
        return (
          <div className="topic" key={topicId}>
            <span>{t?.name ?? "Тема удалена"}</span>
            <b className="num">{count}</b>
            <span className="meter">
              <i style={{ width: `${(count / max) * 100}%` }} />
            </span>
            {t?.rule ? <small className="muted">Повторить: {t.rule}</small> : null}
          </div>
        );
      })}
    </div>
  );
}

// Текст работы с подчёркнутыми ошибками. Номер пометки совпадает со списком комментариев.
export function MarkedText({ body, marks, showFixed }: { body: string; marks: Mark[]; showFixed?: boolean }) {
  const ranges = marks.map((m) => ({ ...m, start: m.start_offset, end: m.end_offset }));
  return (
    <div className="essay">
      {segment(body, ranges).map((s) =>
        s.kind === "text" ? (
          <span key={s.start}>{s.text}</span>
        ) : (
          <a
            key={s.start}
            href={`#mark-${s.mark.id}`}
            className={`mk${showFixed && s.mark.student_fix ? " done" : ""}`}
          >
            {s.text}
            <sup>{s.index + 1}</sup>
          </a>
        ),
      )}
    </div>
  );
}

export function MarkList({
  marks,
  topics,
  renderExtra,
}: {
  marks: Mark[];
  topics: Topic[];
  renderExtra?: (mark: Mark) => React.ReactNode;
}) {
  if (!marks.length) return <p className="muted">Пометок нет.</p>;
  const byId = new Map(topics.map((t) => [t.id, t]));
  return (
    <ol className="marks">
      {marks.map((m) => (
        <li key={m.id} id={`mark-${m.id}`}>
          <span className="quote">«{m.quote}»</span>
          <span className="topic-name">{byId.get(m.topic_id)?.name ?? "Тема удалена"}</span>
          {m.comment ? <span>{m.comment}</span> : null}
          {renderExtra?.(m)}
        </li>
      ))}
    </ol>
  );
}
