import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAssignment, updateAssignment } from "@/app/actions";
import { requireRole } from "@/lib/auth";
import { displayName, formatDate } from "@/lib/format";
import type { Assignment, Profile, Submission } from "@/lib/types";
import { ErrorBanner, Header, StatusPill } from "@/components/ui";
import { AssignmentForm } from "@/components/assignment-form";
import { SubmitButton } from "@/components/submit-button";

export default async function AssignmentPage(props: PageProps<"/teacher/assignments/[id]">) {
  const { id } = await props.params;
  const { error } = await props.searchParams;
  const { profile, supabase } = await requireRole("teacher");

  const { data: assignment } = await supabase.from("assignments").select("*").eq("id", id).maybeSingle();
  if (!assignment) notFound();
  const a = assignment as Assignment;

  const [{ data: students }, { data: recipientRows }, { data: submissions }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role").eq("role", "student").order("full_name"),
    supabase.from("assignment_students").select("student_id").eq("assignment_id", id),
    supabase.from("submissions").select("*").eq("assignment_id", id),
  ]);

  const allStudents = (students ?? []) as Profile[];
  const selected = (recipientRows ?? []).map((r) => r.student_id as string);
  const subs = (submissions ?? []) as Submission[];
  const subByStudent = new Map(subs.map((s) => [s.student_id, s]));
  const assigned = selected.length ? allStudents.filter((s) => selected.includes(s.id)) : allStudents;

  return (
    <>
      <Header profile={profile} />
      <ErrorBanner error={error} />
      <div className="cols">
        <main className="stack">
          <Link href="/teacher" className="small">
            ← Все работы
          </Link>
          <div className="stack" style={{ gap: 4 }}>
            <p className="eyebrow">
              {a.due_at ? `Сдать до ${formatDate(a.due_at)}` : "Без срока"} · {selected.length ? "Выбранные ученики" : "Получатели не выбраны"}
            </p>
            <h1>{a.title}</h1>
          </div>
          {a.description ? <p style={{ whiteSpace: "pre-wrap" }}>{a.description}</p> : null}

          {a.textbook ? <p>{a.textbook}</p> : null}

          <h2>
            Сдали {subs.length} из {assigned.length}
          </h2>
          {assigned.length ? (
            <div className="list">
              {assigned.map((s) => {
                const sub = subByStudent.get(s.id);
                const content = (
                  <>
                    <span>{displayName(s)}</span>
                    <StatusPill status={sub?.status ?? null} />
                    <small>{sub ? `сдано ${formatDate(sub.submitted_at)}` : "ещё не сдано"}</small>
                  </>
                );
                return sub ? (
                  <Link key={s.id} href={`/teacher/submissions/${sub.id}`}>
                    {content}
                  </Link>
                ) : (
                  <div className="li" key={s.id}>
                    {content}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">Учеников пока нет.</p>
          )}
        </main>

        <aside className="stack">
          <AssignmentForm
            action={updateAssignment.bind(null, a.id)}
            students={allStudents}
            assignment={a}
            selected={selected}
            locked={subs.map((s) => s.student_id)}
          />
          {subs.length ? (
            <p className="muted small">Задание уже сдавали, поэтому удалить его нельзя: работы учеников пропали бы.</p>
          ) : (
            <form action={deleteAssignment.bind(null, a.id)} className="row">
              <label className="check small">
                <input type="checkbox" name="confirm" id="confirm-delete" required />
                точно удалить
              </label>
              <SubmitButton className="btn danger">
                Удалить задание
              </SubmitButton>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}
