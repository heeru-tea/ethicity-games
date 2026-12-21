const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const M=require(path.join(base,'teacher-console-model.js'));

// ---- fixtures: ten real-looking students, uids that must never reach the board ----
const U=n=>'uid_secret_'+n;
function lesson(over={}){const requests={},members={},presence={},observations={},proposals={},votes={},reflections={};
 for(let i=1;i<=6;i++){const u=U(i);requests[u]={number:String(i).padStart(2,'0'),token:'x'};if(i<=5)members[u]={approved:true,number:String(i).padStart(2,'0')};}
 members[U(6)]={approved:false}; // withdrawn
 presence[U(1)]={connections:{a:true}};presence[U(2)]={connections:{}};
 observations[U(1)]={text:'공통점:\n흰 가운\n차이점:\n자세',evidence:'OBS01',version:1};observations[U(2)]={text:'공통점:\n둘\n차이점:\n셋',evidence:'OBS02',version:1};
 proposals[U(1)]={current:{version:1,text:'곱슬머리',reason:'다양해요',imageId:'D8'},review:{version:1,status:'approved',note:'교사 비밀 의견'}};
 proposals[U(2)]={current:{version:2,text:'휠체어',reason:'필요해요',imageId:'D5'},review:{version:1,status:'approved',note:'old'}}; // stale review => pending
 proposals[U(3)]={current:{version:1,text:'같은 그림',reason:'이유',imageId:'D8'},review:{version:1,status:'approved',note:''}}; // duplicate picture
 proposals[U(4)]={current:{version:1,text:'보류',reason:'이유',imageId:'D4'},review:{version:1,status:'hold',note:''}};
 votes[U(1)]={choices:{s01:'original_OBS01'},version:1};
 reflections[U(1)]={text:'[두 질문 v1]\n1. 도움이 됐어요\n2. 나이 든 의사',version:1};
 return {c:{phase:'proposal',open:true,activeRound:'',roundNumber:0,epoch:3,accepting:true},requests,members,presence,online:true,observations,proposals,votes,reflections,...over};}

test('real Firebase phases map onto the seven screen steps; observe/propose share one phase and follow the board guide',()=>{
 const step=(phase,extra={},ctx={})=>M.stepOf({phase,...extra},ctx);
 assert.equal(step('issue'),0);assert.equal(step('proposal',{},{guide:'observe'}),1);assert.equal(step('proposal',{},{guide:'propose'}),2);
 assert.equal(step('review'),2,'proposal review stays in step 3 until a round exists');assert.equal(step('review',{activeRound:'r_1_5'}),3,'closed choices are still step 4');
 assert.equal(step('vote',{activeRound:'r'}),3);assert.equal(step('pool',{activeRound:'r'}),4);assert.equal(step('draw',{activeRound:'r'}),4);assert.equal(step('reflection'),5);assert.equal(step('ended'),6);});

test('summary counts only approved students; waiting and withdrawn requests are not in the denominator; stale review is pending; one picture is counted once',()=>{
 const s=lesson(),sum=M.summary({...s,c:s.c});
 assert.equal(sum.requests,6);assert.equal(sum.approved,5);assert.equal(sum.withdrawn,1);assert.equal(sum.waiting,0);
 assert.equal(sum.observed,2);assert.equal(sum.proposed,4);assert.equal(sum.pending,1,'student 2 resubmitted v2 after a v1 review');
 assert.equal(sum.approvedProposals,2);assert.equal(sum.held,1);assert.deepEqual(sum.uniqueApprovedImages,['D8'],'two students proposing D8 add one candidate');
 assert.equal(sum.active,'proposal');assert.equal(sum.submitted,4);assert.equal(sum.missing.length,1);
 const rows=M.rows(s);assert.equal(rows[0].number,'01');assert.equal(rows.find(r=>r.number==='06').status,'withdrawn');
 assert.equal(rows.find(r=>r.number==='02').attention,true,'approved, online teacher, no student connection');
 assert.equal(rows.find(r=>r.number==='05').connection,'offline');
 const offline=M.rows({...s,online:false});assert.ok(offline.every(r=>r.connection==='unknown'),'never claim offline while the teacher is disconnected');});

