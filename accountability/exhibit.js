'use strict';
const Exhibit=(()=>{
const outcome=plans=>({help:plans.includes(0),zone:plans.includes(1),company:plans.includes(2),minho:plans.includes(3)});
const dark='#324741',cream='#fff5ce',yellow='#f0b845',red='#cd533e',green='#387761',brick='#aa5034';
function pixels(c){
 const g=c.getContext('2d');g.setTransform(2,0,0,2,0,0);g.imageSmoothingEnabled=false;
 const R=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h)};
 const box=(x,y,w,h,a,b=dark)=>{R(x,y,w,h,b);R(x+2,y+2,w-4,h-4,a)};
 function textAt(s,x,y,n,a=dark){g.fillStyle=a;g.font='bold '+n+'px Ethicity, sans-serif';g.textAlign='center';g.fillText(s,x,y)}
 function bot(x,y,frame=0){
 const im=artImage('art-robot',ART.robot);
 if(im.complete&&im.naturalWidth)g.drawImage(im,frame*64,0,64,48,Math.round(x)-16,Math.round(y)-14,32,24);
 }
 return {R,box,textAt,bot,g};
}
function file(c,j,lang){
 const {R,box,textAt,bot,g}=pixels(c),k=lang==='ko';
 if(!j){
 // What the robot's sensor can and cannot meet, drawn simply.
 const im=artImage('art-robotEye',ART.robotEye);
 const paint=()=>{g.drawImage(im,0,0,480,320);
 box(104,8,272,30,'#fff4cd');textAt(k?'출시 전 시험  /  회사 연구실':'TEST  /  BEFORE RELEASE',240,29,15);
 box(318,60,150,28,'#fff4cd');textAt(k?'높은 상자: 피했음':'Tall box: avoided',393,79,13,green);
 box(146,252,190,28,'#fff4cd');textAt(k?'낮은 조각: 놓친 적 있음':'Low piece: missed once',241,271,13,brick);
 box(158,288,164,22,'#fff4cd');textAt(k?'원리를 쉽게 나타낸 그림':'A simplified drawing',240,303,11)};
 if(im.complete&&im.naturalWidth)paint();else im.decode().then(paint).catch(()=>{});
 return;
 }
 R(0,0,480,320,dark);box(9,9,462,302,'#f1e7c6','#937452');
 for(let y=70;y<290;y+=15)R(16,y,448,1,'#ddcfaa');
 textAt(j?(k?'교실 지도  /  사고가 난 날':'MAP  /  INCIDENT DAY'):(k?'출시 전 시험  /  회사 연구실':'TEST  /  BEFORE RELEASE'),240,48,17);
 if(j){
 box(60,67,360,168,'#b5d3be');for(let x=77;x<410;x+=19)R(x,70,1,161,'#9ebea9');
 for(let y=84;y<232;y+=19)R(63,y,353,1,'#9ebea9');
 for(let x of [178,270])for(let y of [120,180])box(x,y,42,22,'#ecd792');
 box(75,78,72,21,'#d8a964');bot(126,170);
 textAt(k?'선반':'Shelf',111,93,12);
 textAt(k?'청소 금지 구역  0곳':'No-clean zones  0',240,273,18);
 
 }
}
// The protected rug is x=144..336, y=120..210. The robot stays at least 28 px away.
function pose(seconds){
 const a=[[0,42,162,0],[1.45,110,162,0],[2.35,110,162,0],[2.74,110,162,1],[4,110,242,1],[4.4,110,242,0],[7.9,372,242,0],[8.3,372,242,-1],[9.7,372,154,-1],[10,372,154,0],[11,428,154,0]];
 const b=a.findIndex(p=>p[0]>seconds);
 if(b<0)return a.at(-1).slice(1);
 const p=a[b-1],n=a[b],u=(seconds-p[0])/(n[0]-p[0]),f=u*u*(3-2*u);
 return p.slice(1).map((v,k)=>v+(n[k+1]-v)*f);
}
// No prevention chosen: the robot heads for the rug and is stopped just short of it.
function nearMiss(seconds){const u=Math.max(0,Math.min(1,seconds/3));return [40+72*u*u*(3-2*u),162,0]}
function play(c,r,view,lang,requested=false){
 const {g,R,box,textAt,bot}=pixels(c),k=lang==='ko',reduce=!requested&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const bg=document.createElement('canvas');bg.width=960;bg.height=640;
 const original=WORLD.objects;
 try{WORLD.objects=original.filter(o=>['shelf','plant'].includes(o.kind));drawWorld(bg,true)}finally{WORLD.objects=original}
 function student(id,x,y){
 const im=artImage(id,REFERENCE_NPCS[id]);
 if(im.complete&&im.naturalWidth){
 const h=id==='teacher'?52:47,w=Math.round(im.width*h/im.height);
 R(x-12,y-1,24,4,'#80582e66');g.drawImage(im,x-Math.floor(w/2),y-h,w,h)
 }}
 function pine(x,y){
 R(x-4,y-5,10,6,'#775138');R(x-1,y-13,4,12,'#824d39');
 for(let i=0;i<6;i++){R(x-i*2-1,y-24+i*3,i*4+4,4,'#285e50');R(x-i*2,y-24+i*3,i*2+1,3,'#65a568')}
 }
 function cottage(x,y,tone){
 R(x-14,y-1,33,5,'#796a45');box(x-13,y-21,28,24,'#ffe4a1','#844831');
 for(let a=0;a<9;a++){R(x-2*a-2,y-36+2*a,4*a+5,3,'#773e32');R(x-2*a,y-36+2*a,4*a+1,2,tone)}
 R(x-9,y-13,8,13,'#8a503f');R(x+3,y-14,8,8,dark);R(x+4,y-13,5,5,'#ace2da');R(x+6,y-13,1,5,cream);
 }
 function bloom(x,y,color){R(x,y-6,2,7,green);R(x-3,y-8,8,4,color);R(x-1,y-10,4,8,color);R(x,y-7,2,2,yellow)}
 function tile(x,y){
 box(x-21,y-31,42,36,'#ffeebc','#794931');
 for(let j=0;j<8;j++){const a=j*Math.PI/4;R(x+Math.cos(a)*10-3,y-16+Math.sin(a)*10,6,6,j%2?red:'#db8756')}
 R(x-3,y-16,7,7,yellow)
 }
 function paint(t){
 g.drawImage(bg,0,0,480,320);
 box(150,13,181,40,'#255548','#8e5e37');textAt(k?'우리 반 점토 전시회':'CLASS CLAY SHOW',240,39,15,cream);
 for(let x=15;x<460;x+=20){
 const y=51+Math.round(14*Math.abs(Math.sin(x*Math.PI/159)));
 R(x,y,20,1,'#775035');
 for(let j=0;j<6;j++)R(x+3+j,y+1+j*2,12-2*j,2,[red,yellow,'#478a78','#e78a82',cream][(x-15)/20%5]);
 }
 for(const xx of [120,329]){
 box(xx,88,45,22,'#ba7f52');R(xx+3,90,39,6,'#efd5a3');box(xx+13,78,17,13,'#cc744a');R(xx+10,76,23,5,'#9d4939');bloom(xx+21,77,cream)
 }
 const village=artImage('art-clayVillage',ART.clayVillage);
 if(village.complete&&village.naturalWidth)g.drawImage(village,144,120,192,90);
 if(r.help){const mosaic=artImage('art-flowerMosaic',ART.flowerMosaic);if(mosaic.complete&&mosaic.naturalWidth)g.drawImage(mosaic,26,226,32,32)}
 student('teacher',391,112);student('gayoung',69,267);student('minho',411,267);
 if(r.company){box(343,79,25,17,cream);R(347,84,15,2,green);R(347,89,10,2,green)}
 if(r.zone&&view!=='open'){
 for(let x=136;x<346;x+=9){R(x,111,5,2,red);R(x,217,5,2,red)}
 for(let y=111;y<217;y+=9){R(136,y,2,6,red);R(343,y,2,6,red)}
 if(t<3)textAt(k?'청소 금지 구역':'NO CLEANING',240,102,12,'#6d3327');
 }
 const risk=!r.zone&&!r.minho&&view!=='open';
   const [x,y,angle]=r.zone?pose(t):risk?nearMiss(t):[40,162,0];
 bot(x,y,risk&&t>=3?3:(r.zone&&t<11)||(risk&&t<3)?1+Math.floor(t*6)%2:0);
 if(!r.zone&&r.minho&&view!=='open'){
 const offset=Math.round(Math.sin(t*5)*9);
 for(let i=0;i<24;i++)R(399-i+offset*i/24,249+i,3,3,'#794826');
 R(367+offset,271,20,6,'#b47833');R(365+offset,277,24,3,yellow);
 }
 if(risk&&t>=3){box(84,118,56,24,'#fff4cd',brick);textAt(k?'멈춰!':'STOP!',112,135,14,brick)}
   if(!risk&&(view==='outro'||t>=10.5)){
 for(let j=0;j<18;j++){const x=32+j*24,y=78+((t*18+j*49)%194);R(x,y,4,4,[cream,red,yellow][j%3]);R(x+1,y-2,2,8,cream)}
 }
 box(117,272,246,27,'#fff4cd','#755534');
 textAt(k?(view==='open'?'전시회 날  ·  아침':r.zone?'지도에 표시한 곳은 빙 돌아가요':r.minho?'로봇은 쉬고, 손으로 쓱쓱!':'앗! 마을 앞에서 급히 멈췄어요'):(view==='open'?'SHOW DAY':r.zone?'Going around the display':r.minho?'Sweeping by hand':'Stopped just in time!'),240,290,12)
 }
 // Only an explicit play or replay overrides the system's reduced-motion preference.
 const still=view==='open'||view==='outro'||reduce;
 const initial=view==='open'||!still?0:11;
 paint(initial);
 const assets=['robot','clayVillage'].map(key=>artImage('art-'+key,ART[key]));
 const ready=assets.map(im=>typeof im.decode==='function'?im.decode():Promise.resolve());
 Promise.allSettled(ready).then(()=>{
  if(!c.isConnected)return;
  if(still){paint(initial);return}
  // Tab suspension and slow first frames must not skip the entire route.
  let last=null,t=0;
  function tick(now){
   if(!c.isConnected)return;
   if(document.hidden){last=null}
   else{
    if(last!==null)t=Math.min(11,t+Math.max(0,Math.min(250,now-last))/1000);
    last=now;
    paint(t);
   }
   if(t<11)requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 });
}
return {outcome,file,pose,nearMiss,play};
})();
