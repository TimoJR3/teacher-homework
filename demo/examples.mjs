// Seed the isolated notebook once. The installer owns the private marker;
// every exercise, correction and note below runs as an authenticated user.
const examples = [
  {
    student: "student", title: "Открытка с моря", due: 2,
    task: "Представьте, что вы на набережной. Напишите другу открытку из четырёх предложений. Опишите погоду, два действия людей вокруг вас в Present Continuous и задайте один вопрос.",
  },
  {
    student: "student", title: "Планы на выходные", due: 5,
    task: "Позовите одноклассника на прогулку. Напишите, куда вы собираетесь пойти и что возьмёте с собой. Дважды используйте be going to. Предложите время встречи и спросите, удобно ли оно.",
  },
  {
    student: "student", title: "Письмо по обмену", due: 1,
    task: "Ваш гость из Бристоля приедет в пятницу. Напишите ему короткое письмо по-английски. Объясните, где вы встретитесь, предложите совместное занятие и спросите о его интересах.",
    answer: "Hi Alex,\nI’ll meet you by the station clock on Friday. We can walk along the river and visit the little bookshop near my school. What kind of books do you like?\nSee you soon,\nAnna",
  },
  {
    student: "student", title: "Вкусы моей семьи", due: 1,
    task: "Напишите два коротких предложения в Present Simple о любимых фруктах. Первое начните с I, второе с She. В обоих используйте глагол like в подходящей форме.",
    // Preserve the exact occurrence, even when the quote appears twice.
    parts: ["I like apples. She ", "like", " pears."],
    topic: "Present Simple",
    comment: "В первом предложении форма верная. Во втором подлежащее — she. Какое окончание нужно глаголу в третьем лице единственного числа?",
  },
  {
    student: "student", title: "Как пройти к музею", due: 0,
    task: "Объясните туристу путь от вокзала до музея. Укажите, где ему выйти из автобуса, куда повернуть и по какую сторону улицы искать вход.",
    parts: ["Take bus 12 from the station. Get off ", "in", " the next stop and turn left. The museum is on your right."],
    topic: "Предлоги",
    comment: "Остановка здесь обозначает точку на маршруте. Вспомните предлог, который употребляют с названием места остановки.",
    fix: "at",
  },
  {
    student: "student", title: "Мой первый поход", due: 0,
    task: "Расскажите в трёх предложениях о прошлом походе. Куда вы ходили, что увидели и что запомнилось больше всего? Используйте Past Simple.",
    parts: ["Last May we walked to a lake in the hills. We ", "see", " a fox near the water. The best part was cooking soup over a fire."],
    topic: "Времена глагола",
    comment: "Last May задаёт время всего рассказа. Поставьте see в форму Past Simple.",
    fix: "saw", accepted: true,
  },
  {
    student: "secondStudent", title: "Меню для пикника", due: 3,
    task: "Напишите другу список покупок для пикника на двоих. Используйте some и a few. Задайте два вопроса о количестве продуктов, один с how much и один с how many.",
  },
  {
    student: "secondStudent", title: "Вечер в кино", due: 1,
    task: "Напишите короткий отзыв о фильме, который вы посмотрели вчера. Назовите жанр, опишите любимую сцену и объясните, кому вы посоветуете фильм.",
    answer: "Yesterday I watched a comedy about two brothers who lost their dog. My favourite scene was when they found him on a city bus. I would recommend it to my cousin because he loves funny stories about animals.",
  },
];

