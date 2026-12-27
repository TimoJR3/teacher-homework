import { seedExamples } from "./examples.mjs";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";

const read = path => readFileSync(path, "utf8");
const migration = name => read("supabase/migrations/" + name + ".sql");
function slice(src, start, end) {
  const pos = src.indexOf(start), stop = src.indexOf(end, pos + 1);
  if (pos < 0 || stop < 0) throw Error("Unexpected migration shape");
  return src.slice(pos, stop);
}

// Reuse the repository's tables, triggers, RPCs and policies. Do not touch storage,
// boards, public registration, existing users or schema-wide default privileges.
function schema() {
  const hardening = migration("0012_hardening");
  const demo = read("demo/isolation.sql");
  return [
    ...["0001_init", "0002_assignment_students", "0003_assignment_functions",
        "0005_student_notes", "0006_function_privileges", "0007_note_kinds", "0008_study_days"].map(migration),
    "alter table public.assignments add column textbook text not null default '' check (char_length(textbook)<=300);",
    slice(hardening, "alter table public.profiles", "alter table public.books"),
    slice(hardening, "drop policy", "-- Гостям"),
    "set local notebook.test_stack = 'isolated';",
    slice(demo, "do $$", "-- This exercise is text-only"),
    slice(demo, "revoke insert, update, delete on public.topics", "commit;"),
    read("demo/text-only.sql"),
  ].join("\n");
}

function requireCheck(ok, message) {
  if (!ok) throw Error(message);
}

export async function provision({connection,api,binding,secret,anon,accounts,local=false}) {
  if (local) {
    requireCheck(!process.env.VERCEL && api==="http://127.0.0.1:57421" &&
      connection.host==="127.0.0.1" && connection.port===57422 && binding==="local", "Not the disposable stack");
  } else {
    const e=process.env, ref=e.SUPABASE_PROJECT_REF;
    requireCheck(e.VERCEL_ENV==="preview" && e.VERCEL_PROJECT_ID && ref &&
      binding===e.VERCEL_PROJECT_ID+":"+ref && binding===e.NOTEBOOK_PREVIEW_BINDING &&
      api==="https://"+ref+".supabase.co" && connection.ssl?.rejectUnauthorized===true &&
      ((connection.host.endsWith(".pooler.supabase.com") && connection.username==="postgres."+ref) ||
       (connection.host==="db."+ref+".supabase.co" && connection.username==="postgres")), "Wrong preview binding");
  }
  const sql=postgres({...connection,max:1,prepare:false,connect_timeout:12,idle_timeout:15,onnotice:()=>{}});
  try {
    await sql.begin(async db=>{
      await db`select pg_advisory_xact_lock(394211, 1701)`;
      const [m]=await db`select to_regclass('demo_private.installation') as marker`;
      if (m.marker) {
        const [own]=await db`select version from demo_private.installation where binding=${binding}`;
        requireCheck(own?.version===1,"Unrecognized installation");
        console.log("Notebook: keeping existing preview schema");
        return;
      }
      const [state]=await db`select exists(select 1 from auth.users) as users,
        exists(select 1 from pg_tables where schemaname='public') as tables,
        exists(select 1 from pg_namespace where nspname='demo_private') as existing`;
      requireCheck(!state.users && !state.tables && !state.existing,"Requires empty test database");
      await db.unsafe(schema()).simple();
      await db`insert into demo_private.installation(binding,version) values (${binding},1)`;
      console.log("Notebook: new limited schema installed");
    });
    const admin=createClient(api,secret,{auth:{persistSession:false,autoRefreshToken:false}});
    for (const account of Object.values(accounts)) {
      const {email,password,name}=account;
      const [existing]=await sql`select id from auth.users where email=${email} and raw_app_meta_data->>'notebook_fixture'='v1'`;
      if (existing) { account.id=existing.id; continue; }
      const invite=randomBytes(32).toString("hex");
      await sql`insert into demo_private.invites(email,code) values (${email},${invite})
        on conflict(email) do update set code=excluded.code, expires_at=excluded.expires_at`;
      const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,
        app_metadata:{notebook_fixture:"v1"},user_metadata:{full_name:name,notebook_invite:invite}});
      requireCheck(!error && data.user,"Fixture creation failed "+(error?.code || error?.status || "no user"));
      account.id=data.user.id;
    }
    await sql.begin(async db=>{
      for(const [a,b] of [["teacher","student"],["teacher","secondStudent"],["otherTeacher","otherStudent"]]) {
        if(!accounts[a])continue;
        const t=accounts[a].id, s=accounts[b].id;
        await db`update public.profiles set role='teacher' where id=${t} and role<>'teacher'`;
        await db`insert into demo_private.roster(teacher_id,student_id) values(${t},${s}) on conflict do nothing`;
      }
    });
    const inserted = await seedExamples(sql, accounts);
    // The smoke checks use ordinary password login and policies, never the admin session.
    for(const role of ["teacher","student","secondStudent"]) {
      const {email,password,id}=accounts[role];
      const user=createClient(api,anon,{auth:{persistSession:false,autoRefreshToken:false}});
      const login=await user.auth.signInWithPassword({email,password});
      requireCheck(!login.error && login.data.user?.id===id,"Fixture sign-in failed "+(login.error?.code||""));
      const me=await user.from("profiles").select("role").eq("id",id).single();
      requireCheck(me.data?.role===(role==="teacher"?"teacher":"student"),"Fixture read failed "+(me.error?.code||""));
      const rows=await user.from("profiles").select("id").eq("role","student");
      const expected=role==="teacher"?[accounts.student.id,accounts.secondStudent.id]:[id];
      requireCheck(rows.data?.length===expected.length && expected.every(x=>rows.data.some(r=>r.id===x)),"Unexpected roster");
      if (inserted) {
        const ids=inserted.filter(x=>role==="teacher" || x.pupil===id).map(x=>x.assignment);
        const tasks=await user.from("assignments").select("id").in("id",inserted.map(x=>x.assignment));
        requireCheck(tasks.data?.length===ids.length && tasks.data.every(x=>ids.includes(x.id)),"Fixture assignments");
        const subs=await user.from("submissions").select("id,status").in("assignment_id",ids);
        const expectedStatus=role==="teacher" ? "accepted,fixed,returned,submitted,submitted"
          : role==="student" ? "accepted,fixed,returned,submitted" : "submitted";
        requireCheck(subs.data?.map(x=>x.status).sort().join()===expectedStatus,"Fixture submission visibility");
        console.log("PASS examples",role,ids.length,"assignments",subs.data.length,"answers");
      }
      const topics=await user.from("topics").select("id").eq("name","Present Simple");
      requireCheck(topics.data?.length===1,"Topic unavailable");
      await user.auth.signOut({scope:"local"});
    }
    console.log("PASS preview teacher and student sign-in, role filters and topics");
  } finally { await sql.end({timeout:3}); }
}
