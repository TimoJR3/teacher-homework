// Invoked explicitly by the private Vercel Preview build, never by npm run build.
import { readFileSync } from "node:fs";
import { provision } from "./schema.mjs";

const e=process.env;
function check(condition,label) {
  if(!condition) throw Error("Guard: "+label);
}
function options(ref) {
  // Avoid passing query parameters, connection strings or passwords to logs.
  const candidates=[e.POSTGRES_URL_NON_POOLING,e.POSTGRES_URL].filter(Boolean).map(s=>new URL(s));
  const pool = candidates.find(u=>u.hostname.endsWith(".pooler.supabase.com"));
  const direct = candidates.find(u=>u.hostname==="db."+ref+".supabase.co");
  const source=pool||direct;
  const host=pool?.hostname||e.POSTGRES_POOLER_HOST||direct?.hostname;
  check(host && source,"missing database endpoint");
  const pooled=host.endsWith(".pooler.supabase.com");
  check(pooled || host==="db."+ref+".supabase.co","unexpected database endpoint");
  if (pool) check(decodeURIComponent(pool.username)==="postgres."+ref,"unexpected pooler user");
  const password=e.POSTGRES_PASSWORD||decodeURIComponent(source.password);
  check(password,"missing database credentials");
  // Database CA published at https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
  // Pinned here only for this Postgres connection. Keep full hostname verification.
  const ca=readFileSync(new URL("./supabase-root-2021.crt",import.meta.url),"utf8");
  return {host,port:Number(pool?.port || 5432),username:pooled?"postgres."+ref:"postgres",
    password,database:"postgres",ssl:{ca,rejectUnauthorized:true,servername:host}};
}
async function run() {
  const ref=e.SUPABASE_PROJECT_REF;
  const api=e.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"");
  const binding=e.NOTEBOOK_PREVIEW_BINDING;
  check(e.VERCEL_ENV==="preview" && e.VERCEL_PROJECT_ID && ref &&
    binding===e.VERCEL_PROJECT_ID+":"+ref && api==="https://"+ref+".supabase.co","dedicated Preview only");
  const secret=e.SUPABASE_SECRET_KEY||e.SUPABASE_SERVICE_ROLE_KEY;
  const anon=e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  check(secret && anon?.startsWith("sb_publishable_"),"missing Auth settings");
  check(e.NOTEBOOK_TEACHER_PASSWORD?.length>=32 && e.NOTEBOOK_STUDENT_PASSWORD?.length>=32 && e.NOTEBOOK_SECOND_STUDENT_PASSWORD?.length>=32,"missing demo secrets");
  const accounts={
    teacher:{email:"teacher@example.test",password:e.NOTEBOOK_TEACHER_PASSWORD,name:"София"},
    student:{email:"student@example.test",password:e.NOTEBOOK_STUDENT_PASSWORD,name:"Анна"},
    secondStudent:{email:"secondstudent@example.test",password:e.NOTEBOOK_SECOND_STUDENT_PASSWORD,name:"Михаил"}
  };
  await provision({connection:options(ref),api,binding,secret,anon,accounts});
}

try { await run(); }
catch (err) {
  const reason=String(err?.message||"");
  const known=/^(Guard:|Fixture |Wrong preview binding|Unrecognized installation|Requires empty test database|Unexpected (migration shape|roster)|Topic unavailable)/.test(reason);
  const code=/^[A-Z0-9_]{2,45}$/.test(err?.code)?err.code:"CHECK_FAILED";
  console.error("Notebook initialization stopped",code,known?reason.slice(0,100):"Database setup error");
  process.exitCode=1;
}
