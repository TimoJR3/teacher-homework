import Link from "next/link";
import { createAssignment } from "@/app/actions";
import { requireRole } from "@/lib/auth";
import { displayName, formatDate } from "@/lib/format";
import { assignedCount, recipientsByAssignment } from "@/lib/assignments";
import type { Assignment, AssignmentStudent, Profile, Submission } from "@/lib/types";
import { ErrorBanner, Header, StatusPill } from "@/components/ui";
import { AssignmentForm } from "@/components/assignment-form";

export default async function TeacherHome(props: PageProps<"/teacher">) {
  const { error } = await props.searchParams;
  const { profile, supabase } = await requireRole("teacher");

  const [{ data: assignments, error: aErr }, { data: submissions, error: sErr }, { data: students, error: pErr }, { data: recipientRows, error: rErr }] = await Promise.all([
    supabase.from("assignments").select("*").order("created_at", { ascending: false }),
    supabase.from("submissions").select("*").order("updated_at", { ascending: false }),
    supabase.from("profiles").select("id, email, full_name, role").eq("role", "student").order("full_name"),
    supabase.from("assignment_students").select("assignment_id, student_id"),
  ]);
  if (aErr || sErr || pErr || rErr) {
    return <><Header profile={profile} /><main><p role="alert">Не удалось загрузить задания и учеников. Обновите страницу.</p></main></>;
  }
  const recipients = recipientsByAssignment((recipientRows ?? []) as AssignmentStudent[]);
  const forWhom = (id: string) => {
    const list = recipients.get(id);
    if (!list) return "Получатели не выбраны";
    return list.map((sid) => displayName(studentById.get(sid))).join(", ");
  };

  const subs = (submissions ?? []) as Submission[];
  const assignmentById = new Map(((assignments ?? []) as Assignment[]).map((a) => [a.id, a]));
  const studentById = new Map(((students ?? []) as Profile[]).map((s) => [s.id, s]));
  const waiting = subs.filter((s) => s.status === "submitted" || s.status === "fixed");
  const rest = subs.filter((s) => s.status === "returned" || s.status === "accepted");

  const row = (s: Submission) => (
    <Link key={s.id} href={`/teacher/submissions/${s.id}`}>
      <span className="task-info">
        <strong>{assignmentById.get(s.assignment_id)?.title}</strong>
        <small>{displayName(studentById.get(s.student_id))} · обновлено {formatDate(s.updated_at)}</small>
      </span>
      <StatusPill status={s.status} />
    </Link>
  );

  return (
    <>
      <Header profile={profile} />
      <ErrorBanner error={error} />
      <div className="cols teacher-home">
        <main className="stack desk-feed">
          <section className="stack">
            <div className="teacher-intro">
              <h1>На проверке <span className="desk-count">{waiting.length}</span></h1>
              <a className="btn primary" href="#new-assignment">Новое задание</a>
            </div>
            {waiting.length ? (
              <div className="list">{waiting.map(row)}</div>
            ) : (
              <p className="muted quiet">Новых работ нет.</p>
            )}
          </section>

          <section className="stack">
            <h2>Проверенные <span className="desk-count">{rest.length}</span></h2>
            {rest.length ? (
              <div className="list">{rest.map(row)}</div>
            ) : (
              <p className="muted">Здесь появятся принятые работы и работы на исправлении.</p>
            )}
          </section>

          <section className="stack">
            <h2>Задания <span className="desk-count">{assignments?.length ?? 0}</span></h2>
            {assignments?.length ? (
              <div className="list">
                {(assignments as Assignment[]).map((a) => (
                  <Link key={a.id} href={`/teacher/assignments/${a.id}`}>
                    <span className="task-info">
                      <strong>{a.title}</strong>
                      <small>
                        {a.due_at ? `Сдать до ${formatDate(a.due_at)}` : "Без срока"} · {forWhom(a.id)}
                      </small>
                    </span>
                    <span className="desk-progress">
                      Сдали {subs.filter((s) => s.assignment_id === a.id).length} из{" "}
                      {assignedCount(recipients, a.id, students?.length ?? 0)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="muted">Укажите тему и выберите ученика в форме «Новое задание».</p>
            )}
          </section>
        </main>

        <aside className="stack form-anchor" id="new-assignment" tabIndex={-1}>
          <AssignmentForm action={createAssignment} students={(students ?? []) as Profile[]} />

          <div className="stack roster">
            <h3>Ученики</h3>
            {students?.length ? (
              <ul>
                {(students as Profile[]).map((s) => (
                  <li key={s.id}>
                    <Link href={`/teacher/students/${s.id}`}>{displayName(s)}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">У этого преподавателя пока нет учеников.</p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
