// Disposable Supabase Auth + Postgres. No linked cloud project or .env file.
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";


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
  const {provision}=await import("./schema.mjs");
  const localDb=new URL(keys.DB_URL);
  if(localDb.hostname!=="127.0.0.1" || localDb.port!=="57422") throw Error("Unexpected local endpoint");
  const connection={host:localDb.hostname,port:57422,database:"postgres",username:"postgres",password:decodeURIComponent(localDb.password)};
  for(const [role,name] of Object.entries({teacher:"София",student:"Анна",secondStudent:"Михаил",otherTeacher:"Лев",otherStudent:"Олег"})){
    accounts[role]={email:role.toLowerCase()+"@example.test",name,password:randomBytes(24).toString("base64url")};
  }
  const {teacher,student}=accounts;
  const setup=()=>provision({connection,api,binding:"local",secret:keys.SERVICE_ROLE_KEY,anon:keys.ANON_KEY,accounts,local:true});
  await setup();
  // No invitation is issued for this account, even to an admin request.
  const {createClient}=await import("@supabase/supabase-js");
  const probe=createClient(api,keys.SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const denied=await probe.auth.admin.createUser({email:"unknown@example.test",password:randomBytes(20).toString("hex"),
    user_metadata:{notebook_invite:"not-an-invitation"},email_confirm:true});
  if(denied.data?.user || !denied.error) throw Error("Unexpected registration");
  console.log("PASS no uninvited test accounts");
  env.NOTEBOOK_TEACHER_PASSWORD=teacher.password;
  env.NOTEBOOK_STUDENT_PASSWORD=student.password;
  env.NOTEBOOK_SECOND_STUDENT_PASSWORD=accounts.secondStudent.password;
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
    await check({url,api,anon:keys.ANON_KEY,accounts,setup});
  } else {
    console.log("Закрытое локальное демо",url);
    console.log("Выберите «Я преподаватель» или «Я ученик» в двух профилях браузера.");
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
