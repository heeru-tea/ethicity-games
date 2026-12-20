const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../diversity-v2/classroom');
// HOUR0 is the start of the current real hour: the retention adapter refuses reads past accessUntil (real clock),
// so simulated server times must stay near today. Codex hit the failure at 01:00:00.052 KST.
const H=3600000,DAY=86400000,HOUR0=Date.now()-Date.now()%H;
globalThis.DiversitySupplemental=require(path.join(base,'assets.js'));
globalThis.DiversityLocalAdapter=require(path.join(base,'adapter.js'));globalThis.sessionStorage=undefined;
require(path.join(base,'adapter-retention.js'));
const RC=globalThis.RetentionClassroom,Adapter=globalThis.DiversityLocalAdapter.LocalAdapter;

// Production rules for classroomsV2/retentionV1/$bucket/$room/meta, evaluated at server time `clock.now`.
function fakeDb(clock){const tree={};const parts=p=>String(p||'').split('/').filter(Boolean),clone=v=>v==null?null:JSON.parse(JSON.stringify(v));
 const get=p=>{let n=tree;for(const k of parts(p)){if(n==null||typeof n!=='object')return null;n=n[k];}return n===undefined?null:clone(n);};
 const put=(p,v)=>{const ks=parts(p);let n=tree;for(const k of ks.slice(0,-1)){if(typeof n[k]!=='object'||n[k]===null)n[k]={};n=n[k];}if(v==null)delete n[ks.at(-1)];else n[ks.at(-1)]=clone(v);};
 const deny=()=>{const e=Error('PERMISSION_DENIED: Permission denied');e.code='PERMISSION_DENIED';throw e;};
 const checkMeta=(p,m)=>{const k=parts(p),bucket=k[2],now=clock.now;if(get(p))deny();
  if(bucket!==String(now-now%H))deny();
  if(!(Number.isInteger(m.createdAt)&&m.createdAt<=now&&m.createdAt>=now-60000))deny();
  if(bucket!==String(m.createdAt-m.createdAt%H)||m.accessUntil!==m.createdAt+DAY||m.purgeAfter!==m.createdAt+7*DAY)deny();};
 return {get,ref:p=>({once:async()=>({val:()=>get(p)}),set:async v=>put(p,v),
  update:async o=>{for(const [k,v]of Object.entries(o))if(/^classroomsV2\/retentionV1\/[^/]+\/[^/]+\/meta$/.test(k))checkMeta(k,v);for(const [k,v]of Object.entries(o))put((p?p+'/':'')+k,v);}})};}

async function createAt(prepareAt,latency,prepare){const clock={now:prepareAt},db=fakeDb(clock),a=new Adapter(db,'teacher1','teacher');
 const pending=prepare(prepareAt);clock.now=prepareAt+latency;
 try{await a.create(pending.room,pending.session,pending);return {ok:true,pending};}catch(e){return {ok:false,e,pending};}}
const oldPrepare=t=>({room:RC.roomId('class_x',t),session:'session-a',token:'x_create_a',expiresAt:t-100+DAY}); // pre-fix logic

const cases=[['HH:59:59.900',H-100],['HH:59:59.999',H-1],['HH:00:00.000',0],['HH:00:00.050',50],['HH:00:00.500',500],['HH:00:01.000',1000]];

test('pre-fix logic reproduces the hour-boundary denial (prepared before HH:00, written after)',async()=>{
 const r=await createAt(HOUR0-100,150,oldPrepare);assert.equal(r.ok,false);assert.equal(r.e.code,'diversity/create-rejected');});

for(const [label,offset] of cases)test('boundary '+label+': waits as needed and the create passes the rules',async()=>{
 const t=HOUR0-H+offset+(offset>=H/2?0:H); // offsets near :00 are in the new hour, :59:59 ones in the previous hour
 const wait=RC.createWait(t);
 if(offset>=H-5000||offset<2000)assert(wait>0,'creation is held back near the boundary');
 for(const latency of [0,300,4000]){const r=await createAt(t+wait,latency,x=>RC.prepareCreate('class_x',x,()=>'r'));assert.equal(r.ok,true,label+' latency '+latency);}});

test('createWait windows: 2s after and 5s before the hour; zero elsewhere',()=>{
 assert.equal(RC.createWait(HOUR0),2000);assert.equal(RC.createWait(HOUR0+1999),1);assert.equal(RC.createWait(HOUR0+2000),0);
 assert.equal(RC.createWait(HOUR0+H-5000),0);assert.equal(RC.createWait(HOUR0+H-4999),4999+2000);assert.equal(RC.createWait(HOUR0+H/2),0);
 assert.throws(()=>RC.prepareCreate('class_x',HOUR0+H-1),/정각/);});

test('prepareCreate uses server time: bucket = hour(createdAt), createdAt one second before server now',()=>{
 const t=HOUR0+123456,p=RC.prepareCreate('class_x',t,()=>'r');
 assert.equal(p.room,HOUR0+'_class_x');assert.equal(p.expiresAt-DAY,t-1000);assert.match(p.session,/^session-[a-z0-9]+-r$/);});

test('client clock ahead of the server no longer breaks creation (times come from serverNow)',async()=>{
 const server=HOUR0+600000,clientAhead=server+90000;
 const r=await createAt(server,200,()=>RC.prepareCreate('class_x',server,()=>'r'));assert.equal(r.ok,true);
 const old=await createAt(server,200,()=>oldPrepare(clientAhead));assert.equal(old.ok,false,'old logic used the client clock');});

test('a rejected create is reported with a code and the UI drops the stale pending info for the retry',()=>{
 const ui=fs.readFileSync(path.join(base,'ui-retention.js'),'utf8');
 assert.match(ui,/if\(creating&&e\?\.code==='diversity\/create-rejected'\)\{pendingCreate=null;try\{sessionStore\?\.removeItem\(storageKey\('create-pending'\)\);\}catch\{\}\}/);
 assert.match(ui,/pendingCreate=RetentionClassroom\.prepareCreate\(\$\('new-room'\)\.value\.trim\(\),serverNow\(\)\)/);
 assert.match(ui,/const serverNow=authConnection\?\.serverNow\|\|\(\(\)=>Date\.now\(\)\)/);});

test('a create whose response was lost still resumes the same class instead of making a second one',async()=>{
 const clock={now:HOUR0+600000},db=fakeDb(clock),a=new Adapter(db,'teacher1','teacher');const p=RC.prepareCreate('class_x',clock.now,()=>'r');
 await a.create(p.room,p.session,p);
 const b=new Adapter(db,'teacher1','teacher');clock.now+=1000;
 const metaPath='classroomsV2/retentionV1/'+p.room.replace('_','/')+'/meta',before=db.get(metaPath);
 assert.equal(await b.create(p.room,p.session,p),p.token,'same pending info resumes the existing class');
 assert.deepEqual(db.get(metaPath),before,'meta is not overwritten');});
