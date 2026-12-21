(function(root){'use strict';
// Classroom board window. Read-only: it only listens for allow-listed views from the teacher window (same origin,
// same BroadcastChannel id taken from the URL fragment) and never talks to Firebase or holds teacher credentials.
const d=root.document,$=id=>d.getElementById(id);
const idMatch=/^b=([A-Za-z0-9_-]{16,64})$/.exec(String(root.location.hash||'').replace(/^#/,''));
const boardId=idMatch?idMatch[1]:'';
const STALE=15000;let last=0,lastSeq=-1,lastSid='',lastGen=0,view=null,lang='ko',channel=null,wasFull=false;
const assets=[...(root.DiversityModel?.MATERIAL?.cards||[]),...(root.DiversitySupplemental||[])];
let unloading=false;
function hello(){try{channel?.postMessage({t:'hello',full:!!d.fullscreenElement,visible:!d.hidden});}catch{}}
function paint(){const stage=$('stage');const fresh=view&&Date.now()-last<STALE;const shown=fresh?view:null;
 const key=shown?JSON.stringify(shown):'waiting:'+lang;if(stage.dataset.key===key)return;stage.dataset.key=key;
 // The waiting screen replaces QR and shared answers so a disconnected board never keeps showing sensitive content.
 root.BoardRender.render(stage,shown,{assets});d.documentElement.lang=shown?.lang||'ko';
 $('full').textContent=(shown?.lang==='en')?(d.fullscreenElement?'Exit full screen':'Full screen'):(d.fullscreenElement?'전체 화면 해제':'전체 화면');}
function receive(m){if(!m||typeof m!=='object')return;
 if(m.t==='end'&&m.sid===lastSid){view=null;lastSeq=-1;lastSid='';paint();return;}
 if(m.t!=='state'||typeof m.sid!=='string'||!Number.isInteger(m.seq)||!m.view||m.view.v!==1)return;
 // A new class (new sid) replaces everything at once; within a class an older message that arrives late is ignored.
 // The teacher stamps every class with a rising generation; a late message from an older class can never replace a newer one.
 if(m.sid!==lastSid){if(!(Number.isSafeInteger(m.gen)&&m.gen>lastGen))return;lastGen=m.gen;lastSid=m.sid;lastSeq=-1;view=null;}
 if(m.seq<=lastSeq)return;lastSeq=m.seq;last=Date.now();view=m.view;lang=view.lang==='en'?'en':'ko';paint();
 try{channel.postMessage({t:'ack',sid:m.sid,full:!!d.fullscreenElement});}catch{}}
if(boardId&&typeof BroadcastChannel==='function'){channel=new BroadcastChannel('ethicity-diversity-board-'+boardId);channel.onmessage=e=>receive(e.data);
 hello();setInterval(()=>{hello();paint();},2000);
 // Visibility lets the teacher window keep its music while this board is on screen. Unloading (reload or close) stays quiet,
 // so a reload does not count as a hidden board.
 d.addEventListener('visibilitychange',()=>{if(!unloading)hello();});}
else{const h=$('board-hint');h.hidden=false;h.textContent='칠판 연결 정보가 없습니다. 교사 화면의 [칠판 열기]로 다시 열어 주세요. / No board link. Open it again from the teacher screen.';}
async function toggleFull(){try{if(d.fullscreenElement)await d.exitFullscreen();else await d.documentElement.requestFullscreen();}catch{const h=$('board-hint');h.hidden=false;h.textContent='전체 화면을 열지 못했습니다. 브라우저 F11 키를 눌러 보세요. / Could not enter full screen. Try F11.';setTimeout(()=>{h.hidden=true;},5000);}}
$('full').onclick=toggleFull;
d.addEventListener('keydown',e=>{if((e.key==='f'||e.key==='F')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();toggleFull();}});
d.addEventListener('fullscreenchange',()=>{wasFull=!!d.fullscreenElement;d.body.classList.toggle('is-full',wasFull);$('stage').dataset.key='';paint();hello();});
// In full screen the control hides after a few seconds without mouse movement; any key or mouse move shows it again.
let idle;const wake=()=>{d.body.classList.remove('idle');clearTimeout(idle);if(d.fullscreenElement)idle=setTimeout(()=>d.body.classList.add('idle'),3500);};
d.addEventListener('mousemove',wake);d.addEventListener('keydown',wake);
root.addEventListener('pagehide',()=>{unloading=true;try{channel?.postMessage({t:'gone'});}catch{}});
paint();
})(globalThis);