export async function seedExamples(sql, accounts) {
  const { teacher, student, secondStudent } = accounts;
  const ids = [teacher?.id, student?.id, secondStudent?.id];
  if (!ids.every(Boolean) || new Set(ids).size !== 3) throw Error("Fixture profiles missing");

  const env = process.env;
  const hosted = env.VERCEL || env.VERCEL_ENV === "preview";
  const binding = hosted ? env.NOTEBOOK_PREVIEW_BINDING : "local";
  if (hosted && (env.VERCEL_ENV !== "preview" || !env.VERCEL_PROJECT_ID ||
      !env.SUPABASE_PROJECT_REF || binding !== env.VERCEL_PROJECT_ID + ":" + env.SUPABASE_PROJECT_REF)) {
    throw Error("Wrong preview binding");
  }

  return sql.begin(async db => {
    await db`select pg_advisory_xact_lock(394211, 1701)`;
    const [installation] = await db`select version from demo_private.installation where binding = ${binding}`;
    if (installation?.version !== 1) throw Error("Unrecognized installation");

    const pairs = await db`
      select r.student_id
      from demo_private.roster r
      join public.profiles t on t.id = r.teacher_id and t.role = 'teacher'
      join public.profiles s on s.id = r.student_id and s.role = 'student'
      join auth.users tu on tu.id = t.id and tu.raw_app_meta_data->>'notebook_fixture' = 'v1'
      join auth.users su on su.id = s.id and su.raw_app_meta_data->>'notebook_fixture' = 'v1'
      where r.teacher_id = ${teacher.id} and r.student_id in (${student.id}, ${secondStudent.id})`;
    if (pairs.length !== 2) throw Error("Unexpected roster for examples");

    // Never infer whether to reseed from mutable assignment titles, counts or IDs.
    await db`create table if not exists demo_private.example_seeds (
      version integer primary key, installed_at timestamptz not null default now()
    )`;
    await db`revoke all on demo_private.example_seeds from public, anon, authenticated`;
    const [first] = await db`insert into demo_private.example_seeds(version) values (1)
      on conflict do nothing returning version`;
    if (!first) { console.log('PASS examples already installed, kept existing work'); return null; }

    await db`set local role authenticated`;
    async function actAs(id) {
      await db`select set_config('request.jwt.claim.sub', ${id}::text, true),
        set_config('request.jwt.claims', json_build_object('sub', ${id}::text, 'role', 'authenticated')::text, true)`;
    }
    async function review(id, status) {
      const [changed] = await db`update public.submissions set status = ${status}
        where id = ${id} returning id`;
      if (!changed) throw Error("Fixture review rejected");
    }

    const tasks = [];
    await actAs(teacher.id);
    for (const item of examples) {
      const pupil = accounts[item.student].id;
      const [task] = await db`select public.create_assignment(
        ${item.title}, ${item.task},
        ((now() at time zone 'Europe/Moscow')::date + ${item.due}::int + time '23:59') at time zone 'Europe/Moscow',
        array[${pupil}::uuid]) as id`;
      tasks.push({ ...item, pupil, assignment: task.id });
    }

    for (const item of tasks) {
      if (!item.answer && !item.parts) continue;
      await actAs(item.pupil);
      const body = item.answer ?? item.parts.join("");
      const [sub] = await db`insert into public.submissions (assignment_id, student_id, body)
        values (${item.assignment}, ${item.pupil}, ${body}) returning id`;
      item.submission=sub.id;
      if (!item.parts) continue;

      await actAs(teacher.id);
      const [prefix, quote] = item.parts;
      const [mark] = await db`insert into public.marks
          (submission_id, start_offset, end_offset, quote, topic_id, comment)
        select ${sub.id}::uuid, ${prefix.length}::int, ${prefix.length + quote.length}::int,
          ${quote}, id, ${item.comment} from public.topics where name = ${item.topic}
        returning id`;
      if (!mark) throw Error("Topic unavailable for example");
      item.mark=mark.id;
      await review(sub.id, "returned");
      if (!item.fix) continue;

      await actAs(item.pupil);
      await db`select public.submit_demo_fixes(${item.assignment}, ${sub.id},
        jsonb_build_object(${mark.id}::text, ${item.fix}::text))`;
      if (item.accepted) {
        await actAs(teacher.id);
        await review(sub.id, "accepted");
      }
    }

    await actAs(student.id);
    await db`insert into public.notes(kind, body) values
      ('rule', 'She reads every evening. В Present Simple после he, she, it добавляю к глаголу -s.'),
      ('word', 'get off — выходить из транспорта'),
      ('word', 'waterfront — набережная'),
      ('note', 'Перед сдачей открытки проверить, есть ли am, is или are перед глаголом с -ing.')`;
    await db`select public.mark_study_day()`;
    await actAs(secondStudent.id);
    await db`insert into public.notes(kind, body) values
      ('word', 'recommend — рекомендовать'),
      ('rule', 'How many apples? How much juice? Сначала проверяю, можно ли посчитать предметы по одному.')`;
    await db`select public.mark_study_day()`;

    // Date the fictional history only on the fresh IDs returned within this transaction.
    // Leave the actual review/update timestamps and study-day counters untouched.
    await db`set local role none`;
    await actAs(teacher.id);
    for (const [i, task] of tasks.entries()) {
      const age=[0,1,2,3,4,6,1,2][i];
      await db`update public.assignments set created_at=now()-(${age}::int * interval '1 day')
        where id=${task.assignment} and created_by=${teacher.id}`;
      if (task.submission) await db`update public.submissions set submitted_at=now()-(${age-1}::int * interval '1 day')
        where id=${task.submission} and assignment_id=${task.assignment}`;
      if (task.mark) await db`update public.marks set created_at=now()-(${age-2}::int * interval '1 day')
        where id=${task.mark} and submission_id=${task.submission}`;
    }
    return tasks.map(({pupil,assignment})=>({pupil,assignment}));
  });
}
