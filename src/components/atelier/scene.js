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
    return (blur=0,x=0,y=0,col='#482e1c53') => {
      const factor = size();
      ctx.shadowColor=col;
      ctx.shadowOffsetX=factor*x;
      ctx.shadowOffsetY=factor*y;
      ctx.shadowBlur=factor*blur*.73;
    };
  }
  const shadow=shadowFor(C, () => stage.width/w*scale);
  function sheet(W,H){let c=document.createElement('canvas');c.width=W*2;c.height=H*2;return c}
  function botanical(){
   let paper=sheet(440,586), c=paper.getContext('2d');c.scale(2,2);
   let seed=139,rand=()=>((seed=seed*16807%2147483647)/2147483647);
   c.fillStyle='#fffbef';c.fillRect(0,0,440,586);
   for(let i=0;i<12000;i++){c.fillStyle='rgba(134,94,55,'+rand()*.07+')';c.fillRect(rand()*440,rand()*586,rand()*2,.8)}
   const cx=210;
   function stem(x,y,u,v,p,q,width,ink){
    c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,p,q);c.stroke()
   }
   function leaf(x,y,angle,l,size){
    c.save();c.translate(x,y);c.rotate(angle);
    c.fillStyle=rand()<.5?'#829468':'#9aa67c';c.beginPath();c.moveTo(0,0);c.bezierCurveTo(l*.43,-size,l*.8,-size*.7,l,0);c.quadraticCurveTo(l*.51,size,0,0);c.fill();
    stem(0,0,l*.6,-size*.18,l*.9,0,.7,'#f1e9cd');c.restore()
   }
   function flower(x,y,k){
    c.save();c.translate(x,y);c.scale(k,k);
    for(let i=0;i<18;i++){
     c.rotate(Math.PI/9);let l=31+rand()*11;
     c.fillStyle=grad(c,9,0,38,0,[[0,'#e1bd80'],[.46,'#fff5d8'],[1,'#fffae9']]);
     c.beginPath();c.moveTo(6,0);c.bezierCurveTo(l*.75,-7,l,-8,l,0);c.bezierCurveTo(l,7,l*.59,5.5,6,0);c.fill();c.strokeStyle='#c1a671';c.lineWidth=.75;c.stroke();
     stem(9,0,l*.62,-1.7,l-3,-.6,.6,'#dbbb82')
    }
    c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fillStyle='#dca341';c.fill();
    for(let i=0;i<95;i++){let a=rand()*6.28,r=rand()**.5*11;c.fillStyle=rand()<.45?'#ffe098':'#a7782c';c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a),.9,0,6.29);c.fill()}
    c.restore()
   }
   c.lineCap='round';
   c.save();c.translate(-2,-6);
   stem(217,278,190,205,225,95,2.4,'#768559');stem(204,231,247,177,279,166,2,'#859565');
   stem(204,205,192,178,151,154,2,'#718351');stem(214,265,176,220,145,220,1.3,'#879969');
   for(let [x,y,a,l,s] of [[214,264,-.69,72,17],[205,229,-2.8,53,13],[205,208,-.97,48,13],[203,186,-1.98,44,12],[220,212,.19,57,14],[248,184,-1.51,38,10],[179,241,-2.16,39,12],[178,175,-3.01,49,10],[210,160,-1.04,36,9],[207,254,-.28,33,8]]) leaf(x,y,a,l,s);
   flower(224,103,1.07);flower(149,156,.76);flower(279,161,.88);
   c.restore();
   c.fillStyle='#344d40';c.textAlign='center';c.font='53px Georgia, serif';c.fillText('Тетрадь',cx,349);
   c.font='italic 32px Georgia, serif';c.fillText('с пометками',cx,395);
   stem(112,417,200,408,307,416,1.35,'#b88e56');
   c.font='15px Georgia, serif';c.fillStyle='#796747';c.fillText('Английский язык',cx,489);
   c.fillStyle='#b29562';c.fillRect(cx-10,513,20,1);
   return paper
  }
  const ink=botanical();
  function rules(){
   let paper=sheet(440,586), c=paper.getContext('2d');c.scale(2,2);c.fillStyle='#fffcf2';c.fillRect(0,0,440,586);
   for(let y=42;y<570;y+=26){c.fillStyle='#89b4c23b';c.fillRect(0,y,440,1)}
   c.fillStyle='#d57c6c47';c.fillRect(49,0,1.5,586);return paper
  }
  const lines=rules();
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
   function clip(x,y,r){
    C.save();C.translate(x,y);C.rotate(r);C.beginPath();C.moveTo(11,14);C.lineTo(11,-38);C.bezierCurveTo(11,-55,-12,-55,-12,-38);C.lineTo(-12,39);C.bezierCurveTo(-12,52,8,52,8,39);C.lineTo(8,-25);C.bezierCurveTo(8,-36,-7,-36,-7,-25);C.lineTo(-7,16);
    C.lineCap='round';shadow(5,3,4);C.lineWidth=3.6;C.strokeStyle='#a26b29';C.stroke();shadow();C.translate(-.5,-.65);C.lineWidth=1.6;C.strokeStyle='#f9dda2';C.stroke();C.restore()
   }
   clip(-363,83,-.35);clip(-314,143,.55);
   C.save();C.translate(-373,-191);C.rotate(-.27);shadow(9,4,8);box(C,-79,-78,158,156,3,'#dabb9b');shadow();box(C,-80,-81,158,156,3,'#f1cbb3');C.restore();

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
   shadow(23,11,17);box(C,0,-299,452,606,15,rgb[1]);shadow();
   box(C,0,-300,452,603,14,rgb[0]);
   box(C,-6,-299,18,598,6,grad(C,-6,0,10,0,[[0,rgb[1]],[.36,rgb[0]],[1,rgb[1]]]));
   for(let j=7;j>=0;j--)box(C,6+j*.11,-293+j*.97,440,586,11,j%2?'#e1d4b8':'#fbf2da');
   ['#eab694','#d48781','#b7afd3'].forEach((col,j)=>box(C,433,-238+j*65,37,48,6,col));
   box(C,6,-294,440,586,11,grad(C,0,0,455,0,[[0,'#c7bca6'],[.12,'#fcf9ee'],[.7,'#fffdf5'],[1,'#f4eddd']]));
   C.fillStyle='#c587654d';C.fillRect(45,-294,1,585);

  }

  function draw(){
   if(!w||!h)return;
   const rgb=tones[tone],i=Math.floor(frame),a=animation[i],n=animation[Math.min(animation.length-1,i+1)],v=a.map((x,j)=>mix(x,n[j],frame-i));
   let [cx,cz,rot,bx,bz,alpha]=v;
   if(compact){cx=0;cz+=1.75*(1-Math.min(1,frame/46))**2}
   const ratio=stage.width/w;
   C.setTransform(1,0,0,1,0,0);C.clearRect(0,0,stage.width,stage.height);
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
         C.fillStyle='#fffcf2';C.fill();
         C.beginPath();C.lineWidth=.9;C.strokeStyle='#89b4c23b';
         for(let k=42;k<570;k+=26){
            let frac=k/293-1;C.moveTo(x,l*frac);
            for(let r=j+1;r<=end;r++)C.lineTo(points[r][0],points[r][1]*frac)
         }
         C.stroke();
         let margin=49/440*section;
         if(j<=margin&&end>margin){
           let lo=Math.floor(margin),pct=margin-lo;
           let xx=mix(points[lo][0],points[lo+1][0],pct),hh=mix(points[lo][1],points[lo+1][1],pct);
           C.fillStyle='#d57c6c47';C.fillRect(xx,-hh,1.3,hh*2)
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
     if(pic&&pic.width){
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
   C.restore();
   // Back, signatures and three tabs.
   const k=len(.39)/100, left=xy(-2.26,.39);
   C.save();C.translate(left,0);C.scale(k,k);
   C.drawImage(back, -40, -332, 552, 706);
   C.restore();
   C.restore();
   const p=[];for(let j=6;j<v.length;j+=2)p.push([xy(v[j],v[j+1]),2.925*len(v[j+1])]);
   const pts=[];
   for(let t=0;t<=48;t++){let q=t/48,z=bz+4.52*q*Math.sin(alpha);pts.push([xy(bx+4.52*q*Math.cos(alpha),z),len(z)*3])}
   const flip=far<near;
   function coverMotion(){
    C.save();shadow(6+22*Math.sin(alpha),6+Math.sin(alpha)*42,6+Math.sin(alpha)*15,'#35261352');pageShadow(pts,rgb[1]);shadow();
    C.save();C.translate(4.5*Math.sin(alpha),3*Math.cos(alpha));pageShadow(pts,rgb[1]);C.restore();
    C.save();coverPath(pts);C.lineWidth=1.6+Math.sin(alpha)*3.1;C.strokeStyle=rgb[1];C.stroke();C.restore();
    drape(flip?null:textures[tone],pts,false,rgb[0]);
    if(flip){
      pageShadow(pts,grad(C,far,0,near,0,[[0,'#fff8e44d'],[.13,'#fff8e425'],[.64,'#faf8f216'],[.93,'#654a2511'],[1,'#29170c59']]));
      if(near-far>2){
        const lining=pts.map(([x,h],i)=>[x+(near-far)*(.021-.044*(1-i/48)),h*.977]);
        pageShadow(lining,grad(C,far,0,near,0,[[0,'#eeead7'],[.55,'#faf7e6'],[.98,'#e1d6be'],[1,'#c7bca9']]));
      }
    }
    if(!flip&&far-near>1){
     const b=Math.min((far-near)*.095,42*k);C.save();coverPath(pts);C.clip();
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
     C.fillStyle=grad(C,x0,0,x1,0,[[0,'#ece3cd'],[.46,'#b5a689'],[.56,'#bfb49c'],[1,'#e1dac6']]);C.fill();C.restore()
    }
    let rising=Math.min(1,Math.max(0,(v.at(-1)-.2)/4.3)),reversed=p.at(-1)[0]<p[0][0];
    C.save();shadow(4+22*rising,2+rising*51,4+rising*7,'#3827164d');pageShadow(p,'#dcd0b4');shadow();
    drape(reversed?ink:lines,p,reversed,'#fffaee');
    if(reversed)pageShadow(p,grad(C,p.at(-1)[0],0,p[0][0],0,[[0,'#fff2dc05'],[.71,'#e0ca9f0c'],[1,'#8e735a4d']]));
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
    const maxWidth = moving ? 900 : 1550;
    const density = Math.min(window.devicePixelRatio || 1, 2, maxWidth / w);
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
      const inMotion = sample > 1 && sample < animation.length - 2;
      if (moving !== inMotion) {
        moving = inMotion;
        setResolution();
      }
      draw();
    },
    last: animation.length-1
  };
}
