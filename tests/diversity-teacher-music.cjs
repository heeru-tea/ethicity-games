// Teacher background music on the console. Audio is a mock object here: these tests check the control logic,
// not real playback or browser autoplay policy.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function bus(){const channels=new Map();return class FakeChannel{constructor(name){this.name=name;this.onmessage=null;(channels.get(name)||channels.set(name,new Set()).get(name)).add(this);}
 postMessage(data){const copy=JSON.parse(JSON.stringify(data));for(const c of channels.get(this.name))if(c!==this&&c.onmessage)Promise.resolve().then(()=>c.onmessage({data:copy}));}close(){channels.get(this.name).delete(this);}};}

function page({role='teacher',saved,playError}={}){
 const html='<!doctype html><html lang="ko"><body class="ee-theme game-diversity" data-role="'+role+'" data-common-base="../../shared/x"><header class="game-header"><button id="lang"></button><span class="ee-badge">교사</span></header><div id="teacher-lobby"></div><section id="entry"><button id="create">새 수업</button><button id="auth-logout">로그아웃</button><div id="join-share"></div><button id="logout">나가기</button><div id="leave-options" hidden></div></section><p id="status"></p><main id="main"></main></body></html>';
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/diversity-v2/classroom/teacher-retention.html'});const w=dom.window,doc=w.document;
 const Channel=bus(),audios=[],ticks=[],now={t:1000},vis={hidden:false},opts={playError};
 w.BroadcastChannel=Channel;w.Date.now=()=>now.t;
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 w.setInterval=fn=>{ticks.push(fn);return ticks.length;};
 const win={closed:false,focus(){}};w.open=()=>win;
 w.Audio=class{constructor(){this.paused=true;this.currentTime=0;this.plays=0;this.listeners={};audios.push(this);}
  canPlayType(){return 'probably';}
  play(){if(opts.playError){const e=new Error('blocked');e.name=opts.playError;return Promise.reject(e);}this.paused=false;this.plays++;return Promise.resolve();}
  pause(){this.paused=true;}
  addEventListener(k,f){this.listeners[k]=f;}};
 Object.defineProperty(doc,'hidden',{configurable:true,get:()=>vis.hidden});
 let script=null;Object.defineProperty(doc,'currentScript',{configurable:true,get:()=>script});
 if(saved!==undefined)w.localStorage.setItem('ethicity.diversity.'+role+'.audio.enabled',String(saved));
 w.eval('var DiversityIntegration={storage:s=>s}');
 if(role==='teacher')for(const f of ['i18n.js','model.js','assets.js','presence.js','teacher-dashboard-retention.js','lobby.js','teacher-console-model.js','board-render.js','teacher-console.js'])w.eval(read(f));
 if(role==='teacher')w.DiversityI18n.initLangToggle('lang');
 script={dataset:{game:'diversity'},src:'http://localhost/diversity-v2/classroom/music-controller.js'};w.eval(read('music-controller.js'));script=null;
 const box=()=>doc.querySelector('.ethicity-music-controls');
 return {dom,w,doc,Channel,audios,ticks,now,vis,opts,win,box,
  toggle:()=>box().querySelectorAll('button')[0],testBtn:()=>box().querySelectorAll('button')[1],
  audio:()=>audios[0],playing:()=>!!audios[0]&&!audios[0].paused,
  setHidden:async v=>{vis.hidden=v;doc.dispatchEvent(new w.Event('visibilitychange'));await sleep(5);}};}
const adapter=(room='r')=>({base:'rooms/'+room+'/sessions/s/',room,session:'s',uid:'teacher',generation:1,get:async()=>null});
const ctl=(o={})=>({phase:'proposal',open:true,activeRound:'',roundNumber:0,epoch:2,accepting:true,expiresAt:1e13,...o});
async function tick(p,a,c){const {w,doc}=p;w.ClassroomLobby.render(doc,a,c,{},{},{},true,fn=>fn(),{});w.TeacherDashboard.beforeRender();doc.getElementById('main').innerHTML='';w.TeacherDashboard.sync(c,{requests:{},reflections:{}});await sleep(30);}
// Teacher creates a class: the click starts the music, then the engine's first refresh attaches the console.
async function openClass(p,a=adapter(),c=ctl()){p.doc.getElementById('create').click();await tick(p,a,c);return a;}
async function openBoard(p){p.doc.getElementById('tc-open-board').click();await sleep(5);const ch=new p.Channel('ethicity-diversity-board-'+p.w.TeacherConsole.net.id);
 return {say:async(visible,t='hello')=>{ch.postMessage({t,visible,full:false});await sleep(5);}};}

