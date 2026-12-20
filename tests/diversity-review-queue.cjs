const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../diversity-v2/classroom');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');

// In-memory RTDB stand-in. Like the production rules, published/rounds writes naming a picture
// outside `catalog` are rejected with PERMISSION_DENIED, and a multi-path update fails as a whole.
function fakeDb(catalog){const tree={};const parts=p=>String(p||'').split('/').filter(Boolean),clone=v=>v==null?null:JSON.parse(JSON.stringify(v));
 const get=p=>{let n=tree;for(const k of parts(p)){if(n==null||typeof n!=='object')return null;n=n[k];}return n===undefined?null:clone(n);};
 const put=(p,v)=>{const ks=parts(p);let n=tree;for(const k of ks.slice(0,-1)){if(typeof n[k]!=='object'||n[k]===null)n[k]={};n=n[k];}if(v==null)delete n[ks.at(-1)];else n[ks.at(-1)]=clone(v);};
 const deny=()=>{const e=Error('PERMISSION_DENIED: Permission denied');e.code='PERMISSION_DENIED';throw e;};
 // Mirrors the production rules for published/proposals/$candidate and rounds/$round/definition/candidates/$candidate:
 // assetId must be in assetCatalog, text/reason must be strings (<=2000/<=1000).
 const candidatesIn=(p,v)=>{if(/published\/proposals$/.test(p))return v;if(/published\/proposals\/[^/]+$/.test(p))return {x:v};if(/rounds\/[^/]+\/definition$/.test(p))return v.candidates||{};return null;};
 const check=(p,v)=>{if(v==null)return;const cs=candidatesIn(p,v);if(!cs)return;for(const c of Object.values(cs)){if(c==null)continue;if(!catalog.has(c.assetId)||typeof c.text!=='string'||c.text.length>2000||typeof c.reason!=='string'||c.reason.length>1000)deny();}};
 return {tree,get,put,ref:p=>({once:async()=>({val:()=>get(p)}),set:async v=>{check(p,v);put(p,v);},update:async o=>{for(const [k,v]of Object.entries(o))check(p+'/'+k,v);for(const [k,v]of Object.entries(o))put(p+'/'+k,v);}})};}

function setup(catalog,pictures){
 globalThis.DiversitySupplemental=require(path.join(base,'assets.js'));
 const local=require(path.join(base,'adapter.js'));globalThis.DiversityLocalAdapter=local;
 delete require.cache[require.resolve(path.join(base,'adapter-retention.js'))];
 globalThis.sessionStorage=undefined;require(path.join(base,'adapter-retention.js'));
 const db=fakeDb(new Set(catalog)),a=new globalThis.DiversityLocalAdapter.LocalAdapter(db,'teacher1','teacher');a.bind('1797000000000_test','s1');
 const now=Date.now();db.put(a.base+'control',{epoch:3,phase:'review',open:false,accepting:true,expiresAt:now+86400000,maxChoices:1,activeRound:'',roundNumber:0});
 pictures.forEach((img,i)=>db.put(a.base+'proposals/stu'+i,{current:{version:1,requestId:'r'+i,text:'t',reason:'r',imageId:img},review:{version:1,status:'approved',note:''}}));
 const originals=require(path.join(base,'model.js')).MATERIAL.cards;return {a,db,originals};}
const OBS=['OBS01','OBS02','OBS03','OBS04','OBS05','OBS06'];

test('lock skips student pictures missing from assetCatalog, reports them, and keeps the round usable',async()=>{
 const {a,db,originals}=setup([...OBS,'D4','D5','D6','D7'],['D4','D8','D5','D4']);
 const round=await a.lockCandidates(originals,12);
 assert.deepEqual(a.lastRejected,['D8']);
 const ids=Object.values(db.get(a.base+'rounds/'+round+'/definition').candidates).map(c=>c.assetId).sort();
 assert.deepEqual(ids,[...OBS,'D4','D5'].sort());
 assert.deepEqual(Object.values(db.get(a.base+'published/proposals')).map(c=>c.assetId).sort(),ids);
 assert.equal(db.get(a.base+'roundIndex/'+round),1);});

test('lock names unregistered original pictures and stops instead of silently dropping class material',async()=>{
 const {a,db,originals}=setup(['D4'],['D4']);
 await assert.rejects(a.lockCandidates(originals,12),e=>e.code==='diversity/candidate-rejected'&&OBS.every(id=>e.assets.includes(id))&&/OBS01/.test(e.message));
 assert.equal(db.get(a.base+'rounds'),null);});

test('lock with every picture registered behaves as before',async()=>{
 const {a,db,originals}=setup([...OBS,'D4','D8'],['D4','D8']);
 const round=await a.lockCandidates(originals,12);assert.deepEqual(a.lastRejected,[]);
 assert.equal(Object.keys(db.get(a.base+'rounds/'+round+'/definition').candidates).length,8);});

test('teacher review UI: bulk queue replaces the per-student publish step',()=>{const src=read('ui-retention.js');
 assert.match(src,/id="review-queue"/);assert.match(src,/review-approve-picked/);assert.match(src,/review-pick-all/);
 assert.match(src,/class="review-done"/,'handled proposals fold into a closed details');
 assert.doesNotMatch(src,/btn\('publish'/,'per-student candidate registration button is gone');assert.doesNotMatch(src,/a\.publish\(/);
 assert.match(src,/nextPending\(requests,proposals,done\)/,'detail panel moves to the next waiting proposal');
 assert.match(src,/<td>\$\{reviewBadge\(proposals\[uid\]\)\}<\/td>/,'roster table shows review status');
 // student-authored text is escaped and kept out of uiCopy()
 assert.match(src,/'<p class="review-text">'\+esc\(v\.text\)/);
 // vote screen labels proposal candidates in the current language, not the stored Korean caption
 assert.match(src,/shortLabel\(v\.assetId\):\(tr\(asset\(v\.assetId\)\?\.text\)\|\|v\.text\)/);});

test('regression: [ko,en] picture captions are stored as plain Korean strings so the rules accept the lock',async()=>{
 const {a,db,originals}=setup([...OBS,'D1','D2','D3','D4','D5','D6','D7','D8','D9'],['D8']);
 assert(Array.isArray(originals[0].text),'captions are bilingual arrays since the English mode');
 const round=await a.lockCandidates(originals,12);assert.deepEqual(a.lastRejected,[]);
 const cands=Object.values(db.get(a.base+'rounds/'+round+'/definition').candidates);
 assert.equal(cands.length,7);assert(cands.every(c=>typeof c.text==='string'&&c.text.length>0));
 assert(cands.some(c=>c.assetId==='D8'),'approved D8 proposal is a candidate');
 const staged=db.get(a.base+'published/proposals');for(const [k,c]of Object.entries(db.get(a.base+'rounds/'+round+'/definition').candidates))assert.equal(staged[k].text,c.text);});

test('regression: publicScene caption is a string for supplemental pictures',()=>{
 const {publicScene}=require(path.join(base,'adapter.js'));const s=publicScene('D8');
 assert.equal(typeof s.text,'string');assert.notEqual(s.text,'그림');assert.equal(s.assetId,'D8');});
