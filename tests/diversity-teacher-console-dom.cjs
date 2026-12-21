const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// In-memory BroadcastChannel shared by every window in one test: delivers to the other instances with the same name.
function bus(){const channels=new Map();return class FakeChannel{constructor(name){this.name=name;this.onmessage=null;(channels.get(name)||channels.set(name,new Set()).get(name)).add(this);}
 postMessage(data){const copy=JSON.parse(JSON.stringify(data));for(const c of channels.get(this.name))if(c!==this&&c.onmessage)Promise.resolve().then(()=>c.onmessage({data:copy}));}close(){channels.get(this.name).delete(this);}};}

// ---------------- board window ----------------
function boardPage(hash='#b=abcdefghijklmnop1234',Channel=bus(),now={t:1000}){
 const dom=new JSDOM(read('board.html'),{runScripts:'outside-only',url:'http://localhost/diversity-v2/classroom/board.html'+hash});const w=dom.window;
 w.BroadcastChannel=Channel;const ticks=[];w.setInterval=fn=>{ticks.push(fn);return ticks.length;};w.Date.now=()=>now.t;
 for(const f of ['model.js','assets.js','teacher-console-model.js','vendor/qrcode-core.js','join-link-retention.js','board-render.js','board.js'])w.eval(read(f));
 return {dom,w,ticks,Channel,now};}
const push=(sender,m)=>{sender.postMessage(m);return sleep(5);};
const stageText=w=>w.document.getElementById('stage').textContent;
const entryView=(extra={})=>({v:1,lang:'ko',kind:'entry',step:0,paused:false,count:3,total:null,pics:[],candidates:[],joined:3,joinUrl:'http://localhost/diversity-v2/classroom/student-retention.html#room=r1&session=session-x&invite=x_abc',...extra});

test('board waits for the teacher, renders a view, ignores stale or foreign messages and clears on end',async()=>{
 const {w,Channel}=boardPage();const teacher=new Channel('ethicity-diversity-board-abcdefghijklmnop1234');
 assert.ok(w.document.querySelector('.bd-waiting'),'starts on the reconnect screen');assert.match(stageText(w),/다시 연결하는 중/);
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:1,view:entryView()});assert.equal(w.document.getElementById('stage').dataset.kind,'entry');assert.ok(w.document.querySelector('.bd-qr svg'),'valid join QR');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:1,view:{...entryView(),kind:'ended'}});assert.equal(w.document.getElementById('stage').dataset.kind,'entry','same seq ignored');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:0,view:{...entryView(),kind:'ended'}});assert.equal(w.document.getElementById('stage').dataset.kind,'entry','late older message ignored');
 await push(teacher,{t:'end',sid:'OTHER'});assert.equal(w.document.getElementById('stage').dataset.kind,'entry','end of another class ignored');
 await push(teacher,{t:'state',sid:'S2',gen:20,seq:1,view:{...entryView(),kind:'wait',joinUrl:undefined}});assert.equal(w.document.getElementById('stage').dataset.kind,'wait','a new class replaces the old one at once');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:99,view:entryView()});assert.equal(w.document.getElementById('stage').dataset.kind,'wait','old class messages arriving late are ignored');
 await push(teacher,{t:'end',sid:'S2'});assert.ok(w.document.querySelector('.bd-waiting'),'end clears the board');
 await push(teacher,{t:'state',sid:'S3',gen:30,seq:1,view:{...entryView(),v:2}});assert.ok(w.document.querySelector('.bd-waiting'),'unknown version rejected');
 await push(teacher,'garbage');await push(teacher,{t:'state'});assert.ok(w.document.querySelector('.bd-waiting'));});

