// Database link state on the teacher console. The engine reports .info/connected through ClassroomLobby.connection();
// these tests drive that same entry point. Real goOffline()/goOnline() is verified separately against the emulator.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function page(){
 const dom=new JSDOM('<!doctype html><body data-role="teacher"><header class="game-header"><button id="lang"></button></header><div id="teacher-lobby"></div><section id="entry"></section><p id="status"></p><main id="main"></main></body>',{runScripts:'outside-only',url:'http://localhost/diversity-v2/classroom/teacher-retention.html'});
 const w=dom.window,doc=w.document;w.setInterval=()=>0;
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 w.eval('var DiversityIntegration={storage:s=>s}');
 for(const f of ['i18n.js','model.js','assets.js','presence.js','teacher-dashboard-retention.js','lobby.js','teacher-console-model.js','board-render.js','teacher-console.js'])w.eval(read(f));
 w.DiversityI18n.initLangToggle('lang');
 const a={base:'rooms/r/sessions/s/',room:'r',session:'s',uid:'t',generation:1,get:async()=>null};
 const students=n=>[Object.fromEntries(Array.from({length:n},(_,i)=>['u'+i,{number:'0'+(i+1)}])),Object.fromEntries(Array.from({length:n},(_,i)=>['u'+i,{approved:true}]))];
 const c={phase:'proposal',open:true,activeRound:'',roundNumber:0,epoch:2,accepting:true,expiresAt:1e13};
 return {w,doc,
  render:async(n,online=true)=>{w.ClassroomLobby.render(doc,a,c,...students(n),{},online,f=>f(),{});w.TeacherDashboard.beforeRender();doc.getElementById('main').innerHTML='';w.TeacherDashboard.sync(c,{requests:{},reflections:{}});await sleep(30);},
  link:v=>w.ClassroomLobby.connection(doc,v),leave:()=>w.TeacherDashboard.entry(),
  pill:()=>doc.getElementById('tc-conn-state').textContent,board:()=>doc.getElementById('tc-board-state').textContent,
  notice:()=>{const n=doc.querySelector('.tc-linkbar');return n.hidden?'':n.textContent;},rows:()=>doc.querySelectorAll('#tc-rows tr[data-uid]').length};}

test('a lost database link shows at once without any new data, then recovers; old rows are marked until fresh data arrives',async()=>{
 const p=page();p.link(true);await p.render(1);assert.match(p.pill(),/연결됨/);assert.equal(p.notice(),'');
 const board=p.board();p.link(false);
 assert.match(p.pill(),/연결 끊김/,'no refresh needed');assert.match(p.notice(),/마지막|받은 정보/);assert.equal(p.board(),board,'board state is independent');
 p.link(true);assert.match(p.pill(),/연결됨/);assert.match(p.notice(),/최신 현황을 받는 중/,'connected, but the rows are still the old ones');
 await p.render(2);assert.equal(p.rows(),2);assert.equal(p.notice(),'');});

test('the disconnected state survives language changes and refreshes with cached data, and typing does not hide it',async()=>{
 const p=page();p.link(true);await p.render(1);
 const q=p.doc.getElementById('tc-query');q.focus();p.link(false);assert.match(p.pill(),/연결 끊김/,'while the teacher is typing');assert.equal(p.doc.activeElement,q);
 p.doc.getElementById('lang').click();await sleep(10);assert.match(p.pill(),/Disconnected/);assert.match(p.notice(),/last received/);
 await p.render(1,false);assert.match(p.pill(),/Disconnected/);assert.match(p.notice(),/last received/);
 p.link(true);await p.render(1);assert.match(p.pill(),/● Connected/);assert.equal(p.notice(),'');});

test('leaving a class forgets its link state',async()=>{
 const p=page();p.link(true);await p.render(1);p.link(false);p.leave();await p.render(1);assert.match(p.pill(),/연결됨/);assert.equal(p.notice(),'');});

test('console script and style cache keys match the files',()=>{
 const crypto=require('node:crypto');for(const f of ['teacher-console.js','teacher-console.css'])assert.ok(read('teacher-retention.html').includes(f+'?v='+crypto.createHash('sha256').update(fs.readFileSync(path.join(base,f))).digest('hex').slice(0,16)),f);});
