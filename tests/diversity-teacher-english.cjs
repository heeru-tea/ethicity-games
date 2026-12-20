// Teacher screen in English mode: no leftover Korean in system text, Korean restored on switching back,
// and user-written content / stored values never translated.
process.env.TZ='Asia/Seoul';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const HANGUL=/[가-힣]/;
const EXPIRES=Date.UTC(2026,11,21,16,19,51); // 2026-12-22 01:19:51 KST, the value Codex saw

function page(body='<div id="entry"></div><div id="main"></div>'){
 const dom=new JSDOM(`<!doctype html><body>${body}</body>`,{url:'http://localhost/',runScripts:'outside-only'});
 const w=dom.window;w.eval(read('i18n.js'));w.DiversityI18n.setLang('ko');return w;}

test('retention notice: English heading and English date, same instant; Korean unchanged',()=>{
 const I=require(path.join(base,'i18n.js'));globalThis.DiversityI18n=I;I.setLang('ko');
 globalThis.DiversitySupplemental=require(path.join(base,'assets.js'));globalThis.DiversityLocalAdapter=require(path.join(base,'adapter.js'));globalThis.sessionStorage=undefined;
 require(path.join(base,'adapter-retention.js'));const w={RetentionClassroom:globalThis.RetentionClassroom,DiversityI18n:I};
 const ko=w.RetentionClassroom.notice({expiresAt:EXPIRES},'teacher');
 assert.match(ko,/<p>이용 마감: 2026\. 12\. 22\. 오전 1시 19분 51초 GMT\+9<\/p>/);
 assert.match(ko,/<summary>보관·내보내기 안내<\/summary>/);
 w.DiversityI18n.setLang('en');
 const en=w.RetentionClassroom.notice({expiresAt:EXPIRES},'teacher');
 assert.match(en,/<p>Access expires: Dec 22, 2026, 1:19:51 AM GMT\+9<\/p>/);
 assert.match(en,/<summary>Storage and export information<\/summary>/);
 assert.doesNotMatch(en,HANGUL);
 w.DiversityI18n.setLang('ko');assert.equal(w.RetentionClassroom.notice({expiresAt:EXPIRES},'teacher'),ko,'back to Korean: identical');});

test('join QR note and label follow the language',()=>{
 const w=page();
 w.ClassroomQRCode={create:()=>({modules:{size:1,get:()=>true}})};w.DiversityJoinLink={parse:()=>({ok:true})};
 w.eval(read('join-qr-retention.js'));
 const url='http://localhost/student-retention.html#room=r&session=s&invite=x';const host=w.document.createElement('div');
 w.ClassroomJoinQR.render(host,url);
 assert.equal(host.querySelector('p').textContent,'학생은 QR 또는 참여 링크로 들어온 뒤 선생님의 승인을 기다려 주세요.');
 w.DiversityI18n.setLang('en');w.ClassroomJoinQR.render(host,url);
 assert.equal(host.querySelector('p').textContent,'Students join with the QR code or link, then wait for teacher approval.');
 assert.equal(host.querySelector('svg').getAttribute('aria-label'),'Student join link QR code');});

test('connection panel built once: ko -> en -> ko swaps in place and keeps bound buttons',()=>{
 const w=page();const d=w.document,entry=d.getElementById('entry'),I=w.DiversityI18n;
 // Same Korean markup ui-retention.js renders for a teacher.
 entry.innerHTML='<details><summary>연결 정보</summary><p>방 r1 / 수업 s1 / 교실 관리자</p><p data-ko="참여 코드: abc" data-en="Join code: abc">참여 코드: abc</p></details><div id="join-share"></div>'
  +'<button id="logout">나가기 — 저장된 기록 유지</button><div id="leave-options" hidden><p>미저장 글을 어떻게 할까요? 서버에 저장된 기록은 어느 쪽을 선택해도 그대로입니다.</p><button id="leave-keep">초안 유지하고 나가기</button><button id="leave-discard">초안 버리고 나가기</button><button id="leave-cancel">계속 작성</button></div>';
 let clicks=0;d.getElementById('leave-keep').onclick=()=>clicks++;
 const koText=entry.textContent;
 I.setLang('en');I.bilingual(entry);
 assert.doesNotMatch(entry.textContent,HANGUL,entry.textContent);
 assert.equal(entry.querySelector('summary').textContent,'Connection info');
 assert.equal(entry.querySelector('p').textContent,'Room r1 / Class s1 / Classroom manager');
 I.setLang('ko');I.translateStaticDom(d);assert.equal(entry.textContent,koText,'Korean fully restored');
 I.setLang('en');I.translateStaticDom(d);assert.doesNotMatch(entry.textContent,HANGUL);
 d.getElementById('leave-keep').click();assert.equal(clicks,1,'handlers survive the toggles');});

test('connection panel first rendered while already in English still restores Korean',()=>{
 const w=page();const d=w.document,entry=d.getElementById('entry'),I=w.DiversityI18n;
 I.setLang('en');entry.innerHTML='<details><summary>연결 정보</summary></details>';I.bilingual(entry);
 assert.equal(entry.textContent,'Connection info');I.setLang('ko');I.translateStaticDom(d);assert.equal(entry.textContent,'연결 정보');});

