// Teacher screen, last round: confirmation boxes survive the periodic rebuild (same class + stage only), and the
// expanded student detail / experiment record / end message have no Korean left in English mode.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const UI=read('ui-retention.js');
const HANGUL=/[가-힣]/;

// Cut a top-level function (or const) out of ui-retention.js by brace matching, so the test runs the real code.
function cut(src,start){const i=src.indexOf(start);assert.ok(i>=0,start);let j=src.indexOf('{',i),d=0;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&--d===0)break;}return src.slice(i,j+1);}

function confirmHarness(){
 const dom=new JSDOM('<!doctype html><div id="main"></div>');const document=dom.window.document,$=id=>document.getElementById(id);
 const keep=Function('$',`${UI.match(/const CONFIRM_BOXES=\[[^\]]*\];/)[0]}\n${cut(UI,'function keepConfirmations(')}\nreturn keepConfirmations;`)($);
 // Same markup the teacher render produces; rebuilt from scratch like $('main').innerHTML=... on every refresh.
 const rebuild=(a,c)=>{$('main').innerHTML='<label><input id="export-confirm" type="checkbox">현재 수업 기록 내보내기를 확인했습니다</label><button id="export">XLSX</button><label><input id="end-confirm" type="checkbox">확인했습니다</label>'+(c.phase==='ended'?'<label><input type="checkbox" id="delete-confirm">동의</label>':'');keep(a,c);};
 const tick=(id,v)=>{const b=$(id);b.checked=v;b.dispatchEvent(new dom.window.Event('change'));};
 return {$,rebuild,tick};}
const closed={phase:'reflection',open:false,activeRound:'r1'};

test('export confirmation stays checked across many periodic rebuilds (3 s, 10 s, 30 s of refreshes)',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,closed);
 assert.equal(h.$('export-confirm').checked,false,'never pre-checked');
 h.tick('export-confirm',true);
 for(let i=0;i<12;i++)h.rebuild(a,{...closed}); // 12 x 2.5 s = 30 s
 assert.equal(h.$('export-confirm').checked,true);
 assert.equal(h.$('end-confirm').checked,false,'other boxes are not touched');});

test('a box the teacher unchecks stays unchecked after refresh; language switch rebuild keeps the state',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,closed);h.tick('export-confirm',true);h.rebuild(a,closed);
 h.tick('export-confirm',false);h.rebuild(a,closed);h.rebuild(a,closed);assert.equal(h.$('export-confirm').checked,false);
 h.tick('end-confirm',true);h.rebuild(a,closed);assert.equal(h.$('end-confirm').checked,true,'rebuild after a language switch is the same rebuild');});

test('state resets when the stage changes, submissions reopen, or the class/login changes (new adapter)',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,closed);h.tick('export-confirm',true);h.tick('end-confirm',true);
 h.rebuild(a,{...closed,open:true});assert.equal(h.$('export-confirm').checked,false,'reopened submissions');
 h.rebuild(a,closed);assert.equal(h.$('export-confirm').checked,false,'back to the earlier scope: not restored');
 h.rebuild(a,{...closed,phase:'ended'});assert.equal(h.$('export-confirm').checked,false,'stage changed');assert.equal(h.$('delete-confirm').checked,false,'delete never auto-checked');
 h.rebuild(a,{...closed,activeRound:'r2'});assert.equal(h.$('end-confirm').checked,false,'round changed');
 h.rebuild({},closed);assert.equal(h.$('export-confirm').checked,false,'other class or new login: new adapter, nothing carried over');});

const both=h=>[h.$('export-confirm').checked,h.$('end-confirm').checked];
const prop={phase:'proposal',open:false,activeRound:''};

test('cycle 1: closed -> reopen -> closed again never restores the old ticks, even after refreshes',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,prop);h.tick('export-confirm',true);h.tick('end-confirm',true);
 assert.deepEqual(both(h),[true,true]);
 h.rebuild(a,{...prop,open:true});assert.deepEqual(both(h),[false,false],'reopened');
 h.rebuild(a,prop);assert.deepEqual(both(h),[false,false],'closed again');
 for(let i=0;i<4;i++)h.rebuild(a,prop);assert.deepEqual(both(h),[false,false],'after refreshes');});

