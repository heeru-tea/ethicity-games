const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const R=require(path.join(base,'student-record.js'));

const raw={number:'07',observation:{text:'공통점:\n모두 흰 가운\n차이점:\n나이가 달라요',evidence:'OBS02'},
 proposal:{current:{version:2,text:'휠체어 의사',reason:'안 보여서',imageId:'D5'},review:{version:2,status:'approved',note:'좋아요'}},
 reflection:{text:'[두 질문 v1]\n1. 여러 모습이 보였어요\n2. 나이 많은 의사'},choiceAssetId:'D5'};
const pic=id=>({D5:{label:'휠체어 의사',image:'x.png'},OBS02:{label:'처음 그림 2',image:'y.png'}})[id]||null;

test('record holds only the student’s own work, split into readable fields, with no ids',()=>{
 const r=R.build({...raw,uid:'secret-uid',room:'1797_x'},pic,new Date('2026-12-21T03:00:00Z'));
 assert.equal(r.format,'ethicity-diversity-student-record');assert.equal(r.studentNumber,'07');
 assert.deepEqual(r.observation,{common:'모두 흰 가운',difference:'나이가 달라요',evidencePicture:{id:'OBS02',label:'처음 그림 2'}});
 assert.deepEqual(r.proposal,{text:'휠체어 의사',reason:'안 보여서',picture:{id:'D5',label:'휠체어 의사'},submittedVersion:2,teacherReview:'approved'});
 assert.deepEqual(r.choice,{id:'D5',label:'휠체어 의사'});
 assert.deepEqual(r.reflection,{answer1:'여러 모습이 보였어요',answer2:'나이 많은 의사'});
 const json=JSON.stringify(r);assert.doesNotMatch(json,/secret-uid|1797_x|좋아요/,'no uid, room or teacher note');
 assert.equal(R.fileBase(r),'윤리시티_다양성_내기록_07번_2026-12-21');});

test('stale review reads as pending and missing parts stay null',()=>{
 const r=R.build({proposal:{current:{version:3,text:'a',reason:'b',imageId:''},review:{version:2,status:'approved'}}},pic);
 assert.equal(r.proposal.teacherReview,'pending');assert.equal(r.proposal.picture,null);
 assert.equal(r.observation,null);assert.equal(r.reflection,null);assert.equal(r.choice,null);});

test('wrap breaks Korean text by width and keeps paragraphs',()=>{
 const lines=R.wrap(t=>t.length*10,'가나다라마바사\n아자',40);assert.deepEqual(lines,['가나다라','마바사','아자']);});

test('student end screen offers PNG and JSON saving and keeps them usable after the class closes',()=>{
 const ui=read('ui-retention.js');
 assert.match(ui,/html\+=ending\(c\)\+\(globalThis\.DiversityStudentRecord\?recordSaveSection\(\):''\)/);assert.match(ui,/save-record-image/);assert.match(ui,/save-record-json/);
 assert.match(ui,/!b\.id\.startsWith\('save-record-'\)\)b\.disabled=true/);
 const crypto=require('node:crypto'),digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(base,'student-record.js'))).digest('hex').slice(0,16);
 const page=read('student-retention.html');assert(page.includes('student-record.js?v='+digest));
 assert(page.indexOf('student-record.js')<page.indexOf('ui-retention.js'));});
