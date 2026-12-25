process.env.S3_PERSISTENCE_BUCKET='b';process.env.S3_PERSISTENCE_REGION='us-east-1';process.env.AWS_ACCESS_KEY_ID='x';process.env.AWS_SECRET_ACCESS_KEY='y';
const https=require('https'),{Readable}=require('stream'),EE=require('events'),assert=require('assert');
let events=[],code=200,urls=[];
https.get=(u,o,cb)=>{urls.push(u);const r=new EE();r.setTimeout=()=>{};r.destroy=()=>{};const ev=typeof events==='function'?events(u):(u.endsWith('=2')?events:[]);const s=Readable.from([Buffer.from(JSON.stringify({events:ev}))]);s.statusCode=code;setImmediate(()=>cb(s));return r};
const g=(d,a,b,st='post')=>({date:d,competitions:[{status:{type:{completed:st==='post',state:st}},competitors:[{id:'9',score:st==='pre'?undefined:{value:b},team:{displayName:'Green Bay Packers'}},{id:'3',score:st==='pre'?undefined:{value:a},team:{displayName:'Chicago Bears'}}]}]});
const {handler}=require('../lambda/index.js');
const call=(request)=>new Promise((ok,no)=>handler({version:'1.0',session:{},context:{System:{}},request},{},(e,r)=>e?no(e):ok(r.response)));
const L={type:'LaunchRequest'},I=n=>({type:'IntentRequest',intent:{name:n}});
(async()=>{let r;const S=()=>r.outputSpeech.ssml;
events=[g('2026-10-11T17:00Z',7,31),g('2026-10-04T17:00Z',30,3),g('2027-01-03T17:00Z',0,0,'pre')];r=await call(L);console.log(S());assert(/lost.*31 to 7.*sad-trombone/.test(S())&&/October 11/.test(S())&&!/&(?!amp;|quot;|lt;|gt;)/.test(S())&&r.shouldEndSession);
events=[g('2026-10-11T17:00Z',31,7)];r=await call(I('GetResultIntent'));assert(/beat.*31 to 7.*cheer.mp3/.test(S()));
events=[g('2026-10-11T17:00Z',7,7)];r=await call(L);assert(/tied/.test(S())&&!/audio/.test(S()));
events=[g('2026-10-11T17:00Z',31,7),g('2026-10-18T17:00Z',0,3,'in')];r=await call(L);assert(/playing right now.*beat/.test(S()));
events=u=>u.includes('season=2025&')&&u.endsWith('=3')?[g('2026-01-11T17:00Z',20,10)]:[];r=await call(L);assert(/beat/.test(S()));
events=[];r=await call(L);assert(/could not find/.test(S()));
code=500;r=await call(L);assert(/could not reach/.test(S()));
for(const n of['Help','Stop','Cancel','Fallback','NavigateHome']){r=await call(I(`AMAZON.${n}Intent`));assert(S())}
await call({type:'SessionEndedRequest'});console.log('ALL PASS')})().catch(e=>{console.error(e);process.exit(1)});