test('cycle 2: open -> closed -> open does not restore',()=>{
 const h=confirmHarness(),a={},o={...prop,open:true};h.rebuild(a,o);h.tick('export-confirm',true);h.tick('end-confirm',true);
 h.rebuild(a,prop);h.rebuild(a,o);assert.deepEqual(both(h),[false,false]);});

test('cycle 3: stage change and back does not restore',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,prop);h.tick('end-confirm',true);
 h.rebuild(a,{...prop,phase:'review'});h.rebuild(a,prop);assert.deepEqual(both(h),[false,false]);});

test('cycle 4: round change and back does not restore',()=>{
 const h=confirmHarness(),a={},r1={...closed,activeRound:'r1'};h.rebuild(a,r1);h.tick('export-confirm',true);
 h.rebuild(a,{...r1,activeRound:'r2'});h.rebuild(a,r1);assert.deepEqual(both(h),[false,false]);});

test('same scope: kept through refreshes and a language-switch rebuild; a manual uncheck stays',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,prop);h.tick('export-confirm',true);h.tick('end-confirm',true);
 for(let i=0;i<5;i++)h.rebuild(a,prop);assert.deepEqual(both(h),[true,true]);
 h.tick('end-confirm',false);h.rebuild(a,prop);h.rebuild(a,prop);assert.deepEqual(both(h),[true,false]);});

test('after a scope change a fresh manual tick is kept within the new scope only',()=>{
 const h=confirmHarness(),a={},o={...prop,open:true};h.rebuild(a,prop);h.tick('export-confirm',true);
 h.rebuild(a,o);assert.deepEqual(both(h),[false,false]);h.tick('export-confirm',true);
 h.rebuild(a,o);h.rebuild(a,o);assert.deepEqual(both(h),[true,false],'new tick kept');
 h.rebuild(a,prop);assert.deepEqual(both(h),[false,false],'and dropped again on the next scope change');});

test('a change event from a box rendered for an older scope does not record into the new scope',()=>{
 const h=confirmHarness(),a={};h.rebuild(a,prop);const stale=h.$('export-confirm');
 h.rebuild(a,{...prop,open:true}); // new scope; the old box is gone from the page but its handler still exists
 stale.checked=true;stale.onchange();h.rebuild(a,{...prop,open:true});assert.equal(h.$('export-confirm').checked,false);});

test('delete confirmation is kept only once the teacher checks it, and never across classes',()=>{
 const h=confirmHarness(),a={},ended={phase:'ended',open:false,activeRound:'r1'};h.rebuild(a,ended);
 assert.equal(h.$('delete-confirm').checked,false);h.tick('delete-confirm',true);h.rebuild(a,ended);assert.equal(h.$('delete-confirm').checked,true);
 h.rebuild({},ended);assert.equal(h.$('delete-confirm').checked,false);});

test('wiring: runs after every teacher render; export/end/delete guards and the closed-before-export check are unchanged',()=>{
 assert.match(UI,/if\(!seen\.has\(d\)&&open\.has\(k\)\)d\.open=open\.get\(k\);\}\);keepConfirmations\(a,c\);\}\}/);
 assert.match(UI,/if\(!\$\('export-confirm'\)\.checked\)throw Error\(L\('내보내기 확인을 선택하세요\.','Select the export confirmation\.'\)\)/);
 assert.match(UI,/if\(!\$\('end-confirm'\)\.checked\)throw Error/);assert.match(UI,/if\(!\$\('delete-confirm'\)\.checked\)throw Error/);
 assert.match(read('export.js'),/if\(c\.open\)throw Error\(L\('제출을 마감한 뒤 내보내세요\.','Close submissions before exporting\.'\)\)/);});

// ---- translations ----
function views(lang){const I=require(path.join(base,'i18n.js'));I.setLang(lang);const esc=v=>String(v??'');
 return Function('L','uiCopy','esc',`${cut(UI,'function observationParts(')}\n${cut(UI,'function observationView(')}\n${cut(UI,'function reflectionView(')}\nreturn {observationView,reflectionView};`)(I.L,I.uiCopy,esc);}
const OBS='공통점:\n흰 가운을 입고 있어요\n차이점:\n하는 일이 달라요',REF='[두 질문 v1]\n1. 다른 모습의 의사도 보여요\n2. 다른 진료 공간도 보고 싶어요';

