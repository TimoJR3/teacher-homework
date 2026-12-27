// Disposable Supabase Auth + Postgres. No linked cloud project or .env file.
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { createClient } from "@supabase/supabase-js";

const root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
const test = process.argv.includes("--test");
if (!test && (!process.stdout.isTTY || process.env.CI)) throw Error("For CI use --test");
if (process.env.DOCKER_HOST || process.env.DOCKER_CONTEXT) throw Error("Local Docker socket required");
const dockerHost = execFileSync("docker",["context","inspect","--format","{{.Endpoints.docker.Host}}"],{encoding:"utf8"}).trim();
if (!dockerHost.startsWith("unix://") && !dockerHost.startsWith("npipe://")) throw Error("Local Docker only");
const tmp = mkdtempSync(join(tmpdir(),"notebook-"));
const id = "writing" + randomBytes(6).toString("hex");
const api = "http://127.0.0.1:57421";
const url = "http://127.0.0.1:3337";
const env = { ...process.env, NEXT_TELEMETRY_DISABLED:"1" };
for (const k of Object.keys(env)) if (/SUPABASE|SERVICE_ROLE|NEXT_PUBLIC_|DATABASE_URL|PGPASSWORD/.test(k)) delete env[k];
const cli = (args, silent = false) => execFileSync("supabase", [...args,"--workdir",tmp,"--network-id",id],
  {cwd:tmp,env,encoding:"utf8",stdio:silent ? ["ignore","pipe","pipe"] : "inherit"});
const sql = input => execFileSync("docker",["exec","-i","supabase_db_"+id,"psql","-U","postgres","-d","postgres","-q","-v","ON_ERROR_STOP=1"],
  {input,stdio:["pipe","ignore","inherit"]});
function cmd(file,args,options={}) {
  execFileSync(file,args,{env,stdio:"inherit",...options});
}
const accounts = {};
let server, network=false, launched=false;
try {
  mkdirSync(join(tmp,"supabase"));
  writeFileSync(join(tmp,"supabase/config.toml"), `project_id = "${id}"
[api]
port = 57421
[db]
port = 57422
major_version = 17
[db.seed]
enabled = false
[studio]
enabled = false
[analytics]
enabled = false
[auth]
site_url = "${url}"
enable_signup = false
[auth.email]
enable_signup = true
[edge_runtime]
enabled = false
`);
  cmd("docker",["network","create","-o","com.docker.network.bridge.host_binding_ipv4=127.0.0.1",id]);
  network=true;
  console.log("Starting a fresh local database and Auth…");
  launched=true;
  cli(["start"],true);
  const keys=JSON.parse(cli(["status","-o","json"],true));
  if(keys.API_URL !== api || !keys.ANON_KEY || !keys.SERVICE_ROLE_KEY) throw Error("Unexpected local Supabase status");
  env.NEXT_PUBLIC_NOTEBOOK_TEST_URL=api;
  env.NEXT_PUBLIC_NOTEBOOK_TEST_KEY=keys.ANON_KEY;
  // Global signup stays off. Supabase uses the email flag to enable password login too.
  const settings=await fetch(api+"/auth/v1/settings",{headers:{apikey:keys.ANON_KEY}}).then(r=>r.json());
  if(!settings.disable_signup || !settings.external?.email) throw Error("Closed password sign-in settings not active");
  const migrations = readdirSync("supabase/migrations").filter(n=>n.endsWith(".sql")).sort();
  for(const name of migrations) sql(readFileSync("supabase/migrations/"+name,"utf8"));
  sql("set notebook.test_stack = 'isolated';\n"+readFileSync("demo/isolation.sql","utf8"));
  const admin=createClient(api,keys.SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
  for(const [name,full_name] of Object.entries({teacher:"София",student:"Анна",otherTeacher:"Лев",otherStudent:"Олег"})){
    const email = name.toLowerCase()+"@example.test";
    const password=randomBytes(18).toString("base64url");
    const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name}});
    if(error || !data.user || !/^[0-9a-f-]{36}$/.test(data.user.id)) throw Error("Fixture creation failed: "+(error?.message??name));
    accounts[name]={email,password,id:data.user.id};
  }
  const {teacher,student,otherTeacher,otherStudent}=accounts;
  sql(`begin;
    update public.profiles set role='teacher' where id in ('${teacher.id}','${otherTeacher.id}');
    insert into demo_private.roster values ('${teacher.id}','${student.id}'), ('${otherTeacher.id}','${otherStudent.id}');
    commit;`);
  if(test) {
    // Detect a stale PostgREST schema cache or incompatible CLI before starting Next.
    const probe=createClient(api,keys.ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const auth=await probe.auth.signInWithPassword({email:teacher.email,password:teacher.password});
    if(auth.error) throw Error("Teacher test login failed: "+auth.error.code);
    const me=await probe.from("profiles").select("role").eq("id",teacher.id).single();
    if(me.error || me.data?.role!=="teacher") throw Error("Test profile not readable: "+(me.error?.code??"unexpected role"));
    await probe.auth.signOut({scope:"local"});
    console.log("PASS own teacher profile via PostgREST");
  }
  console.log("Local accounts and policies installed");
  cmd("npm",["run","build"]);
  server=spawn(process.execPath,[resolve("node_modules/next/dist/bin/next"),"start","-H","127.0.0.1","-p","3337"],{env,stdio:"inherit"});
  const done=once(server,"exit");
  for(let i=0;i<100;i++){
    if(server.exitCode!==null) throw Error("Next stopped");
    if(await fetch(url+"/login").then(r=>r.ok).catch(()=>false)) break;
    if(i===99) throw Error("No response on "+url);
    await new Promise(r=>setTimeout(r,300));
  }
  if (test) {
    const {check}=await import("./scenario.mjs");
    await check({url,api,anon:keys.ANON_KEY,accounts});
  } else {
    console.log("Закрытое локальное демо",url);
    for(const who of [teacher,student]) console.log(who.email,who.password);
    const stop=()=>server.kill();
    process.once("SIGINT",stop); process.once("SIGTERM",stop);
    await done;
  }
} catch(error) {
  // CLI output may contain keys. Never include it in build logs.
  if(error.cmd?.includes("supabase ")) {
    const reason=String(error.stderr??"").split("\n")
      .filter(s=>/error|failed|refused|missing|unknown|invalid|not found|unhealthy/i.test(s))
      .filter(s=>!/secret|auth|key|eyJ|bearer|password|token|postgres:|https?:/i.test(s))
      .slice(-6).map(s=>s.slice(0,200));
    throw Error("Local Supabase CLI failed (exit "+error.status+"). "+reason.join(" "));
  }
  throw error;
} finally {
  if(server && server.exitCode===null) server.kill();
  if(launched) {
    try { cli(["stop","--no-backup"],true); } catch { console.warn("Check local stack "+id); }
  }
  if(network) { try {cmd("docker",["network","rm",id]);} catch {console.warn("Check network "+id);} }
  rmSync(tmp,{recursive:true,force:true});
}
