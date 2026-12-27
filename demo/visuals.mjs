import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const evidence = "demo/evidence";
mkdirSync(evidence, {recursive:true});

// The test harness uses a disposable database on 127.0.0.1 only.
// Only show empty login fields and fictional participants.
export async function shot(page, name, fullPage=true) {
  assert.equal(new URL(page.url()).origin, "http://127.0.0.1:3337");
  assert.equal(await page.locator('input[type=email], input[type=password]').evaluateAll(
    nodes => nodes.some(n=>n.value.length>0)), false);
  const bytes = await page.screenshot({type:"jpeg",quality:89,fullPage,path:evidence+"/"+name+".jpg"});
  if (process.env.NOTEBOOK_CONTACT_SHEET==="1") {
    const preview = await sharp(bytes).resize({width:760,withoutEnlargement:true}).jpeg({quality:65}).toBuffer();
    // Thumbnails for inspection by CI clients that only expose plain job logs.
    for (const part of preview.toString("base64").match(/.{1,3600}/g)) console.log("STILL",name,part);
  }
}

async function stable(page) {
  const root = page.locator(".atelier");
  await expect(root).toHaveAttribute("data-state","open");
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>null)));
  });
  const offset = await page.evaluate(() => {
    const f = document.querySelector(".book-form").getBoundingClientRect();
    const d = document.querySelector(".desk").getBoundingClientRect();
    return [f.left-d.left,d.right-f.right,f.top-d.top,d.bottom-f.bottom];
  });
  assert.ok(offset.every(n=>n>0),JSON.stringify(offset));
}

export async function checkBook(page,width,night=false) {
  function capture(page,name,full=true) {
    if(!night)return shot(page,name,full);
    return shot(page,(Number(name.slice(0,2))+30)+"-dark"+name.slice(2),full);
  }
  const root = page.locator(".atelier");
  const mail = page.locator("#demo-teacher");
  const open = page.getByRole("button",{name:"Открыть тетрадь",exact:true});
  const skip = page.getByRole("button",{name:"Сразу ко входу",exact:true});
  if (width===320) {
    await stable(page);
    await expect(root).toHaveAttribute("data-frame","69.00");
    await expect(open).toBeHidden();
    await page.keyboard.press("Tab");
    await expect(mail).toBeFocused();
    await capture(page,"08-reduced-320");
    return;
  }
  await expect(root).toHaveAttribute("data-state","closed");
  await expect(mail).toBeHidden();
  if (width===1024) {
    await skip.click();
    await stable(page);
    await expect(mail).toBeFocused();
    console.log("PASS immediate skip and focus");
    return;
  }
  const desktop = width===1366;
  await capture(page,desktop?"01-cover":"05-cover-phone");
  if (desktop) {
    for (const key of ["rose","iris","sage"]) {
      const swatch=root.locator("[data-color="+key+"]");
      await swatch.click();
      await expect(swatch).toHaveAttribute("aria-pressed","true");
    }
    await open.focus();
  }
  // Collect a complete uninterrupted playback. Capture intermediate stills on another pass.
  await page.evaluate(()=>{
    window.samples=[];
    function watch(t) {
      const book=document.querySelector(".atelier");
      const form=document.querySelector(".book-form");
      const rect=form.getBoundingClientRect();
      const state=book.dataset.state;
      if(state==="opening" || state==="open"){
        window.samples.push([t,Number(book.dataset.frame),rect.x,rect.y,Number(getComputedStyle(form).opacity),book.querySelector('canvas').width]);
      }
      if(state!=="open" || window.samples.at(-1)?.[4]<1) requestAnimationFrame(watch);
      else book.dataset.sampled="true";
    }
    requestAnimationFrame(watch);
  });
  if (desktop) await open.press("Enter");
  else await page.locator(".desk canvas").click();
  await expect(root).toHaveAttribute("data-sampled","true",{timeout:9000});
  await stable(page);
  await expect(mail).toBeFocused();
  const samples=await page.evaluate(()=>window.samples);
  const gaps=samples.slice(1).map(([t],i)=>t-samples[i][0]);
  assert.ok(samples.length>12);
  assert.equal(samples.at(-1)[1],69);
  assert.equal(samples[0][5],samples.at(-1)[5]);
  if(desktop) {
    assert.ok(samples.at(-1)[5]>=1800);
    assert.ok(samples.filter(s=>s[1]>=10 && s[1]<=55).every(s=>s[5]>=1200 && s[5]<=1440));
  }
  assert.ok(samples.slice(1).every(([,f,x,y,opacity],i)=>
    f>=samples[i][1] && Math.abs(x-samples[0][2])<.5 && Math.abs(y-samples[0][3])<.5 &&
    (f===69 || opacity===0) && opacity>=samples[i][4]));
  const duration=Math.round(samples.find(s=>s[1]===69)[0]-samples[0][0]);
  const report={width,duration,still:samples.at(-1)[5],turn:samples[Math.floor(samples.length/2)][5],samples:samples.length,maxGapMs:Math.round(Math.max(...gaps)),
    over50ms:gaps.filter(n=>Math.round(n)>50).length,formShiftPx:Math.max(...samples.map(s=>Math.abs(s[3]-samples[0][3])))};
  console.log(night?"PASS dark playback":"PASS Blender playback",JSON.stringify(report));
  writeFileSync(evidence+(night?"/night-motion-":"/motion-")+width+".json",JSON.stringify({report,samples},null,2));
  await capture(page,desktop?"04-login":"06-login-phone");
  if (desktop) {
    await page.getByRole("button",{name:"Закрыть тетрадь"}).click();
    await expect(root).toHaveAttribute("data-state","closed");
    await open.click();
    await page.waitForFunction(()=>Number(document.querySelector(".atelier").dataset.frame)>18);
    await capture(page,"02-cover-lift",false);
    await page.waitForFunction(()=>Number(document.querySelector(".atelier").dataset.frame)>42);
    await capture(page,"03-page-turn",false);
    await page.keyboard.press("Escape");
    await expect(root).toHaveAttribute("data-state","open");
    await expect(mail).toBeFocused();
    console.log("PASS replay, swatches and mid-motion keyboard skip");
  } else {
    await page.getByRole("button",{name:"Закрыть тетрадь"}).click();
    await expect(root).toHaveAttribute("data-state","closed");
    await open.click();
    await page.waitForFunction(()=>Number(document.querySelector(".atelier").dataset.frame)>30);
    await capture(page,"07-turn-phone",false);
    await skip.click();
    await stable(page);
    await page.setViewportSize({width:715,height:500});
    await stable(page);
    await page.setViewportSize({width:390,height:850});
    await stable(page);
    console.log("PASS mobile skip, landscape and portrait resize");
  }
}