test('observation labels: English labels, student answers kept as written; Korean unchanged',()=>{
 const en=views('en').observationView(OBS);
 assert.equal(en,'<p><strong>Common features:</strong> 흰 가운을 입고 있어요</p><p><strong>Differences:</strong> 하는 일이 달라요</p>');
 assert.equal(views('ko').observationView(OBS),'<p><strong>공통점</strong> 흰 가운을 입고 있어요</p><p><strong>차이점</strong> 하는 일이 달라요</p>');});

test('reflection: the [두 질문 v1] marker is not shown; answers kept; old single answers shown as written',()=>{
 const en=views('en').reflectionView(REF),ko=views('ko').reflectionView(REF);
 assert.doesNotMatch(en+ko,/두 질문 v1/);
 assert.match(en,/<strong>Answer 1<\/strong><br>다른 모습의 의사도 보여요<\/p>/);assert.match(en,/<strong>Answer 2<\/strong><br>다른 진료 공간도 보고 싶어요<\/p>/);
 assert.match(ko,/<strong>첫 번째 답변<\/strong><br>다른 모습의 의사도 보여요/);assert.match(ko,/<strong>두 번째 답변<\/strong><br>다른 진료 공간도 보고 싶어요/);
 assert.equal(views('en').reflectionView('예전 한 줄 성찰'),'<p class="saved-reflection">예전 한 줄 성찰</p>');
 // Stored format and the parsers used by exports are unchanged.
 assert.match(UI,/const text='\[두 질문 v1\]\\n1\. '\+drafts\.reflection\+'\\n2\. '\+drafts\.reflection2;/);
 assert.match(read('export.js'),/\/\^\\\[두 질문 v1\\\]\\n1\\\. \(\[\\s\\S\]\*\)\\n2\\\. \(\[\\s\\S\]\*\)\$\//);
 assert.match(read('student-record.js'),/\/\^\\\[두 질문 v1\\\]/);});

test('student detail heading, pool amounts and draw table are built per language',()=>{
 const I=require(path.join(base,'i18n.js'));
 assert.match(UI,/'<h3>'\+L\(esc\(req\.number\)\+'번 상세','No\. '\+esc\(req\.number\)\+' Details'\)\+'<\/h3>'/);
 assert.doesNotMatch(UI,/\$\{esc\(req\.number\)\}번 상세/);
 assert.match(UI,/\+' = <strong>'\+n\+L\('개',''\)\+'<\/strong>/);
 assert.match(UI,/<td>\$\{countOf\(before,m\.id\)\}\$\{L\('회',''\)\}<\/td><td>\$\{countOf\(after,m\.id\)\}\$\{L\('회',''\)\}<\/td>/);
 assert.match(UI,/<th>\$\{L\('전','Before'\)\}<\/th><th>\$\{L\('후','After'\)\}<\/th>/);
 assert.match(UI,/`Total · Before: \$\{before\.length\} · After: \$\{after\.length\}`/);
 // What the English page shows for the pool line, the same way the page builds it.
 I.setLang('en');const line=I.uiCopy('처음 ')+0+I.uiCopy(' + 우리가 더한 ')+1+' = '+1+I.L('개','');
 assert.equal(line,'Original 0 + we added 1 = 1');
 I.setLang('ko');assert.equal(I.uiCopy('처음 ')+0+I.uiCopy(' + 우리가 더한 ')+1+' = '+1+I.L('개',''),'처음 0 + 우리가 더한 1 = 1개');});

test('end and delete messages follow the language',()=>{
 const src=read('adapter.js');
 assert.match(src,/return L\('수업 종료 · 접속 정보 정리 완료','Class ended · Connection information cleared'\);/);
 assert.doesNotMatch(src,/return '[^']*[가-힣]/,'no Korean-only return message');
 assert.doesNotMatch(src,/Error\('[^']*[가-힣]/,'no Korean-only error');});

test('changed scripts carry fresh cache keys',()=>{
 const crypto=require('node:crypto');
 for(const page of ['teacher-retention.html','student-retention.html'])for(const f of ['adapter.js','ui-retention.js']){
  const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(base,f))).digest('hex').slice(0,16);
  assert.ok(read(page).includes(f+'?v='+h),page+' '+f);}});