test('the music controls sit in the console header, once, and survive refreshes and a language change',async()=>{
 const p=page(),a=await openClass(p),box=p.box();
 assert.ok(p.doc.querySelector('.tc-top .ethicity-music-controls'),'moved into the console header');
 await tick(p,a,ctl());await tick(p,a,ctl({phase:'review'}));
 assert.equal(p.doc.querySelectorAll('.ethicity-music-controls').length,1);assert.equal(p.box(),box,'same node, same handlers');assert.ok(box.closest('.tc-top'));
 assert.equal(p.toggle().textContent,'소리 켜짐');assert.equal(p.testBtn().textContent,'소리 테스트');
 p.audio().currentTime=12;const plays=p.audio().plays;p.doc.getElementById('lang').click();await sleep(30);
 assert.equal(p.toggle().textContent,'Sound on');assert.equal(p.testBtn().textContent,'Test sound');assert.equal(box.getAttribute('aria-label'),'Music controls');
 assert.ok(box.closest('.tc-top'));assert.equal(p.audio().currentTime,12);assert.equal(p.audio().plays,plays,'not restarted');assert.ok(p.playing());});

test('one audio object for the whole class; stage changes, board open and reopen do not restart it',async()=>{
 const p=page(),a=await openClass(p);assert.equal(p.audios.length,1);assert.ok(p.playing());assert.equal(p.audio().loop,true);assert.equal(p.audio().volume,0.6);
 p.audio().currentTime=20;const plays=p.audio().plays;
 await openBoard(p);for(const c of [ctl({phase:'review'}),ctl({phase:'vote',activeRound:'r1'})])await tick(p,a,c);
 p.win.closed=true;p.ticks.forEach(f=>f());await openBoard(p);
 assert.equal(p.audios.length,1);assert.equal(p.audio().currentTime,20);assert.equal(p.audio().plays,plays);assert.ok(p.playing());});

test('off stays off through refreshes, board messages and visibility changes; on plays again; the choice is saved',async()=>{
 const p=page(),a=await openClass(p),board=await openBoard(p);p.toggle().click();await sleep(5);
 assert.ok(!p.playing());assert.equal(p.w.localStorage.getItem('ethicity.diversity.teacher.audio.enabled'),'false');
 await tick(p,a,ctl({phase:'vote'}));await board.say(true);await p.setHidden(true);await p.setHidden(false);assert.ok(!p.playing());
 p.toggle().click();await sleep(5);assert.ok(p.playing());
 const off=page({saved:false});await openClass(off);assert.ok(!off.playing(),'a saved "off" is respected');assert.equal(off.toggle().textContent,'소리 꺼짐');});

test('a test sound ends by returning to the previous setting',async()=>{
 const p=page({saved:false});await openClass(p);const timers=[];p.w.setTimeout=fn=>{timers.push(fn);return timers.length;};
 p.testBtn().click();await sleep(5);assert.ok(p.playing());timers.pop()();await sleep(5);
 assert.ok(!p.playing());assert.equal(p.toggle().textContent,'소리 꺼짐');assert.equal(p.w.localStorage.getItem('ethicity.diversity.teacher.audio.enabled'),'false');});

test('hidden teacher screen: music continues only while a connected board is visible',async()=>{
 const p=page();await openClass(p);
 await p.setHidden(true);assert.ok(!p.playing(),'no board: pause, as before');await p.setHidden(false);assert.ok(p.playing());
 const board=await openBoard(p);await board.say(true);await p.setHidden(true);assert.ok(p.playing(),'board visible: keep playing');
 await board.say(false);assert.ok(!p.playing(),'both hidden: pause');await board.say(true);assert.ok(p.playing(),'board shown again: resume');
 p.now.t+=3000;p.ticks.forEach(f=>f());await sleep(5);assert.ok(p.playing(),'a short gap such as a board reload keeps playing');
 p.now.t+=6000;p.ticks.forEach(f=>f());await sleep(5);assert.ok(!p.playing(),'board connection lost');
 await board.say(true);assert.ok(p.playing());p.win.closed=true;p.ticks.forEach(f=>f());await sleep(5);assert.ok(!p.playing(),'board closed');});

test('class end and sign-out stop the music, and the controls return to the sign-in header',async()=>{
 const p=page(),a=await openClass(p),board=await openBoard(p);await board.say(true);
 await tick(p,a,ctl({phase:'ended'}));assert.ok(!p.playing(),'ended');await board.say(false);await board.say(true);await p.setHidden(true);await p.setHidden(false);assert.ok(!p.playing(),'stays stopped');
 const q=page(),b=await openClass(q),qb=await openBoard(q);await qb.say(true);
 q.w.TeacherDashboard.entry();await sleep(5);assert.ok(!q.playing(),'leave / sign-out');
 assert.ok(q.box().closest('.game-header'),'controls back on the legacy screen');assert.ok(q.doc.getElementById('lang').closest('.game-header'),'language button back too');
 await qb.say(true);await q.setHidden(true);await q.setHidden(false);assert.ok(!q.playing());
 await openClass(q,b);assert.ok(q.playing(),'a new connection starts it again');assert.ok(q.box().closest('.tc-top'));assert.equal(q.audios.length,1);
 q.doc.getElementById('auth-logout').click();await sleep(5);assert.ok(!q.playing(),'sign out button');});