test('ui-retention renders the panel in Korean and registers it with bilingual()',()=>{
 const src=read('ui-retention.js');
 assert.match(src,/\$\('entry'\)\.innerHTML=\(`/,'no uiCopy snapshot on the kept panel');
 assert.match(src,/if\(typeof DiversityI18n!=='undefined'\)DiversityI18n\.bilingual\(\$\('entry'\)\);/);});

function dashboard(){
 const w=page('<header class="game-header"><button id="logout">나가기 — 저장된 기록 유지</button><div id="leave-options"></div></header><div id="entry"></div><div id="mission-intro"></div><div id="main"></div><div id="teacher-lobby"></div>');
 w.document.body.dataset.role='teacher';w.ClassroomPresence={summary:()=>({online:true})};
 w.eval(read('teacher-dashboard-retention.js'));return w;}

test('dashboard stage bubbles and Leave follow the language on every refresh, not the page-load language',()=>{
 const w=dashboard(),T=w.TeacherDashboard,I=w.DiversityI18n,d=w.document;
 const req={u1:{number:'08'}},mem={u1:{approved:true}},pres={u1:{}},subs={proposals:{u1:{current:{version:1}}}};
 const bubble=()=>d.querySelector('.stage-bubble').textContent,caption=()=>d.querySelector('figcaption').textContent;
 T.students(req,mem,pres,true,subs,'proposal');T.sync({});
 assert.equal(bubble(),'제안 제출 완료');assert.equal(caption(),'08번 · 접속 중');assert.equal(d.getElementById('logout').textContent,'나가기');
 I.setLang('en');for(let i=0;i<3;i++){T.students(req,mem,pres,true,subs,'proposal');T.sync({});}  // periodic refreshes
 assert.equal(bubble(),'Proposal submitted');assert.equal(caption(),'08 · connected');
 assert.equal(d.getElementById('logout').textContent,'Leave');assert.equal(d.getElementById('logout').getAttribute('aria-label'),'Leave the class · keep saved records');
 I.setLang('ko');T.students(req,mem,pres,true,subs,'proposal');T.sync({});
 assert.equal(bubble(),'제안 제출 완료');assert.equal(d.getElementById('logout').textContent,'나가기');});

test('submission summary and lists are built per language (no 이번 단계 / 명 / 번 / 회 left in English)',()=>{
 const src=read('ui-retention.js');
 assert.match(src,/L\(`이번 단계 제출 \$\{submittedCount\}\/\$\{approvedIds\.length\}명 · 미제출 \$\{missingIds\.length\}명`,`This stage · Submitted: \$\{submittedCount\}\/\$\{approvedIds\.length\} · Not submitted: \$\{missingIds\.length\}`\)/);
 assert.doesNotMatch(src,/<p role="status">이번 단계 제출/);
 for(const [ko,en] of [[/\$\{activityName\} 미제출 \$\{missingIds\.length\}명`/,/`\$\{activityName\} · not submitted: \$\{missingIds\.length\}`/],
  [/번 · \$\{activityName\} 미제출 · 상세 보기`/,/`No\. \$\{esc\(requests\[uid\]\.number\)\} · \$\{activityName\} not submitted · View details`/],
  [/라운드 · \$\{i\+1\}번째 실험 펼치기 · 전후 각 \$\{ex\.count\}회`/,/`Round \$\{data\.definition\.sequence\} · experiment \$\{i\+1\} \(expand\) · \$\{ex\.count\} draws each, before\/after`/]]){
  assert.match(src,ko);assert.match(src,en);}
 // Fill the English templates the way the page does and check they contain no Korean.
 const sample={submittedCount:1,approvedIds:{length:1},missingIds:{length:0},activityName:'proposal'};
 const en=Function(...Object.keys(sample),'return `This stage · Submitted: ${submittedCount}/${approvedIds.length} · Not submitted: ${missingIds.length}`')(...Object.values(sample));
 assert.equal(en,'This stage · Submitted: 1/1 · Not submitted: 0');});

test('dictionary covers the leftover teacher phrases; Korean mode leaves them untouched',()=>{
 const I=require(path.join(base,'i18n.js'));I.setLang('en');
 for(const s of ['<summary>이번 실험 선택 집계</summary>','<h3>우리 반 생각 모아보기 · 선택 활동</h3>','참여 코드: x'])assert.doesNotMatch(I.uiCopy(s),HANGUL,s);
 I.setLang('ko');assert.equal(I.uiCopy('<summary>이번 실험 선택 집계</summary>'),'<summary>이번 실험 선택 집계</summary>');});

test('teacher-facing adapter errors are bilingual; the stored candidate reason stays Korean',()=>{
 const src=read('adapter-retention.js');
 assert.doesNotMatch(src,/Error\('[^']*[가-힣]/,'every Korean Error() message has an English pair');
 assert.match(src,/reason:'원본 문제 제시 그림 · 후보로 유지'/,'database reason value unchanged');
 assert.match(src,/text:plainText\(a\.text\)/,'stored text stays a plain Korean string');});

test('student and teacher writing is never passed through the dictionary on the teacher screen',()=>{
 const src=read('ui-retention.js');
 const card=src.slice(src.indexOf('function reviewCard('),src.indexOf('function reviewQueue('));
 assert.match(card,/'<p class="review-text">'\+esc\(v\.text\)\+'<\/p>/);assert.doesNotMatch(card,/uiCopy\(/);
 // A student who writes words that exist in the dictionary keeps them as written.
 const w=page();const d=w.document;w.DiversityI18n.setLang('en');
 d.getElementById('main').innerHTML='<p class="review-text">관찰 · 제안 · 연결 정보</p>';w.DiversityI18n.translateStaticDom(d);
 assert.equal(d.querySelector('.review-text').textContent,'관찰 · 제안 · 연결 정보');});

test('changed scripts carry fresh cache keys on both pages',()=>{
 const crypto=require('node:crypto');
 for(const page of ['teacher-retention.html','student-retention.html'])for(const f of ['i18n.js','adapter-retention.js','ui-retention.js','join-qr-retention.js','teacher-dashboard-retention.js']){
  const html=read(page);if(!html.includes(f))continue;
  const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(base,f))).digest('hex').slice(0,16);
  assert.ok(html.includes(f+'?v='+h),page+' '+f);}});
