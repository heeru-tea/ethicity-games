(function(root){'use strict';
// Student "save my record" for the diversity classroom: one JSON file and one PNG card, built only
// from the signed-in student's own saved data. No uid, room or session id leaves the page.
const FORMAT='ethicity-diversity-student-record',VERSION=1;
const L=(ko,en)=>root.DiversityI18n?.L?root.DiversityI18n.L(ko,en):ko;

function reflectionParts(text=''){const m=/^\[두 질문 v1\]\n1\. ([\s\S]*)\n2\. ([\s\S]*)$/.exec(String(text||''));return m?{answer1:m[1],answer2:m[2]}:{answer1:String(text||''),answer2:''};}
function observationParts(text=''){const m=/^공통점:\n([\s\S]*)\n차이점:\n([\s\S]*)$/.exec(String(text||''));return m?{common:m[1],difference:m[2]}:{common:String(text||''),difference:''};}

// raw: {number, observation, proposal:{current,review}, reflection, choiceAssetId}; picture(id) -> {label,image}|null
function build(raw,picture=()=>null,now=new Date()){const pic=id=>id?{id,label:picture(id)?.label||id}:null;
 const cur=raw.proposal?.current,rv=raw.proposal?.review,fresh=!!cur&&rv?.version===cur.version;
 const obs=raw.observation?{...observationParts(raw.observation.text),evidencePicture:pic(raw.observation.evidence)}:null;
 return {format:FORMAT,version:VERSION,game:'윤리시티 · 다양성 타운 (AI 그림을 고쳐줘)',savedAt:now.toISOString(),studentNumber:raw.number?String(raw.number):'',
  observation:obs,
  proposal:cur?{text:cur.text||'',reason:cur.reason||'',picture:pic(cur.imageId),submittedVersion:cur.version,teacherReview:fresh?rv.status:'pending'}:null,
  choice:raw.choiceAssetId?pic(raw.choiceAssetId):null,
  reflection:raw.reflection?{...reflectionParts(raw.reflection.text)}:null};}

function localDay(iso){const d=new Date(iso),z=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate());}
function fileBase(record){return L('윤리시티_다양성_내기록','ethicity_diversity_my_record')+(record.studentNumber?'_'+record.studentNumber+L('번',''):'')+'_'+localDay(record.savedAt);}
function save(blob,name,doc=root.document){const url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return name;}
function json(record,doc){return save(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),fileBase(record)+'.json',doc);}

// Korean has no spaces to break on reliably, so wrap per character, preferring a space when one is near.
function wrap(measure,text,width){const out=[];for(const para of String(text||'').split('\n')){let line='';for(const ch of para){if(measure(line+ch)>width&&line){const cut=line.lastIndexOf(' ');if(cut>line.length*0.6){out.push(line.slice(0,cut));line=line.slice(cut+1)+ch;}else{out.push(line);line=ch;}}else line+=ch;}out.push(line);}return out;}
const reviewText=s=>({approved:L('선생님 승인','Approved by teacher'),hold:L('보류','Held'),revise:L('수정 요청','Revision requested'),pending:L('검토 중','Under review')})[s]||s;
function loadImage(src){return new Promise(res=>{if(!src)return res(null);const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=src;});}