test('blocked autoplay shows the guide and a load error never blocks the lesson',async()=>{
 const p=page({playError:'NotAllowedError'});const a=await openClass(p);
 assert.match(p.box().textContent,/음악 재생이 차단됐어요\. 소리 테스트를 눌러 주세요\./);
 p.doc.getElementById('lang').click();await sleep(10);assert.match(p.box().textContent,/Music playback was blocked\. Press Test sound\./);p.doc.getElementById('lang').click();await sleep(10);
 p.opts.playError=null;p.testBtn().click();await sleep(5);assert.ok(p.playing(),'the test button unblocks');
 const q=page({playError:'NotSupportedError'});await openClass(q);assert.match(q.box().textContent,/음악을 불러오지 못했어요/);
 await tick(q,adapter(),ctl({phase:'review'}));assert.ok(q.doc.body.classList.contains('console-on'));assert.ok(q.doc.querySelector('#tc-rows'));});

test('a class restored without a click starts the music with the saved setting',async()=>{
 const p=page();await tick(p,adapter(),ctl());assert.ok(p.playing());});

test('student pages keep the old rules: off by default, paused whenever hidden',async()=>{
 const p=page({role:'student',saved:true});p.w.EthicityMusic.start();await sleep(5);assert.ok(p.playing());
 p.w.EthicityMusic.boardShowing?.(true);await p.setHidden(true);assert.ok(!p.playing());assert.ok(p.box().closest('.game-header'));});

test('the board reports visibility but stays quiet about it while unloading',async()=>{
 const dom=new JSDOM(read('board.html'),{runScripts:'outside-only',url:'http://localhost/diversity-v2/classroom/board.html#b=abcdefghijklmnop1234'});const w=dom.window,doc=w.document;
 const Channel=bus(),vis={hidden:false},seen=[];w.BroadcastChannel=Channel;w.setInterval=()=>0;Object.defineProperty(doc,'hidden',{configurable:true,get:()=>vis.hidden});
 const teacher=new Channel('ethicity-diversity-board-abcdefghijklmnop1234');teacher.onmessage=e=>seen.push(e.data);
 for(const f of ['model.js','assets.js','teacher-console-model.js','vendor/qrcode-core.js','join-link-retention.js','board-render.js','board.js'])w.eval(read(f));await sleep(5);
 assert.equal(seen.at(-1).visible,true);vis.hidden=true;doc.dispatchEvent(new w.Event('visibilitychange'));await sleep(5);assert.equal(seen.at(-1).visible,false);
 seen.length=0;w.dispatchEvent(new w.Event('pagehide'));doc.dispatchEvent(new w.Event('visibilitychange'));await sleep(5);assert.deepEqual(seen.map(m=>m.t),['gone']);
 assert.doesNotMatch(read('board.html')+read('board.js'),/music-controller|Audio\(|<audio/,'the board never plays sound');});

test('music and board script cache keys match the files; the student page is not repointed',()=>{
 const crypto=require('node:crypto'),h=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(base,f))).digest('hex').slice(0,16);
 assert.ok(read('teacher-retention.html').includes('music-controller.js?v='+h('music-controller.js')));
 assert.ok(read('board.html').includes('board.js?v='+h('board.js')));
 assert.ok(read('student-retention.html').includes('music-controller.js?v=be8b297f7d70b083'));});

// jsdom does not lay out, so one-line header height is measured in a real browser; here: the preview lives inside
// the button and the status text never takes part in the header layout.
test('preview is shown inside the test button and the status text stays out of the header layout',async()=>{
 const p=page();await openClass(p);const timers=[];p.w.setTimeout=fn=>{timers.push(fn);return timers.length;};
 p.testBtn().click();await sleep(5);assert.equal(p.testBtn().textContent,'미리듣기 · 5초');assert.equal(p.box().dataset.state,'preview');
 p.doc.getElementById('lang').click();await sleep(10);assert.equal(p.testBtn().textContent,'Preview · 5s');
 timers.pop()();await sleep(5);assert.equal(p.testBtn().textContent,'Test sound');
 const q=page({playError:'NotAllowedError'});await openClass(q);q.testBtn().click();await sleep(5);
 assert.equal(q.testBtn().textContent,'소리 테스트','a blocked preview does not claim to be playing');assert.equal(q.box().dataset.state,'blocked','the guide stays visible');
 const css=read('teacher-console.css');
 assert.match(css,/\.tc-top \.ethicity-music-controls \[role=status\]\{position:absolute;width:1px/);
 assert.match(css,/\[data-state=blocked\] \[role=status\],[^{]*\[data-state=error\] \[role=status\]\{[^}]*top:calc\(100% \+ 8px\)/);
 const s=page({role:'student',saved:true});s.w.EthicityMusic.start();s.testBtn().click();await sleep(5);assert.equal(s.testBtn().textContent,'소리 테스트','student labels are unchanged');});