test('board masks QR and shared answers when the teacher stops answering, and recovers on the next message',async()=>{
 const {w,Channel,ticks,now}=boardPage();const teacher=new Channel('ethicity-diversity-board-abcdefghijklmnop1234');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:1,view:entryView()});assert.ok(w.document.querySelector('.bd-qr svg'));
 now.t+=16000;ticks.forEach(f=>f());assert.ok(!w.document.querySelector('.bd-qr'),'QR removed after 15 s of silence');assert.match(stageText(w),/다시 연결하는 중/);
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:2,view:{...entryView(),kind:'shared',shared:{text:'비공개 답변',pic:'D8',label:'propose'}}});assert.match(stageText(w),/비공개 답변/);
 now.t+=16000;ticks.forEach(f=>f());assert.ok(!/비공개 답변/.test(stageText(w)),'shared answer removed while disconnected');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:3,view:entryView()});assert.ok(w.document.querySelector('.bd-qr svg'),'recovers without reload');});

test('student text on the board is text, never markup; a board link without an id never listens',async()=>{
 const {w,Channel}=boardPage();const teacher=new Channel('ethicity-diversity-board-abcdefghijklmnop1234');
 await push(teacher,{t:'state',sid:'S1',gen:10,seq:1,view:{...entryView(),kind:'shared',shared:{text:'<img src=x onerror="window.pwned=1"><b>굵게</b>',pic:'',label:'observe'}}});
 const q=w.document.querySelector('.bd-quote b');assert.ok(q.textContent.includes('<img src=x'),'shown literally');assert.equal(w.document.querySelectorAll('.bd-quote img,.bd-quote b b').length,0);assert.equal(w.pwned,undefined);
 const bad=boardPage('#b=short');assert.equal(bad.w.document.getElementById('board-hint').hidden,false);assert.ok(bad.w.document.querySelector('.bd-waiting'));
 const none=boardPage('');assert.equal(none.w.document.getElementById('board-hint').hidden,false);});

// ---------------- teacher console ----------------
const U=n=>'u'+n;
function teacherPage(Channel=bus(),opts={}){
 const html='<!doctype html><body class="ee-theme game-diversity" data-role="teacher" data-common-base="../../shared/x"><header class="game-header"></header><section id="mission-intro"></section><div id="teacher-lobby"></div><section id="entry"><button id="lang"></button><div id="join-share"><a id="student-link" href="http://localhost/diversity-v2/classroom/student-retention.html#room=r&session=s&invite=i">link</a></div><button id="logout">나가기</button><div id="leave-options" hidden></div></section><p id="status"></p><main id="main"></main></body>';
 const dom=new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/diversity-v2/classroom/teacher-retention.html'});const w=dom.window;
 w.BroadcastChannel=Channel;w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');this.dispatchEvent(new w.Event('close'));};
 w.setInterval=()=>0;w.open=()=>{opts.opened=(opts.opened||0)+1;return {closed:false,focus(){opts.focused=(opts.focused||0)+1;}};};
 w.eval('var DiversityIntegration={storage:s=>s}');
 for(const f of ['i18n.js','model.js','assets.js','presence.js','teacher-dashboard-retention.js','lobby.js','teacher-console-model.js','board-render.js','teacher-console.js'])w.eval(read(f));
 return {dom,w,doc:w.document,Channel};}
function fakeAdapter(db,calls){const get=p=>{const v=p.split('/').reduce((n,k)=>k===''?n:(n==null?null:n[k]),db);return v===undefined?null:JSON.parse(JSON.stringify(v));};
 return {base:'rooms/r/sessions/s/',room:'r',session:'s',uid:'teacher',generation:1,get:async p=>get(p),review:async(uid,p,status,note)=>{calls.push(['review',uid,p.version,status,note]);},approve:async(...a)=>{calls.push(['approve',...a]);},approvePending:async t=>{calls.push(['approvePending',t.map(x=>x.number)]);return {approved:t.length,skipped:0};}};}
function data(){const requests={},members={},proposals={},observations={},reflections={},votes={};
 for(let i=1;i<=15;i++){requests[U(i)]={number:String(i).padStart(2,'0')};members[U(i)]={approved:i!==14};if(i===15)delete members[U(i)];}
 for(let i=1;i<=12;i++){proposals[U(i)]={current:{version:1,text:'제안 '+i,reason:'이유 '+i,imageId:['D4','D5','D6','D7','D8','D9'][i%6]}};}
 proposals[U(1)].review={version:1,status:'approved',note:'교사 비밀'};
 for(let i=1;i<=13;i++)observations[U(i)]={text:'공통점:\n공통 '+i+'\n차이점:\n차이 '+i,evidence:'OBS01',version:1};
 return {requests,members,proposals,observations,reflections,votes};}
