// Atelier.blend, 60 fps sampled every two frames. Each sample contains
// camera X/Z/roll, cover pivot X/Z/angle and 17 X/Z page vertices.
// Interpolate in scene space before projecting each strip onto the canvas.
import animation from "./motion.json";
import sage from "./sage.webp";
import rose from "./rose.webp";
import iris from "./iris.webp";
import pen from "./pen.webp";

const surfaces = {sage,rose,iris,pen};

export function createScene(stage) {
  const C = stage.getContext("2d");
  if (!C || !C.roundRect) return null;
  // Match the native ink and paper to the DOM form, without filtering the cover artwork.
  let dark = document.documentElement.dataset.theme === 'dark';
  const textures={}, tones={sage:['#93af99','#638572'],iris:['#bab2d5','#797099'],rose:['#dea19b','#a66860']};
  let tone='sage', frame=0, scale=1, compact=false, w=0, h=0;
  function waitArt(key){
   const img=new Image();textures[key]=img;
   return new Promise(resolve=>{img.onload=()=>resolve(true);img.onerror=()=>resolve(false); img.src=surfaces[key].src});
  }
  const loaded=Promise.all([waitArt('sage'), waitArt('pen')]);
  function mix(a,b,k){return a+(b-a)*k}
  function grad(ctx,a,b,c,d,stops){const g=ctx.createLinearGradient(a,b,c,d);stops.forEach(([pos,col])=>g.addColorStop(pos,col));return g}
  function box(ctx,x,y,u,v,r,col,border){
   ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(x,y,u,v,r);ctx.fill();
   if(border){ctx.lineWidth=1;ctx.strokeStyle=border;ctx.stroke()}
  }
  function shadowFor(ctx, size) {
    return (blur=0,x=0,y=0,col=(dark?'#06131099':'#482e1c53')) => {
      const factor = size();
      ctx.shadowColor=col;
      ctx.shadowOffsetX=factor*x;
      ctx.shadowOffsetY=factor*y;
      ctx.shadowBlur=factor*blur*.73;
    };
  }
  const shadow=shadowFor(C, () => stage.width/w*scale);
  function sheet(W,H){let c=document.createElement('canvas');c.width=W*2;c.height=H*2;return c}
  // Inside title page is typeset at double resolution. Paper, ink and a single foil die.
  function titlePage(){
    const paper=sheet(440,586), c=paper.getContext('2d');c.scale(2,2);
    c.fillStyle=(dark?'#293834':'#fffcf4');c.fillRect(0,0,440,586);
    const x=215;
    c.textAlign="center";
    c.strokeStyle='#c6a066';c.lineWidth=1;
    c.beginPath();c.moveTo(106,185);c.lineTo(200,185);c.moveTo(230,185);c.lineTo(324,185);c.stroke();
    c.fillStyle='#b68742';c.beginPath();c.moveTo(x,176);c.lineTo(x+6,185);c.lineTo(x,194);c.lineTo(x-6,185);c.fill();
    c.fillStyle=(dark?'#edf2e8':'#263f37');c.font='56px Georgia, serif';c.fillText('Тетрадь',x,269);
    c.font='italic 33px Georgia, serif';c.fillText('с пометками',x,316);
    c.fillStyle='#c6a066';c.fillRect(106,356,218,1);
    c.font='17px Georgia, serif';c.fillStyle=(dark?'#cbd6c9':'#6c6555');c.fillText('Английский язык',x,487);
    return paper;
  }
  let ink=titlePage();
  function rules(){
   let paper=sheet(440,586), c=paper.getContext('2d');c.scale(2,2);c.fillStyle=(dark?'#293934':'#fffcf2');c.fillRect(0,0,440,586);
   for(let y=42;y<570;y+=26){c.fillStyle=(dark?'#94bfa237':'#89b4c23b');c.fillRect(0,y,440,1)}
   c.fillStyle=(dark?'#e89a8451':'#d57c6c47');c.fillRect(49,0,1.5,586);return paper
  }
  let lines=rules();
  const parts=new Map();
  function cut(img,total){
   if(!img.width||!img.height)return;
   let sections=[];
   for(let j=0;j<total;j++){
     let c=document.createElement('canvas');
     c.width=Math.ceil(img.width/total);c.height=img.height;
     c.getContext('2d').drawImage(img,j*img.width/total,0,img.width/total,img.height,0,0,c.width,c.height);
     sections.push(c)
   }
   parts.set(img,sections)
  }
  function prepare(){cut(ink,16);cut(lines,16);cut(textures.sage,48)}
  let desk, back;

  function paintStationery() {
    desk = document.createElement('canvas');
    desk.width=1509;
    desk.height=975;
    const C=desk.getContext('2d');
    C.scale(1.5,1.5);
    C.translate(503,325);
    const shadow=shadowFor(C, () => 1.5);
   C.save();C.translate(367,0);C.rotate(.225);
   shadow(12,9,10);box(C,-14,-241,28,401,11,'#cc9857');shadow();
   if(textures.pen?.naturalWidth){C.beginPath();C.moveTo(-14,-239);C.quadraticCurveTo(0,-244,14,-239);C.lineTo(14,150);C.lineTo(6,165);C.lineTo(11,196);C.lineTo(0,231);C.lineTo(-11,196);C.lineTo(-6,165);C.lineTo(-14,150);C.closePath();C.clip();C.drawImage(textures.pen,-23.6,-244,47.2,484)}
   C.restore();
  }

  function paintBack() {
    const rgb=tones[tone];
    back = document.createElement('canvas');
    back.width=828;
    back.height=1059;
    const C=back.getContext('2d');
    C.scale(1.5,1.5);
    C.translate(40,332);
    const shadow=shadowFor(C, () => 1.5);
   shadow(31,11,19,(dark?'#050e0c99':'#28382f42'));box(C,0,-299,452,606,15,rgb[1]);shadow();
   box(C,0,-300,452,603,14,rgb[0]);
   box(C,-6,-299,18,598,6,grad(C,-6,0,10,0,[[0,rgb[1]],[.36,rgb[0]],[1,rgb[1]]]));
   for(let j=7;j>=0;j--)box(C,6+j*.11,-293+j*.97,440,586,11,j%2?(dark?'#495a51':'#e1d4b8'):(dark?'#75877a':'#fbf2da'));
   ['#d8b27d','#c98e81','#98a8c9'].forEach((col,j)=>box(C,433,-238+j*65,37,48,6,col));
   box(C,6,-294,440,586,11,grad(C,0,0,455,0,dark?[[0,'#121f1c'],[.12,'#263631'],[.7,'#293934'],[1,'#23332d']]:[[0,'#c7bca6'],[.12,'#fcf9ee'],[.7,'#fffdf5'],[1,'#f4eddd']]));
   C.fillStyle=(dark?'#ce99804d':'#c587654d');C.fillRect(45,-294,1,585);

  }

  function draw(){
   if(!w||!h)return;
   const rgb=tones[tone],i=Math.floor(frame),a=animation[i],n=animation[Math.min(animation.length-1,i+1)],v=a.map((x,j)=>mix(x,n[j],frame-i));
   let [cx,cz,rot,bx,bz,alpha]=v;
   if(compact){cx=0;cz+=1.75*(1-Math.min(1,frame/46))**2}
   const ratio=stage.width/w;
   C.setTransform(1,0,0,1,0,0);C.clearRect(0,0,stage.width,stage.height);
   C.imageSmoothingEnabled=true;
   C.imageSmoothingQuality=moving?'low':'medium';
   C.setTransform(ratio*scale,0,0,ratio*scale,stage.width/2,stage.height/2);
   C.rotate(rot);C.translate(-cx*100,0);
   function xy(x,z){return (x-cx)*(2000/(cz-z))+cx*100}
   function len(z){return 2000/(cz-z)}
   const near=xy(bx,bz), far=xy(bx+4.52*Math.cos(alpha),bz+4.52*Math.sin(alpha)),ht=len(bz)*3;
   function coverPath(p){
     const [x,l]=p[0],[y,m]=p.at(-1),d=y-x,dir=Math.sign(d)||1,u=dir*Math.min(Math.abs(d)*.029,14),v=u*.44;
     const nearEdge=l+(m-l)*.012,farEdge=m-(m-l)*.029;
     C.beginPath(); C.moveTo(x,-l+5); C.quadraticCurveTo(x,-l,x+v,-nearEdge);
     C.lineTo(y-u,-farEdge); C.quadraticCurveTo(y,-m,y,-m+14); C.lineTo(y,m-14);
     C.quadraticCurveTo(y,m,y-u,farEdge); C.lineTo(x+v,nearEdge); C.quadraticCurveTo(x,l,x,l-5); C.closePath()
   }
   function drape(pic,points,flip,under){
     const section=points.length-1;
     if(pic===ink||pic===lines){
      if(frame<13||frame>=65){
       let x=points[0][0],y=points[section][0],l=points[0][1];
       C.drawImage(flip?ink:lines,Math.min(x,y),-l,Math.abs(y-x),2*l);
       return
      }
      for(let j=0;j<section;j++){
       let [x,l]=points[j],[y,m]=points[j+1],sz=pic.width/section,back=y<x;
       if(!back){
         let end=j+1;
         while(end<section&&points[end+1][0]>=points[end][0])end++;
         C.save();C.beginPath();C.moveTo(x,-l);
         for(let r=j+1;r<=end;r++)C.lineTo(points[r][0],-points[r][1]);
         for(let r=end;r>=j;r--)C.lineTo(points[r][0],points[r][1]);C.closePath();
         C.fillStyle=(dark?'#293934':'#fffcf2');C.fill();
         C.beginPath();C.lineWidth=.9;C.strokeStyle=(dark?'#94bfa237':'#89b4c23b');
         for(let k=42;k<570;k+=26){
            let frac=k/293-1;C.moveTo(x,l*frac);
            for(let r=j+1;r<=end;r++)C.lineTo(points[r][0],points[r][1]*frac)
         }
         C.stroke();
         let margin=49/440*section;
         if(j<=margin&&end>margin){
           let lo=Math.floor(margin),pct=margin-lo;
           let xx=mix(points[lo][0],points[lo+1][0],pct),hh=mix(points[lo][1],points[lo+1][1],pct);
           C.fillStyle=(dark?'#e89a8451':'#d57c6c47');C.fillRect(xx,-hh,1.3,hh*2)
         }
         C.restore();j=end-1;continue
       }
       if(Math.abs(y-x)<.015)continue;
       C.save();C.translate(Math.min(x,y),0);let width=Math.abs(y-x),u=back?m:l,d=back?l:m,height=Math.max(u,d);
       C.beginPath();C.moveTo(-.45,-u);C.lineTo(width+.45,-d);C.lineTo(width+.45,d);C.lineTo(-.45,u);C.closePath();C.clip();
       const tile=parts.get(back?ink:lines)?.[back?section-j-1:j];
       if(tile)C.drawImage(tile,-.5,-height,width+1,height*2);else C.drawImage(back?ink:lines,(back?section-j-1:j)*sz,0,sz,pic.height,-.5,-height,width+1,height*2);C.restore()
      }
      return
     }
     C.save();coverPath(points);C.fillStyle=under;C.fill();C.clip();
     if(pic&&pic.width && Math.abs(points[0][1]-points[section][1])<.9){
      // A face-on board needs a single source sample, not 48 independently stretched strips.
      const [x,l]=points[0],[y,m]=points[section];
      C.drawImage(pic,x,-(l+m)/2,y-x,l+m);
     } else if(pic&&pic.width){
      for(let j=0;j<section;j++){
       let [x,l]=points[j],[y,m]=points[j+1],sz=pic.width/section;
       if(Math.abs(y-x)<.05)continue;
       C.save(); C.translate(flip?y:x,0);C.scale((flip?x-y:y-x)<0?-1:1,1);
       let height=(l+m)*.5;
       C.transform(1,-.28*(m-l)/(y-x),0,1,0,.14*(m-l));
       const tile=parts.get(pic)?.[j];
       if(tile)C.drawImage(tile,-.22,-height,Math.abs(y-x)+.52,height*2);else C.drawImage(pic,(flip?section-j-1:j)*sz,0,sz,pic.height,-.22,-height,Math.abs(y-x)+.52,height*2); C.restore()
      }
     }
     C.restore()
   }
   function pageShadow(p,shade){
    let x=p[0][0]; C.save();
    C.fillStyle=shade;
    if(p.length===49)coverPath(p);
    else{C.beginPath();C.moveTo(x,-p[0][1]);p.forEach(([u,t])=>C.lineTo(u,-t));for(let j=p.length-1;j>=0;j--)C.lineTo(p[j][0],p[j][1]);C.closePath()}
    C.fill();C.restore()
   }
   // Reuse the two stationary layers. Only their projection changes.
   if (!compact) {
   C.save(); C.translate(cx*100,0); C.scale(len(0)/100,len(0)/100); C.translate(-cx*100,0);
   C.drawImage(desk, -503, -325, 1006, 650);
   C.restore();
   }
   // Back, signatures and three tabs.
   const k=len(.39)/100, left=xy(-2.26,.39);
   C.save();C.translate(left,0);C.scale(k,k);
   C.drawImage(back, -40, -332, 552, 706);
   C.restore();
   const p=[];for(let j=6;j<v.length;j+=2)p.push([xy(v[j],v[j+1]),2.925*len(v[j+1])]);
   const pts=[];
   for(let t=0;t<=48;t++){let q=t/48,z=bz+4.52*q*Math.sin(alpha);pts.push([xy(bx+4.52*q*Math.cos(alpha),z),len(z)*3])}
   const flip=far<near;
   function coverMotion(){
    C.save();shadow(6+22*Math.sin(alpha),6+Math.sin(alpha)*42,6+Math.sin(alpha)*15,(dark?'#050e0c80':'#35261352'));pageShadow(pts,rgb[1]);shadow();
    C.save();C.translate(4.5*Math.sin(alpha),3*Math.cos(alpha));pageShadow(pts,rgb[1]);C.restore();
    C.save();coverPath(pts);C.lineWidth=1.6+Math.sin(alpha)*3.1;C.strokeStyle=rgb[1];C.stroke();C.restore();
    drape(flip?null:textures[tone],pts,false,rgb[0]);
    if(flip){
      pageShadow(pts,grad(C,far,0,near,0,dark?[[0,'#d7e8d317'],[.64,'#d6ecdf06'],[1,'#06100b78']]:[[0,'#fff8e44d'],[.13,'#fff8e425'],[.64,'#faf8f216'],[.93,'#654a2511'],[1,'#29170c59']]));
      if(near-far>2){
        const lining=pts.map(([x,h],i)=>[x+(near-far)*(.021-.044*(1-i/48)),h*.977]);
        pageShadow(lining,grad(C,far,0,near,0,dark?[[0,'#344740'],[.55,'#30443b'],[.98,'#24362f'],[1,'#17221e']]:[[0,'#eeead7'],[.55,'#faf7e6'],[.98,'#e1d6be'],[1,'#c7bca9']]));
      }
    }
    if(!flip&&far-near>1){
     const b=Math.min((far-near)*.095,42*k);C.save();coverPath(pts);C.clip();
     const sidelight=grad(C,near,-ht,far,ht,[[0,'#fff5dc30'],[.32,'#fff6dc12'],[.65,'#92815f04'],[1,'#0e201f38']]);
     C.fillStyle=sidelight;C.fillRect(near,-ht*1.5,far-near,ht*3);
     C.fillStyle=grad(C,near,0,near+b,0,[[0,'#23312655'],[.13,'#fff6df4a'],[.49,'#fff6df13'],[.7,'#23251728'],[.78,'#fff7dd45'],[1,'#ffffff00']]);C.fillRect(near,-ht,b,2*ht);C.restore()
    }
    if(!flip&&!textures[tone]?.width){
     C.save();C.translate((near+far)/2,-40);C.scale(Math.max(.01,(far-near)/450),1);C.textAlign='center';C.fillStyle='#283a30';C.font='36px Georgia, serif';C.fillText('Тетрадь',0,-15);C.font='italic 29px Georgia, serif';C.fillText('с пометками',0,24);C.restore()
    }
    pageShadow(pts,'rgba(39,30,18,'+(.34*Math.max(0,Math.sin(alpha))**1.4)+')');
    C.restore()
   }
   function leafMotion(){
    const x0=p[0][0]-.8,x1=left+11*k;
    if(x1>x0+.1){
     const edge=p[0][1];C.save(); C.beginPath(); C.moveTo(x0,-edge); C.lineTo(x1,-293*k); C.lineTo(x1,292*k); C.lineTo(x0,edge); C.closePath();
     C.fillStyle=grad(C,x0,0,x1,0,dark?[[0,'#273b32'],[.46,'#111f19'],[.56,'#16251f'],[1,'#293d34']]:[[0,'#ece3cd'],[.46,'#b5a689'],[.56,'#bfb49c'],[1,'#e1dac6']]);C.fill();C.restore()
    }
    let rising=Math.min(1,Math.max(0,(v.at(-1)-.2)/4.3)),reversed=p.at(-1)[0]<p[0][0];
    C.save();shadow(4+22*rising,2+rising*51,4+rising*7,(dark?'#05110d8c':'#3827164d'));pageShadow(p,(dark?'#45554f':'#dcd0b4'));shadow();
    drape(reversed?ink:lines,p,reversed,(dark?'#2d3f38':'#fffaee'));
    if(reversed)pageShadow(p,grad(C,p.at(-1)[0],0,p[0][0],0,dark?[[0,'#07140f00'],[.71,'#07140f00'],[.92,'#07140f52'],[1,'#07140fd1']]:[[0,'#fff2dc05'],[.71,'#e0ca9f0c'],[1,'#8e735a4d']]));
    if(rising>0){
     const min=Math.min(...p.map(o=>o[0])),max=Math.max(...p.map(o=>o[0]));
     if(max>min+.1)pageShadow(p,grad(C,min,0,max,0,[[0,'rgba(76,51,25,'+rising*.18+')'],[.31,'rgba(76,51,25,'+rising*.04+')'],[1,'rgba(76,51,25,'+rising*.22+')']]))
    }
    C.restore()
   }
   if(flip){coverMotion();leafMotion()}else{leafMotion();coverMotion()}
  }

  // Bound the pixel work during the swing, especially on high-DPI displays.
  // The HTML form and all CSS dimensions stay at native resolution.
  let moving = false;
  function setResolution() {
    const maxWidth = moving ? 1280 : 2720;
    const density = Math.min(Math.max(window.devicePixelRatio || 1, moving ? 1 : 1.5), 2.5, maxWidth / w);
    const width = Math.round(w * density), height = Math.round(h * density);
    if (stage.width !== width) stage.width = width;
    if (stage.height !== height) stage.height = height;
  }

  let requested = tone;
  return {
    ready: loaded.then(([ok]) => {
      if (ok) {
        prepare();
        paintBack();
      }
      return ok;
    }),
    refreshPaper() {
      const next = document.documentElement.dataset.theme === 'dark';
      if (dark === next) return;
      dark = next;
      parts.delete(ink);
      parts.delete(lines);
      ink = titlePage();
      lines = rules();
      cut(ink,16);
      cut(lines,16);
      paintBack();
      if (desk) paintStationery();
      draw();
    },
    async color(key) {
      requested = key;
      if (!parts.has(textures[key])) {
        if (!await waitArt(key) || requested !== key) return false;
        cut(textures[key], 48);
      }
      tone = key;
      paintBack();
      draw();
      return true;
    },
    resize() {
      w = stage.clientWidth;
      h = stage.clientHeight;
      if (!w || !h) return;
      compact = w < 715;
      if (!compact && !desk) paintStationery();
      setResolution();
      scale = compact ? Math.min(w/520,h/700) : Math.min(w/1030,h/700);
      const style = stage.parentElement.style;
      style.setProperty("--page-width", Math.min(358,scale*334)+"px");
      style.setProperty("--page-offset", (compact ? 12 : 238)*scale+"px");
      draw();
    },
    render(sample) {
      frame = sample;
      const inMotion = sample > 0 && sample < animation.length - 1;
      if (moving !== inMotion) {
        moving = inMotion;
        setResolution();
      }
      draw();
    },
    last: animation.length-1
  };
}
