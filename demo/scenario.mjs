import { checkThemes, nightSnapshot } from "./themes.mjs";
import { checkBook, shot } from "./visuals.mjs";
import { chromium, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

export async function check({url,api,anon,accounts,setup}) {
  assert.equal(url,"http://127.0.0.1:3337");
  assert.equal(api,"http://127.0.0.1:57421");
  const browser = await chromium.launch();
  const phrase = "I like apples. She like pears.";
  const title = "Описание предпочтений";
  const errors = [];
  const button = (p,name) => p.getByRole("button",{name,exact:true});
  async function layout(page) {
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(await page.locator('input:not([type=hidden]),textarea,select').evaluateAll(
      nodes=>nodes.filter(n=>n.getClientRects().length && !n.labels?.length && !n.getAttribute("aria-label")).map(n=>n.name)
    )).toEqual([]);
  }
  async function checkMotion(page,link) {
    await link.scrollIntoViewIfNeeded();
    await page.mouse.move(0,0);
    await link.evaluate(el => {
      const frames=[];
      el.addEventListener("transitionrun", ev=>{
        if (ev.propertyName!=="box-shadow") return;
        el.dataset.changed="yes";
        let start;
        function sample(now){
          if(start===undefined)start=now;
          frames.push(now);
          if(now-start<200)requestAnimationFrame(sample);
          else {
            const gaps=frames.slice(1).map((t,i)=>Math.round((t-frames[i])*10)/10);
            el.dataset.samples=JSON.stringify({frames:frames.length,maxGapMs:Math.max(...gaps),over50ms:gaps.filter(g=>g>50).length});
          }
        }
        requestAnimationFrame(sample);
      });
    });
    const before=await link.boundingBox();
    await link.hover();
    await expect(link).toHaveAttribute("data-changed","yes");
    await expect(link).toHaveAttribute("data-samples",/.+/);
    const after=await link.boundingBox();
    assert.ok(before && after && Math.abs(after.y-before.y)<1 && Math.abs(after.x-before.x)<1);
    console.log("PASS card hover, no position shift. 200ms Chromium sample",await link.getAttribute("data-samples"));
  }
  async function login(who,width) {
    const context = await browser.newContext({viewport:{width,height:850},locale:"ru-RU",reducedMotion:width===320?"reduce":"no-preference"});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror",error=>errors.push(error.name));
    await page.goto(url+"/");
    await expect(page).toHaveURL(url+"/login");
    await layout(page);
    await expect(page.locator(".account-row")).toHaveCount(3);
    await expect(page.locator("canvas")).toHaveCount(0);
    if(who==="teacher" || who==="student")await shot(page,width===1366?"20-roles":"21-roles-phone",false);
    await page.getByRole("link",{name:"Вход через тетрадь"}).click();
    await expect(page).toHaveURL(url+"/login?book=1");
    await checkBook(page,width);
    await layout(page);
    await expect(page.locator("#demo-teacher")).toBeFocused();
    if(width===320) {
      expect(await page.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
      expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==="running").length)).toBe(0);
      await nightSnapshot(page,"38-dark-reduced",layout);
      expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==="running").length)).toBe(0);
    }
    if(who==="otherStudent" || who==="otherTeacher") {
      await page.goto(url+"/login?manual=1");
      await expect(page.locator("#login-email")).toBeVisible();
    }
    if(width===1024) {
      await page.locator("#login-email").fill("nobody@example.test");
      await page.locator("#login-password").fill("invalid-for-test");
      await button(page,"Войти").click();
      await expect(page.locator(".banner[role=alert]")).toBeVisible();
      await expect(page.locator(".atelier")).toHaveAttribute("data-state","open");
      await layout(page);
      await nightSnapshot(page,"47-dark-error",layout);
      await expect(page.locator(".banner[role=alert]")).toBeVisible();
      await page.goto(url+"/login?manual=1");
      console.log("PASS invalid login, form remains open");
    }
    if(who==="teacher" || who==="student"){
      await button(page,who==="teacher"?"София · преподаватель":"Анна · ученица").click();
    }else{
      await page.locator("#login-email").fill(accounts[who].email);
      await page.locator("#login-password").fill(accounts[who].password);
      await button(page,"Войти").click();
    }
    await expect(page).toHaveURL(url+(/teacher/i.test(who)?"/teacher":"/student"),{timeout:12000});
    await layout(page);
    console.log("PASS",who,"login and layout",width);
    return page;
  }
  async function apiSession(name) {
    const client=createClient(api,anon,{auth:{persistSession:false,autoRefreshToken:false}});
    const {email,password}=accounts[name];
    const {error}=await client.auth.signInWithPassword({email,password});
    assert.ifError(error);
    return client;
  }
  async function hidden(name,aid,sid) {
    const client=await apiSession(name);
    for(const [table,key,id] of [["assignments","id",aid],["assignment_students","assignment_id",aid],
      ["submissions","id",sid],["marks","submission_id",sid],["profiles","id",accounts.student.id]]) {
      const r=await client.from(table).select("*").eq(key,id);
      assert.ifError(r.error);
      assert.equal(r.data.length,0,table+" visible to "+name);
    }
    const edit=await client.from("submissions").update({status:"accepted"}).eq("id",sid).select("id");
    assert.ok(edit.error || edit.data.length===0);
    if(name==="otherStudent"){
      const r=await client.from("submissions").insert({assignment_id:aid,body:"unassigned"});
      assert.ok(r.error);
    } else {
      const edit=await client.from("assignments").update({title:"other"}).eq("id",aid).select("id");
      assert.ok(edit.error || edit.data.length===0);
      const inject=await client.from("assignment_students").insert({assignment_id:aid,student_id:accounts.otherStudent.id});
      assert.ok(inject.error);
    }
  }
  try {
    await checkThemes(browser,url,layout);
    const t=await login("teacher",1366), s=await login("student",390);
    await expect(t.locator('input[name=student_ids]')).toHaveCount(2);
    await expect(t.locator('main a[href^="/teacher/assignments/"]')).toHaveCount(8);
    await expect(t.locator('main a[href^="/teacher/submissions/"]')).toHaveCount(5);
    await expect(t.locator('main:visible')).toContainText('Вечер в кино');
    await expect(t.locator('main:visible')).toContainText('Михаил');
    await expect(t.locator('main:visible')).not.toContainText('Олег');
    await expect(s.locator('main:visible')).not.toContainText('Вечер в кино');
    await expect(s.locator('main:visible')).toContainText('Открытка с моря');
    await expect(s.locator('.desk-demo')).toBeVisible();
    await expect(t.locator('.desk-demo')).toBeVisible();
    await shot(s,"17-anna-phone",false);
    await t.setViewportSize({width:390,height:844}); await layout(t);
    await shot(t,"18-sofia-phone",false);
    await t.setViewportSize({width:1366,height:850}); await layout(t);
    await shot(t,"09-teacher");
    await s.setViewportSize({width:1280,height:850}); await layout(s);
    await shot(s,"23-anna-desktop",false);
    await s.setViewportSize({width:390,height:850});
    await s.goto(url+"/student/mistakes");
    await expect(s.locator(".mistake-group")).toHaveCount(3);
    await expect(s.locator("main:visible")).toContainText("Present Simple");
    await expect(s.locator("main:visible")).toContainText("saw");
    const example=t.locator('main a[href^="/teacher/submissions/"]').filter({hasText:"Вкусы моей семьи"});
    const sampleSid=(await example.getAttribute("href")).split("/").pop();
    const returned=s.locator('main a[href^="/student/assignments/"]').filter({hasText:"Вкусы моей семьи"});
    const sampleAid=(await returned.getAttribute("href")).split("/").pop();
    const secondPage=await browser.newPage({viewport:{width:375,height:815}, locale:"ru-RU"});
    await secondPage.goto(url+"/");
    await secondPage.locator('[data-profile=secondStudent]').click();
    await expect(secondPage).toHaveURL(url+"/student");
    await layout(secondPage);
    await expect(secondPage.locator("main:visible")).toContainText("Меню для пикника");
    await expect(secondPage.locator("main:visible")).toContainText("Вечер в кино");
    await expect(secondPage.locator("main:visible")).not.toContainText("Вкусы моей семьи");
    await shot(secondPage,"22-mikhail-phone",false);
    await secondPage.goto(url+"/student/assignments/"+sampleAid);
    await expect(secondPage.locator('main[data-page="unavailable"]')).toBeVisible();
    await secondPage.goto(url+"/student");
    await secondPage.getByRole("button",{name:"Выйти"}).click();
    await expect(secondPage.locator(".account-row")).toHaveCount(3);
    await secondPage.close();
    console.log("PASS direct role switch, fifth isolated context, second pupil denied access");
    const second=await apiSession("secondStudent");
    const secondRows=await second.from("assignments").select("title");
    assert.ifError(secondRows.error);
    assert.deepEqual(secondRows.data.map(x=>x.title).sort(),["Вечер в кино","Меню для пикника"]);
    const inaccessible=await second.from("marks").select("id").eq("submission_id",sampleSid);
    assert.ifError(inaccessible.error);
    assert.equal(inaccessible.data.length,0);
    await hidden("otherStudent",sampleAid,sampleSid);
    await hidden("otherTeacher",sampleAid,sampleSid);
    await returned.click();
    await expect(s.locator(".essay > span").first()).toHaveText("I like apples. She");
    await expect(s.locator('input[name^="fix_"]')).toHaveCount(1);
    await shot(s,"19-example",false);
    await s.locator('input[name^="fix_"]').fill("likes");
    await button(s,"Отправить исправления").click();
    await expect(s.locator(".s-fixed")).toBeVisible();
    await t.reload();
    await example.click();
    await expect(t.locator(".fix-given")).toContainText("likes");
    await button(t,"Принять").click();
    await expect(t.locator(".s-accepted")).toBeVisible();
    await s.reload();
    await expect(s.locator(".s-accepted")).toBeVisible();
    console.log("PASS examples: Anna submits likes, Sofia accepts, peers denied");
    await t.goto(url+"/teacher");
    await s.goto(url+"/student");
    await t.locator("#title-new").fill(title);
    await t.locator("#description-new").fill("Write two sentences in the present simple.");
    await button(t,"Создать").click();
    await expect(t.locator(".banner[role=alert]")).toContainText("Выберите ученика");
    await t.locator("#title-new").fill(title);
    await t.locator("#description-new").fill("Write two sentences in the present simple.");
    await t.locator('input[name=student_ids][value="'+accounts.student.id+'"]').check();
    await button(t,"Создать").click();
    await expect(t.locator(".banner")).toHaveCount(0);
    await t.waitForURL(/\/teacher\/assignments\/[0-9a-f-]+$/);
    const aid=t.url().split("/").pop();
    await s.reload();
    await expect(s.locator('main a[href="/student/assignments/'+aid+'"]').first()).toBeVisible();
    await layout(s);
    await shot(s,"10-student");
    await s.setViewportSize({width:1280,height:850});
    await layout(s);
    const streak = s.locator(".streak-num span");
    await expect(streak).toBeVisible();
    expect(await streak.evaluate(el=>el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThan(2.1);
    await shot(s,"16-student-desktop");
    await s.setViewportSize({width:390,height:850});
    await s.locator('main a[href="/student/assignments/'+aid+'"]').first().click();
    console.log("PASS targeted assignment");
    await s.locator("#submission-body").fill(phrase);
    await button(s,"Сдать работу").click();
    await expect(s.locator("main .s-submitted")).toBeVisible();
    await t.reload();
    await expect(t).toHaveURL(url+"/teacher/assignments/"+aid);
    await expect(t.getByRole("heading",{name:title})).toBeVisible();
    const reviewLink=t.locator('main a[href^="/teacher/submissions/"]');
    await expect(reviewLink).toHaveCount(1);
    await checkMotion(t,reviewLink);
    await reviewLink.click();
    await t.waitForURL(/\/teacher\/submissions\/[0-9a-f-]+$/);
    const sid=t.url().split("/").pop();
    const likes=t.locator(".essay.teacher").getByRole("button",{name:/^like, позиция /});
    await expect(likes).toHaveCount(2);
    await likes.nth(1).focus();
    await likes.nth(1).press("Enter");
    await expect(t.locator('input[name=start]')).toHaveValue("19");
    await expect(t.locator('input[name=end]')).toHaveValue("23");
    await t.locator("#topic_id").selectOption({label:"Present Simple"});
    await t.locator("#comment").fill("Check the ending after she.");
    await button(t,"Добавить пометку").click();
    await expect(t.locator(".marks li")).toHaveCount(1);
    await shot(t,"11-annotation");
    await nightSnapshot(t,"44-dark-annotation",layout);
    await button(t,"Вернуть на исправление").click();
    await expect(t.locator(".s-returned")).toBeVisible();
    await s.reload();
    await expect(s.locator(".s-returned")).toBeVisible();
    await expect(s.locator(".essay a.mk")).toHaveCount(1);
    assert.equal(await s.locator(".essay > span").first().textContent(),"I like apples. She ");
    console.log("PASS original text and mark offsets");
    await layout(s);
    const fix=s.locator('input[name^="fix_"]');
    await button(s,"Отправить исправления").click();
    await expect(fix).toBeFocused();
    await expect(s.locator(".s-returned")).toBeVisible();
    await shot(s,"12-correction");
    await nightSnapshot(s,"45-dark-fix",layout);
    await fix.fill("likes");
    await button(s,"Отправить исправления").click();
    await expect(s.locator(".s-fixed")).toBeVisible();
    await t.reload();
    await expect(t.locator(".fix-given")).toContainText("likes");
    await hidden("otherStudent",aid,sid);
    await hidden("otherTeacher",aid,sid);
    console.log("PASS corrected submission and API isolation");
    await button(t,"Принять").click();
    await expect(t.locator(".s-accepted")).toBeVisible();
    for (const page of [s,t]) {
      await page.reload();
      await expect(page.locator("main .s-accepted")).toBeVisible();
      await expect(page.locator(".essay a.mk.done")).toHaveCount(1);
      await expect(page.locator(".fix-given")).toContainText("likes");
      await layout(page);
    }
    await shot(t,"13-accepted");
    await setup();
    await s.reload();
    await expect(s.locator("main .s-accepted")).toBeVisible();
    console.log("PASS re-running provisioning preserves work and session");
    const accepted = await apiSession("student");
    const {data: saved,error: readError}=await accepted.from("marks").select("start_offset,end_offset,quote,student_fix").eq("submission_id",sid).single();
    assert.ifError(readError);
    assert.deepEqual(saved,{start_offset:19,end_offset:23,quote:"like",student_fix:"likes"});
    console.log("PASS new session reads the accepted mark from Postgres");
    await s.goto(url+"/student/mistakes");
    await s.locator(".revision > summary").filter({hasText:"Present Simple"}).click();
    const review=s.locator(".revision[open] .revision-card").filter({hasText:"Check the ending after she."});
    await review.locator("summary").click();
    await expect(review).toContainText("likes");
    await expect(s.locator(".revision[open]")).not.toContainText("went");
    const existing=await accepted.from("assignments").select("id");
    assert.ifError(existing.error); assert.equal(existing.data.length,7);
    const checkSeed=await accepted.from("submissions").select("status").eq("id",sampleSid).single();
    assert.equal(checkSeed.data?.status,"accepted");
    console.log("PASS repeat seed preserves a changed example and the newly authored task");
    await layout(s);
    await shot(s,"14-revision");
    await nightSnapshot(s,"46-dark-review",layout);
    await s.setViewportSize({width:320,height:720});
    await layout(s);
    await t.setViewportSize({width:390,height:844});
    await layout(t);
    await shot(t,"15-teacher-phone");
    const stranger=await login("otherStudent",320), outsider=await login("otherTeacher",1024);
    await expect(outsider.getByText("Новых работ нет.")).toBeVisible();
    await nightSnapshot(outsider,"48-dark-empty",layout);
    await stranger.goto(url+"/student/mistakes");
    await expect(stranger.getByText("Ошибок пока нет.")).toBeVisible();
    for(const [page,path] of [[stranger,"/student/assignments/"+aid],[outsider,"/teacher/assignments/"+aid],[outsider,"/teacher/submissions/"+sid]]){
      const response=await page.goto(url+path);
      expect(response.status()).toBeLessThan(500);
      await expect(page.locator('main[data-page="unavailable"]')).toBeVisible();
      await expect(page.locator("body")).not.toContainText(title);
      await expect(page.locator("body")).not.toContainText(phrase);
      await expect(page.locator('input[name=body],textarea[name=body],.essay')).toHaveCount(0);
    }
    await hidden("otherStudent",aid,sid);
    await hidden("otherTeacher",aid,sid);
    console.log("PASS three private routes reached explicit denial after streaming");
    const fallback = await browser.newPage({viewport:{width:370,height:730}});
    await fallback.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null;});
    await fallback.goto(url+"/login?book=1");
    await expect(fallback.locator(".atelier")).toHaveAttribute("data-state","static");
    await expect(fallback.locator("#demo-teacher")).toBeVisible();
    await layout(fallback);
    await nightSnapshot(fallback,"49-dark-fallback",layout);
    await fallback.close();
    console.log("PASS static form if 2D canvas unavailable");
    expect(errors).toEqual([]);
    console.log("PASS Chromium: five contexts, named recipient, second occurrence, correction, topic, approval, reload, RLS, layout");
  } catch (error) {
    for (const context of browser.contexts()) for (const page of context.pages()) {
      const notice = await page.locator(".banner, .upload-error").allTextContents().catch(()=>[]);
      console.log("Screen",new URL(page.url()).pathname,notice.map(s=>s.slice(0,220)));
    }
    throw error;
  } finally { await browser.close(); }
}
