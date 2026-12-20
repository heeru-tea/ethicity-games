(function(root){'use strict';
const Parent=root.DiversityLocalAdapter.LocalAdapter,DAY=86400000;
const denied=e=>/permission_denied|PERMISSION_DENIED/i.test(String(e?.code||'')+' '+String(e?.message||''));
// Names the pictures whose candidate write the server rules refused (e.g. picture not in assetCatalog, or a
// candidate field in the wrong shape), so a teacher can report something concrete instead of a generic denial.
function candidateRejectedError(ids){const list=[...new Set(ids)].join(', ');const e=Error(L('서버 규칙이 후보 저장을 거부했습니다. 해당 그림: '+list+'. 이 화면을 개발 담당자에게 보여 주세요.','The server rules refused to save candidates. Pictures: '+list+'. Show this screen to the developer.'));e.code='diversity/candidate-rejected';e.assets=[...new Set(ids)];return e;}
function parse(room){const m=/^(\d{13})_([A-Za-z0-9_-]{1,60})$/.exec(room);if(!m)throw Error(L('보관 정책 검수용 교실 링크를 확인해 주세요. 기존 교실은 원래 화면에서 열어 주세요.','Check the retention-review classroom link. Open existing classrooms from their original page.'));return {bucket:m[1],id:m[2]};}
function roomId(raw,now=Date.now()){const suffix=String(raw).replace(/^\d{13}_/,'');if(!/^[A-Za-z0-9_-]{1,60}$/.test(suffix))throw Error(L('새 교실 식별값 오류','Invalid new classroom ID'));return (now-now%3600000)+'_'+suffix;}
// The rules require $bucket === hour(server now) at write time, $bucket === hour(createdAt) and now-60s <= createdAt <= now.
// Times therefore come from the server clock, and creation is held back near the hour boundary so the write cannot
// land in the next hour: createdAt = serverNow-1s must stay in this hour (>= 2s past) with 5s left for the write.
const HOUR=3600000,CREATE_LEAD=2000,CREATE_TAIL=5000;
function createWait(serverNow){const r=((serverNow%HOUR)+HOUR)%HOUR;return r<CREATE_LEAD?CREATE_LEAD-r:r>HOUR-CREATE_TAIL?HOUR-r+CREATE_LEAD:0;}
function prepareCreate(raw,serverNow,rand=()=>Math.random().toString(36).slice(2,8)){if(createWait(serverNow))throw Error(L('정각 전후에는 잠시 뒤 개설하세요.','Near the top of the hour, wait a moment before creating a class.'));const t=serverNow-1000,stamp=serverNow.toString(36);return {room:roomId(raw,t),session:'session-'+stamp+'-'+rand(),token:'x_create_'+stamp+'_'+rand(),expiresAt:t+DAY};}
// Display language only: the times themselves (and their time zone) are unchanged.
const langEn=()=>root.DiversityI18n?.lang==='en',L=(ko,en)=>langEn()?en:ko;
function format(ms){return langEn()?new Date(ms).toLocaleString('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'}):new Date(ms).toLocaleString('ko-KR',{timeZoneName:'short'});}
function notice(control,role){if(!control?.expiresAt)return '';const access=control.expiresAt,purge=access+6*DAY;return '<aside id="retention-notice" class="retention-notice"><p>'+L('이용 마감: ','Access expires: ')+format(access)+'</p><details><summary>'+L('보관·내보내기 안내','Storage and export information')+'</summary><p>'+(role==='teacher'?L('교사도 개설 24시간 뒤에는 기록을 열거나 XLSX를 받을 수 없습니다. 이용 마감 전에 내려받아 주세요.','24 hours after the class is created, teachers can no longer open records or download the XLSX either. Download it before access expires.'):L('개설 24시간 뒤에는 이 교실을 이용할 수 없어요.','You can’t use this classroom 24 hours after it was created.'))+'</p><p>'+L('삭제 대상 시각: ','Scheduled for deletion: ')+format(purge)+L(' · 개설 7일 이후 담당자가 대상 확인 후 삭제합니다. 승인·예약 지연 시 더 보관될 수 있습니다.',' · After 7 days, the person in charge checks and deletes it. It may be kept longer if approval or scheduling is delayed.')+'</p><p>'+L('자료·접속 정보·수업과 UID의 연결은 삭제 대상입니다. 인증 계정과 이미 내려받은 파일은 남습니다.','Material, connection info, and the link between the class and UIDs will be deleted. Sign-in accounts and files already downloaded remain.')+'</p></details></aside>';}
class RetentionAdapter extends Parent{
 bind(room,session){const v=parse(room);super.bind(room,session);this.classPath='classroomsV2/retentionV1/'+v.bucket+'/'+v.id;this.indexPath='classroomsV2RetentionIndex/'+v.bucket+'/'+v.id;this.base=this.classPath+'/sessions/'+session+'/';this.noticeKey='ethicity.classroomRetention.deadline.'+room+'.'+session;this.deadline=null;try{const saved=Number(root.sessionStorage?.getItem(this.noticeKey));if(Number.isSafeInteger(saved)&&saved>0)this.deadline=saved;}catch{}}
 async get(path){if(this.deadline&&Date.now()>=this.deadline)throw Error(L('이 교실의 24시간 이용 기간이 끝났습니다. 교사도 기록 열람·XLSX 내보내기를 할 수 없습니다. 7일 이후 확인 후 삭제 대상이며 바로 삭제된 것은 아닙니다.','This classroom’s 24-hour access period has ended. Teachers can no longer view records or export the XLSX either. It becomes eligible for deletion after 7 days and has not been deleted yet.'));const value=await super.get(path);if(path===this.base+'control'&&value?.expiresAt){this.deadline=value.expiresAt;try{root.sessionStorage?.setItem(this.noticeKey,String(this.deadline));}catch{}}return value;}
 logout(){try{root.sessionStorage?.removeItem(this.noticeKey);}catch{}super.logout();}
 async create(room,session,prepared){this.bind(room,session);if(!prepared?.token||!Number.isSafeInteger(prepared.expiresAt))throw Error(L('새 수업 준비 정보 오류','Invalid new class setup info'));const createdAt=prepared.expiresAt-DAY,meta={owner:this.uid,createdAt,accessUntil:prepared.expiresAt,purgeAfter:createdAt+7*DAY,policyVersion:1},index={createdAt,accessUntil:meta.accessUntil,purgeAfter:meta.purgeAfter,policyVersion:1};
 try{await this.db.ref().update({[this.classPath+'/meta']:meta,[this.indexPath]:index});}catch(e){const existing=await super.get(this.classPath+'/meta').catch(()=>null);if(!existing&&/permission.denied/i.test(String(e?.code||'')+' '+String(e?.message||''))){const r=Error(L('교실 개설이 서버에서 거부되었습니다(시각 조건). 다시 누르면 새 개설 정보로 다시 시도합니다. 기존 교실은 덮어쓰지 않았습니다.','The server refused to create the classroom (time condition). Press again to retry with new setup info. No existing classroom was overwritten.'));r.code='diversity/create-rejected';throw r;}if(!existing||JSON.stringify(existing,Object.keys(existing).sort())!==JSON.stringify(meta,Object.keys(meta).sort()))throw Error(L('교실 개설을 확인하지 못했습니다. 시각·연결을 확인해 주세요. 기존 교실은 덮어쓰지 않았습니다.','Could not confirm the classroom was created. Check the time and connection. No existing classroom was overwritten.'));}
 this.deadline=meta.accessUntil;const c={epoch:1,phase:'issue',open:true,accepting:true,expiresAt:meta.accessUntil,maxChoices:1,activeRound:'',roundNumber:0};const existing=await this.get(this.base+'control');if(existing){if(!root.DiversityLocalAdapter.same(existing,c))throw Error(L('이미 진행 중인 교실입니다. 이전 수업 이어하기를 이용하세요.','This classroom is already in progress. Use Continue a previous class.'));}else await this.confirmed(this.base+'control',c);await this.immutable(this.base+'invites/'+prepared.token,{enabled:true,expiresAt:meta.accessUntil});return prepared.token;
 }
 // Review -> lock -> start-selection, split from the base class's single-step freeze():
 // candidates are written as soon as they're locked (immutable path), and starting selection
 // is a separate, later control write. A teacher who only locked never opens voting by accident.
 async lockCandidates(originals,drawCount=12){const {id,publicScene,unreviewedCount,plainText}=root.DiversityLocalAdapter;const c=await this.control();if(c.phase!=='review')throw Error(L('후보 검토 단계에서 고정하세요.','Lock the candidates during the candidate-review stage.'));
  const key='lock:'+c.epoch;let q=this.pending.get(key);
  if(!q){
   const records=await this.get(this.base+'proposals')||{};
   const unreviewed=unreviewedCount(records);if(unreviewed>0)throw Error(L('미검토 제안 '+unreviewed+'건을 먼저 확인해 주세요.','Review the '+unreviewed+' unreviewed proposal(s) first.'));
   const candidates=Object.fromEntries(originals.map(a=>['original_'+a.id,{text:plainText(a.text),reason:'원본 문제 제시 그림 · 후보로 유지',assetId:a.id}]));
   // Dedupe approved proposals by image before turning them into candidates: several students proposing the
   // same picture must not multiply the vote-time candidate list. Each student's own proposal record is untouched.
   const byAsset=new Map();
   for(const record of Object.values(records)){const v=record.current,rv=record.review;if(v?.imageId&&rv?.status==='approved'&&rv.version===v.version&&!byAsset.has(v.imageId))byAsset.set(v.imageId,v);}
   for(const v of byAsset.values())candidates['proposal_'+id()]=publicScene(v.imageId);
   // Deterministic round id (roundNumber+epoch, not random): a duplicate lock at the same epoch targets the same immutable path instead of creating an orphan round.
   const round='r_'+(c.roundNumber+1)+'_'+c.epoch;
   const def={sequence:c.roundNumber+1,candidateVersion:round,createdEpoch:c.epoch,maxChoices:1,drawCount,candidates};
   q={round,def,old:await this.get(this.base+'published/proposals')||{}};this.pending.set(key,q);
  }
  // Rebuild staging from latest reviewed submissions; held/revised/stale versions cannot leak into the next snapshot.
  const staging=this.base+'published/proposals',rebuild=()=>{const u=Object.fromEntries(Object.keys(q.old).map(k=>[k,null]));return Object.assign(u,q.def.candidates);};
  try{await this.db.ref(staging).update(rebuild());}
  catch(e){if(!denied(e))throw e;
   // One rejected candidate fails the whole multi-path update. Probe each candidate alone to name the rejected pictures.
   const rejected={original:[],proposal:[]};
   for(const [k,v]of Object.entries(q.def.candidates)){try{await this.db.ref(staging+'/'+k).set(v);}catch(err){if(!denied(err))throw err;(k.startsWith('original_')?rejected.original:rejected.proposal).push(v.assetId);}}
   if(rejected.original.length)throw candidateRejectedError(rejected.original.concat(rejected.proposal));
   if(!rejected.proposal.length)throw e;
   // Only student-proposed pictures were rejected: drop them from this round so the class can continue, and report them.
   for(const [k,v]of Object.entries(q.def.candidates))if(k.startsWith('proposal_')&&rejected.proposal.includes(v.assetId))delete q.def.candidates[k];
   q.rejected=[...new Set(rejected.proposal)];
   await this.db.ref(staging).update(rebuild());
  }
  await this.immutable(this.base+`rounds/${q.round}/definition`,q.def);
  await this.immutable(this.base+'roundIndex/'+q.round,q.def.sequence);
  this.pending.delete(key);this.lastRejected=q.rejected||[];return q.round;
 }
 async startSelection(round){const c=await this.control();if(c.phase!=='review')throw Error(L('후보 검토 단계에서 시작하세요.','Start this during the candidate-review stage.'));
  const def=await this.get(this.base+'rounds/'+round+'/definition');
  if(!def||def.createdEpoch!==c.epoch||def.sequence!==c.roundNumber+1)throw Error(L('후보가 고정된 뒤 수업 상태가 바뀌었습니다. 후보를 다시 고정하세요.','The class state changed after the candidates were locked. Lock the candidates again.'));
  // Use the captured epoch: an intervening teacher action causes a conflict, never a silent rebase.
  await this.confirmed(this.base+'control',{...c,epoch:c.epoch+1,phase:'vote',open:true,activeRound:round,roundNumber:c.roundNumber+1});return round;
 }
}
root.RetentionClassroom={roomId,parse,notice,createWait,prepareCreate};root.DiversityLocalAdapter={...root.DiversityLocalAdapter,LocalAdapter:RetentionAdapter};
})(globalThis);
