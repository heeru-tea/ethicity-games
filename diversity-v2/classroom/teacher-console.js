(function(root){'use strict';const d=root.document;if(!d||d.body.dataset.role!=='teacher'||!root.TeacherConsoleModel||!root.ClassroomLobby)return;
// Teacher console: class progress table, next-action flow, student drawer, answers, review inbox and the classroom board window.
// It sits on top of the existing teacher engine (ui-retention.js). It reads the data that engine already loaded
// (captured from ClassroomLobby.render) and reuses the engine's own buttons, so permissions, saves and confirmations are unchanged.
const M=root.TeacherConsoleModel,I18=root.DiversityI18n||{lang:'ko',L:ko=>ko,tr:a=>Array.isArray(a)?a[0]:a,onLanguageChange(){}};
const L=(ko,en)=>I18.lang==='en'?en:ko,P=o=>o?L(o.ko,o.en):'',$=id=>d.getElementById(id);
function h(tag,props,...kids){const e=d.createElement(tag);if(props)for(const[k,v]of Object.entries(props)){if(v==null||v===false)continue;if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k==='value'||k==='checked'||k==='disabled')e[k]=v;else if(k.startsWith('on'))e[k]=v;else if(k==='data')Object.assign(e.dataset,v);else e.setAttribute(k,v===true?'':v);}for(const c of kids.flat())if(c!=null&&c!==false)e.append(c.nodeType?c:d.createTextNode(String(c)));return e;}
function add(parent,...kids){for(const c of kids.flat())if(c!=null&&c!==false)parent.append(c.nodeType?c:d.createTextNode(String(c)));return parent;}
const assets=()=>[...(root.DiversityModel?.MATERIAL?.cards||[]),...(root.DiversitySupplemental||[])];
const asset=id=>assets().find(a=>a.id===id);const tr=v=>Array.isArray(v)?v[I18.lang==='en'?1:0]:v;
const picLabel=id=>{const n=/^OBS0(\d)$/.exec(id);return n?L('처음 그림 '+n[1],'First picture '+n[1]):tr(asset(id)?.text)||id||'';};
const uid22=()=>{const a=new Uint8Array(16);(root.crypto||{getRandomValues:x=>{for(let i=0;i<x.length;i++)x[i]=Math.random()*256;}}).getRandomValues(a);return Array.from(a,x=>x.toString(36).padStart(2,'0')).join('').slice(0,24);};
// ---------- state ----------
const ui={tab:'class',filter:'all',query:'',selected:'',drawer:false,open:new Map(),guide:'observe',zoom:'',shared:null,picked:new Map(),notes:new Map(),viewStep:null,reviewFilter:'pending',scroll:0,lastStage:'',lastRoundKey:''};
const net={id:'',sid:'',gen:0,seq:0,win:null,lastAck:0,boardVisibleAt:0,musicStage:'',lastHello:0,blocked:false,full:false,last:'',timer:null,ch:null};
let snap=null,extra={},adapterRef=null,active=false,buildDone=false,lastSig='',syncedTick=false,movedSet=new Set(),flowOwned=new Set(),busyUntil=0,storeKey='';
const store=(()=>{try{return root.sessionStorage;}catch{return null;}})();
function loadUi(a){storeKey='ethicity.classroomRetention.console.'+a.room+'.'+a.session;try{const v=JSON.parse(store?.getItem(storeKey)||'null');if(v){ui.tab=['class','answers','review','experiment'].includes(v.tab)?v.tab:'class';ui.filter=['all','missing','pending','attention'].includes(v.filter)?v.filter:'all';ui.query=String(v.query||'').slice(0,2);ui.selected=String(v.selected||'');ui.reviewFilter=['pending','approved','held','all'].includes(v.reviewFilter)?v.reviewFilter:'pending';ui.scroll=Number(v.scroll)||0;ui.open=new Map(Array.isArray(v.open)?v.open:[]);ui.guide=v.guide==='propose'?'propose':'observe';}}catch{}}
function saveUi(){if(!storeKey)return;try{store?.setItem(storeKey,JSON.stringify({tab:ui.tab,filter:ui.filter,query:ui.query,selected:ui.selected,reviewFilter:ui.reviewFilter,scroll:ui.scroll,open:[...ui.open],guide:ui.guide}));}catch{}}
// ---------- skeleton ----------
const el={};
// Database link, reported by the engine's .info/connected listener. It must not depend on data renders: they stop when the link drops.
// stale = the progress on screen was received before the last disconnect.
const link={online:null,stale:false,at:0,gen:0};
function build(){if(buildDone)return;buildDone=true;
 const rootEl=h('div',{id:'teacher-console',class:'tc','data-console':'1'});el.root=rootEl;el.langHome=$('lang')?{parent:$('lang').parentNode,next:$('lang').nextSibling}:null;
 el.top=h('header',{class:'tc-top'});el.steps=h('nav',{class:'tc-steps','aria-label':'steps'});el.summary=h('section',{class:'tc-summary','aria-live':'polite'});
 el.shared=h('div',{class:'tc-sharebar',hidden:true,role:'status'});el.link=h('div',{class:'tc-linkbar',hidden:true,role:'status'});
 el.tabs=h('div',{class:'tc-tabs',role:'tablist'});el.panel=h('div',{class:'tc-panel',role:'tabpanel'});el.main=h('article',{class:'tc-main'},el.tabs,el.panel);
 el.flow=h('div',{class:'tc-flow'});el.boardCard=h('div',{class:'tc-boardcard'});el.side=h('aside',{class:'tc-side'},el.flow,el.boardCard);
 el.layout=h('div',{class:'tc-layout'},el.main,el.side);el.drawer=h('aside',{class:'tc-drawer',role:'dialog','aria-modal':'false',hidden:true});
 el.statusSlot=h('div',{class:'tc-status'});el.park=h('div',{class:'tc-park',hidden:true});el.manage=h('dialog',{class:'tc-dialog tc-manage','aria-labelledby':'tc-manage-title'});el.share=h('dialog',{class:'tc-dialog tc-sharedlg'});el.zoom=h('dialog',{class:'tc-dialog tc-zoomdlg'});
 rootEl.append(el.park,el.top,el.link,el.steps,el.summary,el.shared,el.layout,el.statusSlot,el.drawer,el.manage,el.share,el.zoom);
 const anchor=$('teacher-dashboard')||$('entry');anchor.before(rootEl);
 for(const dl of [el.manage,el.share,el.zoom])dl.addEventListener('click',e=>{if(e.target===dl)dl.close();});
 el.manage.addEventListener('close',()=>{el.manageOpener?.focus?.();});
 d.addEventListener('keydown',e=>{if(e.key==='Escape'&&ui.drawer&&!d.querySelector('dialog[open]')){closeDrawer();}});
 root.addEventListener('pointerdown',e=>{if(e.target.closest?.('#teacher-console'))busyUntil=Date.now()+700;},true);
}
// ---------- database link ----------
const isOnline=()=>link.online??snap?.online===true;
function paintLink(){if(!snap)return;const on=isOnline(),pill=$('tc-conn-state');
 if(pill){const cn=conn();pill.className='tc-pill '+cn.cls;pill.textContent='● '+cn.text;}
 const at=link.at?new Date(link.at).toLocaleTimeString(I18.lang==='en'?'en-US':'ko-KR'):'';
 const text=!on?L('⚠ 연결이 끊겼어요. 아래 현황은 '+(at?at+'에':'이전에')+' 받은 정보라 지금과 다를 수 있어요.','⚠ Connection lost. The progress below was last received '+(at?'at '+at:'earlier')+' and may be out of date.'):link.stale?L('다시 연결됐어요. 최신 현황을 받는 중입니다…','Reconnected. Getting the latest progress…'):'';
 if(el.link.textContent!==text)el.link.textContent=text;el.link.hidden=!text;}
const origConnection=root.ClassroomLobby.connection;
root.ClassroomLobby.connection=function(doc,online){const on=online===true;if(on!==link.online){link.online=on;link.gen++;if(!on)link.stale=true;if(active)renderNow();}return origConnection?.apply(this,arguments);};
// ---------- capturing the engine's data ----------
const origRender=root.ClassroomLobby.render;
root.ClassroomLobby.render=function(doc,a,c,requests,members,presence,online,action,subs){try{capture({a,c,requests:requests||{},members:members||{},presence:presence||{},online,action,subs:subs||{}});}catch(e){console.error(e);}return origRender.apply(this,arguments);};
const origDash=root.TeacherDashboard||{};const origSync=origDash.sync,origBefore=origDash.beforeRender,origEntry=origDash.entry;
origDash.beforeRender=function(){detach();syncedTick=false;Promise.resolve().then(()=>{if(syncedTick||!active)return;place();const ex=$('teacher-progress-content');if(ex&&ex.textContent.trim()&&!extra.deleted&&el.panel){/* access period over: the engine wrote its own notice here */const box=h('div',{class:'tc-expired'});box.innerHTML=ex.innerHTML;el.panel.replaceChildren(box);lastSig='';}});return origBefore?.apply(this,arguments);};
origDash.sync=function(c,rec){const r=origSync?.apply(this,arguments);syncedTick=true;try{place();renderAll(true);}catch(e){console.error(e);}return r;};
origDash.entry=function(){if(adapterRef)root.EthicityMusic?.stop();leave();return origEntry?.apply(this,arguments);};
let capturing=0;
async function capture(raw){const a=raw.a;if(!a?.base)return;if(a!==adapterRef){leave(true);adapterRef=a;net.sid=uid22();net.gen=Math.max((net.gen||0)+1,Date.now());net.seq=0;ui.shared=null;ui.zoom='';ui.viewStep=null;ui.drawer=false;ui.picked.clear();ui.notes.clear();ui.lastRoundKey='';loadUi(a);build();}
 musicStage(raw.c);
 const next={...raw,rows:null};const my=++capturing,linkGen=link.gen;const c=raw.c;const nx={};
 try{if(c.phase==='ended'&&c.epoch===undefined){nx.deleted=true;}else{
  if(c.activeRound){const rp=a.base+'rounds/'+c.activeRound+'/';const [def,pool,exps]=await Promise.all([a.get(rp+'definition'),a.get(rp+'pool'),a.get(rp+'experiments')]);if(my!==capturing||a!==adapterRef)return;nx.def=def;nx.hasPool=!!pool;nx.exps=exps||null;nx.pool=pool||null;}
  if(c.phase==='review'){const idx=await a.get(a.base+'roundIndex')||{};nx.pendingRoundId=Object.entries(idx).find(([,seq])=>seq===c.roundNumber+1)?.[0]||'';}}
 }catch(e){return;}
 if(my!==capturing||a!==adapterRef)return;extra=nx;snap=next;if(raw.online===true&&link.online!==false&&linkGen===link.gen){link.stale=false;link.at=Date.now();}derive();if(!active){active=true;d.body.classList.add('console-on');}renderAll(false);}
function derive(){const s=snap,c=s.c;s.state={c,requests:s.requests,members:s.members,presence:s.presence,online:s.online,observations:s.subs.observations||{},proposals:s.subs.proposals||{},votes:s.subs.votes||{},reflections:s.subs.reflections||{}};
 s.rows=M.rows(s.state);s.sum=M.summary(s.state);s.unreviewed=s.rows.filter(r=>r.proposal?.state==='pending').length;
 s.hasResult=!!extra.exps&&Object.keys(extra.exps).length>0;s.ctx={guide:ui.guide,unreviewed:s.unreviewed,proposed:s.sum.proposed,pendingRoundId:extra.pendingRoundId||'',hasResult:s.hasResult,hasPool:!!extra.hasPool,approved:s.sum.approved,waiting:s.sum.waiting,submitted:s.sum.submitted??s.sum.voted,candidateCount:6+s.sum.uniqueApprovedImages.length,extraImages:s.sum.uniqueApprovedImages.length,open:c.open};
 if(c.phase==='review'&&c.activeRound&&!extra.hasPool)s.ctx.submitted=s.sum.voted;
 s.step=M.stepOf(c,{guide:ui.guide});s.stageKey=[c.phase,c.activeRound||'',s.step].join('|');
 const key=[c.phase,c.activeRound||''].join('|');if(key!==ui.lastRoundKey){if(ui.lastRoundKey&&c.phase!=='proposal')ui.guide=ui.guide;if(c.phase==='proposal'&&!ui.lastRoundKey.startsWith('proposal'))ui.guide='observe';
  if(ui.lastRoundKey){ui.shared=null;ui.zoom='';if(ui.viewStep!==null)ui.viewStep=null;autoOpen(c);}else autoOpen(c,true);ui.lastRoundKey=key;s.ctx.guide=ui.guide;s.step=M.stepOf(c,{guide:ui.guide});}
 s.flow=M.flow(c,s.ctx);}
// Open the new activity and fold finished ones when the real stage changes; manual choices persist inside a stage.
function autoOpen(c,first){const cur=sectionOfPhase(c);for(const k of SECTIONS.map(x=>x.key)){if(k===cur)ui.open.set(k,true);else if(SECTIONS.findIndex(x=>x.key===k)<SECTIONS.findIndex(x=>x.key===cur))ui.open.set(k,false);else if(first&&!ui.open.has(k))ui.open.set(k,false);}saveUi();}
const SECTIONS=[{key:'join',ko:'수업 참여',en:'Joining'},{key:'observe',ko:'그림 관찰',en:'Observing'},{key:'propose',ko:'그림 제안',en:'Proposing'},{key:'vote',ko:'그림 선택',en:'Choosing'},{key:'result',ko:'실험 결과',en:'Experiment result'},{key:'reflect',ko:'성찰 활동',en:'Reflection'}];
function sectionOfPhase(c){return {issue:'join',proposal:ui.guide==='propose'?'propose':'observe',review:c.activeRound?'vote':'propose',vote:'vote',pool:'result',draw:'result',reflection:'reflect',ended:'reflect'}[c.phase]||'join';}
// ---------- moving the engine's real buttons ----------
const MOVE_IDS=['proposal-phase','review-phase','toggle','lock-candidates','start-selection','compile','run','new-round','reflect-phase','rollback','export','end','delete-records','recover-review','lock-status'];
function detach(){for(const n of movedSet)n.remove?.();movedSet.clear();flowOwned.clear();}
// join-share, logout and leave-options are created once at connect (not rebuilt every refresh), so they are never detached.
const PERSIST=new Set(['join-share','logout','leave-options']);
const track=n=>{if(n&&!PERSIST.has(n.id))movedSet.add(n);return n;};
function ensure(parent,nodes){nodes=nodes.filter(Boolean);const cur=Array.from(parent.childNodes);if(cur.length===nodes.length&&cur.every((n,i)=>n===nodes[i]))return;parent.replaceChildren(...nodes);}
function byId(id){return $(id);}
function labelOf(id){return $(id)?.closest('label');}
function setLabel(id,ko,en){const lab=labelOf(id),inp=$(id);if(!lab||!inp)return null;const t=' '+L(ko,en);const sp=lab.querySelector('span[data-tc]');if(sp){if(sp.textContent!==t)sp.textContent=t;return lab;}lab.replaceChildren(inp,h('span',{data:{tc:'1'},text:t}));return lab;}
function relabelButtons(){const s=snap,c=s.c;for(const id of MOVE_IDS){const b=$(id);if(!b||id==='lock-status')continue;const lbl=M.relabel(id,c,s.ctx);if(lbl){const t=L(lbl.ko,lbl.en);if(b.textContent!==t)b.textContent=t;if(b.getAttribute('aria-label')!==t)b.setAttribute('aria-label',t);}}
 setLabel('export-confirm','내려받을 파일은 이 기기에 남습니다. 확인했습니다.','The file stays on this device. Confirmed.');setLabel('end-confirm','종료 후에는 다시 열 수 없습니다. 확인했습니다.','The class cannot be reopened after ending. Confirmed.');setLabel('delete-confirm','필요한 XLSX를 확인했고 이 수업의 서버 학습 기록 삭제에 동의합니다.','I checked the XLSX I need and agree to delete this class’s learning records from the server.');
 const dc=labelOf('drawCount');if(dc&&!dc.querySelector('span[data-tc]')){const inp=$('drawCount');dc.replaceChildren(h('span',{data:{tc:'1'},text:L('전후 각각 추출할 횟수 ','Draws before and after ')}),inp);}else if(dc){const sp=dc.querySelector('span[data-tc]'),t=L('전후 각각 추출할 횟수 ','Draws before and after ');if(sp.textContent!==t)sp.textContent=t;}}
function place(){if(!active||!snap?.c||!snap.flow)return;relabelButtons();fillFlow();fillManage();fillExperiment();}
// ---------- rendering ----------
function renderAll(full){if(!active||!snap?.rows)return;const s=snap;
 const sig=JSON.stringify([I18.lang,s.c,s.rows.map(r=>[r.uid,r.number,r.status,r.connection,r.observed,r.proposal&&[r.proposal.version,r.proposal.state,r.proposal.imageId],r.voted,r.reflected,r.observationText.length,r.reflectionText.length,r.proposal?.note]),extra.hasPool,extra.pendingRoundId,s.hasResult,ui.tab,ui.filter,ui.query,ui.guide,ui.zoom,!!ui.shared,ui.drawer,ui.selected,ui.viewStep,ui.reviewFilter,[...ui.picked.keys()].join(),[...ui.open].join()]);
 const typing=d.activeElement&&el.root.contains(d.activeElement)&&d.activeElement.matches('textarea,input[type=search],input[type=text]');
 if(sig!==lastSig&&!typing){lastSig=sig;paintTop();paintSteps();paintSummary();paintSharebar();paintTabs();paintPanel();paintBoardCard();paintDrawer();}
 
 paintLink();paintFlow();place();sendBoard();}
const conn=()=>isOnline()?{cls:'ok',text:L('연결됨','Connected')}:{cls:'bad',text:L('연결 끊김','Disconnected')};
function boardStatus(){if(net.blocked)return 'blocked';if(!net.win&&!net.everOpened)return 'none';if(net.win&&net.win.closed)return 'closed';return Date.now()-net.lastAck<6000?'connected':'waiting';}
// Music follows the class: it starts when a class is attached and stops once when it ends. The teacher's on/off choice is the controller's.
function musicStage(c){const stage=c.phase==='ended'?'ended':'open';if(stage===net.musicStage)return;net.musicStage=stage;root.EthicityMusic?.[stage==='ended'?'stop':'start']();}
function syncBoardMusic(){root.EthicityMusic?.boardShowing(active&&!net.win?.closed&&net.boardVisibleAt>0&&Date.now()-net.boardVisibleAt<6000);}
function paintTop(){const s=snap,c=s.c,cn=conn(),bs=boardStatus(),focused=el.top.contains(d.activeElement)?d.activeElement:null;el.top.replaceChildren(
  h('div',{class:'tc-brand'},h('i',{class:'tc-bot','aria-hidden':'true'}),h('span',{text:L('윤리시티','Ethicity')})),h('b',{class:'tc-town',text:L('다양성 타운','Diversity Town')}),h('span',{class:'tc-class',text:L('AI 그림을 고쳐줘','Fix the AI Picture')}),h('span',{class:'grow'}),
  h('span',{class:'tc-pill '+cn.cls,id:'tc-conn-state',text:'● '+cn.text}),
  h('span',{class:'tc-pill '+(bs==='connected'?'ok':'dim'),id:'tc-board-state',text:bs==='connected'?L('칠판 연결됨','Board connected'):bs==='waiting'?L('칠판 연결 대기','Board waiting'):bs==='closed'?L('칠판 창 닫힘','Board closed'):bs==='blocked'?L('팝업 차단됨','Popup blocked'):L('칠판 안 열림','Board not open')}),
  h('button',{type:'button',class:'tc-btn dark',id:'tc-open-board',onclick:openBoard},bs==='closed'?L('칠판 다시 열기','Reopen board'):bs==='none'||bs==='blocked'?L('칠판 열기','Open board'):L('칠판 창 보기','Show board window')),
  $('lang')||null,
  h('button',{type:'button',class:'tc-btn',id:'tc-manage-open',onclick:e=>{el.manageOpener=e.currentTarget;fillManage();el.manage.showModal();}},L('수업 관리','Class settings')));
 if($('lang')){$('lang').classList.add('tc-btn');}root.EthicityMusic?.dock(el.top,$('tc-open-board'));if(focused?.isConnected)focused.focus({preventScroll:true});}
function paintSteps(){const s=snap,cur=ui.viewStep??s.step;el.steps.setAttribute('aria-label',L('수업 단계','Lesson steps'));el.steps.replaceChildren(...M.STEPS.map((st,i)=>{const state=i<s.step?'done':i===s.step?'now':'todo';const b=h('button',{type:'button',class:'tc-step '+state+(ui.viewStep===i?' viewing':''),'aria-current':i===s.step?'step':null,title:L('눌러서 이 단계의 학생 기록을 봅니다. 실제 수업 단계는 바뀌지 않습니다.','View student records for this step. The real lesson stage does not change.'),onclick:()=>{ui.viewStep=ui.viewStep===i?null:i;const key=['join','observe','propose','vote','result','reflect','reflect'][i];ui.tab='answers';ui.open.set(key,true);saveUi();renderNow();}},h('span',{class:'tc-stepmark','aria-hidden':'true',text:state==='done'?'✓':state==='now'?'●':'○'}),h('span',{text:L(st[0],st[1])}),h('small',{class:'sr',text:' '+(state==='done'?L('완료','done'):state==='now'?L('현재','current'):L('예정','upcoming'))}));return b;}));
 if(ui.viewStep!==null)el.steps.append(h('span',{class:'tc-viewing',text:L('기록 조회 중 · 현재 단계는 '+(M.STEPS[s.step][0]),'Viewing records · current step is '+M.STEPS[s.step][1])}));}
function desc(){const s=snap,c=s.c,p=c.phase;return {issue:L('학생이 입장하고 있습니다. 참여를 승인해 주세요.','Students are joining. Approve their join requests.'),proposal:ui.guide==='propose'?L('학생들이 새로운 그림과 그 이유를 제안하고 있습니다.','Students are proposing new pictures and their reasons.'):L('학생들이 여섯 그림의 공통점과 차이점을 관찰하고 있습니다.','Students are observing the six pictures.'),review:c.activeRound&&!extra.hasPool?L('학생 선택이 마감되었습니다. 집계를 준비하세요.','Choices are closed. Get ready to tally them.'):extra.pendingRoundId?L('후보가 확정되었습니다. 아직 학생은 선택할 수 없습니다.','Candidates are locked. Students cannot choose yet.'):L('학생 제안을 검토하고 후보를 확정하세요.','Review the proposals and lock the candidates.'),vote:L('학생들이 후보 그림 중 하나를 선택하고 있습니다.','Students are choosing one of the candidate pictures.'),pool:L('자료가 확정되었습니다. 아직 결과는 공개되지 않았습니다.','The material is confirmed. The result is not shown yet.'),draw:s.hasResult?L('결과가 공개되었습니다. 전후 결과를 함께 비교해 보세요.','The result is shown. Compare before and after together.'):L('자료가 확정되었습니다. 아직 결과는 공개되지 않았습니다.','The material is confirmed. The result is not shown yet.'),reflection:L('학생들이 두 질문에 답하고 있습니다.','Students are answering the two questions.'),ended:L('수업이 종료되었습니다.','The class has ended.')}[p];}
function paintSummary(){const s=snap,c=s.c,sum=s.sum,f=s.flow;const act=c.phase==='issue'?null:(c.phase==='proposal'&&ui.guide==='observe')?'observation':sum.active,n=act==='observation'?sum.observed:sum.submitted,t=sum.approved;const actName={observation:'관찰',proposal:'제안',vote:'선택',reflection:'성찰'}[act];
 const statusText=!c.open&&['issue','proposal','vote','reflection'].includes(c.phase)?L('제출 일시 중지','Submissions paused'):act?L('● 제출 진행 중','● Submitting'):c.phase==='ended'?L('종료','Ended'):L('교사 진행 중','Teacher-led');
 const head=h('div',{class:'tc-sumhead'},h('p',{class:'tc-stepno',text:String(s.step+1).padStart(2,'0')+'  '+L(M.STEPS[s.step][0],M.STEPS[s.step][1])}),h('h1',{text:P(f.title)}),h('small',{class:'tc-state'+(!c.open?' paused':''),text:statusText}),h('p',{text:desc()}));
 const counts=[];const chip=(k,v,ko,en)=>counts.push(h('span',{class:'tc-count'},h('b',{text:String(v)}),' '+L(ko,en)));
 if(act)counts.push(h('span',{class:'tc-count big'},h('b',{text:String(n)+' / '+t}),' '+L('명 '+actName+' 제출',' '+({observation:'observations',proposal:'proposals',vote:'choices',reflection:'reflections'})[act]+' submitted')));else counts.push(h('span',{class:'tc-count big'},h('b',{text:String(t)}),' '+L('명 승인','approved')));
 if(act)chip('missing',t-n,'미제출 명','not submitted');if(sum.pending||s.step>=1)chip('pending',sum.pending,'검토 대기 건','waiting for review');if(sum.waiting)chip('wait',sum.waiting,'승인 대기 명','waiting to join');
 const progress=act?h('progress',{max:Math.max(1,t),value:Math.min(n,t||1),'aria-label':L('제출 진행률','Submission progress')}):null;
 el.summary.replaceChildren(head,h('div',{class:'tc-sumcount'},...counts,progress));}
function paintSharebar(){const sh=ui.shared;el.shared.hidden=!sh;if(!sh)return;el.shared.replaceChildren(h('b',{text:L('현재 칠판에 공유 중','Now shared on the board')}),h('span',{class:'tc-sharetext',text:' “'+M.clip(sh.text,80)+'”'}),h('button',{type:'button',class:'tc-btn',onclick:()=>{ui.shared=null;renderNow();}},L('공유 종료','Stop sharing')));}
const TABS=[['class',L('학급 현황','Class progress')],['answers',L('학생 답변','Student answers')],['review',L('제안 검토함','Proposal review')],['experiment',L('실험 기록','Experiment record')]];
function paintTabs(){const s=snap;el.tabs.replaceChildren(...TABS.map(([k])=>{const label={class:L('학급 현황','Class progress'),answers:L('학생 답변','Student answers'),review:L('제안 검토함','Proposal review'),experiment:L('실험 기록','Experiment record')}[k];return h('button',{type:'button',role:'tab',class:'tc-tab'+(ui.tab===k?' sel':''),'aria-selected':ui.tab===k,id:'tc-tab-'+k,onclick:()=>{ui.tab=k;ui.viewStep=null;saveUi();renderNow();}},label,k==='review'&&s.unreviewed?h('span',{class:'tc-badge',text:String(s.unreviewed)}):null);}));}
function renderNow(){lastSig='';renderAll(false);}
function paintPanel(){const keepScroll=el.panel.querySelector('.tc-scroll')?.scrollTop;el.panel.replaceChildren();extraNodes=[];
 if(extra.deleted){add(el.panel,h('p',{class:'tc-empty',text:L('학습 기록 삭제 완료. 종료 표식과 방 소유권 연결은 남습니다. 같은 수업 ID는 재사용할 수 없습니다. 내려받은 XLSX는 별도로 남습니다.','Learning records deleted. The ended marker and room ownership link remain. The same class ID cannot be reused. Downloaded XLSX files remain.')}));return;}
 ({class:panelClass,answers:panelAnswers,review:panelReview,experiment:panelExperiment})[ui.tab]();
 const sc=el.panel.querySelector('.tc-scroll');if(sc){sc.scrollTop=keepScroll??ui.scroll;sc.onscroll=()=>{ui.scroll=sc.scrollTop;};}}
let extraNodes=[];
// ----- class table -----
const reached=(r,k)=>{const c=snap.c.phase;const order=['issue','proposal','review','vote','pool','draw','reflection','ended'];const i=order.indexOf(c);return {obs:true,prop:i>=1,vote:i>=3||!!snap.c.activeRound,refl:i>=6}[k];};
const tick=()=>h('span',{class:'tc-tick','aria-label':L('제출 완료','Submitted'),title:L('제출 완료','Submitted'),text:'✓'}),dash=()=>h('span',{class:'tc-dim',text:'—','aria-label':L('아직 시작 전','Not started yet')}),miss=()=>h('span',{class:'tc-miss',text:L('미제출','Not yet')});
function reviewPill(r){const st=r.proposal?.state;if(!st)return dash();const m={pending:['warn',L('검토 대기','Waiting')],approved:['ok',L('승인','Approved')],hold:['red',L('보류','Held')],revise:['red',L('수정 요청','Revise')]}[st];return h('span',{class:'tc-pill '+m[0],text:m[1]});}
function thumb(id,onclick){const m=asset(id);if(!m)return h('span',{class:'tc-dim',text:L('그림 없음','No picture')});return h('button',{type:'button',class:'tc-thumb',title:L('그림 크게 보기','View picture larger'),'aria-label':L('그림 크게 보기: ','View larger: ')+picLabel(id),onclick:e=>{e.stopPropagation();zoomPic(id);}},h('img',{src:m.image,alt:'',loading:'lazy'}),h('span',{text:id}));}
function connCell(r){if(!r.approved)return dash();const m={online:['ok',L('연결','Online')],offline:['warn',L('확인 필요','Check')],unknown:['dim',L('확인 중','Checking')]}[r.connection];return h('span',{class:'tc-conn '+m[0],title:m[1]},h('i',{'aria-hidden':'true'}),m[1]);}
function panelClass(){const s=snap,rows=s.rows,sum=s.sum,act0=curActivity(),done0=act0?({observation:sum.observed,proposal:sum.proposed,vote:sum.voted,reflection:sum.reflected})[act0]:0,counts={all:rows.length,missing:act0?sum.approved-done0:0,pending:sum.pendingAll,attention:sum.attention};
 const tools=h('div',{class:'tc-tools'},...[['all',L('전체','All')],['missing',L('미제출','Not submitted')],['pending',L('검토 대기','Waiting for review')],['attention',L('접속 확인 필요','Check connection')]].map(([k,l])=>h('button',{type:'button',class:'tc-chip'+(ui.filter===k?' sel':''),'aria-pressed':ui.filter===k,onclick:()=>{ui.filter=k;saveUi();renderNow();}},l+' '+counts[k])),h('span',{class:'grow'}),
  waitingRows().length?h('button',{type:'button',class:'tc-btn primary',id:'tc-approve-all',disabled:s.c.phase==='ended',onclick:()=>approveWaiting(waitingRows())},L('대기 '+waitingRows().length+'명 전체 승인','Approve all '+waitingRows().length+' waiting')):null,
  h('label',{class:'tc-search'},h('span',{class:'sr',text:L('번호 검색','Search by number')}),h('input',{type:'search',inputmode:'numeric',maxlength:2,placeholder:L('번호 검색','Number'),value:ui.query,id:'tc-query',oninput:e=>{ui.query=e.target.value.replace(/\D/g,'').slice(0,2);e.target.value=ui.query;saveUi();rebuildRows();}})));
 const active=({issue:'obs',proposal:ui.guide==='propose'?'prop':'obs',review:'rev',vote:'vote',pool:'vote',draw:'vote',reflection:'refl',ended:'refl'})[s.c.phase];
 const heads=[['num',L('번호','No.')],['conn',L('접속','Link')],['appr',L('승인','Join')],['obs',L('관찰','Observe')],['prop',L('제안','Propose')],['rev',L('검토','Review')],['vote',L('선택','Choice')],['refl',L('성찰','Reflect')],['',''] ];
 const table=h('table',{class:'tc-table'},h('caption',{class:'sr',text:L('학생별 진행표','Progress by student')}),h('thead',null,h('tr',null,...heads.map(([k,l])=>h('th',{scope:'col',class:k===active?'active':'',text:l})))),h('tbody',{id:'tc-rows'}));
 add(el.panel,tools,h('div',{class:'tc-scroll'},table),h('p',{class:'tc-foot',text:L('연결은 접속 여부일 뿐 집중이나 학습 참여도를 뜻하지 않습니다. 접속 정보가 오래되면 ‘확인 필요’로 표시합니다.','Connection only shows whether a device is online, not focus or engagement. Stale connection info shows as “Check”.')}));rebuildRows();}
// While one Firebase phase hosts both observe and propose, the board prompt decides which submission counts as “the” activity.
const curActivity=()=>{const s=snap;if(s.c.phase==='issue')return null;if(s.c.phase==='proposal'&&ui.guide==='observe')return 'observation';return s.sum.active;};
const waitingRows=()=>snap.rows.filter(r=>r.status==='waiting');
function approveWaiting(list){const s=snap,a=s.a,targets=list.map(r=>({uid:r.uid,number:s.state.requests[r.uid]?.number}));if(!targets.length)return;return runAction(async()=>{const res=await a.approvePending(targets);return L('참여 승인 '+res.approved+'명 완료','Approved '+res.approved+' join request(s)')+(res.skipped?L(' · 상태가 바뀐 '+res.skipped+'명은 제외했어요.',' · excluded '+res.skipped+' whose status changed.'):'.');});}
function rebuildRows(){const body=$('tc-rows');if(!body)return;const s=snap;const list=M.filterRows(s.rows,ui.filter,ui.query,curActivity());const focus=d.activeElement?.closest?.('tr')?.dataset.uid;
 body.replaceChildren(...(list.length?list.map(r=>{const tr=h('tr',{tabindex:0,data:{uid:r.uid},class:r.uid===ui.selected&&ui.drawer?'sel':'',onclick:()=>openDrawer(r.uid),onkeydown:e=>{if((e.key==='Enter'||e.key===' ')&&e.target===tr){e.preventDefault();openDrawer(r.uid);}}},
   h('th',{scope:'row',text:r.number}),h('td',null,connCell(r)),h('td',null,r.status==='approved'?h('span',{class:'tc-tick',text:'✓ '+L('승인','OK')}):h('span',{class:'tc-pill warn',text:r.status==='waiting'?L('대기','Waiting'):L('철회','Withdrawn')}),r.status==='waiting'?h('button',{type:'button',class:'tc-btn small',onclick:e=>{e.stopPropagation();approveWaiting([r]);}},L('승인','Approve')):null),
   h('td',null,r.observed?tick():r.approved&&reached(r,'obs')?miss():dash()),h('td',null,r.proposed?thumb(r.proposal.imageId):r.approved&&reached(r,'prop')?miss():dash()),h('td',null,reviewPill(r)),
   h('td',null,r.voted?tick():r.approved&&reached(r,'vote')?miss():dash()),h('td',null,r.reflected?tick():r.approved&&reached(r,'refl')?miss():dash()),h('td',{class:'tc-go','aria-hidden':'true',text:'›'}));return tr;}):[h('tr',null,h('td',{colspan:9,class:'tc-empty',text:ui.filter==='all'&&!ui.query?L('아직 참여 요청이 없습니다. QR을 보여 주세요.','No join requests yet. Show the QR code.'):L('해당하는 학생이 없습니다.','No matching students.')}))]));
 if(focus)body.querySelector('[data-uid="'+focus+'"]')?.focus({preventScroll:true});}
// ----- answers accordion -----
function answerRow(r,body,share){const row=h('div',{class:'tc-answer'},h('b',{class:'tc-num',text:r.number+L('번','')}),h('div',{class:'tc-atext'},...body),h('div',{class:'tc-aact'},...(share||[])));return row;}
function shareBtn(kind,field,r,label){return h('button',{type:'button',class:'tc-btn small',onclick:e=>askShare(kind,field,r.uid,e.currentTarget)},L('칠판에 공유','Share on board')+(label?' · '+label:''));}
function panelAnswers(){const s=snap,rows=s.rows.filter(r=>r.approved),cur=sectionOfPhase(s.c);const wrap=h('div',{class:'tc-scroll tc-accordion'});
 const info={join:[s.sum.approved,s.sum.requests,L('명 승인','approved')],observe:[s.sum.observed,s.sum.approved,L('명 제출','submitted')],propose:[s.sum.proposed,s.sum.approved,L('명 제출','submitted')],vote:[s.sum.voted,s.sum.approved,L('명 제출','submitted')],result:[null],reflect:[s.sum.reflected,s.sum.approved,L('명 제출','submitted')]};
 SECTIONS.forEach((sec,i)=>{const cs=['join','observe','propose','vote','result','reflect'].indexOf(cur);const state=i<cs?'done':i===cs?'now':'todo';const inf=info[sec.key];const sum=h('summary',null,h('span',{class:'tc-secno',text:String(i+1).padStart(2,'0')+'.'}),h('b',{text:L(sec.ko,sec.en)}),h('span',{class:'grow'}),inf[0]!==null?h('span',{class:'tc-secsum',text:inf[0]+' / '+inf[1]+inf[2]+(sec.key==='propose'&&s.sum.pendingAll?' · '+L('검토 대기 '+s.sum.pendingAll+'건','waiting for review: '+s.sum.pendingAll):'')}):h('span',{class:'tc-secsum',text:s.hasResult?L('결과 공개됨','Result shown'):L('결과 준비 전','Not ready')}),h('span',{class:'tc-secstate '+state,text:state==='done'?'✓':state==='now'?'●':'○'}));
  const det=h('details',{class:'tc-sec '+state,data:{key:sec.key}},sum);det.open=ui.open.has(sec.key)?ui.open.get(sec.key):sec.key===cur;det.ontoggle=()=>{if(!det.isConnected)return;if(ui.open.get(sec.key)!==det.open){ui.open.set(sec.key,det.open);saveUi();}};
  const body=h('div',{class:'tc-secbody'});
  if(sec.key==='join'){add(body,h('p',{text:L('승인 '+s.sum.approved+'명 · 대기 '+s.sum.waiting+'명 · 철회 '+s.sum.withdrawn+'명','Approved '+s.sum.approved+' · waiting '+s.sum.waiting+' · withdrawn '+s.sum.withdrawn)}),h('p',{class:'tc-dim',text:L('승인·대기 처리는 학급 현황의 학생 상세에서 할 수 있어요.','Approve or review requests from each student’s details in Class progress.')}));}
  else if(sec.key==='observe'){const list=rows.filter(r=>r.observed);add(body,...(list.length?list.map(r=>{const m=/^공통점:\n([\s\S]*)\n차이점:\n([\s\S]*)$/.exec(r.observationText);return answerRow(r,[m?h('p',null,h('b',{text:L('공통점 ','Common ')}),m[1]):h('p',{text:r.observationText}),m?h('p',null,h('b',{text:L('차이점 ','Differences ')}),m[2]):null,r.observationEvidence?h('p',{class:'tc-dim',text:L('근거 그림 ','Evidence ')+picLabel(r.observationEvidence)}):null],m?[shareBtn('observe','common',r,L('공통점','Common')),shareBtn('observe','difference',r,L('차이점','Differences'))]:[shareBtn('observe','common',r)]);}):[h('p',{class:'tc-dim',text:L('아직 제출된 관찰이 없습니다.','No observations yet.')})]));}
  else if(sec.key==='propose'){const list=rows.filter(r=>r.proposed);add(body,...(list.length?list.map(r=>answerRow(r,[h('div',{class:'tc-arow'},thumb(r.proposal.imageId),h('div',null,h('p',{text:r.proposal.text}),h('p',{class:'tc-dim',text:L('이유 ','Reason ')+r.proposal.reason}))),reviewPill(r)],[h('button',{type:'button',class:'tc-btn small',onclick:()=>openDrawer(r.uid)},L('상세','Details')),shareBtn('propose','text',r)])):[h('p',{class:'tc-dim',text:L('아직 제출된 제안이 없습니다.','No proposals yet.')})]));}
  else if(sec.key==='vote'){const list=rows.filter(r=>r.voted);const def=extra.def;add(body,...(list.length?list.map(r=>{const id=def?.candidates?.[r.voteChoice]?.assetId;return answerRow(r,[h('div',{class:'tc-arow'},id?thumb(id):null,h('span',{text:id?picLabel(id):L('선택 완료','Submitted')}))]);}):[h('p',{class:'tc-dim',text:L('이번 라운드의 선택이 없습니다.','No choices this round.')})]));}
  else if(sec.key==='result'){add(body,h('p',{text:s.hasResult?L('모의실험 결과가 공개되었습니다. 자세한 전후 비교는 ‘실험 기록’에서 확인하세요.','The simulation result is shown. See “Experiment record” for the before/after comparison.'):L('아직 결과가 없습니다.','No result yet.')}),h('button',{type:'button',class:'tc-btn small',onclick:()=>{ui.tab='experiment';saveUi();renderNow();}},L('실험 기록 보기','Open experiment record')));}
  else{const list=rows.filter(r=>r.reflected);add(body,...(list.length?list.map(r=>{const m=/^\[두 질문 v1\]\n1\. ([\s\S]*)\n2\. ([\s\S]*)$/.exec(r.reflectionText);return answerRow(r,m?[h('p',null,h('b',{text:'① '}),m[1]),h('p',null,h('b',{text:'② '}),m[2])]:[h('p',{text:r.reflectionText})],m?[shareBtn('reflect','first',r,'①'),shareBtn('reflect','second',r,'②')]:[shareBtn('reflect','first',r)]);}):[h('p',{class:'tc-dim',text:L('아직 제출된 성찰이 없습니다.','No reflections yet.')})]));}
  det.append(body);add(wrap,det);});
 add(el.panel,wrap);}
// ----- proposal review inbox -----
async function doReview(uid,status,note){const s=snap,a=s.a,row=s.rows.find(r=>r.uid===uid);const rec=s.state.proposals[uid];if(!rec?.current)throw Error(L('제안을 찾을 수 없습니다.','Proposal not found.'));return a.review(uid,rec.current,status,note||'');}
const statusName={approved:L('승인','Approved'),hold:L('보류','Held'),revise:L('수정 요청','Revision requested')};
function panelReview(){const s=snap,c=s.c;const prop=s.rows.filter(r=>r.proposed);const f=ui.reviewFilter;const shown=prop.filter(r=>f==='all'||(f==='pending'&&r.proposal.state==='pending')||(f==='approved'&&r.proposal.state==='approved')||(f==='held'&&['hold','revise'].includes(r.proposal.state)));
 const locked=!['proposal','review'].includes(c.phase);const pend=shown.filter(r=>r.proposal.state==='pending');for(const u of [...ui.picked.keys()]){const r=s.rows.find(x=>x.uid===u);if(!r?.proposal||r.proposal.state!=='pending'||r.proposal.version!==ui.picked.get(u))ui.picked.delete(u);}
 const chips=[['pending',L('검토 대기','Waiting'),s.rows.filter(r=>r.proposal?.state==='pending').length],['approved',L('승인','Approved'),s.rows.filter(r=>r.proposal?.state==='approved').length],['held',L('보류·수정 요청','Held / revise'),s.rows.filter(r=>['hold','revise'].includes(r.proposal?.state)).length],['all',L('전체','All'),prop.length]];
 const tools=h('div',{class:'tc-tools'},...chips.map(([k,l,n])=>h('button',{type:'button',class:'tc-chip'+(f===k?' sel':''),'aria-pressed':f===k,onclick:()=>{ui.reviewFilter=k;saveUi();renderNow();}},l+' '+n)),h('span',{class:'grow'}),
  pend.length&&!locked?h('button',{type:'button',class:'tc-btn',id:'tc-pick-all',onclick:()=>{const all=pend.every(r=>ui.picked.get(r.uid)===r.proposal.version);for(const r of pend){if(all)ui.picked.delete(r.uid);else ui.picked.set(r.uid,r.proposal.version);}renderNow();}},pend.every(r=>ui.picked.get(r.uid)===r.proposal.version)?L('선택 해제','Clear selection'):L('처리 가능한 '+pend.length+'건 전체 선택','Select all '+pend.length+' to review')):null,
  pend.length&&!locked?h('button',{type:'button',class:'tc-btn primary',id:'tc-approve-picked',disabled:!ui.picked.size,onclick:approvePicked},L('체크한 '+ui.picked.size+'건 승인','Approve '+ui.picked.size+' checked')):null);
 const list=h('div',{class:'tc-scroll tc-reviewlist'});
 if(!shown.length)add(list,h('p',{class:'tc-empty',text:f==='pending'?L('검토 대기 제안이 없습니다.','No proposals are waiting for review.'):L('해당하는 제안이 없습니다.','No matching proposals.')}));
 for(const r of shown){const p=r.proposal,pend1=p.state==='pending'&&!locked;const check=pend1?h('input',{type:'checkbox','aria-label':r.number+L('번 제안 선택',' select proposal '+r.number),checked:ui.picked.get(r.uid)===p.version,onchange:e=>{if(e.target.checked)ui.picked.set(r.uid,p.version);else ui.picked.delete(r.uid);const b=$('tc-approve-picked');if(b){b.disabled=!ui.picked.size;b.textContent=L('체크한 '+ui.picked.size+'건 승인','Approve '+ui.picked.size+' checked');}}}):null;
  add(list,h('article',{class:'tc-review'+(p.state==='pending'?'':' done')},h('label',{class:'tc-revhead'},check,h('b',{text:r.number+L('번','')+' · v'+p.version}),reviewPill(r)),h('div',{class:'tc-arow'},thumb(p.imageId),h('div',null,h('p',{text:p.text}),h('p',{class:'tc-dim',text:L('이유 ','Reason ')+p.reason}),p.note?h('p',{class:'tc-dim',text:L('교사 의견 ','Teacher note ')+p.note}):null)),
   h('div',{class:'tc-revact'},h('button',{type:'button',class:'tc-btn small',onclick:()=>openDrawer(r.uid)},L('상세·의견','Details & note')),...(!locked?[['approved',L('승인','Approve')],['hold',L('보류','Hold')],['revise',L('수정 요청','Ask to revise')]].map(([st,l])=>h('button',{type:'button',class:'tc-btn small'+(st==='approved'?' ok':''),disabled:p.state===st,onclick:()=>runAction(()=>doReview(r.uid,st,notes(r.uid,p)).then(()=>{ui.picked.delete(r.uid);return L(r.number+'번 제안: '+statusName[st],'No. '+r.number+': '+statusName[st]);}))},l)):[]))));}
 add(el.panel,tools,locked?h('p',{class:'tc-foot',text:L('진행 중인 라운드의 후보는 고정되어 있어 지금은 검토할 수 없습니다. 제안 단계에서 검토하면 다음 라운드에 반영됩니다.','Candidates for the round in progress are locked, so review is closed now. Reviews made in the proposal stage apply to the next round.')}):null,list,h('p',{class:'tc-foot',text:L('같은 그림을 여러 학생이 제안해도 후보 확정 때 그림은 한 번만 들어갑니다. 학생이 새로 제출하면 이전 체크는 자동으로 풀립니다.','If several students propose the same picture, it is added only once when you lock candidates. A new submission clears its old checkmark.')}));}
function notes(uid,p){return ui.notes.has(uid)?ui.notes.get(uid):(p.note||'');}
async function approvePicked(){const s=snap;const ids=[...ui.picked.entries()].filter(([u,v])=>s.state.proposals[u]?.current?.version===v&&M.isPending(s.state.proposals[u])).map(([u])=>u).sort((x,y)=>Number(s.state.requests[x]?.number)-Number(s.state.requests[y]?.number));if(!ids.length)return;
 runAction(async()=>{let n=0;try{for(const u of ids){await s.a.review(u,s.state.proposals[u].current,'approved','');ui.picked.delete(u);n++;}}catch(e){throw Error(L(n+'건 승인 후 멈췄습니다. 남은 제안은 다시 시도하세요: ',' Stopped after approving '+n+'. Retry the rest: ')+e.message);}return L(n+'건을 승인했습니다. 처리 완료로 접혔습니다.','Approved '+n+'. They moved to Done.');});}
// ----- experiment record -----
function panelExperiment(){const wrap=h('div',{class:'tc-scroll tc-exp'});const s=snap;
 add(wrap,h('div',{class:'tc-expcounts'},h('h3',{text:L('이번 실험 선택 집계','Choices for this experiment')}),h('p',{class:'tc-dim',text:L('선택은 교사 화면에서만 보이며 칠판에는 공개되지 않습니다. 제출 '+s.sum.voted+'/'+s.sum.approved+'명','Choices are visible only on the teacher screen, not on the board. Submitted '+s.sum.voted+'/'+s.sum.approved)}),h('div',{id:'tc-counts-slot'})));
 add(wrap,h('div',{class:'tc-expmain',id:'tc-exp-slot'}));add(el.panel,wrap);}
function fillExperiment(){const slot=$('tc-exp-slot'),cs=$('tc-counts-slot');if(!slot||!cs)return;const past=d.querySelector('.past-experiments'),counts=$('teacher-counts');
 if(past&&past.closest('#tc-exp-slot'))return fillCountsOnly(cs,counts);ensure(cs,[track(counts)]);if(past){track(past);if(!past.dataset.tcOpened){past.open=true;past.dataset.tcOpened='1';}}
 ensure(slot,[past||h('p',{class:'tc-dim',text:L('선택을 마감하고 실험 자료를 확정한 뒤 모의실험을 실행하면 기록이 여기에 쌓입니다.','Records appear here after you close choices, confirm the material and run the experiment.')})]);}
function fillCountsOnly(cs,counts){ensure(cs,[track(counts)]);const past=d.querySelector('.past-experiments');track(past);}
// ---------- flow card ----------
let flowParts=null;
function paintFlow(){const s=snap;if(!s?.flow)return;const f=s.flow,c=s.c;const sig=JSON.stringify([I18.lang,f.steps.map(x=>x.state),f.primary?.id,f.primary?.blocked,f.note,c.phase,c.open,s.unreviewed,ui.guide,f.secondary?.map(x=>x.id)]);
 if(sig===el.flowSig&&flowParts)return;el.flowSig=sig;
 const parts={prefix:h('span',{class:'tc-stepprefix',text:(()=>{const n=f.steps.findIndex(x=>x.state==='now');return n>=0?L('다음 조작 ','Next action ')+(n+1)+' / '+f.steps.length:'';})()}),why:h('p',{class:'tc-why'}),block:null,unrev:null,seg:null};
 if(f.primary?.blocked){parts.block=h('div',{class:'tc-block',role:'alert'},h('b',{text:'⚠ '}),P(f.primary.blocked));if(s.unreviewed)parts.unrev=h('button',{type:'button',class:'tc-btn',onclick:()=>{ui.tab='review';ui.reviewFilter='pending';saveUi();renderNow();}},L('미검토 제안 '+s.unreviewed+'건 확인','Check '+s.unreviewed+' unreviewed proposal(s)'));}
 if(c.phase==='proposal')parts.seg=h('div',{class:'tc-seg',role:'group','aria-label':L('칠판 안내 전환','Board prompt')},...[['observe',L('관찰 안내','Observe prompt')],['propose',L('제안 안내','Propose prompt')]].map(([k,l])=>h('button',{type:'button',class:'tc-chip'+(ui.guide===k?' sel':''),'aria-pressed':ui.guide===k,onclick:()=>{ui.guide=k;ui.zoom='';saveUi();derive();renderNow();}},l)),h('small',{class:'tc-dim',text:L('칠판 화면만 바뀝니다. 학생 화면과 제출은 그대로예요.','Only the board changes. Student screens and submissions are unchanged.')}));
 flowParts=parts;
 el.flow.replaceChildren(h('div',{class:'tc-flowhead'},h('h2',{text:P(f.title)}),h('small',{text:f.count[0]+' / '+f.count[1]})),h('ol',{class:'tc-flowlist'},...f.steps.map((st,i)=>h('li',{class:st.state},h('span',{class:'tc-dot','aria-hidden':'true',text:st.state==='done'?'✓':String(i+1)}),h('span',{text:P(st)}),st.state==='now'?h('span',{class:'tc-pill ok',text:L('지금 할 일','Do now')}):st.state==='done'?h('span',{class:'sr',text:L('완료','done')}):null))),h('p',{class:'tc-flownote',text:P(f.note)}),h('div',{class:'tc-flowwarn',id:'tc-flowwarn'}),h('div',{class:'tc-flowbtn',id:'tc-flowbtn'}),h('div',{class:'tc-flowsub',id:'tc-flowsub'}));
 fillFlow();}
// The engine rebuilds its buttons on every refresh; this puts the current ones into the card (only when they are not already there).
function fillFlow(){const s=snap;if(!s?.flow||!flowParts)return;const f=s.flow,parts=flowParts,c=s.c,btn=$('tc-flowbtn'),sub=$('tc-flowsub'),warn=$('tc-flowwarn');if(!btn)return;flowOwned.clear();
 const own=id=>{flowOwned.add(id);const n=$(id);return track(n);};const ownL=id=>{flowOwned.add(id);const n=labelOf(id);return track(n);};
 const rec=$('recovery-slot');const warnNodes=[rec&&rec.children.length?track(rec):null,parts.block,parts.unrev];
 const btnNodes=[],subNodes=[];
 if(f.primary){const id=f.primary.id,b=own(id);
  if(id==='export')btnNodes.push(ownL('export-confirm'));if(id==='end')btnNodes.push(ownL('end-confirm'));
  if(c.phase==='review'&&!s.ctx.pendingRoundId&&id==='lock-candidates'){const dc=ownL('drawCount');if(dc)btnNodes.push(dc);}
  if(b){b.hidden=false;b.classList.add('tc-primary');b.classList.remove('secondary');btnNodes.push(parts.prefix,b);parts.why.textContent=b.disabled&&!f.primary.blocked?(b.title||''):'';if(parts.why.textContent)btnNodes.push(parts.why);}
  else btnNodes.push(h('p',{class:'tc-dim',text:L('이 단계의 버튼을 준비하고 있어요.','Getting this stage’s button ready.')}));}
 for(const sec of f.secondary||[]){const b=own(sec.id);if(!b)continue;b.hidden=false;b.classList.add('secondary');if(sec.id==='end'){const pre=ownL('end-confirm');if(pre)subNodes.push(pre);}subNodes.push(b);}
 if(parts.seg)subNodes.push(parts.seg);
 const rb=own('rollback');if(rb){rb.className='tc-btn linkish';if(!rb.hidden)subNodes.push(rb);}
 if(['issue','proposal','vote','reflection'].includes(c.phase)&&f.primary?.id!=='toggle'){const tg=own('toggle');if(tg){tg.hidden=false;tg.className='tc-btn';subNodes.push(tg);}}
 ensure(warn,warnNodes);ensure(btn,btnNodes);ensure(sub,subNodes);}


// ---------- manage dialog ----------
// ---------- manage dialog ----------
let manageSig='';
function paintManage(){const s=snap;if(!s?.c)return;const c=s.c;const sig=JSON.stringify([I18.lang,c.phase,c.open,s.hasResult,[...flowOwned].sort()]);if(sig===manageSig&&el.manage.childElementCount)return;manageSig=sig;
 const sec=(key,title,...kids)=>h('section',{class:'tc-mansec'},h('h3',{text:title}),h('div',{id:'tc-m-'+key,class:'tc-mslot'}),...kids.flat().filter(Boolean));
 const hint=t=>h('p',{class:'tc-dim',text:t});
 for(const id of PERSIST){const n=$(id);if(n&&el.manage.contains(n))el.park.append(n);}
 el.manage.replaceChildren(...[h('div',{class:'tc-dlghead'},h('h2',{id:'tc-manage-title',text:L('수업 관리','Class settings')}),h('button',{type:'button',class:'tc-btn',onclick:()=>el.manage.close(),'aria-label':L('닫기','Close')},'✕')),
  sec('join',L('학생 입장 · QR·링크','Student entry · QR and link')),
  sec('submit',L('제출 관리','Submissions'),hint(L('제출 일시 중지·다시 열기와 이전 단계로 돌아가기는 오른쪽 ‘다음 조작’ 카드에 있습니다. 제출을 일시 중지해도 현재 단계에 머물며 학생 기록은 지워지지 않습니다.','Pausing submissions and going back a stage are in the “Next action” card on the right. Pausing keeps this stage and student records are not erased.'))),
  sec('export',L('기록 내려받기','Download records'),flowOwned.has('export')?hint(L('지금은 오른쪽 ‘다음 조작’ 카드에서 내려받습니다.','Right now, download from the “Next action” card on the right.')):null,hint(L('제출을 마감한 뒤 받을 수 있습니다. 파일은 이 기기에 남습니다. 학생 개인 기록은 학생이 각자 저장합니다.','Available once submissions are closed. The file stays on this device. Students save their own records themselves.'))),
  sec('end',L('수업 종료','End class'),flowOwned.has('end')?hint(L('지금은 오른쪽 ‘다음 조작’ 카드에서 종료합니다.','Right now, end the class from the “Next action” card on the right.')):null),
  c.phase==='ended'?h('details',{class:'tc-danger'},h('summary',{text:L('위험 영역 · 학습 기록 삭제','Danger zone · delete learning records')}),h('p',{class:'tc-dim',text:L('초대·학생 참여·관찰·제안·성찰·라운드와 결과를 삭제합니다. 되돌릴 수 없습니다.','Deletes invites, joins, observations, proposals, reflections, rounds and results. This cannot be undone.')}),h('div',{id:'tc-m-delete',class:'tc-mslot'})):null,
  sec('info',L('연결 정보','Connection info'),hint(L('방 '+(s.a.room||'')+' / 수업 '+(s.a.session||'')+' · 교실 관리자 · 이어서 열 때 필요하면 사용하세요.','Room '+(s.a.room||'')+' / class '+(s.a.session||'')+' · classroom manager · use it if you need to continue this class.'))),
  sec('notice',L('이용 안내','Access and storage')),
  sec('leave',L('나가기','Leave'))].filter(Boolean));
 const note=$('tc-m-notice');if(note)try{note.innerHTML=root.RetentionClassroom?.notice(c,'teacher')||'';}catch{}}
function fillManage(){if(!snap?.c)return;paintManage();const c=snap.c;const put=(slot,ids,labels=[])=>{const host=$('tc-m-'+slot);if(!host)return;const nodes=[];for(const id of ids){if(flowOwned.has(id))continue;const n=labels.includes(id)?labelOf(id):$(id);if(n)nodes.push(track(n));}ensure(host,nodes);};
 put('join',['join-share']);put('export',['export-confirm','export'],['export-confirm']);put('end',['end-confirm','end'],['end-confirm']);put('delete',['delete-confirm','delete-records'],['delete-confirm']);put('leave',['logout','leave-options']);
 const eh=$('tc-m-end');if(eh&&!eh.children.length&&c.phase==='ended')eh.textContent=L('이미 종료된 수업입니다.','This class has already ended.');const jh=$('tc-m-join');if(jh&&!jh.children.length)jh.textContent=L('참여 링크가 아직 없습니다.','No join link yet.');}
// ---------- drawer ----------
function openDrawer(uid){ui.selected=uid;ui.drawer=true;ui.opener=d.activeElement;saveUi();lastSig='';renderAll(false);el.drawer.querySelector('.tc-close')?.focus();}
function closeDrawer(){ui.drawer=false;saveUi();lastSig='';renderAll(false);const row=el.panel.querySelector('tr[data-uid="'+ui.selected+'"]');(row||ui.opener)?.focus?.();}
function paintDrawer(){el.drawer.hidden=!ui.drawer;el.root.style.setProperty('--tc-toph',(el.top.offsetHeight||60)+'px');if(!ui.drawer){el.drawer.replaceChildren();return;}const s=snap;const r=s.rows.find(x=>x.uid===ui.selected);if(!r){ui.drawer=false;el.drawer.hidden=true;return;}
 const list=M.filterRows(s.rows,ui.filter,ui.query,curActivity()),i=list.findIndex(x=>x.uid===r.uid),prev=i>0?list[i-1]:null,next=i>=0&&i<list.length-1?list[i+1]:null;
 const c=s.c,locked=!['proposal','review'].includes(c.phase);const p=r.proposal;
 const det=(key,title,open,...kids)=>{const x=h('details',{class:'tc-dsec'},h('summary',{text:title}),...kids.flat().filter(Boolean));x.open=ui.open.has('d:'+key)?ui.open.get('d:'+key):open;x.ontoggle=()=>{if(x.isConnected){ui.open.set('d:'+key,x.open);saveUi();}};return x;};
 const m=/^공통점:\n([\s\S]*)\n차이점:\n([\s\S]*)$/.exec(r.observationText),rm=/^\[두 질문 v1\]\n1\. ([\s\S]*)\n2\. ([\s\S]*)$/.exec(r.reflectionText);
 const noteVal=ui.notes.has(r.uid)?ui.notes.get(r.uid):(p?.note||'');
 el.drawer.replaceChildren(h('div',{class:'tc-dhead'},h('h2',{text:L(r.number+'번 학생 · ','No. '+r.number+' · ')+(r.status==='approved'?(r.connection==='online'?L('접속 중','online'):L('연결 없음','not connected')):r.status==='waiting'?L('승인 대기','waiting'):L('승인 철회','withdrawn'))}),h('button',{type:'button',class:'tc-btn tc-close','aria-label':L('닫기','Close'),onclick:closeDrawer},'✕')),
  h('div',{class:'tc-dbody'},
   r.status!=='approved'?h('div',{class:'tc-dsec flat'},h('p',{text:r.status==='waiting'?L('아직 참여를 승인하지 않았습니다.','This join request is not approved yet.'):L('참여 승인이 철회되었습니다.','This student’s approval was withdrawn.')}),h('button',{type:'button',class:'tc-btn primary',disabled:c.phase==='ended',onclick:()=>runAction(()=>s.a.approve(r.uid,r.number,true).then(()=>L('참여 승인 완료','Join approved')))},L('참여 승인','Approve join'))):null,
   r.status==='approved'?h('div',{class:'tc-dsec flat'},h('button',{type:'button',class:'tc-btn small',disabled:c.phase==='ended',onclick:()=>{if(root.confirm&&!root.confirm(L(r.number+'번 학생의 참여 승인을 철회할까요? 학생의 기록은 지워지지 않고 집계에서만 빠집니다.','Withdraw approval for student '+r.number+'? Their records are not erased; they are only left out of tallies.')))return;runAction(()=>s.a.approve(r.uid,r.number,false).then(()=>L('참여 승인을 철회했습니다.','Approval withdrawn.')));}},L('참여 승인 철회','Withdraw approval'))):null,
   det('observe',L('그림 관찰','Observation'),['issue','proposal'].includes(c.phase),r.observed?[m?[h('p',null,h('b',{text:L('공통점 ','Common ')}),m[1]),h('p',null,h('b',{text:L('차이점 ','Differences ')}),m[2])]:h('p',{text:r.observationText}),r.observationEvidence?h('p',{class:'tc-dim',text:L('근거 그림 ','Evidence ')+picLabel(r.observationEvidence)}):null,h('div',{class:'tc-dact'},shareBtn('observe','common',r,m?L('공통점','Common'):''),m?shareBtn('observe','difference',r,L('차이점','Differences')):null)]:h('p',{class:'tc-dim',text:L('관찰 미제출','No observation yet')})),
   det('propose',L('그림 제안','Proposal')+(p?' · '+(({pending:L('검토 대기','Waiting'),approved:L('승인','Approved'),hold:L('보류','Held'),revise:L('수정 요청','Revise')})[p.state]):''),['proposal','review'].includes(c.phase),p?[h('div',{class:'tc-arow'},thumb(p.imageId),h('div',null,h('p',{text:p.text}),h('p',{class:'tc-dim',text:L('이유 ','Reason ')+p.reason}))),h('label',{class:'tc-notelabel'},L('교사 의견','Teacher note'),h('textarea',{id:'tc-note',maxlength:500,rows:3,value:noteVal,oninput:e=>{ui.notes.set(r.uid,e.target.value);}})),
     h('div',{class:'tc-dact'},...[['approved',L('승인','Approve'),'ok'],['hold',L('보류','Hold'),''],['revise',L('수정 요청','Ask to revise'),'']].map(([st,l,cls])=>h('button',{type:'button',class:'tc-btn small '+cls,disabled:locked,title:locked?L('진행 중인 라운드의 후보는 고정되어 있습니다.','Candidates for this round are locked.'):'',onclick:()=>runAction(()=>doReview(r.uid,st,ui.notes.has(r.uid)?ui.notes.get(r.uid):(p.note||'')).then(()=>{ui.notes.delete(r.uid);return L('검토를 저장했습니다.','Review saved.');}))},l)),h('button',{type:'button',class:'tc-btn small',disabled:locked,onclick:()=>runAction(()=>doReview(r.uid,p.state==='pending'?'hold':p.state,ui.notes.get(r.uid)??p.note).then(()=>{ui.notes.delete(r.uid);return L('의견을 저장했습니다.','Note saved.');}))},L('의견 저장','Save note')),shareBtn('propose','text',r))]:h('p',{class:'tc-dim',text:L('제안 미제출','No proposal yet')})),
   det('vote',L('그림 선택','Picture choice'),['vote'].includes(c.phase),r.voted?(()=>{const id=extra.def?.candidates?.[r.voteChoice]?.assetId;return h('div',{class:'tc-arow'},id?thumb(id):null,h('span',{text:id?picLabel(id):L('선택 제출 완료','Submitted')}));})():h('p',{class:'tc-dim',text:L('이번 라운드 선택 없음','No choice this round')})),
   det('reflect',L('성찰 활동','Reflection')+(r.reflected?' · '+L('제출','submitted'):''),['reflection','ended'].includes(c.phase),r.reflected?[rm?[h('p',null,h('b',{text:'① '}),rm[1]),h('p',null,h('b',{text:'② '}),rm[2])]:h('p',{text:r.reflectionText}),h('div',{class:'tc-dact'},shareBtn('reflect','first',r,rm?'①':''),rm?shareBtn('reflect','second',r,'②'):null)]:h('p',{class:'tc-dim',text:L('성찰 미제출','No reflection yet')}))),
  h('div',{class:'tc-dnav'},h('button',{type:'button',class:'tc-btn',disabled:!prev,onclick:()=>{if(prev){ui.selected=prev.uid;saveUi();lastSig='';renderAll(false);}}},prev?'← '+prev.number+L('번',''):'←'),h('span',{class:'grow'}),h('button',{type:'button',class:'tc-btn',disabled:!next,onclick:()=>{if(next){ui.selected=next.uid;saveUi();lastSig='';renderAll(false);}}},next?next.number+L('번',' ')+' →':'→')));}
// ---------- share on board ----------
function askShare(kind,field,uid,opener){const s=snap,row=s.rows.find(r=>r.uid===uid);const item=M.shareItem(kind,row,field);if(!item){message(L('공유할 내용이 없습니다.','There is nothing to share.'));return;}
 // Only what will appear on the board is built here: the text and picture. No number, no uid, no review state, no teacher note.
 const kindLabel={observe:L('관찰','Observation'),propose:L('제안','Proposal'),reflect:L('성찰','Reflection')}[kind];
 el.share.replaceChildren(h('div',{class:'tc-dlghead'},h('h2',{text:L('익명 공유 미리보기','Anonymous share preview')})),h('p',{text:L('칠판에 이렇게 표시됩니다. 학생 번호와 이름은 전달되지 않지만, 글 안에 이름이나 개인정보가 있는지 확인해 주세요.','This is how it will appear on the board. The student number and name are not sent, but check that the text has no names or personal details.')}),
  h('div',{class:'tc-sharepreview'},item.pic?thumbBig(item.pic):null,h('p',{class:'tc-quote',text:'“'+M.clip(item.text,700)+'”'}),h('small',{class:'tc-dim',text:kindLabel})),
  h('div',{class:'tc-dlgact'},h('button',{type:'button',class:'tc-btn',onclick:()=>{el.share.close();opener?.focus?.();}},L('취소','Cancel')),h('button',{type:'button',class:'tc-btn primary',id:'tc-share-go',onclick:()=>{ui.shared=item;ui.zoom='';el.share.close();opener?.focus?.();renderNow();if(boardStatus()==='none'||boardStatus()==='closed')message(L('칠판 창이 열려 있지 않습니다. [칠판 열기]를 눌러 주세요.','The board window is not open. Press [Open board].'));}},L('익명으로 공개','Share anonymously'))));
 el.share.showModal();el.share.querySelector('#tc-share-go').focus();}
function thumbBig(id){const m=asset(id);return m?h('img',{class:'tc-bigpic',src:m.image,alt:tr(m.alt)||picLabel(id)}):null;}
function zoomPic(id){const m=asset(id);if(!m)return;el.zoom.replaceChildren(h('div',{class:'tc-dlghead'},h('h2',{text:picLabel(id)}),h('button',{type:'button',class:'tc-btn',onclick:()=>el.zoom.close(),'aria-label':L('닫기','Close')},'✕')),h('img',{class:'tc-bigpic',src:m.image,alt:tr(m.alt)||picLabel(id)}));el.zoom.showModal();}
// ---------- board window ----------
function boardUrl(){const u=new URL('board.html',root.location.href);u.search='';u.hash='b='+net.id;return u.href;}
function openBoard(){if(!net.id)net.id=uid22()+uid22().slice(0,8);
 if(net.win&&!net.win.closed){try{net.win.focus();}catch{}message(L('칠판 창을 앞으로 가져왔어요. 두 번째 화면으로 옮긴 뒤 칠판 창의 [전체 화면]을 눌러 주세요.','Brought the board window forward. Move it to the second screen, then press [Full screen] in it.'));return;}
 ensureChannel();net.blocked=false;const w=root.open(boardUrl(),'ethicity-board-'+net.id,'popup=yes,width=1280,height=720,left=80,top=60,resizable=yes');
 if(!w){net.blocked=true;message(L('팝업이 차단되었습니다. 팝업을 허용한 뒤 [칠판 다시 열기]를 눌러 주세요.','The pop-up was blocked. Allow pop-ups, then press [Reopen board].'));}
 else{net.win=w;net.everOpened=true;net.lastAck=0;message(L('칠판 창을 열었어요. 두 번째 화면으로 옮긴 뒤 칠판 창의 [전체 화면]을 눌러 주세요. (브라우저가 탭으로 열었다면 탭을 밖으로 끌어 별도 창으로 분리하세요.)','The board window opened. Move it to the second screen, then press [Full screen] in it. (If the browser opened a tab, drag the tab out to make a separate window.)'));}
 renderNow();sendBoard(true);}
function ensureChannel(){if(net.ch||typeof BroadcastChannel!=='function')return;net.ch=new BroadcastChannel('ethicity-diversity-board-'+net.id);net.ch.onmessage=e=>{const m=e.data;if(!m||typeof m!=='object')return;if(m.t==='hello'){net.lastAck=Date.now();net.full=!!m.full;net.boardVisibleAt=m.visible===true?Date.now():0;syncBoardMusic();sendBoard(true);}else if(m.t==='ack'&&m.sid===net.sid){net.lastAck=Date.now();net.full=!!m.full;}else if(m.t==='gone'){net.lastAck=0;}};
 startBeat();}
// A worker timer keeps the board alive even when the browser throttles this (possibly hidden) teacher tab.
function beat(){if(!active)return;syncBoardMusic();sendBoard(true);const st=boardStatus();if(net.stSig!==st){net.stSig=st;lastSig='';renderAll(false);}}
function startBeat(){if(net.beating)return;net.beating=true;try{const url=URL.createObjectURL(new Blob(['setInterval(function(){postMessage(1)},2000)'],{type:'text/javascript'}));const wk=new Worker(url);URL.revokeObjectURL(url);wk.onmessage=beat;net.timer=wk;}catch{net.timer=setInterval(beat,2000);}}
function currentView(){const s=snap;const sum={...s.sum};const st={c:s.c,summary:sum,hasPool:!!extra.hasPool,pendingRoundId:extra.pendingRoundId||'',joinUrl:d.getElementById('student-link')?.href||'',candidateIds:[...new Set(Object.values(extra.def?.candidates||{}).map(x=>x.assetId))],result:null};
 if(s.hasResult)st.result=M.latestResult(extra.exps,extra.def?.sequence||1);
 return M.boardView({state:st,lang:I18.lang,guide:ui.guide,shared:ui.shared,zoom:ui.zoom});}
function sendBoard(force){if(!active||!snap||!net.ch)return;const view=currentView(),sig=JSON.stringify(view);if(!force&&sig===net.last)return;net.last=sig;try{net.ch.postMessage({t:'state',sid:net.sid,gen:net.gen,seq:++net.seq,view});}catch{}}
function leave(silent){if(net.ch&&net.sid)try{net.ch.postMessage({t:'end',sid:net.sid});}catch{}active=false;d.body.classList.remove('console-on');net.musicStage='';if(!silent){link.online=null;link.stale=false;link.at=0;net.boardVisibleAt=0;syncBoardMusic();root.EthicityMusic?.dock();const lang=$('lang'),at=el.langHome;if(lang&&at){lang.classList.remove('tc-btn');at.parent.insertBefore(lang,at.next?.parentNode===at.parent?at.next:null);}}ui.shared=null;ui.drawer=false;adapterRef=silent?adapterRef:null;snap=null;lastSig='';net.last='';el.flowSig='';movedSet.clear();flowOwned.clear();if(buildDone){el.drawer.hidden=true;for(const dl of [el.manage,el.share,el.zoom])if(dl.open)dl.close();el.panel?.replaceChildren();}}
root.addEventListener('pagehide',()=>{try{net.ch?.postMessage({t:'end',sid:net.sid});}catch{}});
// ---------- preview / board card ----------
function paintBoardCard(){const s=snap,bs=boardStatus(),view=currentView();const host=h('div',{class:'bd-preview'},h('div',{class:'bd-host'}));
 if(root.BoardRender)root.BoardRender.render(host.firstChild,view,{assets:assets()});
 if(typeof ResizeObserver==='function'){new ResizeObserver(()=>host.style.setProperty('--k',String((host.clientWidth||300)/1280))).observe(host);}
 const pics=view.zoom?[]:(view.pics?.length?view.pics:view.candidates||[]);
 el.boardCard.replaceChildren(...[h('div',{class:'tc-flowhead'},h('h3',{text:L('칠판 미리보기','Board preview')}),h('small',{class:'tc-dim',text:bs==='connected'?L('연결됨','connected'):L('연결 대기','waiting')})),host,
  ui.shared?h('div',{class:'tc-sharenow'},h('b',{text:L('현재 칠판에 공유 중','Sharing on the board')}),h('button',{type:'button',class:'tc-btn small',onclick:()=>{ui.shared=null;renderNow();}},L('공유 종료','Stop sharing'))):null,
  pics.length?h('div',{class:'tc-zoomrow'},h('small',{class:'tc-dim',text:L('그림 한 장 크게 보이기','Show one picture large')}),h('div',{class:'tc-zoomlist'},...pics.map(id=>h('button',{type:'button',class:'tc-thumb'+(ui.zoom===id?' sel':''),'aria-pressed':ui.zoom===id,'aria-label':L('칠판에 크게: ','Large on board: ')+picLabel(id),onclick:()=>{ui.zoom=ui.zoom===id?'':id;renderNow();}},h('img',{src:asset(id)?.image||'',alt:''}))),ui.zoom?h('button',{type:'button',class:'tc-btn small',onclick:()=>{ui.zoom='';renderNow();}},L('전체 보기','Show all')):null)):(view.zoom?h('button',{type:'button',class:'tc-btn small',onclick:()=>{ui.zoom='';renderNow();}},L('전체 보기','Show all')):null),
  h('p',{class:'tc-dim tc-boardhelp',text:bs==='blocked'?L('팝업을 허용한 뒤 [칠판 다시 열기]를 눌러 주세요. 탭으로 열렸다면 탭을 밖으로 끌어 별도 창으로 분리하세요.','Allow pop-ups, then press [Reopen board]. If it opened as a tab, drag the tab out into its own window.'):L('칠판 창을 두 번째 화면으로 옮긴 뒤 칠판 창 안의 [전체 화면]을 누르세요. 디스플레이를 ‘확장’으로 설정해야 교사 화면과 칠판이 다르게 보입니다.','Move the board window to the second screen, then press [Full screen] inside it. Set the displays to “Extend” so the teacher screen and board differ.')})].filter(Boolean));}
// ---------- messages & actions ----------
function message(t){const st=$('status');if(st)st.textContent=t;}
function runAction(fn){const s=snap;if(!s?.action)return;return s.action(fn);}
if(I18.onLanguageChange)I18.onLanguageChange(()=>{el.flowSig='';lastSig='';if(active){derive();paintTop();place();renderAll(false);sendBoard(true);}});
// keep the engine's #status line visible inside the console
const st0=$('status');if(st0){const slotWait=setInterval(()=>{if(el.statusSlot){el.statusSlot.append(st0);clearInterval(slotWait);}},50);}
root.TeacherConsole={ui,net,get snap(){return snap;},openBoard,currentView,renderNow};
})(globalThis);