async function image(record,picture=()=>null,doc=root.document){
 const W=1080,P=56,TW=W-P*2,font='"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif';
 const c=doc.createElement('canvas'),g=c.getContext('2d');
 const ids=[record.observation?.evidencePicture?.id,record.proposal?.picture?.id,record.choice?.id].filter(Boolean);
 const imgs=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await loadImage(picture(id)?.image)])));
 // Layout as a list of blocks, measured first so the canvas height fits the content.
 const blocks=[];const head=(t)=>blocks.push({k:'head',t});const text=(t,o={})=>blocks.push({k:'text',t,...o});const pic=(p)=>p&&blocks.push({k:'pic',p});
 if(record.observation){head(L('1. 내가 살펴본 점','1. What I noticed'));text(L('같은 점: ','Same: ')+record.observation.common);if(record.observation.difference)text(L('다른 점: ','Different: ')+record.observation.difference);pic(record.observation.evidencePicture);}
 if(record.proposal){head(L('2. 내가 더하고 싶은 모습','2. What I want to add'));text(record.proposal.text,{bold:true});text(L('이유: ','Reason: ')+record.proposal.reason);text(reviewText(record.proposal.teacherReview),{small:true});pic(record.proposal.picture);}
 if(record.choice){head(L('3. 우리 반 자료에 고른 그림','3. Picture I chose for our class'));pic(record.choice);}
 if(record.reflection){head(L('4. 돌아보기','4. Looking back'));text(L('도움이 된 점: ','What helped: ')+record.reflection.answer1);if(record.reflection.answer2)text(L('더하고 싶은 자료: ','What to add next: ')+record.reflection.answer2);}
 const sizes={head:34,text:28,small:24},lh=s=>Math.round(s*1.5),PH=220;
 const measureWith=(s,b)=>{g.font=(b?'700 ':'400 ')+s+'px '+font;return t=>g.measureText(t).width;};
 let h=P+150;for(const b of blocks){if(b.k==='head')h+=lh(sizes.head)+18;else if(b.k==='pic')h+=PH+56;else{const s=b.small?sizes.small:sizes.text;b.lines=wrap(measureWith(s,b.bold),b.t,TW);h+=b.lines.length*lh(s)+8;}}
 h+=P+40;c.width=W;c.height=Math.max(h,600);
 g.fillStyle='#fffaf0';g.fillRect(0,0,W,c.height);g.strokeStyle='#2f4f46';g.lineWidth=8;g.strokeRect(12,12,W-24,c.height-24);
 g.fillStyle='#2f4f46';g.textBaseline='top';g.font='700 44px '+font;g.fillText(L('윤리시티 · 나의 활동 기록','Ethicity · My activity record'),P,P);
 g.font='400 26px '+font;g.fillStyle='#4a5a55';g.fillText(L('다양성 타운 · AI 그림을 고쳐줘','Diversity Town · Fix the AI picture')+(record.studentNumber?' · '+L(record.studentNumber+'번','No. '+record.studentNumber):'')+' · '+localDay(record.savedAt),P,P+64);
 let y=P+150;
 for(const b of blocks){if(b.k==='head'){y+=10;g.fillStyle='#2f4f46';g.font='700 '+sizes.head+'px '+font;g.fillText(b.t,P,y);y+=lh(sizes.head)+8;}
  else if(b.k==='pic'){const im=imgs[b.p.id];g.fillStyle='#eef2f4';g.fillRect(P,y,PH*1.25,PH);if(im){const r=Math.min(PH*1.25/im.width,PH/im.height),w=im.width*r,hh=im.height*r;g.drawImage(im,P+(PH*1.25-w)/2,y+(PH-hh)/2,w,hh);}g.fillStyle='#4a5a55';g.font='400 22px '+font;g.fillText(b.p.label,P,y+PH+10);y+=PH+56;}
  else{const s=b.small?sizes.small:sizes.text;g.fillStyle=b.small?'#6b5a00':'#1f2a27';g.font=(b.bold?'700 ':'400 ')+s+'px '+font;for(const line of b.lines){g.fillText(line,P,y);y+=lh(s);}y+=8;}}
 g.fillStyle='#8a958f';g.font='400 20px '+font;g.fillText(L('개인정보 없이 내가 쓴 글만 담았어요 · 실제 AI 훈련이 아닌 모의실험','Only what I wrote, no personal info · A simulation, not real AI training'),P,c.height-P-10);
 const blob=await new Promise(res=>c.toBlob(res,'image/png'));if(!blob)throw Error(L('이미지를 만들지 못했어요. JSON으로 저장해 보세요.','Could not create the image. Try saving as JSON.'));
 return save(blob,fileBase(record)+'.png',doc);}

const api={FORMAT,VERSION,build,json,image,wrap,reflectionParts,observationParts,fileBase};
if(typeof module!=='undefined')module.exports=api;else root.DiversityStudentRecord=api;
})(globalThis);