test('filters: all, not submitted, waiting for review, connection check, and number search',()=>{
 const s=lesson(),rows=M.rows(s);
 assert.equal(M.filterRows(rows,'all','','proposal').length,6);
 assert.deepEqual(M.filterRows(rows,'missing','','proposal').map(r=>r.number),['05']);
 assert.deepEqual(M.filterRows(rows,'pending','','proposal').map(r=>r.number),['02']);
 assert.ok(M.filterRows(rows,'attention','','proposal').every(r=>r.attention));
 assert.deepEqual(M.filterRows(rows,'all','03','proposal').map(r=>r.number),['03']);});

const ctx=(o={})=>({guide:'observe',unreviewed:0,pendingRoundId:'',hasResult:false,hasPool:false,approved:15,waiting:0,submitted:12,proposed:12,candidateCount:12,extraImages:6,...o});
test('next action: each stage names ONE primary button and shows which of several operations is current',()=>{
 const f=(c,o)=>M.flow({open:true,activeRound:'',...c},ctx(o));
 assert.equal(f({phase:'issue'}).primary.id,'proposal-phase');
 assert.equal(f({phase:'proposal'}).primary.ko,'제안 마감 및 후보 검토');
 const blocked=f({phase:'review'},{unreviewed:3});assert.equal(blocked.primary.id,'lock-candidates');assert.match(blocked.primary.blocked.ko,/검토하지 않은 학생 제안이 3건/);
 const lock=f({phase:'review'});assert.equal(lock.primary.blocked,undefined);assert.equal(lock.steps.length,4);assert.match(lock.note.ko,/후보 12개/);assert.deepEqual(lock.count,[3,4]);
 const locked=f({phase:'review'},{pendingRoundId:'r_1_9'});assert.equal(locked.primary.id,'start-selection');assert.equal(locked.primary.ko,'학생 선택 시작');assert.deepEqual(locked.count,[4,4]);assert.match(locked.note.ko,/아직 학생들은 선택할 수 없습니다/);
 assert.equal(f({phase:'vote',activeRound:'r'}).primary.ko,'선택 마감 및 집계 준비');
 const tally=f({phase:'review',activeRound:'r'});assert.equal(tally.primary.id,'compile');assert.deepEqual(tally.count,[2,3]);
 const run=f({phase:'pool',activeRound:'r'},{hasPool:true});assert.equal(run.primary.id,'run');assert.equal(run.primary.ko,'모의실험 실행 및 결과 공개');assert.deepEqual(run.count,[3,3]);assert.match(run.note.ko,/아직 학생들에게 결과가 공개되지 않았습니다/);
 const shown=f({phase:'draw',activeRound:'r'},{hasPool:true,hasResult:true});assert.equal(shown.primary.id,'reflect-phase');assert.deepEqual(shown.secondary.map(x=>x.ko),['같은 자료로 다시 실험','그림을 바꿔 새 실험']);
 const nextRound=f({phase:'review',activeRound:'r'},{hasPool:true});assert.equal(nextRound.primary.id,'lock-candidates','after “new experiment” the lock step comes first, not the old tally');
 const open=f({phase:'reflection',open:true});assert.equal(open.primary.ko,'성찰 제출 마감');
 const closed=f({phase:'reflection',open:false});assert.equal(closed.primary.id,'export');assert.equal(closed.secondary[0].id,'end');assert.deepEqual(closed.steps.map(x=>x.key),['start','close','export','end']);});