// Renders what the engine does on every refresh: lobby.render -> beforeRender -> rebuilt #main buttons -> sync.
async function tick(page,a,c,d,{buttons=['review-phase','toggle','rollback','export','end'],action}={}){const {w,doc}=page;
 w.ClassroomLobby.render(doc,a,c,d.requests,d.members,{},true,action||(fn=>fn()),{observations:d.observations,proposals:d.proposals,votes:d.votes,reflections:d.reflections});
 w.TeacherDashboard.beforeRender();doc.getElementById('main').innerHTML=buttons.map(id=>`<button id="${id}">x</button>`).join('')+'<label><input type="checkbox" id="export-confirm">e</label><label><input type="checkbox" id="end-confirm">e</label><div id="recovery-slot"></div><details class="past-experiments"><summary>x</summary></details><div id="teacher-counts"></div>';
 w.TeacherDashboard.sync(c,{requests:d.requests,reflections:d.reflections});await sleep(30);}
const ctl=(o={})=>({phase:'proposal',open:true,activeRound:'',roundNumber:0,epoch:2,accepting:true,expiresAt:Date.now()+1e7,...o});

test('console shows every student on one table with approval, submission and review kept apart; filters and search work',async()=>{
 const page=teacherPage(),{doc}=page,calls=[],a=fakeAdapter({},calls),d=data();await tick(page,a,ctl(),d);
 assert.ok(doc.body.classList.contains('console-on'));assert.equal(doc.querySelectorAll('#tc-rows tr').length,15);
 const row=n=>doc.querySelector('#tc-rows tr:nth-child('+n+')');assert.match(row(14).textContent,/철회/);assert.match(row(15).textContent,/대기/);
 assert.match(row(13).textContent,/✓/);assert.match(doc.querySelector('.tc-summary').textContent,/\/ 13\s*명|13 명/,'denominator is the 13 approved students, not 15 requests');
 const chip=t=>[...doc.querySelectorAll('.tc-chip')].find(b=>b.textContent.includes(t));
 chip('검토 대기').click();await sleep(5);assert.equal(doc.querySelectorAll('#tc-rows tr[data-uid]').length,11,'eleven proposals wait for review (the first one is approved)');
});

test('student drawer: opens from a row, moves to the next student, returns focus, and keeps an unsaved teacher note across refresh and language change',async()=>{
 const page=teacherPage(),{doc,w}=page,calls=[],a=fakeAdapter({},calls),d=data();await tick(page,a,ctl(),d);
 const rowTh=n=>doc.querySelector('#tc-rows tr:nth-child('+n+') th');rowTh(2).closest('tr').focus();rowTh(2).click();await sleep(5);
 const drawer=doc.querySelector('.tc-drawer');assert.equal(drawer.hidden,false);assert.match(drawer.textContent,/02번 학생/);assert.match(drawer.textContent,/공통 2/);assert.match(drawer.textContent,/제안 2/);
 doc.getElementById('tc-note').value='곧 확인할게요';doc.getElementById('tc-note').dispatchEvent(new w.Event('input'));
 await tick(page,a,ctl(),d);assert.equal(doc.getElementById('tc-note').value,'곧 확인할게요','refresh keeps the draft');
 w.DiversityI18n.setLang('en');w.DiversityI18n.setLang('ko');await tick(page,a,ctl(),d);assert.equal(doc.getElementById('tc-note').value,'곧 확인할게요','still there after a rebuild');
 [...drawer.querySelectorAll('.tc-dnav button')].pop().click();await sleep(5);assert.match(drawer.textContent,/03번 학생/);assert.equal(doc.getElementById('tc-note').value,'','another student starts empty');
 drawer.querySelector('.tc-close').click();await sleep(5);assert.equal(drawer.hidden,true);assert.equal(doc.activeElement.dataset.uid,'u3','focus returns to the row');});

