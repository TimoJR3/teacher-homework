import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { checkBook, shot } from "./visuals.mjs";

const root = page => page.locator("html");
const toggle = (page,to) => page.getByRole("button",{name:to==="dark"?"Включить тёмную тему":"Включить светлую тему",exact:true});

async function painted(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

async function appearance(page,theme) {
  await expect(root(page)).toHaveAttribute("data-theme",theme);
  await expect(toggle(page,theme==="dark"?"light":"dark")).toBeVisible();
  await painted(page);
  expect(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme)).toBe(theme);
  const target=await page.locator(".theme-toggle").boundingBox();
  assert.ok(target && target.width>=44 && target.height>=44 && target.x>=0);
}

async function switchTo(page,to) {
  const button=toggle(page,to);
  await button.focus();
  await button.press("Enter");
  await appearance(page,to);
  await expect(page.locator(".theme-toggle")).toBeFocused();
}

async function geometry(page) {
  return page.evaluate(()=>Array.from(document.querySelectorAll("h1,.desk-header,.account-row,.book-form,.list,.panel,.essay,.revision,.theme-toggle"),
    node=>{const r=node.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height];}));
}

// Check text against opaque surfaces and the solid base of the entrance gradient.
// The Canvas sheet behind the form is evaluated separately in the book test.
async function contrast(page) {
  const results=await page.evaluate(()=>{
    const rgb = value=>value.match(/[\d.]+/g).map(Number);
    const lum = rgb=>rgb.slice(0,3).map(n=>n/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)
      .reduce((s,n,i)=>s+n*[0.2126,0.7152,0.0722][i],0);
    const rows=[];
    for(const node of document.querySelectorAll("main *,header *,aside *")) {
      if(!node.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
        !Array.from(node.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())) continue;
      const style=getComputedStyle(node);
      let bg,el=node;
      while(el){
        if(el.matches(".book-form")){bg=[41,57,52];break;}
        const col=rgb(getComputedStyle(el).backgroundColor);
        if(col.length===3||col[3]===1){bg=col;break;}
        el=el.parentElement;
      }
      if(!bg) continue;
      const [a,b]=[lum(rgb(style.color)),lum(bg)].sort((a,b)=>a-b);
      const ratio=(b+.05)/(a+.05);
      const min=parseFloat(style.fontSize)>=24 || (parseFloat(style.fontSize)>=18.67&&parseFloat(style.fontWeight)>=700)?3:4.5;
      rows.push({node:node.tagName+"."+node.className,ratio:+ratio.toFixed(2),min});
    }
    return {checked:rows.length,min:Math.min(...rows.map(r=>r.ratio)),low:rows.filter(r=>r.ratio<r.min).slice(0,6)};
  });
  assert.ok(results.checked>0);
  assert.deepEqual(results.low,[]);
  return results;
}

export async function nightSnapshot(page,name,layout) {
  await painted(page);
  const before=await geometry(page);
  await switchTo(page,"dark");
  await layout(page);
  assert.deepEqual(await geometry(page),before);
  const result=await contrast(page);
  await shot(page,name);
  await switchTo(page,"light");
  console.log("PASS theme",name,result.checked,result.min);
}

export async function checkThemes(browser,url,layout) {
  assert.equal(url,"http://127.0.0.1:3337");
  for (const width of [1366,390]) {
    const page=await browser.newPage({viewport:{width,height:850},locale:"ru-RU",colorScheme:"dark"});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.name));
    page.on("console",msg=>{if(msg.type()==="error"&&/hydrati|did not match/i.test(msg.text()))errors.push("hydration");});
    await page.addInitScript(()=>{
      window.firstVisible=null;
      function watch(){
        if(document.body && document.querySelector("main")?.getBoundingClientRect().height>0) {
          window.firstVisible=[document.documentElement.dataset.theme,getComputedStyle(document.documentElement).colorScheme];
        } else requestAnimationFrame(watch);
      }
      requestAnimationFrame(watch);
    });
    const first=async theme=>{
      await appearance(page,theme);
      expect(await page.evaluate(()=>window.firstVisible)).toEqual([theme,theme]);
    };
    await page.goto(url+"/");
    await expect(page).toHaveURL(url+"/login");
    await first("dark");
    await layout(page);
    const ratios=[await contrast(page)];
    await shot(page,width===1366?"24-roles-dark":"25-roles-dark-mobile",false);
    await page.emulateMedia({colorScheme:"light"});
    await appearance(page,"light");
    const start=await geometry(page);
    await switchTo(page,"dark");
    assert.deepEqual(await geometry(page),start);
    await page.reload();
    await first("dark");
    await page.getByRole("link",{name:"Вход через тетрадь"}).click();
    await checkBook(page,width,true);
    await appearance(page,"dark");
    ratios.push(await contrast(page));
    const book=page.locator(".atelier");
    const form=await geometry(page);
    const paper=()=>page.locator("canvas").evaluate(canvas=>{
      const c=canvas.getContext("2d");
      return c.getImageData(Math.round(canvas.width*.6),Math.round(canvas.height*.52),1,1).data[0];
    });
    assert.ok(await paper()<105);
    await switchTo(page,"light");
    assert.ok(await paper()>195);
    await switchTo(page,"dark");
    await expect(book).toHaveAttribute("data-state","open");
    await expect(book).toHaveAttribute("data-frame","69.00");
    assert.deepEqual(await geometry(page),form);
    await page.locator("#demo-teacher").click();
    await expect(page).toHaveURL(url+"/teacher");
    await appearance(page,"dark");
    await layout(page);
    ratios.push(await contrast(page));
    await shot(page,width===1366?"26-teacher-dark":"27-teacher-dark-mobile",width===1366);
    await page.reload();await first("dark");
    await switchTo(page,"light");
    await page.emulateMedia({colorScheme:"dark"});
    await page.reload();await first("light");
    await switchTo(page,"dark");
    await page.getByRole("button",{name:"Выйти",exact:true}).click();
    await expect(page).toHaveURL(url+"/login");
    await appearance(page,"dark");
    await page.locator('[data-profile=student]').click();
    await expect(page).toHaveURL(url+"/student");
    await appearance(page,"dark");
    await layout(page);
    ratios.push(await contrast(page));
    await shot(page,width===1366?"28-student-dark":"29-student-dark-mobile",false);
    await page.reload();await first("dark");
    if(width===390) {
      await page.setViewportSize({width:320,height:730});
      await layout(page);
      await appearance(page,"dark");
      await shot(page,"40-student-320",false);
    }
    await switchTo(page,"light");
    await page.reload();await first("light");
    assert.deepEqual(errors,[]);
    console.log("PASS theme preference, first frames, keyboard, role switch, reload, canvas and contrast",width,
      ratios.reduce((n,r)=>n+r.checked,0),Math.min(...ratios.map(r=>r.min)));
    await page.close();
  }
}