test('button wording follows the change table and the first run differs from a re-run',()=>{
 const c={phase:'draw',open:true},R=(id,cc=c,x={})=>M.relabel(id,cc,x)?.ko;
 assert.equal(R('proposal-phase'),'관찰·제안 활동 시작');assert.equal(R('review-phase',{phase:'proposal'}),'제안 마감 및 후보 검토');assert.equal(R('review-phase',{phase:'vote'}),'선택 마감 및 집계 준비');
 assert.equal(R('toggle',{phase:'vote',open:true}),'제출 일시 중지');assert.equal(R('toggle',{phase:'vote',open:false}),'제출 다시 열기');assert.equal(R('toggle',{phase:'reflection',open:true}),'성찰 제출 마감');
 assert.equal(R('lock-candidates'),'선택 후보 확정');assert.equal(R('start-selection'),'학생 선택 시작');assert.equal(R('compile'),'선택 집계 및 실험 자료 확정');
 assert.equal(R('run',c,{hasResult:false}),'모의실험 실행 및 결과 공개');assert.equal(R('run',c,{hasResult:true}),'같은 자료로 다시 실험');assert.equal(R('new-round'),'그림을 바꿔 새 실험');
 assert.equal(R('reflect-phase'),'성찰 활동 시작');assert.equal(R('rollback'),'이전 단계로 돌아가기');assert.equal(R('export'),'수업 기록 내려받기(XLSX)');assert.equal(R('end'),'수업 종료');
 for(const id of ['proposal-phase','review-phase','toggle','lock-candidates','start-selection','compile','run','new-round','reflect-phase','rollback','export','end'])assert.match(M.relabel(id,c,{hasResult:false}).en,/[A-Za-z]/,id+' has English');});

// ---- board allow-list ----
const ALLOWED=['v','lang','kind','step','paused','count','total','pics','candidates','joined','joinUrl','shared','result','zoom'];
function view(over={},phase='proposal',st={}){const s=lesson();s.c={...s.c,phase,...(over.c||{})};const state={c:s.c,summary:M.summary(s),hasPool:false,pendingRoundId:'',joinUrl:'',candidateIds:['OBS01','D8','D5'],result:null,...st};return M.boardView({state,lang:'ko',guide:'observe',...over.input});}
test('board view carries only allow-listed keys and never student identifiers, review states, notes or database objects',()=>{
 for(const phase of ['issue','proposal','review','vote','pool','draw','reflection','ended']){
  const v=view({},phase,{result:phase==='draw'?{before:['OBS01'],after:['D8'],sequence:1,runs:1}:null});
  for(const k of Object.keys(v))assert.ok(ALLOWED.includes(k),phase+': unexpected key '+k);
  const text=JSON.stringify(v);for(const secret of ['uid_secret','교사 비밀 의견','"approved"','pending','hold','곱슬머리','휠체어','token','epoch','x_create'])assert.ok(!text.includes(secret),phase+' leaks '+secret);
 }
 // the join URL is only forwarded during entry
 assert.equal(view({},'proposal',{joinUrl:'https://x/y#invite=abc'}).joinUrl,undefined);
 assert.equal(view({},'issue',{joinUrl:'https://x/y#room=a&session=b&invite=c'}).joinUrl,'https://x/y#room=a&session=b&invite=c');});

test('board kinds follow the lesson: wait during review and after locking, results hidden until published, counts hidden while choosing',()=>{
 assert.equal(view({},'issue').kind,'entry');assert.equal(view({},'proposal').kind,'observe');assert.equal(view({input:{guide:'propose'}},'proposal').kind,'propose');
 assert.deepEqual(view({input:{guide:'propose'}},'proposal').pics,M.SUPP);assert.deepEqual(view({},'proposal').pics,M.OBS);
 assert.equal(view({},'review').kind,'wait');assert.equal(view({c:{activeRound:'r'}},'review').kind,'prepare');
 assert.equal(view({c:{activeRound:'r'}},'review',{hasPool:true,pendingRoundId:'r2'}).kind,'wait','second round: locked but not started');
 const vote=view({c:{activeRound:'r'}},'vote');assert.equal(vote.kind,'vote');assert.deepEqual(vote.candidates,['OBS01','D8','D5']);assert.equal(vote.result,undefined,'no vote counts or picks on the board');
 assert.equal(view({c:{activeRound:'r'}},'draw').kind,'prepare','no result published yet');
 const res=view({c:{activeRound:'r'}},'draw',{result:{before:['OBS01','OBS01','bad<script>'],after:['D8','D8'],sequence:2,runs:3}});assert.equal(res.kind,'result');assert.deepEqual(res.result.before,['OBS01','OBS01'],'unknown ids are dropped');assert.deepEqual(res.result.afterCount,{D8:2});
 assert.equal(view({},'reflection').kind,'reflect');assert.equal(view({c:{open:false}},'reflection').kind,'record','after closing, the board points students to saving their own record');assert.equal(view({},'ended').kind,'ended');assert.equal(view({},'ended').count,null);
 assert.equal(view({c:{open:false}},'proposal').paused,true);assert.equal(view({},'review').paused,false);});