test('review: approve one, approve checked, and a proposal re-submitted after checking is not approved by the old check',async()=>{
 const page=teacherPage(),{doc}=page,calls=[],a=fakeAdapter({},calls),d=data();await tick(page,a,ctl(),d);
 doc.getElementById('tc-tab-review').click();await sleep(5);
 doc.getElementById('tc-pick-all').click();await sleep(5);assert.match(doc.getElementById('tc-approve-picked').textContent,/체크한 11건/);
 d.proposals[U(3)]={current:{...d.proposals[U(3)].current,version:2,text:'다시 제출'}}; // student re-submits after the teacher ticked
 await tick(page,a,ctl(),d);assert.match(doc.getElementById('tc-approve-picked').textContent,/체크한 10건/,'old tick on the changed proposal was dropped');
 doc.getElementById('tc-approve-picked').click();await sleep(30);
 const approved=calls.filter(c=>c[0]==='review');assert.equal(approved.length,10);assert.ok(approved.every(c=>c[3]==='approved'));assert.ok(!approved.some(c=>c[1]==='u3'));assert.ok(!approved.some(c=>c[1]==='u1'),'already handled proposals are never re-approved');
 assert.equal(approved.find(c=>c[1]==='u2')[2],1,'the checked version is the one approved');});

test('locked rounds cannot be re-reviewed from the inbox or the drawer',async()=>{
 const page=teacherPage(),{doc}=page,a=fakeAdapter({},[]),d=data();await tick(page,a,ctl({phase:'vote',activeRound:'r1'}),d);
 doc.getElementById('tc-tab-review').click();await sleep(5);assert.equal(doc.getElementById('tc-pick-all'),null);assert.equal([...doc.querySelectorAll('.tc-review .tc-btn')].filter(b=>/승인$/.test(b.textContent)&&!/상세/.test(b.textContent)).length,0);});

test('sharing: preview shows exactly the text, sends only text+picture to the board, and stops on request, stage change or leaving',async()=>{
 const Channel=bus(),page=teacherPage(Channel),{doc,w}=page,a=fakeAdapter({},[]),d=data();await tick(page,a,ctl(),d);
 const seen=[];const probe=new Channel('ethicity-diversity-board-'+w.TeacherConsole.net.id||'x');
 doc.getElementById('tc-open-board').click();await sleep(5);const id=w.TeacherConsole.net.id;assert.match(id,/^[A-Za-z0-9_-]{16,64}$/);
 const board=new Channel('ethicity-diversity-board-'+id);board.onmessage=e=>seen.push(e.data);
 doc.getElementById('tc-tab-answers').click();await sleep(5);
 const shareBtn=[...doc.querySelectorAll('.tc-sec[data-key=propose] .tc-btn')].find(b=>/칠판에 공유/.test(b.textContent));shareBtn.click();await sleep(5);
 const dlg=doc.querySelector('.tc-sharedlg');assert.ok(dlg.hasAttribute('open'));assert.doesNotMatch(dlg.textContent,/0?[0-9]번|u[0-9]|교사 비밀/);assert.match(dlg.textContent,/제안 /);
 seen.length=0;doc.getElementById('tc-share-go').click();await sleep(20);
 const msg=seen.filter(m=>m.t==='state').pop();assert.equal(msg.view.kind,'shared');assert.deepEqual(Object.keys(msg.view.shared).sort(),['label','pic','text']);assert.ok(!JSON.stringify(msg).match(/"u\d+"|교사 비밀|number/));assert.ok(doc.querySelector('.tc-sharebar').hidden===false);
 doc.querySelector('.tc-sharebar button').click();await sleep(20);assert.notEqual(seen.filter(m=>m.t==='state').pop().view.kind,'shared');
 shareBtn.click();await sleep(5);doc.getElementById('tc-share-go').click();await sleep(10);assert.equal(doc.querySelector('.tc-sharebar').hidden,false);
 await tick(page,a,ctl({phase:'review'}),d);await sleep(10);assert.equal(doc.querySelector('.tc-sharebar').hidden,true,'a real stage change ends sharing');
 shareBtn.isConnected;});

