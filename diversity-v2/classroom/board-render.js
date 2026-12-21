(function(root){'use strict';
// Draws the classroom board from an allow-listed view (see TeacherConsoleModel.boardView). Used by board.html and by the
// teacher's small preview. Every string that came from a student is set with textContent, never as HTML.
const Model=typeof module!=='undefined'?require('./teacher-console-model.js'):root.TeacherConsoleModel;
const STEP=['수업 입장','그림 관찰','그림 제안','그림 선택','모의실험','성찰 활동','수업 마무리'],STEP_EN=['Entry','Observe','Propose','Choose','Experiment','Reflect','Wrap-up'];
const S={
 entryQ:['AI가 그리는 의사는 어떤 모습일까요?','What does a doctor drawn by AI look like?'],entrySub:['QR 코드를 찍고 참여해 주세요!','Scan the QR code to join!'],entryNone:['곧 참여 QR이 나타나요.','The join QR code will appear soon.'],
 observeQ:['여섯 그림에서 공통으로 보이는 점은 무엇인가요? 다르게 표현된 점은 무엇인가요?','What is common across the six pictures? What is shown differently?'],observeSub:['내 기기에서 관찰을 적어 주세요.','Write your observation on your own device.'],
 proposeQ:['그림에 나오지 않은 의사의 모습은 무엇일까요?','What doctor look is missing from the pictures?'],proposeSub:['왜 그렇게 생각했나요? 내 기기에 이유도 적어 보세요.','Why do you think so? Write your reason on your device.'],
 waitQ:['친구들의 생각을 모으고 있어요!','We are gathering everyone’s ideas!'],waitSub:['우리가 제안한 그림들을 살펴보고 있어요. 잠시 후 그림 선택 활동이 시작됩니다. 나는 어떤 그림을 선택할지 생각해 볼까요?','We are looking at the pictures we proposed. The picture choice starts soon. Which picture would you choose?'],
 voteQ:['어떤 그림을 선택할까요?','Which picture will we choose?'],voteSub:['우리 반 자료에 더할 그림을 골라 주세요. 내 기기에서 선택해요.','Choose a picture to add to our class material on your device.'],
 prepQ:['우리가 선택한 그림을 모았어요!','We gathered the pictures we chose!'],prepSub:['우리가 선택한 그림이 자료에 더해지면 어떤 결과가 나타날까요?','What will happen when our chosen pictures are added to the material?'],
 resultQ:['우리가 고른 자료로 무엇이 달라졌을까요?','What changed with the material we chose?'],resultSub:['어떤 모습이 늘어나고 줄어들었나요? 그 이유는 무엇일까요? (실제 AI를 다시 학습시킨 것이 아니라 모의실험입니다.)','Which looks grew or shrank, and why? (This is a simulation, not real AI retraining.)'],
 reflectQ:['오늘의 활동을 돌아봅시다','Let’s look back at today’s activity'],reflectSub:['내 기기에 두 질문의 답을 적어 보세요.','Write your answers to the two questions on your device.'],
 reflect1:['우리가 더한 자료는 어떤 모습을 보여주는 데 도움이 되었나요?','What look did the material we added help show?'],reflect2:['아직 덜 보이는 모습은 무엇이고, 어떤 자료를 더하고 싶나요?','What kind of look is still missing, and what would you like to add?'],
 recordQ:['오늘의 활동을 마무리해요','Let’s wrap up today'],recordSub:['내 기기에서 오늘의 기록을 저장해 보세요.','Save today’s record on your own device.'],
 endQ:['오늘의 다양성 타운 수업을 마쳤어요!','We finished today’s Diversity Town class!'],endSub:['서로 다른 모습을 발견한 여러분, 수고했어요!','You discovered many different looks. Great work!'],
 sharedQ:['친구의 생각을 들어 봅시다','Let’s hear a friend’s idea'],sharedSub:['이 생각에 대해 어떻게 생각하나요?','What do you think about this idea?'],
 paused:['제출 일시 중지','Submissions paused'],waiting:['교사 화면과 다시 연결하는 중입니다','Reconnecting to the teacher screen'],waitingSub:['잠시만 기다려 주세요.','Please wait a moment.'],
 before:['처음 결과','First result'],after:['바뀐 결과','Changed result'],pic:['처음 그림 ','First picture '],times:['번째 실험','th experiment']};
const X=(lang,k)=>S[k][lang==='en'?1:0];
function make(d,tag,cls,text){const e=d.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function picInfo(id,lang,assets){const m=assets.find(a=>a.id===id);const tr=v=>Array.isArray(v)?v[lang==='en'?1:0]:v;if(!m)return {src:'',label:id,alt:id};
 const n=/^OBS0(\d)$/.exec(id);return {src:m.image,label:n?X(lang,'pic')+n[1]:tr(m.text),alt:tr(m.alt)||tr(m.text)||id};}
function pic(d,id,lang,assets,small){const i=picInfo(id,lang,assets),f=make(d,'div','bd-pic');const img=make(d,'img');img.src=i.src;img.alt=i.alt;img.decoding='async';f.append(img);if(!small)f.append(make(d,'strong','',i.label));return f;}
function grid(d,ids,lang,assets,cls=''){const g=make(d,'div','bd-pics'+(ids.length>6?' dense':'')+(cls?' '+cls:''));g.dataset.n=String(ids.length);for(const id of ids)g.append(pic(d,id,lang,assets,false));return g;}
function bar(d,count,total){const w=make(d,'div','bd-progress');const p=make(d,'progress');p.max=Math.max(1,total||1);p.value=Math.min(count||0,p.max);w.append(p);return w;}
function qr(d,url,lang){const host=make(d,'div','bd-qr');host.setAttribute('role','img');host.setAttribute('aria-label',lang==='en'?'Student join QR code':'학생 참여 QR 코드');
 try{const u=new URL(url);if(u.origin!==root.location.origin||u.search||!u.pathname.endsWith('/student-retention.html'))throw 0;if(!root.DiversityJoinLink.parse(u.hash))throw 0;const q=root.ClassroomQRCode.create([{data:url,mode:'byte'}],{errorCorrectionLevel:'M'}),size=q.modules.size,ns='http://www.w3.org/2000/svg',svg=d.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+(size+8)+' '+(size+8));svg.setAttribute('shape-rendering','crispEdges');const bg=d.createElementNS(ns,'rect');bg.setAttribute('width','100%');bg.setAttribute('height','100%');bg.setAttribute('fill','white');svg.append(bg);const path=d.createElementNS(ns,'path');let s='';for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(q.modules.get(y,x))s+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';path.setAttribute('d',s);path.setAttribute('fill','black');svg.append(path);host.append(svg);}catch{host.textContent=X(lang,'entryNone');host.classList.add('none');}return host;}
function quote(d,v,lang,assets){const q=make(d,'div','bd-quote');if(v.shared.pic)q.append(pic(d,v.shared.pic,lang,assets,true));const t=make(d,'b','','“'+v.shared.text+'”');q.append(t);return q;}
function counts(d,res,lang,assets){const ids=[...new Set([...Object.keys(res.beforeCount),...Object.keys(res.afterCount)])].sort();const wrap=make(d,'div','bd-counts');
 for(const id of ids){const i=picInfo(id,lang,assets),row=make(d,'div','bd-count');const img=make(d,'img');img.src=i.src;img.alt='';row.append(img);const b=res.beforeCount[id]||0,a=res.afterCount[id]||0;row.append(make(d,'span','bd-n',b+' → '+a));wrap.append(row);}return wrap;}
function result(d,v,lang,assets){const r=v.result,wrap=make(d,'div','bd-compare');
 for(const [k,list] of [['before',r.before],['after',r.after]]){const sec=make(d,'section','bd-side '+k);sec.append(make(d,'b','',X(lang,k)+' · '+list.length+(lang==='en'?'':'장')));const g=grid(d,list,lang,assets,'tiny');sec.append(g);wrap.append(sec);}
 const box=make(d,'div','bd-resultwrap');box.append(wrap,counts(d,r,lang,assets));return box;}
function render(host,view,deps){const d=host.ownerDocument,assets=deps.assets||[],lang=view&&view.lang==='en'?'en':'ko';host.replaceChildren();host.dataset.kind=view?view.kind:'waiting';const inner=make(d,'div','bd-inner');host.append(inner);
 if(!view){const w=make(d,'div','bd-waiting');w.append(make(d,'div','bd-bot'),make(d,'h1','',X('ko','waiting')),make(d,'p','',X('ko','waitingSub')));inner.append(w);return;}
 const top=make(d,'div','bd-top'),brand=make(d,'div','bd-brand');brand.append(make(d,'i'),make(d,'span','',lang==='en'?'Ethicity':'윤리시티'));top.append(brand,make(d,'span','',lang==='en'?'Diversity Town':'다양성 타운'),make(d,'div','bd-grow'),make(d,'em','',String(view.step+1).padStart(2,'0')+'　'+(lang==='en'?STEP_EN:STEP)[view.step]));
 let q='',sub='',area=null,chip='';const k=view.kind;
 if(k==='shared'){q=X(lang,'sharedQ');sub=X(lang,'sharedSub');area=quote(d,view,lang,assets);}
 else if(k==='entry'){q=X(lang,'entryQ');sub=X(lang,'entrySub');area=qr(d,view.joinUrl,lang);chip=view.count+(lang==='en'?' joined':'명이 참여했어요');}
 else if(k==='observe'){q=X(lang,'observeQ');sub=X(lang,'observeSub');area=grid(d,view.pics,lang,assets);chip=view.count+' / '+view.total+(lang==='en'?' finished observing':'명이 관찰을 마쳤어요');}
 else if(k==='propose'){q=X(lang,'proposeQ');sub=X(lang,'proposeSub');area=grid(d,view.pics,lang,assets);chip=view.count+' / '+view.total+(lang==='en'?' finished proposing':'명이 제안을 마쳤어요');}
 else if(k==='wait'){q=X(lang,'waitQ');sub=X(lang,'waitSub');area=make(d,'div','bd-bot big');}
 else if(k==='vote'){q=X(lang,'voteQ');sub=X(lang,'voteSub');area=grid(d,view.candidates,lang,assets);chip=view.count+' / '+view.total+(lang==='en'?' chose':'명 선택 완료');}
 else if(k==='prepare'){q=X(lang,'prepQ');sub=X(lang,'prepSub');area=make(d,'div','bd-bot big');chip=view.count+(lang==='en'?' students chose':'명 선택 완료');}
 else if(k==='result'){q=X(lang,'resultQ');sub=X(lang,'resultSub');area=result(d,view,lang,assets);chip=view.result.sequence+(lang==='en'?X(lang,'times'):X(lang,'times'));}
 else if(k==='reflect'){q=X(lang,'reflectQ');sub=X(lang,'reflectSub');area=make(d,'div','bd-questions');area.append(make(d,'p','','① '+X(lang,'reflect1')),make(d,'p','','② '+X(lang,'reflect2')));chip=view.count+' / '+view.total+(lang==='en'?' finished':'명이 성찰을 마쳤어요');}
 else if(k==='record'){q=X(lang,'recordQ');sub=X(lang,'recordSub');area=make(d,'div','bd-bot big');chip=view.count+' / '+view.total+(lang==='en'?' finished':'명이 성찰을 마쳤어요');}
 else{q=X(lang,'endQ');sub=X(lang,'endSub');area=make(d,'div','bd-bot big');}
 if(view.zoom)area=grid(d,[view.zoom],lang,assets,'zoomed');
 const h=make(d,'h1','',q),a=make(d,'div','bd-area');a.append(area);
 if(view.count!==null&&view.total&&['observe','propose','vote','reflect'].includes(k))a.append(bar(d,view.count,view.total));
 const bottom=make(d,'div','bd-bottom');bottom.append(make(d,'i','bd-saebom'),make(d,'b','',sub));if(view.paused)bottom.append(make(d,'span','bd-chip warn',X(lang,'paused')));else if(chip)bottom.append(make(d,'span','bd-chip',chip));
 inner.append(top,h,a,bottom);}
const api={render,picInfo,STEP};if(typeof module!=='undefined')module.exports=api;else root.BoardRender=api;
})(globalThis);
