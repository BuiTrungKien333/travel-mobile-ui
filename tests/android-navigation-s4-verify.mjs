import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const input=process.argv[2]??'.expo/navigation-s4/android-recheck/telemetry.log';
const output=process.argv[3]??'.expo/navigation-s4/android-recheck/checks.json';
const rows=readFileSync(input,'utf8').split(/\r?\n/).flatMap(line=>{
  const match=line.match(/^(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\.(\d\d\d).*'S4_ANDROID', '(\{.*\})'$/);
  if(!match)return [];
  const time=Date.parse(`2026-${match[1]}-${match[2]}T${match[3]}:${match[4]}:${match[5]}.${match[6]}+07:00`);
  return [{...JSON.parse(match[7]),time}];
});
assert.ok(rows.length>100,'Expected actual Android telemetry');
const checks=[];
function check(id,name,run){try{run();checks.push({id,name,status:'PASS'});}catch(error){checks.push({id,name,status:'FAIL',reason:error.message});}}
const ready=(route,predicate)=>rows.find(row=>row.routes===route&&row.phase==='navigating'&&row.gps==='ready'&&predicate(row));
check('SPEED-01','Native GPS around 36 km/h under known 40 limit',()=>assert.ok(ready(1,row=>row.speed>35&&row.speed<37&&row.limit===40&&!row.red)));
check('SPEED-02/03','Overspeed red then normal again; no extra speech or vibration from that crossing',()=>{
  const red=ready(1,row=>row.speed>44&&row.speed<46&&row.limit===40&&row.red);
  const normal=rows.find(row=>red&&row.time>red.time&&row.routes===1&&row.gps==='ready'&&row.speed>38&&row.speed<40&&row.limit===40&&!row.red);
  assert.ok(red&&normal); assert.equal(red.speech,normal.speech); assert.equal(red.vibrate,0); assert.equal(normal.vibrate,0);
});
check('SPEED-05','Same native speed about 50: car 60 normal, motorbike 40 red',()=>{
  assert.ok(ready(2,row=>row.speed>49&&row.speed<51&&row.limit===60&&!row.red));
  assert.ok(ready(3,row=>row.speed>49&&row.speed<51&&row.limit===40&&row.red));
});
check('SPEED-06/07','Before verified zone unknown; after zone end unknown while GPS remains ready',()=>{
  const before=ready(1,row=>row.limit===null&&!row.red); const inside=ready(2,row=>row.limit===60);
  assert.ok(before&&inside); assert.ok(rows.some(row=>row.time>inside.time&&row.routes===2&&row.phase==='navigating'&&row.gps==='ready'&&row.limit===null&&!row.red));
});
check('SPEED-04','Missing safety data does not make 50 km/h red',()=>assert.ok(ready(7,row=>row.speed>49&&row.limit===null&&!row.red&&row.events.length===0)));
check('SPEED-08/EVENT-07','Expired fixture does not create current limits or active events',()=>assert.ok(ready(8,row=>row.speed>49&&row.limit===null&&!row.red&&row.events.length===0)));
check('EVENT-01','All five event categories evaluated on Android',()=>{
  const types=new Set(rows.filter(row=>[4,5,6].includes(row.routes)&&row.phase==='navigating').flatMap(row=>row.events));
  for(const type of ['SPEED_LIMIT','SPEED_CAMERA','RED_LIGHT_CAMERA','OBSTACLE','ROADWORKS'])assert.ok(types.has(type),type);
  assert.ok(rows.some(row=>row.vibrate>0&&row.done>0&&row.voice==='ready'));
});
const utterances=[]; let speechCount=0;
for(const row of rows)if(row.speech>speechCount){utterances.push(row);speechCount=row.speech;}
check('EVENT-05','Repeated GPS samples do not repeat the same event inside cooldown',()=>{
  const previous=new Map();
  for(const row of utterances){const category=row.last.match(/^(Giới hạn tốc độ|Camera tốc độ|Camera đèn đỏ|Vật cản|Đường đang sửa)/)?.[1];
    if(!category)continue;const key=`${row.routes}:${category}`,last=previous.get(key);
    if(last!==undefined)assert.ok(row.time-last>=119000,`${key} repeated too early`);previous.set(key,row.time);}
});
check('EVENT-06','Camera speech is scheduled after the nearby turn instruction',()=>{
  const episode=utterances.filter(row=>row.routes===4);
  const turn=episode.find(row=>/rẽ phải/.test(row.last)),camera=episode.find(row=>/^Camera tốc độ/.test(row.last));
  assert.ok(turn&&camera&&camera.speech>turn.speech);
});
check('EVENT-01 channels','Both disabled, vibration-only, then voice-only are independent',()=>{
  const muted=rows.filter(row=>row.routes===6&&row.phase==='navigating'&&row.voice==='muted'&&row.events.length);
  assert.ok(muted.length>2); const first=muted[0];
  assert.ok(muted.some(row=>row.time-first.time>2000&&row.speech===first.speech&&row.vibrate===first.vibrate));
  const vibration=muted.find(row=>row.vibrate>first.vibrate&&row.speech===first.speech); assert.ok(vibration);
  assert.ok(rows.some(row=>row.routes===6&&row.time>vibration.time&&row.voice==='ready'&&row.speech>vibration.speech&&row.vibrate===vibration.vibrate&&/^Camera/.test(row.last)));
});
check('EVENT-09/LIFE','Background clears safety and removes watcher; resume starts a new watcher without a route call',()=>{
  const paused=rows.find(row=>row.routes===6&&row.phase==='paused'); assert.ok(paused);
  assert.equal(paused.speed,null);assert.equal(paused.limit,null);assert.equal(paused.red,false);assert.equal(paused.events.length,0);assert.equal(paused.watch,paused.remove);
  assert.ok(rows.some(row=>row.time>paused.time&&row.routes===6&&row.phase==='navigating'&&row.gps==='ready'&&row.watch>paused.watch));
});
check('PRIV-01 simulated identity','Changing test identity discards the previous view and watcher',()=>{
  assert.ok(rows.some(row=>row.routes===6&&row.phase==='idle'&&row.limit===null&&!row.red&&row.events.length===0&&row.speed===null&&row.watch===row.remove));
});
writeFileSync(output,JSON.stringify({scope:'Android emulator + native GPS/TTS/vibration; simulated routes/safety, not real-road data',records:rows.length,
  passed:checks.filter(check=>check.status==='PASS').length,failed:checks.filter(check=>check.status==='FAIL').length,checks},null,2)+'\n');
console.log(JSON.stringify({records:rows.length,checks},null,2));
if(checks.some(check=>check.status==='FAIL'))process.exitCode=1;