test('leaving or switching class tells the board to clear and gives the new class a newer generation and a fresh session id',async()=>{
 const Channel=bus(),page=teacherPage(Channel),{doc,w}=page,calls=[],d=data();const a1=fakeAdapter({},calls);await tick(page,a1,ctl(),d);
 doc.getElementById('tc-open-board').click();await sleep(5);const board=new Channel('ethicity-diversity-board-'+w.TeacherConsole.net.id),seen=[];board.onmessage=e=>seen.push(e.data);
 board.postMessage({t:'hello'});await sleep(20);const first=seen.filter(m=>m.t==='state').pop();assert.ok(first.sid&&first.gen);
 const a2=fakeAdapter({},calls);a2.base='rooms/r2/sessions/s2/';a2.room='r2';a2.session='s2';seen.length=0;await tick(page,a2,ctl(),d);await sleep(20);
 assert.ok(seen.some(m=>m.t==='end'&&m.sid===first.sid),'old class cleared');const second=seen.filter(m=>m.t==='state').pop();assert.notEqual(second.sid,first.sid);assert.ok(second.gen>first.gen);
 seen.length=0;w.TeacherDashboard.entry();await sleep(10);assert.ok(seen.some(m=>m.t==='end'&&m.sid===second.sid),'logout/leave clears the board');assert.ok(!doc.body.classList.contains('console-on'),'legacy sign-in screen is shown again');});

test('one board window per class: a second click reuses it; a blocked pop-up is explained and can be retried',async()=>{
 const opts={},page=teacherPage(bus(),opts),{doc,w}=page,a=fakeAdapter({},[]),d=data();await tick(page,a,ctl(),d);
 doc.getElementById('tc-open-board').click();await sleep(5);doc.getElementById('tc-open-board').click();await sleep(5);assert.equal(opts.opened,1);assert.equal(opts.focused,1);assert.match(doc.getElementById('tc-open-board').textContent,/칠판 창 보기/);
 const blocked={},p2=teacherPage(bus(),blocked);p2.w.open=()=>null;await tick(p2,a,ctl(),d);p2.doc.getElementById('tc-open-board').click();await sleep(5);
 assert.match(p2.doc.getElementById('status').textContent,/팝업이 차단/);assert.match(p2.doc.getElementById('tc-board-state').textContent,/팝업 차단/);assert.match(p2.doc.getElementById('tc-open-board').textContent,/칠판 열기/);});

test('next-action card holds the engine’s own button, relabelled; a blocked lock explains why next to it',async()=>{
 const page=teacherPage(),{doc}=page,a=fakeAdapter({},[]),d=data();
 await tick(page,a,ctl({phase:'review'}),d,{buttons:['lock-candidates','start-selection','compile','run','toggle','rollback','export','end']});
 const b=doc.querySelector('#tc-flowbtn button');assert.equal(b.id,'lock-candidates');assert.equal(b.textContent,'선택 후보 확정');
 assert.match(doc.getElementById('tc-flowwarn').textContent,/검토하지 않은 학생 제안이 11건/);assert.match(doc.querySelector('.tc-flow').textContent,/1 \/ 4/,'first of four operations is the current one');
 await tick(page,a,ctl({phase:'reflection',open:false}),d,{buttons:['toggle','export','end']});
 assert.equal(doc.querySelector('#tc-flowbtn button').id,'export');assert.equal(doc.querySelector('#tc-flowbtn button').textContent,'수업 기록 내려받기(XLSX)');assert.ok(doc.querySelector('#tc-flowsub #end'),'end sits beside its own confirm box');
 const where=e=>{const p=[];for(let n=e;n&&n!==doc.body;n=n.parentNode)p.push(n.id||n.className||n.tagName);return p.join(' < ');};
 const engine=[...doc.querySelectorAll('[id]')].filter(e=>['export','end','lock-candidates','toggle'].includes(e.id));assert.equal(new Set(engine.map(e=>e.id)).size,engine.length,'no duplicate engine ids: '+engine.map(where).join(' | '));});
