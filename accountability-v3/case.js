(function(){
'use strict';
const ids=['pot','manual','log','company','teacher','minho','gayoung','trial','zone'];
const name=id=>escape(tr(clue(id).label));
const data=()=>state.caseLab??={pick:[],links:[],reflection:''};
// Only links that reveal something count. The student picks what the two clues really show.
const Finds={
 'manual,pot':{fact:['이 작은 화분도 설명서의 “낮은 물건”에 들어갈 수 있어.','This small pot can count as a “low object” in the manual.'],guess:['로봇은 낮은 화분을 절대로 못 봐.','The robot can never see a low pot.'],next:['이 경고를 로봇을 켜는 사람이 잘 알 수 있었을까?','Could the person starting the robot really learn this warning?']},
 'log,trial':{fact:['시험에서도 사고 날에도 로봇이 낮은 것을 피하지 못했어.','In the test and on the day, the robot did not avoid something low.'],guess:['사고 날에도 센서가 화분을 못 본 게 확실해.','It is certain the sensor missed the pot that day.'],next:['못 본 걸까, 보고도 지나간 걸까? 누가 확인할 수 있을까?','Did it miss the pot, or see it and go on? Who can check?']},
 'company,trial':{fact:['회사는 시험에서 놓친 것을 알았고, 그래도 예정한 날에 출시하기로 했어.','The company knew of the miss and still planned to release on schedule.'],guess:['회사는 화분이 깨지기를 바랐어.','The company wanted the pot to break.'],next:['출시 전에 회사는 무엇을 더 할 수 있었을까?','What else could the company have done before release?'],ask:'improve'},
 'manual,trial':{fact:['시험에서 놓쳤는데, 설명서에는 작은 글씨 한 줄로 알렸어.','It missed in testing, and the manual said so in one small line.'],guess:['설명서에는 위험이 하나도 안 적혀 있어.','The manual says nothing about the risk.'],next:['작은 글씨 한 줄이면 충분했을까?','Was one small line enough?'],ask:'warning'},
 'manual,minho':{fact:['민호는 경고를 읽었지만, 로봇이 선반 아래까지 갈 줄은 몰랐대.','Minho read the warning but did not expect the robot to go under the shelf.'],guess:['민호는 경고를 읽지도 않았어.','Minho never read the warning.'],next:['설명서는 로봇이 어디까지 가는지도 알려 줬을까?','Did the manual say where the robot would go?']},
 'gayoung,teacher':{fact:['가영이는 약속은 들었지만 까닭은 듣지 못했어.','Gayoung heard the rule but not the reason.'],guess:['가영이는 위험한 걸 알면서 옮겼어.','Gayoung moved it knowing the danger.'],next:['까닭까지 알았다면 가영이는 어디에 두었을까?','If she had known why, where would Gayoung have put it?'],ask:'delivery'},
 'log,zone':{fact:['로봇은 선반 아래까지 갔고, 지도에는 못 가게 막은 곳이 없었어.','The robot went under the shelf, and no area was blocked on the map.'],guess:['선생님은 지도 기능을 알면서 일부러 안 썼어.','The teacher knew the map feature and chose not to use it.'],next:['이 기능을 누가 알고 있었을까?','Who knew about this feature?']}
};
window.Finds=Finds;
const thought=pair=>data().ideas?.[linkKey(pair)]?.trim()||tr(Finds[linkKey(pair)].next);
const roles=[['가영','Gayoung'],['선생님','Teacher'],['로봇 회사','Company'],['민호','Minho']];
const labels=[['원하는 도움 묻기','Ask what helps'],['작품 둘 곳 정하기','Mark storage'],['로봇 고치기 부탁하기','Ask for a fix'],['청소 전 살피기','Check the floor']];
const role=i=>tr(roles[i]),planText=p=>p.map(i=>tr(labels[i])).join(' · ');
const button=(id,label,cls='',other='')=>`<button type="button" class="${cls}" data-action="lab:${id}" ${other}>${label}</button>`;
function frame(title,tag,body,tools=''){
 $('app').innerHTML=`<section id="caseLab"><div class="labHead"><div><small>${tag}</small><h1 tabindex="-1">${title}</h1></div>${tools}</div>${body}</section>`;
}
function photo(canvas,id){
 if(id==='company'&&canvas.classList.contains('face'))return staffCard(canvas);
 if(id==='trial'||id==='zone'){
 const page=document.createElement('canvas');page.width=960;page.height=640;
 Exhibit.file(page,id==='zone'?1:0,lang);canvas.getContext('2d').drawImage(page,0,0,192,120);return;
 }
 const scene=document.createElement('canvas');scene.width=960;scene.height=640;drawWorld(scene,true);
 const g=canvas.getContext('2d'),o=WORLD.objects.find(x=>x.id===id);
 g.imageSmoothingEnabled=false;
 g.drawImage(scene,2*(o.x-48),2*(o.y-(o.kind==='person'?45:34)),192,120,0,0,192,120);
}
// The company is a person on the token and request cards, standing on the same floor as the others.
function staffCard(canvas){
 const scene=document.createElement('canvas');scene.width=960;scene.height=640;drawWorld(scene,true);
 const g=canvas.getContext('2d'),im=artImage('art-companyStaff',ART.companyStaff);
 g.imageSmoothingEnabled=false;g.drawImage(scene,404,500,192,120,0,0,192,120);
 const paint=()=>g.drawImage(im,68,12,55,94);
 if(im.complete&&im.naturalWidth)paint();else im.decode().then(paint).catch(()=>{});
}
function thread(){
 const svg=$('threads');if(!svg)return;
 const bounds=svg.getBoundingClientRect();
 const pt=id=>{const r=$('pin-'+id).getBoundingClientRect();return [r.left+r.width/2-bounds.left,r.top+r.height/2-bounds.top]};
 const d=data(),lines=d.pick.length===2?[...d.links.filter(p=>linkKey(p)!==linkKey(d.pick)),d.pick]:d.links;
 svg.innerHTML=lines.slice(-4).map(([a,b],index,arr)=>{
 const [x,y]=pt(a),[u,v]=pt(b);
 return `<path opacity="${index===arr.length-1?1:.32}" d="M${x} ${y} Q${(x+u)/2} ${(y+v)/2+16} ${u} ${v}" />`;
 }).join('');
}
window.addEventListener('resize',thread);
function linkKey(pair){return [...pair].sort().join(',')}
function trailCard(pair,ev){
 const d=data(),key=linkKey(pair),f=Finds[key];
 const facts=pair.map(id=>`<div class="fact"><strong>${name(id)}</strong>${evidenceReading(ev.find(e=>e.source===id))}</div>`).join('');
 if(!f){
 const open=Object.keys(Finds).map(k=>k.split(',')).filter(k=>k.some(id=>pair.includes(id)));
 const fresh=open.find(k=>!d.links.some(l=>linkKey(l)===linkKey(k)))||open[0];
 const mine=fresh&&fresh.find(id=>pair.includes(id)),other=fresh&&fresh.find(id=>id!==mine);
 return `<h2>${L('음…','Hmm…')}</h2><p>${L('이 두 단서만으로는 새로 알 수 있는 게 없어.','These two clues do not show anything new together.')}</p>
 ${fresh?`<p class="signal">${L(`‘${name(mine)}’ 사진은 ‘${name(other)}’ 사진과 이어 보면 어때?`,`Try joining “${name(mine)}” with “${name(other)}”.`)}</p>`:''}${facts}`;
 }
 if(!d.links.some(l=>linkKey(l)===key)){
 const choices=['fact','guess'].map(k=>button('answer:'+k,tr(f[k]),'choice'));
 if(key.length%2)choices.reverse();
 return `<h2>${L('확실히 말할 수 있는 건?','What can we say for sure?')}</h2>${facts}${choices.join('')}
 ${d.wrong===key?`<p class="signal" role="alert">${L('두 사진의 말과 다르거나, 아직 알 수 없는 추측이야. 다시 읽어 봐.','That goes against the clues, or is still a guess. Read both again.')}</p>`:''}`;
 }
 const ask=followupQuestions.find(q=>q.id===f.ask&&isQuestionOpen(q)),reply=ask&&ev.find(e=>e.source===followEvidenceId(ask));
 const invite={improve:['회사에 물어보기','Ask the company'],warning:['회사에 물어보기','Ask the company'],delivery:['선생님께 여쭤보기','Ask the teacher']};
 return `<div class="discovery"><b class="stampFind">${L('발견!','Found!')}</b><p>${tr(f.fact)}</p><strong>${tr(f.next)}</strong></div>
 ${ask?reply?`<div class="fact"><strong>${name(ask.who)}</strong>${evidenceReading(reply)}</div>`:button('interview:'+ask.id,tr(invite[ask.id]),'go'):''}
 <details ${d.ideas?.[key]?'open':''}><summary>${L('내 질문을 수첩에 적기','Add my question to the notebook')}</summary>
 <input id="myLead" maxlength="100" aria-label="${L('내 질문','My question')}" placeholder="${L('나는 이게 궁금해…','I wonder…')}" value="${escape(d.ideas?.[key]||'')}"></details>
 <details><summary>${L('두 단서 다시 보기','Review both clues')}</summary>${facts}</details>`;
}
function rememberPair(pair){
 const d=data();
 d.links=d.links.filter(s=>linkKey(s)!==linkKey(pair));d.links.push([...pair]);d.pick=[];
}
function board(){
 const d=data(),ev=sourcesNow(),has=id=>ev.some(e=>e.source===id),pick=d.pick;
 const spoken=id=>followupQuestions.some(q=>q.who===id&&has(followEvidenceId(q)));
 const cards=ids.map(id=>button('pin:'+id,`<i id="pin-${id}"></i>${has(id)||spoken(id)?`<canvas width="192" height="120" data-photo="${id}"></canvas>`:'<b>?</b>'}<span>${name(id)}${!has(id)&&spoken(id)?L(' · 방문하기',' · Visit'):''}</span>`, 'photo '+(has(id)?'found':'missing'),`aria-pressed="${pick.includes(id)}"`)).join('');
 const joined=pick.length===2;
 d.links=d.links.filter(l=>Finds[linkKey(l)]);
 const latest=d.links.at(-1),total=Object.keys(Finds).length;
 const facts=pick.map(id=>`<div class="fact"><strong>${name(id)}</strong>${evidenceReading(ev.find(e=>e.source===id))}</div>`).join('');
 const count=ids.filter(has).length;
 const tip=count<2?L('물음표를 누르면 그곳으로 가요.','Tap a question mark to go there.'):L('관계있어 보이는 사진 두 장을 눌러 봐.','Tap two photos that might belong together.');
 const find=d.found&&ev.find(e=>e.source===d.found);
 frame(L('수사보드','Case board'),`${L('찾은 단서','Clues found')} ${count} &nbsp; / &nbsp; ${L('발견','Discoveries')} ${d.links.length} / ${total}`,
 `<div class="labGrid"><div><div class="cork">${cards}<svg id="threads" aria-hidden="true"></svg></div>
 ${latest?`<div class="caption">★ ${escape(thought(latest))}</div>`:''}</div>
 <aside class="labPaper">
 ${joined?trailCard(pick,ev):`<h2>${find?L('단서를 더 찾았어!','A new clue!'):pick.length?L('무엇과 이어 볼까?','What goes with this?'):d.links.length===total?L('모두 발견했어!','You found them all!'):L('어떤 둘이 이어질까?','Which two belong together?')}</h2>
 ${find?`<div class="fact"><strong>${name(find.source)}</strong>${evidenceReading(find)}</div>`:''}
 <p>${tip}</p>${facts}`}
 ${pick.length?button('clear',L('다시 고르기','Clear selection')):''}
 ${button('decide',L('책임 토큰 놓기 →','Weigh responsibility →'),joined?'':'go')}
 ${docs.some(x=>has(x.id))?`<details><summary>${L('특별 자료 보기','Case files')}</summary>${dossiers()}</details>`:''}
 ${!pick.length&&d.links.length?`<small>${L('발견을 누르면 다시 펼쳐져요.','Tap a discovery to reopen it.')}</small>`+
 d.links.map((s,i)=>button('link:'+i,`<small>${s.map(name).join(' × ')}</small>${escape(tr(Finds[linkKey(s)].fact))}`,'linkNote')).reverse().join(''):''}
 </aside></div>`,button('back',L('교실로 돌아가기','Back to class')));
 if($('myLead'))$('myLead').oninput=e=>{(d.ideas??={})[linkKey(pick)]=e.target.value;persist()};
 document.querySelectorAll('[data-photo]').forEach(c=>photo(c,c.dataset.photo));thread();
 document.fonts.ready.then(thread);
}
const cast=['minho','teacher','company','gayoung'];
const roleLabels=[['로봇을 쓴 민호','Minho · user'],['교실을 맡은 선생님','Teacher · manager'],['로봇을 만든 회사','Robot maker'],['작품을 만든 가영','Gayoung · artist']];
const tasks=[['로봇을 켜기 전에 바닥을 살펴봐 줘.','Check the floor before starting.'],['로봇 지도에 작품이 있는 곳을 표시해 주세요. 그곳은 청소하지 않게요.','Mark the display as a no-clean zone on the robot map.'],['낮은 물건도 볼 수 있게 로봇을 고쳐 주세요. 그전에는 조심할 점을 크게 알려 주세요.','Fix the robot so it can see low objects. Until then, show a large warning.'],['“가영아, 어떤 도움이 필요해?” 하고 먼저 물어볼래.','Ask Gayoung how she would like to be helped.']];
const roleTips=[
 ['나는 청소 당번이야. 로봇을 켜고 멈출 수 있어.','I can start and stop the robot.'],
 ['저는 교실을 맡고 있어요. 로봇이 들어가지 않을 곳을 정할 수 있어요.','I can set the no-clean zones.'],
 ['우리는 로봇의 눈인 센서를 시험하고 고쳐요. 경고가 어떻게 뜰지도 정해요.','We test and fix sensors, and design warnings.'],
 ['전시회에 낼 화분을 만들었어. 내가 어떤 안내를 들었는지도 알아봐 줘.','I made the pot. Find out what I was told.']
];
// Registered in accountability-revision.js, before any saved investigation is restored.
const docs=CASE_DOCS;
const B=(k,t,cls='',attr='')=>`<button type="button" class="${cls}" data-action="v3:${k}" ${attr}>${t}</button>`;
const go=(k,ko,en)=>B(k,L(ko,en)+' →','go');
const coins=n=>`<span class="coins" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
const empty=()=>({n:[0,0,0,0],mark:['','','','']});
const clone=x=>JSON.parse(JSON.stringify(x));
const left=x=>10-x.n.reduce((a,b)=>a+b,0);
const portrait=k=>`<canvas class="face" width="192" height="120" data-photo="${cast[k]}" aria-hidden="true"></canvas>`;
function paintPortraits(){document.querySelectorAll('[data-photo]').forEach(c=>photo(c,c.dataset.photo))}
function poster(){return `<div class="poster"><b>${L('우리 반 점토 전시회','CLASS CLAY SHOW')}</b><span>D − 7</span></div>`}
function dossiers(){
 return `<div class="extraFiles">${docs.map((x,i)=>B('doc:'+i,(sourcesNow().some(e=>e.source===x.id)?'✓ ':'＋ ')+tr(x.label),'file')).join('')}</div>`;
}
function documentView(j){
 const x=docs[j];
 frame(tr(x.label),L('수사보드  /  특별 자료','CASE BOARD  /  FILE'),`<div class="labGrid">
 <div><canvas id="fileArt" width="960" height="640" aria-label="${tr(x.fact)}"></canvas></div>
 <aside class="labPaper"><h2>${L('기록에서 찾은 사실','What the record shows')}</h2><p>${tr(x.fact)}</p>
 <p class="signal">${tr(x.limit)}</p>
 <p>${j?L('민호가 할 수 있는 일과 선생님이 할 수 있는 일은 어떻게 다를까?','Who can set the map?'):L('회사는 이 점을 어떻게 알려야 할까?','How should the company warn people?')}</p>
 ${go('saveDoc:'+j,'수첩에 기록하기','Save clue')}</aside></div>`,B('board',L('돌아가기','Back')));
 Exhibit.file($('fileArt'),j,lang);
}
const statusText=(s,i)=>s.n[i]?L(s.n[i]+'개',s.n[i]+' tokens'):s.mark[i]==='none'?L('책임 없음','None'):s.mark[i]==='wait'?L('모르겠어','Unsure'):L('아직 안 정함','Undecided');
function weigh(first){
 const d=data(),s=d.draft??=clone(d.first||empty()),rem=left(s);
 const sources=sourcesNow();
 const labels=first?L('첫 생각','First thought'):L('조사 뒤 내 생각','After the clues');
 const cards=cast.map((id,i)=>`<article class="weight"><div class="faceWrap">${portrait(i)}<b>${tr(roleLabels[i])}</b></div>
 <div class="weightCoins">${coins(s.n[i])}${!s.n[i]?`<small>${statusText(s,i)}</small>`:''}</div>
 <div class="stepper">${[-1,1].map((step,j)=>(j?`<strong aria-live="polite">${s.n[i]}</strong>`:'')+B(`coin:${i}:${step}`,j?'＋':'−','',`aria-label="${tr(roleLabels[i])} ${j?L('하나 더','add'):L('하나 빼기','remove')}" ${j?!rem?'disabled':'':!s.n[i]?'disabled':''}`)).join('')}</div>
 <div class="choices">${['none','wait'].map((k,j)=>B(`mark:${i}:${k}`,j?L('모르겠어','Unsure'):L('책임 없음','None'),'mini',`aria-pressed="${s.mark[i]===k}"`)).join('')}</div>
 ${first?'':`<small>${L('처음','Before')} · ${d.skipped?L('건너뜀','Skipped'):statusText(d.first||empty(),i)}</small>`}
 <details><summary>${L('내 역할 보기','My role')}</summary><p>${tr(roleTips[i])}</p></details></article>`).join('');
 const proof=sources.find(e=>e.source===d.proof);
 frame(L('책임의 무게','Weigh responsibility'),`01  /  ${labels}`,`
 <div class="scaleBar"><div><h2>${first?L('누가 이 일을 더 챙겼어야 할까?','Who should have taken more care?'):L('단서를 보니 생각이 달라졌어?','Has your view changed?')}</h2>
 <span>${first?L('더 챙겼어야 하는 사람에게 ＋를 눌러. 남겨도 돼. 조사한 뒤 다시 비교해 보자.','Press + for whoever should have taken more care. You may keep some. We will compare after investigating.'):L('그대로 둬도 돼. −로 빼고 다른 사람에게 옮길 수도 있어.','Keep your choice or move tokens with − and +.')}</span></div>
 <div class="purse"><b>${L('남은 토큰','Tokens left')} ${rem} / 10</b>${coins(rem)}</div></div>
 ${first?`<div class="caseOpen"><figure class="accidentCut"><img src="${ART.accident1}" alt="${L('청소로봇이 선반 아래 화분 쪽으로 가요','The robot heads for the pot under the shelf')}"><img class="after" src="${ART.accident2}" alt="${L('청소로봇이 화분을 쳐서 깨졌어요','The robot hits and breaks the pot')}"></figure><div class="strip"><b>${L('가영','Gayoung')}</b> · ${L('청소로봇이 선반 아래 내 화분을 쳐서 깨뜨렸어.','The cleaning robot hit my pot under the shelf and broke it.')} <br><b>${L('민호','Minho')}</b> · ${L('내가 AI 청소로봇을 켰어. 로봇이 알아서 피할 줄 알았어.','I turned on the AI robot. I thought it would avoid things by itself.')}</div></div>`:''}
 ${!first&&s.n[3]>0?`<p class="strip">${sources.some(e=>e.source==='gayoung')?L('가영이가 어떤 안내를 어떻게 알아들었는지 다시 떠올려 봐.','Think again about how Gayoung understood the instruction.'):L('가영이가 어떤 안내를 들었는지 확인했어?','Have you checked what Gayoung was told?')}</p>`:''}
 <div class="personGrid">${cards}</div>
 ${first?'':
 `<section class="reasonBox"><label for="proof">${L('어떤 단서가 마음에 남았어?','Which clue mattered?')}</label>
 <select id="proof"><option value="">${L('단서 하나 고르기','Pick one clue')}</option>${sources.map(e=>`<option ${d.proof===e.source?'selected':''} value="${escape(e.source)}">${name(e.source)}</option>`).join('')}<option value="?" ${d.proof==='?'?'selected':''}>${L('더 알아볼래요','I need to know more')}</option></select>
 ${proof?`<div class="strip">${evidenceReading(proof)}<small>${L('이 단서를 보면 누가 무엇을 알고 있었을까? 누가 막을 수 있었을까?','Who knew about the risk? Who could have prevented it?')}</small></div>`:''}
 ${d.proof==='?'?`<label for="unknownV3">${L('무엇이 더 궁금해? (안 써도 돼)','What else would you like to know? (optional)')}</label><input id="unknownV3" maxlength="160" value="${escape(d.unknown||'')}">`:''}
 <div id="needProof" role="alert"></div></section>`}
 <div class="footV">${first?B('skip',L('아직 모르겠어','I’m unsure')):B('board',L('단서 더 찾기','Find more clues'))}
 ${first?go('begin','조사하러 가기','Investigate'):go('weighed','도울 일 고르기','Choose helpful actions')}</div>`,
 B('undo',L('한 번 되돌리기','Undo'),'mini',d.undo?.length?'':'disabled'));
 paintPortraits();
 if($('proof'))$('proof').onchange=e=>{d.proof=e.target.value;render();($('unknownV3')||$('proof')).focus({preventScroll:true})};
 if($('unknownV3'))$('unknownV3').oninput=e=>{d.unknown=e.target.value;persist()};
}
function plans(){
 const d=data();
 frame(L('해결 작전','Plan of action'),L('01  /  부탁할 일','01  /  REQUESTS'),
 `<p class="strip">${L('지금 누가 도울 수 있을까? 토큰을 많이 받은 사람과 달라도 돼. 먼저 부탁할 일부터 골라 봐.','Who can help now? This can be different from your token choices. Pick a first request.')}</p>
 <div class="tasks">${cast.map((id,i)=>{
 const pos=state.plans.indexOf([3,1,2,0][i]);
 return B('task:'+i,`${portrait(i)}<span><strong>${pos<0?'':pos===0?L('① 먼저 · ','First · '):'✓ '}${tr(roleLabels[i])}</strong>${tr(tasks[i])}</span>`,'task',`aria-pressed="${pos>=0}"`);
 }).join('')}</div>
 <div class="strip">${state.plans.length?state.plans.map(id=>'<div><b>'+name(cast[[3,1,2,0].indexOf(id)])+'</b> · '+tr(roleTips[[3,1,2,0].indexOf(id)])+'</div>').join(''):L('여러 사람에게 부탁할 수 있어. 고른 카드를 다시 누르면 취소돼.','Choose more than one, or tap again to cancel.')}</div>
 <div class="footV">${B('rethink',L('다시 생각하기','Think again'))}${B('send',L('내 부탁 전하기','Make my requests')+' →','go',state.plans.length?'':'disabled')}</div>`);
 paintPortraits();
}
// Transient user intent is never written to the investigation record.
let playRequested=false;
function epilogue(view){
 const d=data(),r=Exhibit.outcome(state.plans);
 const who=L('가영','Gayoung');
 const tag=L('02  /  일주일 뒤','02  /  ONE WEEK LATER');
 if(view==='mail'){
 frame(L('미래에서 온 편지','A letter from the future'),tag,`<div class="mailDesk">
 <div class="envelope"><div class="stamp">7</div><strong>${L('조사원','Detective')} ${escape(nickName(player.nickname))}${L('님께','')}</strong><span>${L('보낸 사람','From')} · ${who}</span></div>
 ${go('open','편지 열어 보기','Open letter')}</div>`);
 return;
 }
 const last=view==='outro';
 const intro=L('조사원님, 저 가영이에요. 오늘은 우리 반 전시회 날이에요! 친구들과 만든 점토 마을을 바닥에 꾸몄어요.','It’s Gayoung! Today is our class show. We built a clay village on the floor.');
 const safe=r.zone||r.minho;
 const care=r.help?L('제 생각을 물어봐 줘서 고마워요. 깨진 조각도 간직하고 싶어서 친구들과 조각을 모아 꽃 그림을 만들었어요.','Thank you for asking. I wanted to keep the pieces, so we made a flower mosaic together.'):L('제 화분은 어떻게 하면 좋을지 더 생각해 보려고 해요.','I am still thinking about what to do with my pot.');
 const company=L('회사에서 답장이 왔어요. 낮은 물건도 보게 고치겠대요. 아직은 고치는 중이라, 조심할 점을 그림으로 크게 보냈어요.','The company wrote back. They will fix the robot. It is not ready yet, so they sent a large picture warning.');
 const user=L('민호는 청소 전에 바닥부터 살펴보기로 했어요.','Minho agreed to check the floor before cleaning.');
 const route=r.zone?L('선생님이 로봇 지도에 점토 마을을 표시했어요. “이곳은 청소하지 마!” 하고요.','Our teacher marked the clay village on the robot map as a no-clean zone.'):r.minho?L('민호가 바닥을 살피다 점토 마을을 봤어요. 그래서 로봇을 켜지 않고 우리가 손으로 쓸었어요.','Minho saw the village while checking, so we left the robot off and swept by hand.'):L('로봇이 점토 마을 쪽으로 왔어요! 제가 보고 급히 멈췄어요. 아슬아슬했어요.','The robot headed for the village! I saw it and stopped it just in time.');
 const small=safe?L('청소가 끝났어요. 점토 마을은 그대로예요!','Cleaning is done, and the clay village is safe!'):r.company?L('회사는 아직 로봇을 고치는 중이에요. 다음 청소 때 누가 멈출지는 아직 못 정했어요.','The company is still fixing the robot. Who will stop it next time?'):L('이번에는 겨우 멈췄어요. 다음 청소가 아직 걱정돼요.','We only just stopped it. I am still worried about next time.');
 const animation=view==='film',preview=view==='preview';
 const still=!playRequested&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const playLabel=L('▶ 청소 장면 재생','▶ Play cleaning scene');
 frame(preview?L('다른 방법 상상하기','Imagine another way'):L('우리 반 점토 전시회','Our clay show'),tag,
 `<div class="labGrid"><div><canvas id="exhibitScreen" width="960" height="640" aria-label="${escape(preview?L('청소 금지 구역을 표시했을 때의 모습','Example no-clean zone'):route)}"></canvas>
 <div class="caption">${preview?L('상상한 모습이에요. 내 기록은 그대로예요.','A possible outcome. Your record stays the same.'):last?L('전시회가 시작됐어요.','The show begins.'):animation?L('점토 마을 주변을 살펴봐요.','Watch the path around the village.'):L('일주일 뒤 · 우리 교실','A week later · our classroom')}</div></div>
 <aside class="labPaper letterSheet"><h2>${preview?L('선생님이 구역을 정한다면?','What if the teacher sets the zone?'):L('가영이의 편지','From Gayoung')}</h2>
 ${preview?'':faceArt('gayoung',view==='outro'?(safe?2:0):view==='film'?(safe?1:0):1)}
 ${preview?`<p>${L('로봇이 작품을 스스로 알아본 걸까요? 지도에 표시한 곳을 피해 가는 모습을 보세요.','Did it recognize the artwork? Watch it follow the map.')}</p>${go('finish','수첩으로 돌아가기','Return to notebook')}${B('preview',still?playLabel:L('다시 보기','Replay'))}`:
 last?`<p class="signal">${small}</p><p>${care}</p><p>${L('조사원님, 제 이야기를 들어 줘서 고마워요!','Thanks for listening!')}</p>${go('finish','사건 수첩 펼치기','Open case notes')}${safe?'':B('planAgain',L('부탁 다시 골라 보기','Choose requests again'))}${B('film',L('▶ 장면 다시 보기','▶ Replay scene'))}`:
 animation?`<p>${route}</p><p class="signal">${r.zone?L('로봇이 어디로 갈지 지켜봐 주세요!','Watch where it goes!'):r.minho?L('켜기 전에 살핀 덕분이에요.','Checking first made the difference.'):L('오늘 작품을 지킬 방법은 미리 정하지 못했어요.','We had no plan to protect the artwork today.')}</p>
 ${go('outro','편지 마저 읽기','Read on')}${B('film',still?playLabel:L('▶ 다시 보기','▶ Replay'))}`:
 `<p>${intro}</p>${r.company?`<p>${company}</p>`:''}${r.minho?`<p>${user}</p>`:''}
 <strong>${L('그런데 청소할 시간이 됐어요…','Then it was time to clean…')}</strong>${go('film','▶ 청소 장면 재생','▶ Play cleaning scene')}${matchMedia('(prefers-reduced-motion: reduce)').matches?B('stillFilm',L('움직임 없이 보기','View without motion')):''}`}
 </aside></div>`);
 Exhibit.play($('exhibitScreen'),preview?{...r,zone:true}:r,view,lang,playRequested);
}
// Build both exports from the current decision, without player metadata or earlier attempts.
function decisionCard(){
 const d=data(),title=L('깨진 화분 사건 · 내 결정 카드','The broken pot · My decision');
 const tokens=cast.map((id,i)=>tr(clue(id).label)+'   '+(d.skipped?'':statusText(d.first,i)+' → ')+statusText(d.final,i));
 const groups=[[d.skipped?L('책임 토큰 (처음은 건너뜀)','Tokens (first round skipped)'):L('책임 토큰 (처음 → 조사 뒤)','Tokens (before → after)'),tokens]];
 if(d.proof==='?')groups.push([L('더 알고 싶은 점','What I still wonder'),[(d.unknown||'').trim()||L('아직 더 알아보고 싶어요.','I want to find out more.')]]);
 else if(d.proof)groups.push([L('내가 고른 단서','My clue'),[tr(clue(d.proof).label)]]);
 const why=$('whyV3').value.trim();
 if(why)groups.push([L('내가 이렇게 생각한 까닭','My reason'),why.split(/\r?\n/)]);
 groups.push([L('내가 고른 해결 방법','My requests'),state.plans.map(n=>{
  const i=[3,1,2,0].indexOf(n);
  return '• '+tr(roleLabels[i])+' · '+tr(tasks[i]);
 })]);
 return {title,groups};
}
function cardImage({title,groups}){
 const c=document.createElement('canvas'),g=c.getContext('2d');
 const font='32px "Malgun Gothic", sans-serif',ink='#214e45';
 c.width=1080;g.font=font;
 let y=185;
 const lines=[];
 for(const [heading,items] of groups){
  lines.push([heading,y,true]);y+=56;
  for(const item of items){
   let line='';
   const flush=()=>{lines.push([line,y,false]);line='';y+=49};
   for(const word of item.match(/\S+\s*|\s+/gu)||[]){
    if(line&&g.measureText(line+word).width>944)flush();
    for(const ch of word){
     if(g.measureText(line+ch).width>944)flush();
     line+=ch;
    }
   }
   flush();
  }
  y+=28;
 }
 c.height=y+12;
 g.fillStyle='#fffbed';g.fillRect(0,0,c.width,c.height);
 g.fillStyle=ink;g.fillRect(0,0,c.width,118);
 g.lineWidth=8;g.strokeStyle=ink;g.strokeRect(4,4,c.width-8,c.height-8);
 g.fillStyle='#fffbed';g.font='bold 44px "Malgun Gothic", sans-serif';g.fillText(title,58,75,830);
 const robot=artImage('art-robot',ART.robot);
 if(robot.naturalWidth){g.imageSmoothingEnabled=false;g.drawImage(robot,0,0,64,48,912,11,128,96)}
 for(const [line,top,bold] of lines){
  if(bold){g.fillStyle='#f4cd68';g.fillRect(36,top-27,10,28)}
  g.font=(bold?'bold ':'')+font;g.fillStyle=bold?'#913f28':ink;g.fillText(line,60,top,960);
 }
 return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PNG')),'image/png'));
}
async function shareDecision(mode){
 const status=$('cardStatus'),field=$('cardText'),card=decisionCard();
 field.hidden=true;status.textContent='';
 if(mode==='text'){
  field.value=[card.title,...card.groups.map(([k,v])=>[k,...v].join('\n'))].join('\n\n');
  try{
   await navigator.clipboard.writeText(field.value);
   status.textContent=L('글을 복사했어요. 원하는 곳에 붙여 넣으세요.','Text copied. You can paste it now.');
  }catch{
   field.hidden=false;field.focus();field.select();
   status.textContent=L('아래 글을 선택하고 직접 복사해 주세요.','Select and copy the text below.');
  }
  return;
 }
 try{
  if(mode==='image'){
   if(!navigator.clipboard?.write||!window.ClipboardItem)throw new Error('Clipboard');
   await navigator.clipboard.write([new ClipboardItem({'image/png':cardImage(card)})]);
   status.textContent=L('그림을 복사했어요. 원하는 곳에 붙여 넣으세요.','Image copied. You can paste it now.');
  }else{
   download(await cardImage(card),L('내_결정_카드.png','my-decision.png'));
   status.textContent=L('결정 카드를 PNG 그림으로 저장해요.','Downloading your card as a PNG.');
  }
 }catch{
  status.textContent=mode==='image'?L('그림 복사가 안 돼요. ‘이미지 저장’을 눌러 주세요.','Cannot copy the image. Choose Save image.'):L('저장하지 못했어요. ‘글 복사’를 눌러 주세요.','Cannot save. Choose Copy text.');
 }
}
function summary(){
 const d=data(),s=d.final;
 const proof=sourcesNow().find(e=>e.source===d.proof);
 const plan=state.plans.map(n=>[3,1,2,0].indexOf(n));
 frame(L('내 사건 수첩','My case notes'),L('CASE 01  /  조사 완료','CASE 01  /  COMPLETE'),
 `<div class="reportGrid"><section class="labPaper"><h2>${L('책임의 무게','My tokens')}</h2>
 <table><thead><tr><th>${L('인물','Role')}</th><th>${L('처음','Before')}</th><th>${L('조사 뒤','After')}</th></tr></thead><tbody>${cast.map((id,i)=>`<tr><th>${name(id)}</th><td>${d.skipped?L('건너뜀','Skipped'):statusText(d.first,i)}</td><td>${statusText(s,i)}</td></tr>`).join('')}</tbody></table>
 <small>${L('토큰은 내 생각을 보여 줘요. 점수가 아니에요.','Tokens show your view. They are not scores.')}</small>
 <details><summary>${L('내가 부탁한 일','My requests')}</summary>${plan.map(i=>`<p>${tr(roleLabels[i])} · ${tr(tasks[i])}</p>`).join('')}</details></section>
 <section class="labPaper"><h2>${L('내가 고른 까닭','Why I chose this')}</h2>
 <div class="fact">${proof?`<b>${name(d.proof)}</b>${evidenceReading(proof)}`:escape(d.unknown||L('아직 더 알아보고 싶어요.','I want to find out more.'))}</div>
 <strong>→ ${tr(roleLabels[plan[0]])}</strong>${tr(tasks[plan[0]])}
 <label for="whyV3">${d.skipped?L('처음 생각은 건너뛰었지. 지금 생각을 받쳐 주는 단서는 뭐야?','You skipped your first idea. Which clue supports your view now?'):JSON.stringify(d.first)===JSON.stringify(s)?L('처음 생각을 그대로 뒀네. 어떤 단서가 그 생각을 받쳐 줘?','You kept your first idea. Which clue supports it?'):L('처음 생각이 달라졌네! 어떤 단서 때문이야?','Your first idea changed! Which clue did it?')}</label>
 <textarea rows="2" id="whyV3" maxlength="300" placeholder="${L('내가 찾은 단서는 … 그래서 …','My clue was … so …')}">${escape(d.reflection)}</textarea>
 <small id="written" role="status">${saveProblem?L('저장할 수 없어요.','Could not save.'):L('이 탭에 자동 저장돼요.','Saved in this tab.')}</small></section></div>
 <div class="strip"><strong>${L('일주일 뒤','One week later')}</strong> · ${state.plans.includes(1)?L('선생님이 지도에 표시해 줘서 로봇이 마을을 돌아갔어요.','The robot used the teacher’s map to avoid the village.'):state.plans.includes(3)?L('민호가 바닥을 살핀 뒤 친구들이 직접 청소했어요.','Minho checked the floor and we swept by hand.'):L('로봇이 마을 앞에서 급히 멈췄어요. 다음 청소 준비는 아직이에요.','The robot was stopped just in time. Next time is not planned yet.')} ${state.plans.includes(0)?L('가영이는 친구들과 화분 조각으로 꽃 그림을 만들었어요.','Gayoung and friends made a mosaic.'):L('가영이는 화분을 어떻게 할지 아직 생각 중이에요.','Gayoung is still deciding about the pot.')}</div>
 <section class="strip cardShare"><h2>${L('내 결정 카드','My decision card')}</h2>
 <div class="cardButtons">${B('card:text',L('글 복사','Copy text'),'primary')}${B('card:image',L('그림 복사','Copy image'))}${B('card:save',L('이미지 저장','Save image'))}</div>
 <small id="cardStatus" role="status">${L('내가 쓴 글에 이름이나 연락처가 없는지 살펴봐요.','Check your writing for personal details before sharing.')}</small>
 <textarea hidden readonly rows="6" id="cardText" aria-label="${L('복사할 글','Text to copy')}"></textarea></section>
 <div class="cardButtons">${B('again',L('가영이 편지 다시 보기','Read again'))}${!state.plans.includes(1)?B('preview',L('다른 청소 방법 보기','See another way')):''}${B('planAgain',L('다른 부탁 해 보기','Change requests'))}</div>
 <details class="strip"><summary>${L('더보기','More')}</summary><div class="cardButtons">${btn(L('전체 조사 기록 저장 (JSON)','Download full record (JSON)'),'json')}${btn(L('내가 편지 쓰기','Write a letter'),'letter-open')}${btn(L('새 조사 시작','Start a new case'),'revision-new')}</div></details>`);
 const cardHint=$('cardStatus').textContent;
 $('whyV3').oninput=e=>{d.reflection=e.target.value;$('cardText').hidden=true;$('cardStatus').textContent=cardHint;persist();$('written').textContent=saveProblem?L('저장할 수 없어요.','Could not save.'):L('수첩에 적었어요.','Saved.')};
}
function renderV3(v){
 if(v==='first'||v==='second')return weigh(v==='first');
 if(v==='plan')return plans();
 if(v==='trial'||v==='zone')return documentView(v==='trial'?0:1);
 return epilogue(v);
}
function v3act(action){
 const [cmd,val,arg]=action.split(':'),i=Number(val),d=data(),s=d.draft;
 if(cmd==='card')return shareDecision(val);
 if(['coin','mark','undo'].includes(cmd)){
 const y=scrollY;d.undo??=[];
 if(cmd==='undo'){if(d.undo.length)d.draft=d.undo.pop()}
 else{
 d.undo.push(clone(s));if(d.undo.length>40)d.undo.shift();
 if(cmd==='coin'){if(+arg===1&&left(s)>0||+arg===-1&&s.n[i]>0)s.n[i]+=+arg;s.mark[i]=''}
 else{s.n[i]=0;s.mark[i]=s.mark[i]===arg?'':arg}
 }
 render();window.scrollTo(0,y);document.querySelector('[data-action="v3:'+action+'"]:not(:disabled)')?.focus({preventScroll:true});return;
 }
 if(cmd==='skip'||cmd==='begin'){
 d.skipped=cmd==='skip'||left(s)===10&&s.mark.every(m=>!m);
 d.first=d.skipped?empty():clone(s);d.draft=clone(d.first);d.undo=[];d.view='';
 state.phase='review';state.target=null;ensureNote();persist();return show('');
 }
 if(cmd==='weighed'){
 if(!d.proof){
 $('needProof').textContent=L('단서를 하나 고르거나 ‘더 알아볼래요’를 골라.','Pick a clue, or “I need to know more”.');
 $('proof').focus();return;
 }
 d.final=clone(s);const deferred=d.proof==='?';
 const evidence=clone(sourcesNow().filter(e=>e.source===d.proof));
 judgments.push({round:2,at:new Date().toISOString(),sources:evidence.map(e=>e.source),evidence,reason:deferred?'':tr(evidence[0].fact),unknown:deferred?(d.unknown||L('아직 더 알아보고 싶어요.','I want to find out more.')):'',judgment:'',deferred,question:note().text,tokens:clone(s)});
 state.choices[2]=deferred?'deferred':'reasoned';return show('plan');
 }
 if(cmd==='rethink')return show('second');
 if(cmd==='task'){
 const n=[3,1,2,0][i];state.plans=state.plans.includes(n)?state.plans.filter(x=>x!==n):[...state.plans,n];
 render();document.querySelector('[data-action="v3:task:'+i+'"]')?.focus({preventScroll:true});return;
 }
 if(cmd==='doc')return show(docs[i].id);
 if(cmd==='saveDoc'){
 const item=docs[i];
 if(!sourcesNow().some(e=>e.source===item.id))ensureNote().evidence.push({source:item.id,fact:item.fact,limit:item.limit,marked:[],kind:'record',at:new Date().toISOString()});
 d.found=item.id;return show('board');
 }
 if(cmd==='board')return show('board');
 if(cmd==='send'&&state.plans.length){
 window.EthicityMusic?.chime();
 if(d.requests&&d.requests.join()!==state.plans.join()){
 (d.history??=[]).push({requests:d.requests,outcome:d.outcome,reflection:d.reflection});
 d.reflection='';
 }
 d.requests=state.plans.slice();d.outcome=Exhibit.outcome(d.requests);
 return show('mail');
 }
 if(cmd==='stillFilm')return show('film');
 if(cmd==='film'||cmd==='preview'){
  playRequested=true;
  try{
   if(cmd==='preview'){state.screen='play';state.phase='review'}
   return show(cmd);
  }finally{playRequested=false}
 }
 if(cmd==='again'||cmd==='planAgain'){
 state.screen='play';state.phase='review';
 if(cmd==='planAgain'){state.simpleCompleted=false;return show('plan')}
 return show('mail');
 }
 if(['open','outro'].includes(cmd))return show(cmd);
 if(cmd==='finish'){state.screen='end';state.simpleCompleted=true;endState().stage='summary';return show('')}
}

const play=renderPlay,start=renderStart,end=renderEnd,previous=act,log=logData,priorPanel=renderPanel;
renderStart=function(){
 start();
 const tag=document.querySelector('.introGrid .eyebrow');
 const art=document.querySelector('.introArt');if(art)art.insertAdjacentHTML('beforeend',poster());
 if(tag)tag.textContent=L('CASE 01  /  전시회 일주일 전','CASE 01  /  ONE WEEK BEFORE THE SHOW');
};
renderPlay=function(){
 const d=data();
 if(d.view==='board')return board();
 if(d.view)return renderV3(d.view);
 play();
 const choices=document.querySelector('.simpleChoices');
 if(choices){
 const n=sourcesNow().length;
 const q=document.querySelector('.flowRail .questionText');
 if(q&&!state.caseQuestion?.text)q.textContent=L('누가 미리 막을 수 있었을까?','Who could have prevented it?');
 choices.insertAdjacentHTML('afterbegin',button('board',L('수사보드 열기','Open case board')+`  ·  ${n}`,'boardOpen'));
 const decide=choices.querySelector('[data-action="decision"]');
 if(!n){
 $('nextAction').hidden=true;
 if(decide){decide.disabled=true;decide.textContent=L('단서를 하나 찾으면 토큰을 놓을 수 있어','Find one clue to place tokens')}
 if(state.phase!=='explore')$('current-task-text').textContent=L('! 표시가 있는 곳을 눌러 봐. 걸어가서 조사해.','Tap a ! mark. You will walk there and look.');
 }else if(state.phase==='review'){
 choices.querySelector('.boardOpen')?.remove();
 $('nextAction').dataset.action='lab:board';
 $('nextAction').textContent=L('수사보드 열기','Open case board');
 $('current-task-text').textContent=L('! 표시를 더 조사하거나, 수사보드에서 단서를 이어 봐.','Check more ! marks, or connect clues on your board.');
 }
 }
};
renderPanel=function(){
 if(panel==='help'&&state.caseLab?.view){
 const stage=state.caseLab.view;
 const how=stage==='board'?L('물음표를 누르면 단서를 찾을 수 있어요. 사진 두 장을 누르면 질문이 생겨요. 단서를 다 찾지 않아도 돼요.','Open a question mark or connect two photos. You can stop at any time.'):
 ['first','second'].includes(stage)?L('＋로 하나 놓고 −로 하나 빼요. 남겨도 괜찮아요. 아직 모르겠다면 ‘모르겠어’를 눌러요. 처음과 생각이 같아도 돼요.','Use + and −. You can leave tokens, be unsure or keep your view.'):
 stage==='plan'?L('먼저 부탁할 일 하나를 골라요. 더 고르거나 다시 눌러 취소할 수 있어요.','Choose a first request. Add others or tap again to remove one.'):
 L('내가 부탁한 일이 무엇을 바꿨는지 찾아봐요.','Look for what changed after your requests.');
 return dialog(L('도움','Help'),'<p>'+how+'</p>',btn(L('돌아가기','Back'),'close','primary'));
 }
 if(panel==='followup'&&state.caseLab?.view==='board'){
 const q=followupQuestions.find(item=>item.id===state.followupOpen);
 if(q){
 const source=prerequisiteEvidence(q);
 dialog(L('단서를 들고 찾아갔어요','Following a clue'),
 '<h3>'+escape(uiCopy(q.question))+'</h3>'+speaker(q.who,uiCopy(q.quote))+
 '<details><summary>'+L('처음 찾은 단서 보기','Review the first clue')+'</summary>'+evidenceReading(source)+'</details>'+
 '<p>'+L('이 말을 듣고 무엇을 알게 됐나요?','What did you learn from this?')+'</p>',
 btn(L('대답을 수첩에 붙이기','Save this answer'),'record-follow:'+q.id,'primary'));
 return;
 }
 }
 priorPanel();
 const d=state.caseLab;
};
renderEnd=function(){
 if(data().final&&['summary','record'].includes(endState().stage))return summary();
 end();
};
logData=function(){return {...log(),edition:'exhibit-v3',caseLab:state.caseLab}};
function show(view){
 window.EthicityMusic?.theme(['mail','open','film','outro','preview'].includes(view)||state.screen==='end');
 data().view=view;render();persist();
 document.querySelector('#caseLab h1')?.focus({preventScroll:true});window.scrollTo(0,0);
}
act=function(action){
 if(action.startsWith('v3:')&&state.screen==='play'&&window.EthicityMusic?.status==='idle')window.EthicityMusic.start();
 if(action==='start'){
 window.EthicityMusic?.theme(false);
 previous(action);closePanel();state.phase='review';state.caseLab=null;
 return show('first');
 }
 if(action==='decision'&&!sourcesNow().length){
 if(panel)closePanel();return show('board');
 }
 if(action==='decision'||action==='revision-revisit'){
 if(panel)closePanel();state.screen='play';state.phase='review';state.simpleCompleted=false;
 return show('second');
 }
 if(action.startsWith('v3:'))return v3act(action.slice(3));
 if(!action.startsWith('lab:')){
 const recording=state.caseLab?.view==='board'&&panel==='followup'&&action.startsWith('record-follow:');
 const target=state.caseLab?.following,record=action==='record'&&panel==='activity'&&state.target===target;
 const result=previous(action);
 if(recording){
 const q=followupQuestions.find(x=>x.id===action.split(':')[1]);
 if(q&&sourcesNow().some(e=>e.source===followEvidenceId(q))){
 closePanel();data().found=followEvidenceId(q);return show('board');
 }
 }
 if(record&&target&&!panel&&sourcesNow().some(e=>e.source===target)){
   data().following=null;data().found=target;return show('board');
 }
 return result;
 }
 const [,cmd,v]=action.split(':'),d=data();
 if(cmd==='board'){d.found=null;explorer.route=[];explorer.keys.clear();return show('board')}
 if(cmd==='back')return show('');
 if(cmd==='decide')return act('decision');
 d.found=null;
 if(cmd==='interview'){render();persist();return previous('ask-follow:'+v);}
 if(cmd==='answer'&&d.pick.length===2){
 const key=linkKey(d.pick);if(!Finds[key])return;
 if(v==='fact'){const pick=[...d.pick];rememberPair(pick);d.pick=pick;d.wrong=null;window.EthicityMusic?.chime()}else d.wrong=key;
 persist();render();document.querySelector('.discovery, .labPaper .signal')?.scrollIntoView({block:'nearest'});return;
 }
 if(cmd==='pin'){
 d.following=null;
 if(['trial','zone'].includes(v)&&!sourcesNow().some(e=>e.source===v))return show(v);
 if(!sourcesNow().some(e=>e.source===v)){
 d.view='';selectSource(v);persist();return;
 }
 d.wrong=null;d.pick=d.pick.includes(v)?d.pick.filter(x=>x!==v):[...d.pick.slice(-1),v];
 }
 if(cmd==='clear')d.pick=[];
 if(cmd==='link')d.pick=[...d.links[+v]];
 const y=scrollY;render();window.scrollTo(0,y);
 if(cmd==='link')document.querySelector('.cork')?.scrollIntoView({block:'nearest'});
 if(cmd==='link'||(cmd==='pin'&&d.pick.length===2))document.querySelector('.labPaper')?.scrollIntoView({block:'nearest'});
 const el=document.querySelector(`[data-action="${action}"]`);
 if(el)el.focus({preventScroll:true});
};
window.EthicityMusic?.theme(['mail','open','film','outro','preview'].includes(state.caseLab?.view)||state.screen==='end');
render();
if(state.screen!=='start'&&state.followupOpen&&followState()[state.followupOpen]?.asked)openPanel('followup');
for(const k in ART)artImage('art-'+k,ART[k]);
Promise.allSettled(Object.values(artImages).map(im=>im.decode())).then(()=>{
 document.querySelectorAll('[data-photo]').forEach(c=>photo(c,c.dataset.photo));
 if(state.caseLab?.view==='first'||state.caseLab?.view==='second'||state.caseLab?.view==='plan')paintPortraits();
});

})();
