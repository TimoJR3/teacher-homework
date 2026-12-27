import { displayName, dueInputValue } from "@/lib/format";
import type { Assignment, Profile } from "@/lib/types";
import { SubmitButton } from "@/components/submit-button";

// Форма задания: создание на главной и изменение на странице задания.
export function AssignmentForm({
  action,
  students,
  assignment,
  selected = [],
  locked = [],
}: {
  action: (form: FormData) => Promise<void>;
  students: Profile[];
  assignment?: Assignment;
  // Кому задание уже выдано.
  selected?: string[];
  // Ученики, которые уже сдали работу: убрать их нельзя.
  locked?: string[];
}) {
  const key = assignment?.id ?? "new";
  return (
    <form action={action} className="panel">
      <h3>{assignment ? "Изменить задание" : "Новое задание"}</h3>
      <label>
        Название
        <input
          type="text"
          name="title"
          id={`title-${key}`}
          required
          defaultValue={assignment?.title}
          placeholder="Essay: My last holiday"
        />
      </label>
      <label>
        Что нужно сделать
        <textarea
          name="description"
          id={`description-${key}`}
          defaultValue={assignment?.description}
          placeholder="120–150 слов, используйте Past Simple"
        />
      </label>
      <label>
        Страницы учебника
        <input
          type="text"
          name="textbook"
          id={`textbook-${key}`}
          maxLength={300}
          defaultValue={assignment?.textbook}
          placeholder="English File Pre-Intermediate, Unit 3B, с. 24–25"
        />
      </label>
      <label>
        Срок
        <input type="date" name="due" id={`due-${key}`} defaultValue={dueInputValue(assignment?.due_at ?? null)} />
      </label>
      {students.length ? (
        <fieldset className="choices">
          <legend>Кому выдать</legend>
          {students.map((s) => {
            const isLocked = locked.includes(s.id);
            return (
              <label key={s.id} className="check">
                <input
                  type="checkbox"
                  name="student_ids"
                  value={s.id}
                  id={`assign-${key}-${s.id}`}
                  defaultChecked={selected.includes(s.id) || isLocked}
                />
                {displayName(s)}
                {isLocked ? <span className="muted small"> · уже сдал(а)</span> : null}
              </label>
            );
          })}
          <small className="muted">Выберите хотя бы одного ученика.</small>
        </fieldset>
      ) : <p role="status">Нет доступных учеников.</p>}
      <SubmitButton disabled={!students.length} className="btn primary" pendingText="Сохраняю…">
        {assignment ? "Сохранить" : "Создать"}
      </SubmitButton>
    </form>
  );
}
