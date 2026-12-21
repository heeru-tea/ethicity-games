(function(root){'use strict';
// Pure logic for the teacher console and the classroom board window. No DOM, no Firebase.
// Everything here is derived from data the teacher screen already holds; nothing is written back.
const OBS=['OBS01','OBS02','OBS03','OBS04','OBS05','OBS06'],SUPP=['D4','D5','D6','D7','D8','D9'];
const STEPS=[['수업 입장','Entry'],['그림 관찰','Observe'],['그림 제안','Propose'],['그림 선택','Choose'],['모의실험','Experiment'],['성찰 활동','Reflect'],['수업 마무리','Wrap-up']];
// Real Firebase phase -> screen step. issue=0, proposal=1|2 (one Firebase phase; the board guide decides), review w/o round=2,
// vote / review-with-round=3, pool+draw=4, reflection=5, ended=6.
function stepOf(c,ctx={}){const p=c?.phase;if(p==='ended')return 6;if(p==='reflection')return 5;if(p==='pool'||p==='draw')return 4;if(p==='vote')return 3;if(p==='review')return c.activeRound?3:2;if(p==='proposal')return ctx.guide==='propose'?2:1;return 0;}
const numCmp=(a,b)=>String(a??'').localeCompare(String(b??''),'ko',{numeric:true});
const isPending=p=>!!p?.current&&(!p.review||p.review.version!==p.current.version);
const proposalState=p=>!p?.current?'none':isPending(p)?'pending':p.review.status;
function sortedUids(requests){return Object.keys(requests||{}).sort((x,y)=>numCmp(requests[x]?.number,requests[y]?.number)||x.localeCompare(y));}
function connectionOf(rec,online){if(!online)return 'unknown';const n=Object.keys(rec?.connections||{}).length;return n>0?'online':'offline';}
// One row per join request, in attendance-number order. Approval and submissions are separate facts.
function rows(s){const {requests={},members={},presence={},observations={},proposals={},votes={},reflections={},online=false}=s;
 return sortedUids(requests).map(uid=>{const approved=members[uid]?.approved===true,withdrawn=Object.hasOwn(members,uid)&&!approved,p=proposals[uid];
  const conn=connectionOf(presence[uid],online);
  return {uid,number:String(requests[uid]?.number??''),approved,status:approved?'approved':withdrawn?'withdrawn':'waiting',connection:conn,
   attention:approved&&conn==='offline'&&s.c?.phase!=='ended',observed:!!observations[uid],observationText:observations[uid]?.text||'',observationEvidence:observations[uid]?.evidence||'',
   proposed:!!p?.current,proposal:p?.current?{version:p.current.version,text:p.current.text||'',reason:p.current.reason||'',imageId:p.current.imageId||'',state:proposalState(p),note:p.review?.version===p.current.version?(p.review.note||''):''}:null,
   voted:!!votes[uid],voteChoice:votes[uid]?.choices?.s01||'',reflected:!!reflections[uid],reflectionText:reflections[uid]?.text||''};});}
// Counts use real approved participants as the denominator. Withdrawn / waiting requests never count as target students.
function summary(s){const all=rows(s),ok=all.filter(r=>r.approved);const stage=s.c?.phase;
 const uniqueImages=[...new Set(ok.filter(r=>r.proposal&&r.proposal.state==='approved'&&r.proposal.imageId).map(r=>r.proposal.imageId))];
 const pendingProposals=all.filter(r=>r.proposal?.state==='pending');
 const out={requests:all.length,approved:ok.length,waiting:all.filter(r=>r.status==='waiting').length,withdrawn:all.filter(r=>r.status==='withdrawn').length,
  observed:ok.filter(r=>r.observed).length,proposed:ok.filter(r=>r.proposed).length,voted:ok.filter(r=>r.voted).length,reflected:ok.filter(r=>r.reflected).length,
  pending:pendingProposals.length,pendingAll:all.filter(r=>r.proposal?.state==='pending').length,approvedProposals:ok.filter(r=>r.proposal?.state==='approved').length,
  held:ok.filter(r=>['hold','revise'].includes(r.proposal?.state)).length,uniqueApprovedImages:uniqueImages,attention:ok.filter(r=>r.attention).length,
  connected:ok.filter(r=>r.connection==='online').length};
 out.active=activityKey(stage);out.submitted=out.active?out[({observation:'observed',proposal:'proposed',vote:'voted',reflection:'reflected'})[out.active]]:null;
 out.missing=out.active?ok.filter(r=>!r[({observation:'observed',proposal:'proposed',vote:'voted',reflection:'reflected'})[out.active]]).map(r=>r.uid):[];return out;}
const activityKey=phase=>({issue:'observation',proposal:'proposal',vote:'vote',reflection:'reflection'})[phase]||null;
function filterRows(list,filter,query,activity){const q=String(query||'').trim();const miss={observation:'observed',proposal:'proposed',vote:'voted',reflection:'reflected'}[activity];
 return list.filter(r=>{if(q&&!r.number.includes(q))return false;
  if(filter==='missing')return r.approved&&miss&&!r[miss];if(filter==='pending')return r.proposal?.state==='pending';if(filter==='attention')return r.attention;return true;});}
// ---- next-action flow ----
// ctx: {guide,unreviewed,pendingRoundId,hasResult,hasPool,approved,submitted,candidateCount,open,roundNumber}
// Returns {title,count:[done,total],steps:[{key,state:'done'|'now'|'todo',ko,en}],primary:{id,ko,en,blocked:{ko,en}|null},note:{ko,en}}
const T=(ko,en)=>({ko,en});
function flow(c,ctx){const p=c.phase,out={steps:[],primary:null,secondary:[],note:null,title:null};const st=(key,state,ko,en)=>out.steps.push({key,state,ko,en});
 const done=i=>i<0?'todo':'done';
 if(p==='issue'){out.title=T('활동 준비','Getting ready');const ready=ctx.waiting===0&&ctx.approved>0;
  st('approve',ready?'done':'now','참여 승인','Approve joins');st('start',ready?'now':'todo','관찰·제안 활동 시작','Start observe & propose');
  out.primary={id:'proposal-phase',ko:'관찰·제안 활동 시작',en:'Start observe & propose'};
  out.note=ctx.waiting?T('승인 대기 '+ctx.waiting+'명이 있어요. 승인하지 않은 학생은 활동할 수 없습니다.','Waiting for approval: '+ctx.waiting+'. Students who are not approved cannot take part.'):ctx.approved?T('참여 '+ctx.approved+'명이 승인되었습니다. 준비가 되면 활동을 시작하세요.',ctx.approved+' students are approved. Start when you are ready.'):T('QR을 보여 주고 학생의 참여 요청을 승인하세요.','Show the QR code and approve the students’ join requests.');}
 else if(p==='proposal'){out.title=T('관찰·제안 진행','Observe & propose');
  st('work','now','학생 관찰·제안 제출','Students submit');st('review',ctx.unreviewed?'now':ctx.proposed?'done':'todo','학생 제안 검토','Review proposals');st('close','todo','제안 마감 및 후보 검토','Close proposals');
  out.primary={id:'review-phase',ko:'제안 마감 및 후보 검토',en:'Close proposals & review candidates'};
  out.note=T('관찰과 제안은 학생마다 순서대로 진행합니다. 칠판 안내만 바꿀 수 있고 학생 화면은 그대로입니다.','Students go from observing to proposing at their own pace. You can switch the board prompt; student screens do not change.');}
 else if(p==='review'&&!c.activeRound||p==='review'&&ctx.hasPool){const second=!!c.activeRound;out.title=second?T('새 실험 준비','Preparing a new experiment'):T('다음 활동 준비 · 그림 선택','Next: choose pictures');
  const reviewed=!ctx.unreviewed,locked=!!ctx.pendingRoundId;
  st('review',reviewed?'done':'now','학생 제안 검토','Review proposals');st('closed','done','제안 제출 마감','Proposals closed');
  st('lock',locked?'done':reviewed?'now':'todo','선택 후보 확정','Lock candidates');st('start',locked?'now':'todo','학생 선택 시작','Start student choice');
  if(locked){out.primary={id:'start-selection',ko:'학생 선택 시작',en:'Start student choice'};out.note=T('후보 '+ctx.candidateCount+'개가 확정되었습니다. 아직 학생들은 선택할 수 없습니다. 아래 버튼을 눌러 선택 활동을 시작해 주세요.','The '+ctx.candidateCount+' candidates are locked. Students cannot choose yet. Press the button to start the choice activity.');}
  else{out.primary={id:'lock-candidates',ko:'선택 후보 확정',en:'Lock candidates'};
   if(ctx.unreviewed)out.primary.blocked=T('아직 선택 후보를 확정할 수 없습니다. 검토하지 않은 학생 제안이 '+ctx.unreviewed+'건 있습니다.','You cannot lock candidates yet. '+ctx.unreviewed+' student proposal(s) are still unreviewed.');
   out.note=T('처음 그림 6개 + 승인된 추가 그림 '+ctx.extraImages+'개 = 후보 '+(6+ctx.extraImages)+'개 (같은 그림은 한 번만 셉니다)','6 first pictures + '+ctx.extraImages+' approved extra picture(s) = '+(6+ctx.extraImages)+' candidates (the same picture is counted once)');}}
 else if(p==='vote'){out.title=T('그림 선택 진행','Student choice');st('start','done','학생 선택 시작','Start student choice');st('close','now','선택 마감 및 집계 준비','Close choices');
  out.primary={id:'review-phase',ko:'선택 마감 및 집계 준비',en:'Close choices & prepare tally'};
  out.note=T('선택 제출 '+ctx.submitted+'/'+ctx.approved+'명. 전원이 아니어도 마감할 수 있어요.','Choices submitted: '+ctx.submitted+'/'+ctx.approved+'. You can close even if not everyone has submitted.');}
 else if(p==='review'){out.title=T('모의실험 준비','Preparing the experiment');st('close','done','학생 선택 마감','Choices closed');st('compile','now','선택 집계 및 실험 자료 확정','Tally & confirm material');st('run','todo','모의실험 실행 및 결과 공개','Run & publish result');
  out.primary={id:'compile',ko:'선택 집계 및 실험 자료 확정',en:'Tally choices & confirm material'};out.note=T(ctx.submitted+'명의 선택을 집계할 준비가 되었습니다.','Ready to tally the choices of '+ctx.submitted+' student(s).');}
 else if(p==='pool'||p==='draw'&&!ctx.hasResult){out.title=T('모의실험 준비','Preparing the experiment');st('close','done','학생 선택 마감','Choices closed');st('compile','done','선택 집계 및 실험 자료 확정','Tally & confirm material');st('run','now','모의실험 실행 및 결과 공개','Run & publish result');
  out.primary={id:'run',ko:'모의실험 실행 및 결과 공개',en:'Run experiment & publish result'};out.note=T('자료가 준비되었습니다. 아직 학생들에게 결과가 공개되지 않았습니다.','The material is ready. The result has not been shown to students yet.');}
 else if(p==='draw'){out.title=T('결과 비교','Compare results');st('run','done','모의실험 실행 및 결과 공개','Run & publish result');st('reflect','now','성찰 활동 시작','Start reflection');
  out.primary={id:'reflect-phase',ko:'성찰 활동 시작',en:'Start reflection'};out.secondary=[{id:'run',ko:'같은 자료로 다시 실험',en:'Run again with the same material'},{id:'new-round',ko:'그림을 바꿔 새 실험',en:'New experiment with different pictures'}];
  out.note=T('칠판의 전후 결과를 함께 비교한 뒤 성찰 활동으로 넘어가세요.','Compare the before/after results on the board together, then move on to reflection.');}
 else if(p==='reflection'){out.title=T('수업 마무리','Wrapping up');const closed=!c.open;
  st('start','done','성찰 활동 시작','Start reflection');st('close',closed?'done':'now','성찰 제출 마감','Close reflection');st('export',closed?'now':'todo','수업 기록 내려받기(XLSX)','Download class record (XLSX)');st('end','todo','수업 종료','End class');
  if(!closed){out.primary={id:'toggle',ko:'성찰 제출 마감',en:'Close reflection'};out.note=T('성찰 제출 '+ctx.submitted+'/'+ctx.approved+'명. 제출을 마감해야 기록을 내려받을 수 있습니다.','Reflections submitted: '+ctx.submitted+'/'+ctx.approved+'. Close submissions before downloading the record.');}
  else{out.primary={id:'export',ko:'수업 기록 내려받기(XLSX)',en:'Download class record (XLSX)'};out.secondary=[{id:'end',ko:'수업 종료',en:'End class'}];out.note=T('기록 내려받기는 선택 사항입니다. 학생 개인 기록은 각자 기기에서 저장합니다.','Downloading the record is optional. Each student saves their own record on their own device.');}}
 else{out.title=T('수업 종료','Class ended');st('end','done','수업 종료','Class ended');out.primary={id:'export',ko:'수업 기록 내려받기(XLSX)',en:'Download class record (XLSX)'};out.note=T('종료된 수업의 기록은 24시간 안에 내려받을 수 있습니다.','You can download an ended class’s record within 24 hours.');}
 const nowIdx=out.steps.findIndex(x=>x.state==='now');out.count=[nowIdx<0?out.steps.length:nowIdx+1,out.steps.length];return out;}
// Teacher-facing labels for stage-specific buttons whose behavior stays unchanged (same ids).
function relabel(id,c,ctx){const g=T;
 switch(id){
  case 'proposal-phase':return g('관찰·제안 활동 시작','Start observe & propose');
  case 'review-phase':return c.phase==='vote'?g('선택 마감 및 집계 준비','Close choices & prepare tally'):g('제안 마감 및 후보 검토','Close proposals & review candidates');
  case 'toggle':return c.open?(c.phase==='reflection'?g('성찰 제출 마감','Close reflection'):g('제출 일시 중지','Pause submissions')):g('제출 다시 열기','Reopen submissions');
  case 'lock-candidates':return g('선택 후보 확정','Lock candidates');
  case 'start-selection':return g('학생 선택 시작','Start student choice');
  case 'compile':return g('선택 집계 및 실험 자료 확정','Tally choices & confirm material');
  case 'run':return ctx.hasResult?g('같은 자료로 다시 실험','Run again with the same material'):g('모의실험 실행 및 결과 공개','Run experiment & publish result');
  case 'new-round':return g('그림을 바꿔 새 실험','New experiment with different pictures');
  case 'reflect-phase':return g('성찰 활동 시작','Start reflection');
  case 'rollback':return g('이전 단계로 돌아가기','Go back to the previous stage');
  case 'export':return g('수업 기록 내려받기(XLSX)','Download class record (XLSX)');
  case 'end':return g('수업 종료','End class');
  case 'recover-review':return g('기존 선택을 유지하고 결과 준비로 돌아가기','Keep the choices and go back to preparing the result');
  case 'delete-records':return g('학습 기록 삭제 확인','Confirm deleting learning records');
 }return null;}
// ---- board (read-only classroom window) ----
// The board view is built field by field from this allow-list. It never carries uids, numbers, names, review states, notes,
// room/session ids, auth data or whole database objects. A picture is identified only by its public catalog id.
const PICID=/^(OBS0[1-6]|D[1-9])$/;
const clip=(v,n)=>{const t=String(v??'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1)+'…':t;};
function boardView(i){const s=i.state||{},c=s.c||{};const sum=s.summary||{},out={v:1,lang:i.lang==='en'?'en':'ko',kind:'wait',step:stepOf(c,{guide:i.guide}),paused:!!c&&c.phase!=='ended'&&c.open===false&&['issue','proposal','vote','reflection'].includes(c.phase),count:null,total:sum.approved||0,pics:[],candidates:[],joined:sum.approved||0};
 const p=c.phase;
 if(i.shared&&i.shared.text!==undefined){out.kind='shared';out.shared={text:clip(i.shared.text,700),pic:PICID.test(i.shared.pic||'')?i.shared.pic:'',label:['observe','propose','reflect'].includes(i.shared.label)?i.shared.label:''};return out;}
 if(p==='issue'){out.kind='entry';out.joinUrl=typeof s.joinUrl==='string'&&s.joinUrl.length<600?s.joinUrl:'';out.count=sum.approved;out.total=null;}
 else if(p==='proposal'){out.kind=i.guide==='propose'?'propose':'observe';out.pics=out.kind==='observe'?OBS.slice():SUPP.slice();out.count=out.kind==='observe'?sum.observed:sum.proposed;}
 else if(p==='review'&&!c.activeRound||p==='review'&&s.hasPool&&!s.pendingRoundId){out.kind='wait';}
 else if(p==='review'&&s.pendingRoundId){out.kind='wait';}
 else if(p==='vote'){out.kind='vote';out.count=sum.voted;out.candidates=(s.candidateIds||[]).filter(x=>PICID.test(x)).slice(0,24);}
 else if(p==='review'||p==='pool'||p==='draw'&&!s.result){out.kind='prepare';out.count=sum.voted;out.total=sum.approved;}
 else if(p==='draw'&&s.result){out.kind='result';out.result=sanitizeResult(s.result);}
 else if(p==='reflection'){out.kind=c.open===false?'record':'reflect';out.count=sum.reflected;}
 else if(p==='ended'){out.kind='ended';out.total=null;}
 if(out.kind!=='entry'&&out.kind!=='ended'&&out.count!==null&&out.total===0)out.count=0;
 if(PICID.test(i.zoom||'')&&['observe','propose','vote'].includes(out.kind)&&[...out.pics,...out.candidates].includes(i.zoom))out.zoom=i.zoom;return out;}
function sanitizeResult(r){const list=a=>(Array.isArray(a)?a:[]).filter(x=>PICID.test(x)).slice(0,100);const tally=a=>{const o={};for(const x of a)o[x]=(o[x]||0)+1;return o;};
 const before=list(r.before),after=list(r.after);return {n:Math.max(before.length,after.length),sequence:Number.isInteger(r.sequence)?r.sequence:1,runs:Number.isInteger(r.runs)?r.runs:1,before,after,beforeCount:tally(before),afterCount:tally(after)};}
// Turns the stored experiment (results.before.n1..) into ordered lists.
function drawList(map){return Object.entries(map||{}).sort((a,b)=>Number(a[0].slice(1))-Number(b[0].slice(1))).map(([,v])=>v);}
function latestResult(experiments,sequence){const list=Object.values(experiments||{});if(!list.length)return null;const e=list[list.length-1];return {before:drawList(e.results?.before),after:drawList(e.results?.after),sequence,runs:list.length};}
// A shared answer: only the chosen text and picture. The student's number/uid is dropped here, before the preview.
function shareItem(kind,row,field){if(!row)return null;
 if(kind==='observe'){const m=/^공통점:\n([\s\S]*)\n차이점:\n([\s\S]*)$/.exec(row.observationText||'');const t=m?(field==='difference'?m[2]:m[1]):row.observationText;return t?{text:t,pic:'',label:'observe'}:null;}
 if(kind==='propose'){const p=row.proposal;if(!p)return null;const t=field==='reason'?p.reason:p.text||p.reason;return t?{text:t,pic:p.imageId||'',label:'propose'}:null;}
 if(kind==='reflect'){const m=/^\[두 질문 v1\]\n1\. ([\s\S]*)\n2\. ([\s\S]*)$/.exec(row.reflectionText||'');const t=m?(field==='second'?m[2]:m[1]):row.reflectionText;return t?{text:t,pic:'',label:'reflect'}:null;}return null;}
const api={OBS,SUPP,STEPS,stepOf,isPending,proposalState,sortedUids,rows,summary,activityKey,filterRows,flow,relabel,boardView,sanitizeResult,latestResult,drawList,shareItem,clip,PICID};
if(typeof module!=='undefined')module.exports=api;else root.TeacherConsoleModel=api;
})(globalThis);