test('shared answers: only the chosen text and picture, trimmed, with no student number; pictures limited to catalog ids; zoom only for shown pictures',()=>{
 const rows=M.rows(lesson());const r1=rows.find(r=>r.number==='01');
 const item=M.shareItem('propose',r1,'text');assert.deepEqual(Object.keys(item).sort(),['label','pic','text']);assert.equal(item.pic,'D8');assert.equal(item.text,'곱슬머리');
 assert.equal(M.shareItem('observe',r1,'difference').text,'자세');assert.equal(M.shareItem('observe',r1,'common').text,'흰 가운');assert.equal(M.shareItem('reflect',r1,'second').text,'나이 든 의사');
 assert.equal(M.shareItem('reflect',rows.find(r=>r.number==='03'),'first'),null,'nothing to share');
 const v=M.boardView({state:lesson(),lang:'ko',shared:{text:'가'.repeat(900),pic:'../../evil.png',label:'x',uid:'uid_secret_1',number:'01'}});
 assert.equal(v.kind,'shared');assert.deepEqual(Object.keys(v.shared).sort(),['label','pic','text']);assert.equal(v.shared.pic,'');assert.ok(v.shared.text.length<=700);assert.ok(!JSON.stringify(v).includes('uid_secret'));
 const z=view({input:{zoom:'OBS02'}},'proposal');assert.equal(z.zoom,'OBS02');assert.equal(view({input:{zoom:'D8'}},'proposal').zoom,undefined,'D8 is not on the observe board');});

// ---- files ----
test('board page is read-only: no Firebase, no auth, no adapter; messages are checked against the session id and sequence',()=>{
 const html=read('board.html'),js=read('board.js');
 assert.doesNotMatch(html,/firebase|adapter|connection|ui-retention|teacher-console\.js/i);assert.match(html,/noindex/);
 assert.doesNotMatch(js,/firebase|adapter|localStorage|sessionStorage|\.get\(|\.set\(\s*['"]/);
 assert.match(js,/m\.sid!==lastSid/);assert.match(js,/m\.seq<=lastSeq/);assert.match(js,/STALE=15000/);assert.match(js,/\[A-Za-z0-9_-\]\{16,64\}/);
 assert.match(read('board-render.js'),/textContent/);assert.doesNotMatch(read('board-render.js'),/innerHTML/);});

test('teacher page loads the console files with matching cache keys; the student page and shared runtime are untouched',()=>{
 const html=read('teacher-retention.html');
 for(const f of ['teacher-console-model.js','board-render.js','teacher-console.js','teacher-console.css','board.css']){const h=crypto.createHash('sha256').update(fs.readFileSync(path.join(base,f))).digest('hex').slice(0,16);assert.ok(html.includes(f+'?v='+h),f+' cache key');}
 const student=read('student-retention.html');for(const f of ['teacher-console','board-render','board.css'])assert.ok(!student.includes(f),'student page must not load '+f);
 assert.ok(html.indexOf('lobby.js')<html.indexOf('teacher-console.js')&&html.indexOf('teacher-console.js')<html.indexOf('ui-retention.js'),'console wraps the lobby before the engine runs');
 const css=read('teacher-console.css');assert.match(css,/body\.console-on/);assert.doesNotMatch(read('style.css'),/teacher-console|\.tc-/);});
