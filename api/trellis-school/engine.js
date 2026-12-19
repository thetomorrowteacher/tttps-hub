// Helm games engine (copy of the helm-games function's engine.js, 16 Dec 2026). Keep the two the same: game rows are ticked by helm-games and played through trellis-school.
// @ts-nocheck
const rnd=(a,b)=>a+Math.random()*(b-a);const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const now=()=>Date.now();

/* Guide game pack: sample from a design checkpoint */
let DECK=[
{t:'Prototype',d:'An early model built to test an idea'},
{t:'Iteration',d:'One cycle of improving a design after testing it'},
{t:'Constraint',d:'A limit the design must work within, such as time or budget'},
{t:'User feedback',d:'What the people you design for tell you after using it'},
{t:'Criteria',d:'The standards used to judge whether a design succeeds'},
{t:'Empathize',d:'Understand the needs and feelings of the people you design for'},
{t:'Ideate',d:'Generate many possible solutions before choosing one'},
{t:'Specification',d:'A precise list of what the final product must do'},
{t:'Fair test',d:'A test where only one variable changes at a time'},
{t:'Annotation',d:'A note on a sketch that explains a design decision'},
{t:'Evaluation',d:'Judging a design against its criteria and suggesting fixes'},
{t:'Stakeholder',d:'Anyone affected by or interested in the design'}];
let WORDS=[{w:'PROTOTYPE',m:'An early model built to test an idea'},{w:'CONSTRAINT',m:'A limit the design must work within'},{w:'STAKEHOLDER',m:'Anyone affected by the design'},{w:'EVALUATION',m:'Judging a design against its criteria'}];
const DECK0=DECK.slice(),WORDS0=WORDS.slice();
const TEAMS=[{n:'Sky',c:'#4FA3E3'},{n:'Beam',c:'#FFB21E'},{n:'Signal',c:'#E5344F'},{n:'Aurora',c:'#5FD39A'},{n:'Nova',c:'#A98BFF'},{n:'Polar',c:'#E8F1FA'},{n:'Ember',c:'#FF8A4C'},{n:'Tide',c:'#3FD0D4'}];
const BOTS='Ava Leo Maya Jonah Priya Sam Noor Kai Zoe Omar Lina Theo Ivy Ben Mia Ravi Ella Finn Sara Dev Nia Max Luca Hana Aria Eli June Tariq Rosa Ines'.split(' ');
const ROLES={nav:{n:'Navigator',i:'compass',see:'The course map',do:'Spend cells to push the vessel ahead'},eng:{n:'Engineer',i:'wrench',see:'System damage',do:'Spend cells to repair a system'},med:{n:'Medic',i:'cross',see:'Who is stranded',do:'Spend a cell to bring a crewmate back at once'},com:{n:'Comms',i:'radio',see:'The next storm, early',do:'Warn the crew so the storm hits half as hard'},qm:{n:'Quartermaster',i:'crate',see:'The supply locker',do:'Spend cells to restock supplies'},look:{n:'Lookout',i:'scope',see:'Where the storm will hit',do:'Call out the target systems for the Engineers'}};
const SYS={h:'Hull',p:'Power',o:'Oxygen',n:'Navigation'};

const GAMES={
pit:{n:'Pit Crew',tag:'Team race. Answer choices are split across teammates, so the team has to talk.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:30,k:'lobby'},{id:'rules',l:'How to play',s:15,k:'rules'},{id:'lap1',l:'Lap 1',s:90,k:'play'},{id:'pit1',l:'Pit stop',s:10,k:'break'},{id:'lap2',l:'Lap 2',s:90,k:'play'},{id:'pit2',l:'Pit stop',s:10,k:'break'},{id:'lap3',l:'Final lap',s:90,k:'play'},{id:'end',l:'Podium',s:30,k:'end'}]},
may:{n:'Mayday',tag:'Whole-class survival. Every role is needed, and cells only count once you give them away.',teams:false,
 stages:[{id:'lobby',l:'Lobby',s:30,k:'lobby'},{id:'brief',l:'Roles',s:20,k:'rules'},{id:'leg1',l:'Leg 1',s:100,k:'play'},{id:'calm1',l:'Calm water',s:10,k:'break'},{id:'leg2',l:'Leg 2',s:100,k:'play'},{id:'calm2',l:'Calm water',s:10,k:'break'},{id:'leg3',l:'Leg 3',s:100,k:'play'},{id:'end',l:'Port',s:30,k:'end'}]},
mut:{n:'Mutiny',tag:'Team escape with a hidden mutineer. Answers are split across the crew, lockers can be hacked, and one crewmate is working against you.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:45,k:'lobby'},{id:'brief',l:'Briefing',s:25,k:'rules'},{id:'r1',l:'Round 1',s:150,k:'play'},{id:'v1',l:'Inspection',s:35,k:'vote'},{id:'r2',l:'Round 2',s:150,k:'play'},{id:'v2',l:'Final inspection',s:35,k:'vote'},{id:'end',l:'Results',s:60,k:'end'}]},
fp:{n:'Flight Plan',tag:'Team sequence. Each teammate holds some steps of a process, and the team files them in the right order.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'plan1',l:'Plan 1',s:120,k:'play'},{id:'check',l:'Systems check',s:20,k:'break'},{id:'plan2',l:'Plan 2',s:120,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
tn:{n:'True North',tag:'Whole class. One navigator sees a hidden heading and picks a term as the clue. Everyone turns their needle to match, and the class scores together.',teams:false,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'set1',l:'Headings 1',s:150,k:'play'},{id:'calm',l:'Calm water',s:15,k:'break'},{id:'set2',l:'Headings 2',s:150,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
cs:{n:'Clear Signal',tag:'Red vs Green. Get a term across without the banned words while the other team listens for static.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'r1',l:'Round 1',s:180,k:'play'},{id:'brk',l:'Static break',s:15,k:'break'},{id:'r2',l:'Round 2',s:180,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
sw:{n:'Sector Sweep',tag:'Teams hold sectors of a star chart. Paired teams duel on chess clocks, calling answers together, and the winner takes a sector.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'sw1',l:'Sweep 1',s:180,k:'play'},{id:'regroup',l:'Regroup',s:15,k:'break'},{id:'sw2',l:'Sweep 2',s:180,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
so:{n:'Sonar',tag:'Whole class. A hidden rule sorts the terms. Ping yours, read the echoes, predict, then name the rule together.',teams:false,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'dive1',l:'Dive 1',s:200,k:'play'},{id:'surface',l:'Surface',s:15,k:'break'},{id:'dive2',l:'Dive 2',s:200,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
dok:{n:'Docking',tag:'Whole class. You hold half of a term and meaning pair. Find the classmate with the other half and dock.',teams:false,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'dock1',l:'Docking 1',s:120,k:'play'},{id:'calm',l:'Calm water',s:20,k:'break'},{id:'dock2',l:'Docking 2',s:120,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]},
coo:{n:'Coordinates',tag:'Team escape. Each student holds one piece of every waypoint, so the team pools them out loud.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:30,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'hunt',l:'Plot the course',s:240,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]}};

/* ---------- sound ---------- */
const chord=(_a)=>{};const snd=(..._a)=>{};

/* ---------- engine (runs on the host screen only) ---------- */
let E=null;
function newEngine(cfg){
 const G=GAMES[cfg.g];
 E={g:cfg.g,cfg,stages:G.stages.map(s=>({...s,s:cfg.t[s.id]??s.s})),st:-1,ends:0,paused:0,pl:{},teams:[],log:[],cc:0,goal:0,seen:{},startAt:cfg.mode==='auto'?now()+cfg.delay*1000:0,M:null,res:null,ended:false,lt:[]};E.lt=[];
 if(cfg.mode!=='auto')goStage(0);
 return E;
}
const DK=()=>({easy:.6,hard:1.5}[E&&E.cfg.dif]||1);
const curStage=()=>E&&E.st>=0?E.stages[E.st]:null;
const logp=t=>{E.log.unshift(t);E.log.length=Math.min(E.log.length,6)};
function goStage(i){
 const prev=E.st>=0?E.stages[E.st]:null;if(prev&&prev.k==='vote'&&E.g==='mut')mutResolve();if(prev&&prev.k==='play'&&E.g==='tn')tnShow();if(prev&&prev.k==='play'&&E.g==='sw')swStop();if(prev&&prev.k==='play'&&E.g==='so')soStop();if(prev&&prev.k==='play'&&E.g==='cs'&&E.C&&E.C.ph==='go'){logp(`${E.teams[E.C.tm].n} got ${E.C.tg||0} signal${E.C.tg===1?'':'s'} through`);E.C.ph='';E.C.ci=-1}
 if(i>=E.stages.length){E.ended=true;return}
 E.st=i;const s=E.stages[i];E.ends=now()+s.s*1000;E.stageStart=now();
 if(s.k==='rules')setupPlay();
 if(s.k==='play'){if(!E.teams.length&&!E.M&&!E.D&&!E.N&&!E.S)setupPlay();onPlayStart()}
 if(s.k==='end')finish();
 chord(s.k==='play'?[523,659,784]:s.k==='end'?[523,659,784,1046]:[440,554]);
}
function addPlayer(pid,n,bot){if(E.pl[pid])return E.pl[pid];const p={n:String(n).slice(0,14),bot:!!bot,ls:now(),team:-1,pts:0,c:0,miss:0,talk:0,give:0,help:0,warn:0};E.pl[pid]=p;if(!bot&&!E.teams.length&&GAMES[E.g].teams){if(!(E.lt=E.lt||[]).length||E.lt.length!==ntFor(humans().length))lobbyBuild(false);else lobbyAdd(pid)}if(E.teams.length&&GAMES[E.g].teams)joinTeam(pid);if(E.M)mayJoin(pid);return p}
function fill(){const humans=Object.keys(E.pl).length;let i=0;for(let k=humans;k<E.cfg.size;k++){const n=BOTS[i++%BOTS.length];addPlayer('b'+k,n,true)}}
function ntFor(h){if(E.g==='cs')return 2;if(E.cfg.groups&&E.cfg.groups.length>=2)return Math.min(8,E.cfg.groups.length);return Math.max(1,Math.min(8,E.cfg.nt||4,Math.floor(Math.max(h,E.cfg.size||0)/(E.g==='mut'?3:2))||1))}
const humans=()=>Object.keys(E.pl).filter(k=>!E.pl[k].bot);
const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function grpOf(pid){const g=E.cfg.groups;if(!g)return -1;const n=norm(E.pl[pid].n);if(!n)return -1;for(let i=0;i<g.length&&i<8;i++){if((g[i].m||[]).some(x=>{const y=norm(x);return y&&(y===n||y.split(/\s/)[0]===n||n.startsWith(y)||y.startsWith(n))}))return i}return -1}
function lobbyAdd(pid){if(!GAMES[E.g].teams||E.teams.length)return;const L=E.lt;const gi=grpOf(pid);const i=gi>=0&&gi<L.length?gi:L.map((m,j)=>[m.length,j]).sort((a,b)=>a[0]-b[0])[0][1];L[i].push(pid)}
function lobbyBuild(rand){if(!GAMES[E.g].teams||E.teams.length)return;const h=humans();const nt=ntFor(h.length);const old=E.lt||[];E.lt=Array.from({length:nt},()=>[]);
 if(rand){shuffle(h).forEach((k,j)=>{const gi=grpOf(k);if(gi>=0&&gi<nt&&!rand)E.lt[gi].push(k);else E.lt[j%nt].push(k)});return}
 const order=old.flat().filter(k=>E.pl[k]);h.forEach(k=>{if(!order.includes(k))order.push(k)});order.forEach(lobbyAdd)}
function setupPlay(){
 fill();
 if(GAMES[E.g].teams){const nt=ntFor(humans().length);E.teams=TEAMS.slice(0,nt).map((t,i)=>({i,n:t.n,c:t.c,m:[],pos:0,streak:0,item:null,shield:0,frozen:0,rescue:0,correct:0,wp:0,lock:0,radio:[],done:0}));
  const ids=Object.keys(E.pl);const bot=shuffle(ids.filter(k=>E.pl[k].bot));if(E.lt&&E.lt.length){E.lt.forEach((m,i)=>m.forEach(k=>{if(E.pl[k]){const t=E.teams[i%nt];E.pl[k].team=t.i;t.m.push(k)}}));ids.filter(k=>!E.pl[k].bot&&E.pl[k].team<0).forEach(k=>bot.unshift(k));bot.forEach(k=>{const t=E.teams.slice().sort((a,b)=>a.m.length-b.m.length)[0];E.pl[k].team=t.i;t.m.push(k)})}else{const hum=shuffle(ids.filter(k=>!E.pl[k].bot));let j=0;[...hum,...bot].forEach(k=>{E.pl[k].team=j%nt;E.teams[j%nt].m.push(k);j++})}
  if(E.cfg.groups)E.teams.forEach((t,i)=>{const gn=E.cfg.groups[i]&&E.cfg.groups[i].n;if(gn)t.n=String(gn).slice(0,14)});
  E.goal=nt*16;E.teams.forEach(t=>{if(E.g==='coo')cooNew(t);else if(E.g==='fp')fpNew(t);else if(E.g!=='cs'&&E.g!=='sw')pitNewQ(t)});if(E.g==='mut')mutInit();if(E.g==='sw')swInit();if(E.g==='cs'){csInit();E.teams.forEach((t,i)=>{if(!(E.cfg.groups&&E.cfg.groups[i]&&E.cfg.groups[i].n))t.n=CSN[i].n;t.c=CSN[i].c})}}
 else if(E.g==='dok')dokInit();else if(E.g==='tn')tnInit();else if(E.g==='so')soInit();else mayInit();
}
function joinTeam(pid){const t=E.teams.slice().sort((a,b)=>a.m.length-b.m.length)[0];t.m.push(pid);E.pl[pid].team=t.i;if(E.g==='coo')cooNew(t,true);else if(E.g==='fp')fpNew(t,true);else if(E.g!=='cs'&&E.g!=='sw')pitNewQ(t,true)}
function onPlayStart(){E.playStart=E.playStart||now();if(E.g==='may'){E.M.stormAt=now()+28000;E.M.tg=null}if(E.g==='coo')E.teams.forEach(t=>{t.wpAt=now();cooNew(t,true)});if(E.g==='dok')dokDeal();if(E.g==='tn'&&E.N)E.N.ph=''}

/* Pit Crew */
function pitNewQ(t,keep){if(!keep){let q;do q=Math.floor(Math.random()*DECK.length);while(q===t.q&&DECK.length>1);t.q=q;t.seed=Math.floor(Math.random()*1e6);t.hint=t.hintNext?1:0;t.hintNext=0}
 const o=pitOpts(t);const holder=Object.keys(o).find(k=>o[k].includes(DECK[t.q].t));t.holder=holder;t.botAt=now()+rnd(2500,6500)}
function seeded(seed){let s=seed%2147483647||7;return()=>(s=s*16807%2147483647)/2147483647}
function pitOpts(t){const r=seeded(t.seed);const terms=[...new Set(DECK.map(d=>d.t))].map(x=>[x,r()]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);const o={};const m=t.m.length?t.m:['x'];m.forEach(k=>o[k]=[]);terms.forEach((x,i)=>o[m[i%m.length]].push(x));
 if(t.hint){const ans=DECK[t.q].t;m.forEach(k=>{const has=o[k].includes(ans);o[k]=has?[ans,o[k].find(x=>x!==ans)].sort():o[k].slice(0,1).filter(x=>x!==ans).concat(o[k].filter(x=>x!==ans).slice(0,1)).slice(0,1)})}
 return o}
function pitPick(pid,term){const p=E.pl[pid],t=E.teams[p.team];if(!t||curStage().k!=='play'||t.frozen>now()||t.rescue)return;
 if(term===DECK[t.q].t){if(E.g==='mut')t.ch+=10;else t.pos+=10;t.streak++;t.correct++;E.cc++;p.pts+=5;p.c++;if(!p.bot)snd(880,.1);
  if(E.g==='pit'&&t.streak%3===0&&!t.item){const rank=pitRank().indexOf(t);const pool=rank>=E.teams.length/2?['boost','boost','freeze','shield']:['shield','hint','shield'];t.item=pick(pool);logp(`${t.n} opened an item box: ${ITEMS[t.item].n}`)}
  pitNewQ(t)}
 else{t.streak=0;p.miss++;if(!p.bot)snd(220,.2,'square',.04);if(t.shield){t.shield=0;logp(`${t.n}'s shield took a miss`);pitNewQ(t)}else{t.rescue=now()+Math.round(4000*DK());t.rescuer=pid;logp(`${t.n} owes a rescue`)}}}
const ITEMS={boost:{n:'Boost',i:'boost',d:'Jump ahead 25'},shield:{n:'Shield',i:'shield',d:'Your next miss costs nothing'},hint:{n:'Hint',i:'lens',d:'Next question shows fewer choices'},freeze:{n:'Freeze',i:'freeze',d:'Stop the leading team for 5 s'}};
function pitUse(pid){const t=E.teams[E.pl[pid].team];if(!t||!t.item)return;const it=t.item;t.item=null;
 if(it==='boost')t.pos+=25;if(it==='shield')t.shield=1;if(it==='hint')t.hintNext=1;
 if(it==='freeze'){const lead=pitRank().find(x=>x!==t);if(lead)lead.frozen=now()+5000}
 logp(`${t.n} used ${ITEMS[it].n}`);snd(990,.15,'triangle')}
function pitTalk(pid){const t=E.teams[E.pl[pid].team];if(!t||!t.rescue||now()<t.rescue)return;t.rescue=0;E.pl[pid].pts+=2;E.pl[pid].talk++;if(t.rescuer&&E.pl[t.rescuer])E.pl[t.rescuer].talk++;pitNewQ(t)}
const pitRank=()=>E.teams.slice().sort((a,b)=>b.pos-a.pos);
function pitBots(){for(const t of E.teams){if(t.frozen>now()||t.done&&E.g==='mut')continue;
 if(t.rescue&&now()>=t.rescue+1500&&!t.m.some(k=>!E.pl[k].bot)){pitTalk(t.m[0]);continue}
 if(t.rescue)continue;
 if(t.holder&&E.pl[t.holder]&&E.pl[t.holder].bot&&now()>=t.botAt){const o=pitOpts(t)[t.holder];const hasHuman=t.m.some(k=>!E.pl[k].bot);const ok=Math.random()<(hasHuman?.93:.86);pitPick(t.holder,ok?DECK[t.q].t:(o.find(x=>x!==DECK[t.q].t)||DECK[t.q].t))}}}

/* Mayday */
function mayInit(){E.M={dist:0,sup:100,sys:{h:80,p:80,o:80,n:80},stormAt:0,tg:null,w:0,sc:0,arr:0,storms:0};const ids=shuffle(Object.keys(E.pl));const rl=Object.keys(ROLES);ids.forEach((k,i)=>mayRole(k,rl[i%rl.length]))}
function mayRole(k,r){const p=E.pl[k];p.role=r;p.e=0;p.r=0;p.str=0;p.helping=null;p.nextAt=now()+rnd(1500,4500)}
function mayJoin(k){const cnt={};Object.values(E.pl).forEach(p=>p.role&&(cnt[p.role]=(cnt[p.role]||0)+1));const r=Object.keys(ROLES).sort((a,b)=>(cnt[a]||0)-(cnt[b]||0))[0];mayRole(k,r)}
function mayAct(pid,a){const M=E.M,p=E.pl[pid];if(!M||!p||curStage().k!=='play'||M.arr)return;
 if(a.a==='ok'&&!p.str){if(p.helping){const w=E.pl[p.helping];if(w&&w.str){w.str=0;p.help++;p.pts+=5;logp(`${p.n} brought ${w.n} back`)}p.helping=null}else{p.e++;p.pts+=2;p.c++}}
 if(a.a==='help'&&!p.str){const w=E.pl[a.who];if(w&&w.str)p.helping=a.who}
 if(a.a==='give'&&p.e>0&&!p.str){const w=E.pl[a.to];if(w&&a.to!==pid){p.e--;w.r++;p.pts+=3;p.give++;logp(`${p.n} sent a cell to ${w.n} (${ROLES[w.role].n})`)}}
 if(a.a==='spend'&&p.r>0&&!p.str){const k=a.k;
  if(p.role==='eng'&&SYS[k]){M.sys[k]=Math.min(100,M.sys[k]+12);p.r--;p.pts+=2;logp(`${p.n} repaired ${SYS[k]}`)}
  if(p.role==='nav'&&k==='ahead'){M.dist=Math.min(100,M.dist+3);p.r--;p.pts+=2}
  if(p.role==='qm'&&k==='stock'){M.sup=Math.min(100,M.sup+10);p.r--;p.pts+=2}
  if(p.role==='med'&&k==='rev'){const w=E.pl[a.who];if(w&&w.str){w.str=0;p.r--;p.pts+=4;p.help++;logp(`Medic ${p.n} revived ${w.n}`)}}}
 if(a.a==='warn'&&p.role==='com'&&M.tg&&!M.w){M.w=1;p.warn++;p.pts+=4;logp(`Comms ${p.n}: storm incoming, brace`);snd(520,.3,'sawtooth',.04)}
 if(a.a==='scan'&&p.role==='look'&&M.tg&&!M.sc){M.sc=1;p.warn++;p.pts+=4;logp(`Lookout ${p.n}: it will hit ${M.tg.map(x=>SYS[x]).join(' and ')}`)}}
function mayTick(dt){const M=E.M;if(!M||M.arr)return;const s=M.sys;
 M.dist=Math.min(100,M.dist+dt*.22*(s.p>0?1:.3)*(s.n>0?1:0));
 M.sup=Math.max(0,M.sup-dt*.45*(s.o>0?1:2));if(M.sup<=0)M.dist=Math.max(0,M.dist-dt*.35);
 for(const k in s)s[k]=Math.max(0,s[k]-dt*.12);
 if(!M.tg&&now()>M.stormAt-14000)M.tg=shuffle(Object.keys(SYS)).slice(0,2);
 if(now()>=M.stormAt){const dmg=Math.round((M.w?10:22)*DK());M.tg.forEach(k=>s[k]=Math.max(0,s[k]-dmg));const crew=shuffle(Object.keys(E.pl).filter(k=>!E.pl[k].str));const n=Math.min(2,Math.floor(crew.length/4));crew.slice(0,n).forEach(k=>E.pl[k].str=1);
  logp(`Storm hit ${M.tg.map(x=>SYS[x]).join(' and ')}${M.w?' (crew braced)':''}. ${n} stranded`);M.storms++;M.stormAt=now()+Math.round(30000/DK());M.tg=null;M.w=0;M.sc=0;snd(110,.6,'sawtooth',.06)}
 if(M.dist>=100){M.arr=1;logp('Port reached');const i=E.stages.findIndex(x=>x.k==='end');goStage(i)}}
function mayBots(){const M=E.M;for(const k in E.pl){const p=E.pl[k];if(!p.bot||now()<p.nextAt||p.str)continue;p.nextAt=now()+rnd(2500,5000);
 if(p.role==='com'&&M.tg&&!M.w&&Math.random()<.5){mayAct(k,{a:'warn'});continue}
 if(p.role==='look'&&M.tg&&!M.sc&&Math.random()<.5){mayAct(k,{a:'scan'});continue}
 if(p.r>0){if(p.role==='eng'){const low=Object.keys(M.sys).sort((a,b)=>M.sys[a]-M.sys[b])[0];mayAct(k,{a:'spend',k:low})}else if(p.role==='nav')mayAct(k,{a:'spend',k:'ahead'});else if(p.role==='qm')mayAct(k,{a:'spend',k:'stock'});else if(p.role==='med'){const w=Object.keys(E.pl).find(x=>E.pl[x].str);if(w)mayAct(k,{a:'spend',k:'rev',who:w});else{const t=mayNeed(k);if(t){p.r--;E.pl[t].r++}}}else{const t=mayNeed(k);if(t){p.r--;E.pl[t].r++}}continue}
 const str=Object.keys(E.pl).find(x=>E.pl[x].str&&!Object.values(E.pl).some(q=>q.helping===x));if(str&&Math.random()<.35){mayAct(k,{a:'help',who:str});(E._later=E._later||[]).push([now()+3000,k,{a:'ok'}]);continue}
 if(p.e>0){const t=mayNeed(k);if(t){mayAct(k,{a:'give',to:t});continue}}
 if(Math.random()<.8)mayAct(k,{a:'ok'})}}
function mayNeed(from){const M=E.M;const low=Math.min(...Object.values(M.sys));const want=Object.values(E.pl).some(p=>p.str)?'med':low<55?'eng':M.sup<50?'qm':'nav';const c=Object.keys(E.pl).filter(k=>k!==from&&E.pl[k].role===want&&!E.pl[k].str);return c.length?pick(c):null}

/* Mutiny: team escape with a hidden mutineer */
const CODES='ANCHOR BEACON CABIN DELTA EMBER FATHOM GALLEY HARBOR ISLET JETTY KEEL LANTERN MOOR NORTH ORBIT PIER QUAY REEF SPAR TIDE UMBRA VANE WAKE ZENITH'.split(' ');
const HATCH=[30,50,70];
function mutPickMut(t){t.m.forEach(k=>E.pl[k].mut=0);t.mut=t.m.length>=3?pick(t.m):null;if(t.mut)E.pl[t.mut].mut=1;t.stash=0;t.caught=0}
function mutInit(){E.escN=0;E.teams.forEach(t=>{t.ch=0;t.h=0;t.code=pick(CODES);t.leak=0;t.hk=null;t.alarm=0;t.votes={};t.sip=0;t.dip=0;t.hackAt=0;t.vr='';mutPickMut(t)})}
function mutAct(pid,a){const p=E.pl[pid],t=p&&E.teams[p.team];if(!t||!curStage())return;const s=curStage().k;
 if(s==='vote'){if(a.a==='vote'&&t.m.includes(a.who)&&a.who!==pid&&!t.caught)t.votes[pid]=a.who;return}
 if(s!=='play'||t.done)return;
 if(a.a==='pick')return pitPick(pid,a.t);if(a.a==='talk')return pitTalk(pid);
 if(a.a==='hatch'){const c=HATCH[t.h];if(c!=null&&t.ch>=c){t.ch-=c;t.h++;p.pts+=3;logp(`${t.n} opened hatch ${t.h}`);chord([523,784]);
  if(t.h>=3){t.done=now()-(E.playStart||now());t.esc=++E.escN;t.hk=null;t.m.forEach(k=>E.pl[k].pts+=5);logp(`${t.n} escaped${t.esc===1?' first':''}`);chord([523,659,784,1046])}}}
 if(a.a==='hack'){const v=E.teams[+a.to];if(v&&v!==t&&!v.done&&t.ch>=5&&!t.hk&&now()>=t.hackAt){t.ch-=5;t.hackAt=now()+12000;const n=v.leak?2:3;t.hk={to:v.i,o:shuffle([v.code,...shuffle(CODES.filter(c=>c!==v.code)).slice(0,n-1)]),until:now()+15000};v.alarm=now()+15000;logp(`${t.n} is hacking ${v.n}'s locker`)}}
 if(a.a==='crack'&&t.hk){const v=E.teams[t.hk.to];t.hk=null;if(v&&a.code===v.code){const amt=Math.min(30,Math.floor(v.ch*.25));v.ch-=amt;t.ch+=amt;p.pts+=4;v.code=pick(CODES.filter(c=>c!==v.code));v.leak=0;v.alarm=0;logp(`${t.n} cracked ${v.n}'s locker: ${amt} charge taken`);snd(990,.15,'triangle')}else if(v){v.alarm=0;logp(`${v.n}'s lock held`)}}
 if(a.a==='rekey'&&t.ch>=5){t.ch-=5;t.code=pick(CODES.filter(c=>c!==t.code));t.leak=0;logp(`${t.n} changed their lock code`)}
 if(p.mut&&!t.caught){
  if(a.a==='siphon'&&now()>=t.sip&&t.ch>=5){t.ch-=5;t.stash+=5;p.pts+=2;t.sip=now()+20000;t.dip=now()+8000}
  if(a.a==='leak'&&!t.leak){t.leak=1;p.pts+=3;logp(`A lock code leaked from ${t.n}`)}}}
function mutResolve(){E.teams.forEach(t=>{const v=t.votes||{};t.votes={};if(!t.mut||t.caught||t.done&&!Object.keys(v).length)return;
 const tally={};Object.values(v).forEach(w=>tally[w]=(tally[w]||0)+1);const top=Object.entries(tally).sort((a,b)=>b[1]-a[1])[0];
 if(!top||top[1]<Math.min(2,t.m.length-1)){t.vr='none';return}
 const mu=E.pl[t.mut];
 if(top[0]===t.mut){t.caught=1;t.ch+=t.stash+20;t.stash=0;t.vr='caught';Object.entries(v).forEach(([k,w])=>{if(w===t.mut&&E.pl[k])E.pl[k].pts+=3});logp(`${t.n} caught their mutineer: ${mu.n}`);chord([660,880,1046])}
 else{t.ch=Math.max(0,t.ch-10);mu.pts+=5;t.vr='wrong';logp(`${t.n} voted for the wrong crewmate`);snd(200,.3,'square',.04)}})}
const mutRank=()=>E.teams.slice().sort((a,b)=>(a.esc||99)-(b.esc||99)||b.h-a.h||b.ch-a.ch);
function mutTick(){const n=now();E.teams.forEach(t=>{if(t.hk&&n>t.hk.until){const v=E.teams[t.hk.to];if(v)v.alarm=0;t.hk=null}})}
function mutBots(){const s=curStage().k;for(const t of E.teams){
 if(s==='vote'){t.m.forEach(k=>{if(E.pl[k].bot&&!t.votes[k]&&!t.caught&&t.mut&&Math.random()<.06){const o=t.m.filter(x=>x!==k);t.votes[k]=t.mut!==k&&Math.random()<.4?t.mut:pick(o)}});continue}
 if(s!=='play'||t.done||now()<(t.botNext||0))continue;t.botNext=now()+rnd(2500,5000);
 const bots=t.m.filter(k=>E.pl[k].bot);if(!bots.length)continue;const b=pick(bots);
 if(t.mut&&E.pl[t.mut].bot&&!t.caught&&Math.random()<.3)mutAct(t.mut,{a:Math.random()<.85?'siphon':'leak'});
 if(t.m.some(k=>!E.pl[k].bot))continue;
 if(t.hk){mutAct(b,{a:'crack',code:pick(t.hk.o)});continue}
 const c=HATCH[t.h];if(c!=null&&t.ch>=c){mutAct(b,{a:'hatch'});continue}
 if(t.alarm>now()&&t.ch>=8&&Math.random()<.3){mutAct(b,{a:'rekey'});continue}
 if(t.ch>=15&&Math.random()<.2){const v=pick(E.teams.filter(x=>x!==t&&!x.done&&x.ch>10));if(v)mutAct(b,{a:'hack',to:v.i})}}}
function reshuffle(){if(!E)return;if(!E.teams.length){lobbyBuild(true);logp('Teams shuffled');return}const ids=shuffle(E.teams.flatMap(t=>t.m));E.teams.forEach(t=>t.m=[]);
 ids.forEach((k,j)=>{const t=E.teams[j%E.teams.length];t.m.push(k);E.pl[k].team=t.i});
 E.teams.forEach(t=>{if(E.g==='coo')cooNew(t);else if(E.g==='fp')fpNew(t,true);else pitNewQ(t);if(E.g==='mut'){mutPickMut(t);t.votes={}}});logp('Teams shuffled');chord([440,660,880])}


/* Coordinates */
function cooNew(t){t.radio=[];const W=WORDS[t.wp];if(!W)return;t.wpAt=t.wpAt||now();t.bots=t.m.filter(k=>E.pl[k].bot).map(k=>({k,at:now()+rnd(4000,12000)}));t.solveAt=now()+rnd(30000,60000)}
function cooClues(t){const W=WORDS[t.wp];if(!W)return{};const m=t.m,o={};if(m.length===1){o[m[0]]={kind:'solo',txt:`${W.w.length} letters, starts with ${W.w[0]}`,m:W.m};return o}
 const n=Math.min(m.length,4),L=W.w.length,parts=[];for(let i=0;i<n;i++)parts.push(W.w.slice(Math.round(i*L/n),Math.round((i+1)*L/n)));
 m.forEach((k,i)=>{o[k]=i<n?{kind:'piece',k:i+1,n,txt:parts[i]}:{kind:'meaning',txt:W.m}});if(m.length<=n)o[m[0]].m=W.m;return o}
function cooTry(pid,w){const p=E.pl[pid],t=E.teams[p.team];if(!t||curStage().k!=='play'||t.lock>now()||t.wp>=WORDS.length)return;
 if(String(w).replace(/[^a-z]/gi,'').toUpperCase()===WORDS[t.wp].w){p.pts+=5;t.m.forEach(k=>E.pl[k].pts+=2);t.wp++;logp(`${t.n} reached waypoint ${t.wp}`);if(!p.bot)chord([660,880]);if(t.wp>=WORDS.length){t.done=now()-E.stageStart;logp(`${t.n} plotted the whole course`)}t.wpAt=now();cooNew(t)}
 else{t.lock=now()+Math.round(8000*DK());p.miss++;logp(`${t.n} missed. Locked for ${Math.round(8*DK())} s`);if(!p.bot)snd(200,.25,'square',.04)}}
function cooBots(){for(const t of E.teams){if(t.wp>=WORDS.length)continue;const cl=cooClues(t);
 for(const b of t.bots||[]){if(!b.said&&now()>=b.at){b.said=1;const c=cl[b.k];if(c)t.radio.push({n:E.pl[b.k].n,txt:c.kind==='piece'?`My piece is ${c.k} of ${c.n}: ${c.txt}`:c.kind==='meaning'?`Mine is the meaning: ${c.txt}`:c.txt})}}
 if(!t.m.some(k=>!E.pl[k].bot)&&now()>=t.solveAt){Math.random()<.85?cooTry(t.m[0],WORDS[t.wp].w):(t.solveAt=now()+9000,cooTry(t.m[0],'x'))}}}

/* Flight Plan: each teammate holds some steps of a process; the team files them in order */
const FP0=[['Empathize with the users','Define the problem','Ideate many solutions','Build a prototype','Test it with users','Improve the design'],
 ['Read the design brief','Research who it is for','Sketch three ideas','Choose one idea with the criteria','Build the first model','Collect feedback and iterate'],
 ['Set the criteria','Make the product','Run a fair test','Record the results','Compare results to the criteria','Write the evaluation']];
const fpSeqs=()=>{const s=(E.sq||[]).filter(x=>Array.isArray(x)&&x.length>=3);return s.length?s:FP0};
function fpNew(t,keep){const L=({easy:4,hard:6}[E.cfg.dif])||5;
 if(!keep||!t.steps){const S=fpSeqs();t.pl=(t.pl==null?Math.floor(Math.random()*S.length):t.pl+1)%S.length;const q=S[t.pl];const n=Math.min(L,q.length);const st=Math.floor(Math.random()*(q.length-n+1));t.steps=q.slice(st,st+n).map(x=>String(x).slice(0,70));t.ord=0}
 const m=t.m.length?t.m:['x'];t.cards={};m.forEach(k=>t.cards[k]=[]);shuffle(t.steps.map((x,i)=>i).filter(i=>i>=t.ord)).forEach((i,j)=>t.cards[m[j%m.length]].push(i));t.botAt=now()+rnd(3000,6000);t.ordAt=now()}
function fpPlace(pid,i){const p=E.pl[pid],t=p&&E.teams[p.team];if(!t||curStage().k!=='play'||t.lock>now()||!t.steps)return;i=Number(i);if(!(t.cards[pid]||[]).includes(i))return;
 if(i===t.ord){t.ord++;t.ordAt=now();t.cards[pid]=t.cards[pid].filter(x=>x!==i);p.pts+=3;p.c++;E.cc++;t.botAt=now()+rnd(2500,5000);
  if(t.ord>=t.steps.length){t.fp=(t.fp||0)+1;t.m.forEach(k=>E.pl[k].pts+=2);logp(`${t.n} filed flight plan ${t.fp}`);chord([523,659,784]);fpNew(t)}}
 else{t.lock=now()+Math.round(5000*DK());p.miss++;logp(`${t.n} went off course. Locked for ${Math.round(5*DK())} s`)}}
function fpBots(){for(const t of E.teams){if(!t.steps||now()<(t.botAt||0)||t.lock>now())continue;const holder=Object.keys(t.cards).find(k=>t.cards[k].includes(t.ord));if(!holder||!E.pl[holder]||!E.pl[holder].bot){t.botAt=now()+1500;fpStuck(t,holder);continue}
 const allBot=!t.m.some(k=>!E.pl[k].bot);if(allBot&&Math.random()<.1){const o=t.cards[holder].find(x=>x!==t.ord);if(o!=null){fpPlace(holder,o);continue}}fpPlace(holder,t.ord)}}
function fpStuck(t,holder){if(!t.ordAt||now()-t.ordAt<30000*DK()||!holder||!t.cards[holder])return;const act=k=>E.pl[k].bot||!E.pl[k].ls||now()-E.pl[k].ls<20000;const all=t.m.filter(k=>k!==holder&&E.pl[k]);const o=all.filter(act).length?all.filter(act):all;const to=o.length?o[Math.floor(Math.random()*o.length)]:null;t.ordAt=now();if(!to)return;t.cards[holder]=t.cards[holder].filter(x=>x!==t.ord);(t.cards[to]=t.cards[to]||[]).push(t.ord);logp(`${t.n}: step ${t.ord+1} passed to ${E.pl[to].n}`)}
const fpRank=()=>E.teams.slice().sort((a,b)=>(b.fp||0)-(a.fp||0)||(b.ord||0)-(a.ord||0));

/* Docking: everyone holds half of a term/definition pair and finds the classmate with the other half */
const DCODE='ACDEFHJKLMNPRTWXY';
function dokCode(used){let c;do c=Array.from({length:3},()=>DCODE[Math.floor(Math.random()*DCODE.length)]).join('');while(used.has(c));used.add(c);return c}
function dokInit(){fill();const ps=E.stages.filter(s=>s.k==='play').reduce((a,s)=>a+(+s.s||0),0)||240;const tides=Math.max(1,ps/(45/DK()));E.D={tide:0,next:0,dk:0,rc:[],goal:Math.max(4,Math.round(Math.ceil(humans().length/2)*tides*.6))}}
function dokDeal(){const D=E.D;if(!D)return;const used=new Set();const h=shuffle(humans()),b=shuffle(Object.keys(E.pl).filter(k=>E.pl[k].bot));const order=[...h,...b];
 const items=shuffle(DECK.map((x,i)=>i));let j=0;Object.values(E.pl).forEach(p=>p.dk=null);
 for(let i=0;i+1<order.length;i+=2){const it=items[j++%items.length];const sw=Math.random()<.5;E.pl[order[i]].dk={i:it,s:sw?'t':'d',cd:dokCode(used),pr:order[i+1],ok:0,at:now()+rnd(8000,30000)};E.pl[order[i+1]].dk={i:it,s:sw?'d':'t',cd:dokCode(used),pr:order[i],ok:0,at:now()+rnd(8000,30000)}}
 if(order.length%2){const k=order[order.length-1];const it=items[j++%items.length];let bk='b'+Object.keys(E.pl).length;while(E.pl[bk])bk+='x';addPlayer(bk,BOTS[Object.keys(E.pl).length%BOTS.length],true);E.pl[k].dk={i:it,s:'t',cd:dokCode(used),pr:bk,ok:0,at:now()+rnd(8000,30000)};E.pl[bk].dk={i:it,s:'d',cd:dokCode(used),pr:k,ok:0}}
 D.tide++;D.next=now()+Math.round(45000/DK());if(D.tide>1)logp('Tide change: new cards for everyone')}
function dokTry(pid,code){const p=E.pl[pid],D=E.D;if(!p||!D||!p.dk||p.dk.ok||curStage().k!=='play'||(p.lk||0)>now())return;code=String(code||'').toUpperCase().replace(/[^A-Z]/g,'');
 const q=Object.entries(E.pl).find(([k,x])=>k!==pid&&x.dk&&x.dk.cd===code&&!x.dk.ok);
 if(q&&q[1].dk.i===p.dk.i&&q[1].dk.s!==p.dk.s){const o=q[1];p.dk.ok=o.dk.ok=1;p.pts+=5;o.pts+=5;p.c++;o.c++;p.give++;o.give++;p.dk.pn=o.n;o.dk.pn=p.n;if(!p.bot||!o.bot){D.dk++;E.cc++;(D.rc=D.rc||[]).unshift({i:p.dk.i,a:p.n,b:o.n});D.rc.length=Math.min(D.rc.length,4)}logp(`${p.n} docked with ${o.n}`);chord([660,880]);
  if(!humans().some(k=>E.pl[k].dk&&!E.pl[k].dk.ok))D.next=Math.min(D.next,now()+4000)}
 else{p.lk=now()+Math.round(5000*DK());p.miss++;if(!p.bot)logp(`${p.n} missed a dock. Locked for ${Math.round(5*DK())} s`)}}
function dokHelp(pid){const p=E.pl[pid];if(!p||!p.dk||!p.dk.ok||p.dk.hp)return;p.dk.hp=1;p.help++;p.pts+=1}
function dokTick(){const D=E.D;if(!D)return;if(now()>=D.next)dokDeal();
 Object.entries(E.pl).forEach(([k,p])=>{if(!p.bot||!p.dk||p.dk.ok||!p.dk.at||now()<p.dk.at)return;const o=E.pl[p.dk.pr];if(o&&o.bot)dokTry(k,o.dk.cd);else p.dk.at=0})}
function dokHarbor(){return Object.entries(E.pl).filter(([k,p])=>p.bot&&p.dk&&!p.dk.ok&&E.pl[p.dk.pr]&&!E.pl[p.dk.pr].bot).map(([k,p])=>{const d=DECK[p.dk.i]||{};return{x:(p.dk.s==='t'?d.t:d.d)||'',s:p.dk.s,cd:p.dk.cd}})}

/* True North: a navigator sees a hidden heading and gives a deck term as the clue; everyone aims a needle; the class scores together */
const TNAX=[['Simple','Complex'],['Everyday','Specialist'],['Early in a project','Late in a project'],['Low risk','High risk'],['Quick to do','Takes a long time'],['Solo work','Team work'],['Concrete','Abstract'],['Easy to explain','Hard to explain'],['Small impact','Big impact'],['Familiar to me','New to me']];
const TNPH={clue:20000,guess:25000,show:9000};
const actv=k=>E.pl[k]&&(E.pl[k].bot||!E.pl[k].ls||now()-E.pl[k].ls<25000);
function tnInit(){fill();E.N={rd:0,ph:'',pe:0,nav:null,ax:0,tg:50,op:[],cl:-1,g:{},sum:0,n:0,be:0,hist:[],nq:[],last:null,nb:{}}}
function tnRound(){const N=E.N;if(!N)return;N.rd++;const h=humans().filter(actv);
 if(!N.nq.length)N.nq=shuffle(h.length?h:Object.keys(E.pl));let nav=N.nq.shift();if(!E.pl[nav])nav=(h[0]||Object.keys(E.pl)[0]);N.nav=nav;
 N.ax=Math.floor(Math.random()*TNAX.length);N.tg=Math.round(rnd(5,95));const n=Math.min(DECK.length,E.cfg.dif==='easy'?4:6);N.op=shuffle(DECK.map((x,i)=>i)).slice(0,n);N.cl=-1;N.g={};N.ph='clue';N.pe=now()+TNPH.clue;N.bt=now()+rnd(4000,9000)}
function tnClue(pid,i){const N=E.N;if(!N||N.ph!=='clue'||pid!==N.nav||curStage().k!=='play')return;i=Number(i);if(!N.op.includes(i))return;N.cl=i;N.ph='guess';N.pe=now()+TNPH.guess;
 Object.keys(E.pl).forEach(k=>{if(E.pl[k].bot&&k!==N.nav)N.g[k]={v:0,lk:0,at:now()+rnd(4000,19000)}});logp(`${E.pl[pid].n} set a heading: ${(DECK[i]||{}).t||''}`)}
function tnAim(pid,v,lk){const N=E.N;if(!N||N.ph!=='guess'||pid===N.nav||curStage().k!=='play'||!E.pl[pid])return;const o=N.g[pid];if(o&&o.lk)return;v=Math.max(0,Math.min(100,Math.round(Number(v)||0)));N.g[pid]={v,lk:lk?1:0};
 if(lk){const left=humans().filter(k=>k!==N.nav&&actv(k)&&!(N.g[k]&&N.g[k].lk));if(!left.length)N.pe=Math.min(N.pe,now()+1500)}}
function tnPts(d){const k=DK();return d<=5/k?4:d<=12/k?3:d<=20/k?2:0}
function tnShow(){const N=E.N;if(!N||N.ph!=='guess')return;const hs=new Set(humans());const gs=Object.entries(N.g).filter(([k,x])=>E.pl[k]&&!x.at);
 const hum=gs.filter(([k])=>hs.has(k));const use=hum.length?hum:gs;let tot=0,ptot=0,be=0;const out=[];
 gs.forEach(([k,x])=>{const d=Math.abs(x.v-N.tg),p=tnPts(d);E.pl[k].pts+=p;if(p>=3)E.pl[k].c++;else if(!p)E.pl[k].miss++;out.push([E.pl[k].n,x.v,p,hs.has(k)?1:0])});
 use.forEach(([k,x])=>{const d=Math.abs(x.v-N.tg),p=tnPts(d);tot+=Math.max(0,100-d*2.5);ptot+=p;if(p===4)be++});
 const avg=use.length?Math.round(tot/use.length):0;const np=use.length?Math.round(ptot/use.length):0;const nv=E.pl[N.nav];if(nv){nv.pts+=np;nv.give++;N.nb[N.nav]=Math.max(N.nb[N.nav]||0,avg)}
 if(use.length){N.sum+=avg;N.n++;N.be+=be;E.cc+=be}N.hist.push(avg);if(N.hist.length>12)N.hist.shift();
 N.last={rd:N.rd,ax:N.ax,tg:N.tg,cl:N.cl,avg,be,nav:nv?nv.n:'',gs:out.sort((a,b)=>b[2]-a[2]).slice(0,40)};N.ph='show';N.pe=now()+TNPH.show;
 logp(`Heading ${N.tg}. Class was ${avg}% on course${be?' · '+be+' bullseye'+(be>1?'s':''):''}`);chord([523,784])}
function tnTick(){const N=E.N;if(!N)return;const t=now();if(!N.ph){tnRound();return}
 if(N.ph==='clue'){const nv=E.pl[N.nav];if((nv&&nv.bot&&t>=N.bt)||t>=N.pe){const i=pick(N.op);if(t>=N.pe&&nv&&!nv.bot)logp(`Time. A clue was picked for ${nv.n}`);tnClue(N.nav,i)}return}
 if(N.ph==='guess'){Object.entries(N.g).forEach(([k,x])=>{if(x.at&&t>=x.at){const sp=E.cfg.dif==='hard'?28:20;x.v=Math.max(0,Math.min(100,Math.round(N.tg+rnd(-sp,sp))));x.lk=1;delete x.at}});if(t>=N.pe)tnShow();return}
 if(N.ph==='show'&&t>=N.pe)tnRound()}
const tnMeter=()=>E.N&&E.N.n?Math.round(E.N.sum/E.N.n):0;

/* Clear Signal: Red vs Green. A describer gets a term across without the banned words; the other team watches for static */
const CSTOP=new Set('the a an and or of to in on for with that this from by is are be it its as at into than then when what who which your you their they them can will use used using one some any each more most such about after before until while has have had not but also through between'.split(' '));
const CST={turn:45000,hand:5000};
function csBan(d){if(!d)return[];const tw=String(d.t||'').toLowerCase().split(/[^a-z0-9']+/).filter(w=>w.length>2);const n=({easy:2,hard:4}[E.cfg.dif])||3;
 const dw=[...new Set(String(d.d||'').toLowerCase().split(/[^a-z0-9']+/).filter(w=>w.length>3&&!CSTOP.has(w)&&!tw.includes(w)))].sort((a,b)=>b.length-a.length).slice(0,n);return dw}
function csInit(){E.C={tu:0,tm:1,ph:'',pe:0,te:0,ds:null,ci:-1,ban:[],bz:{},used:[],last:null,rc:[],rot:[0,0],aa:0,got:{}}}
function csPickDs(t){const C=E.C;const h=t.m.filter(k=>!E.pl[k].bot&&actv(k));const pool=h.length?h:t.m.filter(k=>E.pl[k]&&!E.pl[k].bot).length?t.m.filter(k=>!E.pl[k].bot):t.m;const r=C.rot[t.i]=(C.rot[t.i]||0)+1;return pool[r%pool.length]}
function csCard(){const C=E.C;if(C.used.length>=DECK.length)C.used=[];let i;do i=Math.floor(Math.random()*DECK.length);while((C.used.includes(i)||i===C.ci)&&DECK.length>1);C.used.push(i);C.ci=i;C.ban=csBan(DECK[i]);C.bz={};C.aa=now();C.bt=now()+rnd(6000,13000)}
function csTurn(){const C=E.C;if(!C||!E.teams.length)return;C.tu++;C.tm=(C.tm+1)%E.teams.length;const t=E.teams[C.tm];C.ds=csPickDs(t);C.ph='hand';C.pe=now()+CST.hand;C.ci=-1;C.ban=[];C.bz={};C.tg=0}
function csGo(){const C=E.C;C.ph='go';C.te=now()+Math.round(CST.turn*(E.cfg.dif==='easy'?1.2:1));C.pe=C.te;csCard()}
function csEndTurn(){const C=E.C;if(!C||C.ph!=='go')return;const t=E.teams[C.tm];logp(`${t.n} got ${C.tg||0} signal${C.tg===1?'':'s'} through`);if(C.ci>=0)C.rc.unshift({i:C.ci,ok:2,tm:C.tm}),C.rc.length=Math.min(C.rc.length,5);csTurn()}
function csGot(pid){const C=E.C;if(!C||C.ph!=='go'||pid!==C.ds||C.ci<0||curStage().k!=='play')return;if(now()-C.aa<2500)return;const t=E.teams[C.tm];t.sig=(t.sig||0)+1;C.tg=(C.tg||0)+1;const p=E.pl[pid];p.pts+=3;p.c++;C.got[pid]=(C.got[pid]||0)+1;t.m.forEach(k=>{if(k!==pid)E.pl[k].pts+=1});E.cc++;
 C.last={i:C.ci,ok:1,tm:C.tm,by:p.n};C.rc.unshift({i:C.ci,ok:1,tm:C.tm});C.rc.length=Math.min(C.rc.length,5);logp(`${t.n}: signal through. ${(DECK[C.ci]||{}).t||''}`);chord([660,880]);csCard()}
function csPass(pid){const C=E.C;if(!C||C.ph!=='go'||pid!==C.ds||C.ci<0)return;C.last={i:C.ci,ok:0,tm:C.tm,by:E.pl[pid].n};C.rc.unshift({i:C.ci,ok:0,tm:C.tm});C.rc.length=Math.min(C.rc.length,5);E.pl[pid].miss++;csCard()}
function csNeed(){const C=E.C;const o=E.teams.filter((x,i)=>i!==C.tm).flatMap(x=>x.m);const h=o.filter(k=>!E.pl[k].bot&&actv(k)).length;return Math.max(1,Math.min(2,h))}
function csBuzz(pid){const C=E.C;const p=E.pl[pid];if(!C||!p||C.ph!=='go'||C.ci<0||p.team===C.tm||curStage().k!=='play')return;if(now()-C.aa<1500)return;C.bz[pid]=1;
 if(Object.keys(C.bz).length>=csNeed()){const o=E.teams[p.team];o.sig=(o.sig||0)+1;const names=Object.keys(C.bz).map(k=>E.pl[k].n);Object.keys(C.bz).forEach(k=>{E.pl[k].pts+=1;E.pl[k].warn++});
  C.last={i:C.ci,ok:-1,tm:C.tm,by:names.join(' and ')};C.rc.unshift({i:C.ci,ok:-1,tm:C.tm});C.rc.length=Math.min(C.rc.length,5);logp(`Static! ${names.join(' and ')} burned the card`);csCard()}}
function csTick(){const C=E.C;if(!C)return;const t=now();if(!C.ph){csTurn();return}
 if(C.ph==='hand'){if(t>=C.pe)csGo();return}
 if(t>=C.te){csEndTurn();return}
 const ds=E.pl[C.ds];if(!ds)return;const tm=E.teams[C.tm];
 if(ds.bot&&!tm.m.some(k=>!E.pl[k].bot)&&t>=C.bt){Math.random()<.72?csGot(C.ds):csPass(C.ds);C.bt=t+rnd(6000,13000);return}
 if(!ds.bot&&t-C.aa>20000&&t-(ds.ls||t)>15000){const o=tm.m.filter(k=>k!==C.ds&&!E.pl[k].bot&&actv(k));if(o.length){C.ds=o[Math.floor(Math.random()*o.length)];C.aa=t;logp(`${tm.n}: ${E.pl[C.ds].n} takes over describing`)}}}
function csAct(pid,a){if(a.a==='got')csGot(pid);if(a.a==='pass')csPass(pid);if(a.a==='buzz')csBuzz(pid)}
const csRank=()=>E.teams.slice().sort((a,b)=>(b.sig||0)-(a.sig||0));

/* Sector Sweep: teams hold sectors of a star chart. Paired teams duel on chess clocks; the winner takes a sector from the loser */
const SWT={pair:6000,show:7000,cap:90000};
const swClock=()=>Math.round(({easy:40,hard:22}[E.cfg.dif]||30)*1000);
function swNb(i){const W=E.W,c=i%W.cols,r=Math.floor(i/W.cols),o=[];if(c>0)o.push(i-1);if(c<W.cols-1)o.push(i+1);if(r>0)o.push(i-W.cols);if(r<W.rows-1)o.push(i+W.cols);return o}
function swInit(){const nt=E.teams.length,cols=6,rows=nt>6?4:3;E.W={cols,rows,g:Array(cols*rows).fill(-1),ph:'',pe:0,rd:0,du:[],pr:{}};const W=E.W;
 const order=shuffle(W.g.map((x,i)=>i));E.teams.forEach(t=>{t.sec=0;t.dw=0;t.bc=0;t.zero=0;const a=order.find(i=>W.g[i]<0&&swNb(i).every(j=>W.g[j]<0))??order.find(i=>W.g[i]<0);if(a==null)return;W.g[a]=t.i;const b=shuffle(swNb(a)).find(j=>W.g[j]<0);if(b!=null)W.g[b]=t.i});swCount()}
function swCount(){const W=E.W;E.teams.forEach(t=>{t.sec=W.g.filter(x=>x===t.i).length;if(!t.sec)t.zero=1})}
const swMem=ti=>ti>=0&&E.teams[ti]?E.teams[ti].m:[];
const swRem=(d,sd)=>sd===d.tu&&d.ts&&d.w===-1?d.ck[sd]-(now()-d.ts):d.ck[sd];
function swDuel(a,b){return{a,b,s:-1,tu:Math.random()<.5?0:1,ck:[swClock(),swClock()],ts:0,ci:-1,op:[],cl:[null,null],rot:[0,0],n:[0,0],w:-1,lr:null,bt:0}}
function swPair(){const W=E.W;W.rd++;const left=shuffle(E.teams.map(t=>t.i)),du=[];const met=(a,b)=>W.pr[Math.min(a,b)+'-'+Math.max(a,b)]||0;
 while(left.length>=2){const a=left.shift();left.sort((x,y)=>met(a,x)-met(a,y));const b=left.shift();W.pr[Math.min(a,b)+'-'+Math.max(a,b)]=met(a,b)+1;du.push(swDuel(a,b))}
 if(left.length)du.push(swDuel(left[0],-1));W.du=du;W.ph='pair';W.pe=now()+SWT.pair}
function swCaller(d,sd){const m=swMem(sd?d.b:d.a);if(!m.length)return null;const h=m.filter(k=>!E.pl[k].bot&&actv(k));const pool=h.length?h:m;d.rot[sd]=(d.rot[sd]||0)+1;return pool[d.rot[sd]%pool.length]}
function swCard(d,sd){const n=DECK.length;let i;do i=Math.floor(Math.random()*n);while(i===d.ci&&n>1);d.ci=i;const ans=DECK[i].t;
 const others=shuffle([...new Set(DECK.map(x=>x.t))].filter(x=>x!==ans)).slice(0,E.cfg.dif==='easy'?2:3);d.op=shuffle([ans,...others]);d.tu=sd;d.ts=now();d.cl[sd]=swCaller(d,sd);d.bt=now()+rnd(2500,7000)}
function swHit(d,pid,ok){if(d.w!==-1)return;const sd=d.tu,ti=sd?d.b:d.a,p=pid&&E.pl[pid],t=(DECK[d.ci]||{}).t||'';d.ck[sd]-=now()-d.ts;
 if(ok){d.n[sd]++;if(p){p.pts+=3;p.c++;swMem(ti).forEach(k=>{if(k!==pid&&E.pl[k])E.pl[k].pts+=1})}if(ti>=0)E.cc++;d.lr={ok:1,t,by:p?p.n:'Drift',sd};swCard(d,1-sd)}
 else{d.ck[sd]-=3000;if(p)p.miss++;d.lr={ok:0,t,by:p?p.n:'Drift',sd};swCard(d,sd)}}
function swDuelOf(pid){const W=E.W,p=E.pl[pid];if(!W||!p)return null;return W.du.find(d=>d.w===-1&&(d.a===p.team||d.b===p.team))||null}
function swAns(pid,term){const W=E.W;if(!W||W.ph!=='duel'||curStage().k!=='play')return;const d=swDuelOf(pid);if(!d)return;const p=E.pl[pid];if((d.tu?d.b:d.a)!==p.team)return;
 const cl=d.cl[d.tu];if(cl&&cl!==pid&&E.pl[cl]&&!E.pl[cl].bot&&actv(cl)&&now()-d.ts<8000)return;
 swHit(d,pid,term===(DECK[d.ci]||{}).t)}
function swTake(wi,li){const W=E.W;const ids=W.g.map((x,i)=>i);const adj=i=>swNb(i).some(j=>W.g[j]===wi);
 let c=li>=0?ids.filter(i=>W.g[i]===li):[];if(!c.length)c=ids.filter(i=>W.g[i]<0);
 if(!c.length){E.teams[wi].bc=(E.teams[wi].bc||0)+1;return -1}const a=c.filter(adj);const s=pick(a.length?a:c);W.g[s]=wi;return s}
function swEnd(d,w){if(d.w!==-1)return;d.ck=[Math.max(0,swRem(d,0)),Math.max(0,swRem(d,1))];d.w=w;
 const nm=i=>i>=0&&E.teams[i]?E.teams[i].n:'Drift';
 if(w<0){logp(`${nm(d.a)} and ${nm(d.b)} ended even`);return}
 const wi=w?d.b:d.a,li=w?d.a:d.b;if(wi<0){logp(`Drift held off ${nm(li)}`);return}
 const T=E.teams[wi];T.dw=(T.dw||0)+1;swMem(wi).forEach(k=>{if(E.pl[k])E.pl[k].pts+=5});d.s=swTake(wi,li);swCount();
 logp(d.s>=0?`${T.n} took sector ${swName(d.s)}${li>=0?' from '+nm(li):''}`:`${T.n} won a beacon`);chord([523,659,784])}
const swName=i=>String.fromCharCode(65+Math.floor(i/E.W.cols))+(i%E.W.cols+1);
function swStop(){const W=E.W;if(!W)return;if(W.ph==='duel')W.du.filter(d=>d.w===-1).forEach(d=>{const ra=swRem(d,0),rb=swRem(d,1);swEnd(d,Math.abs(ra-rb)<500?-2:ra>rb?0:1)});W.ph=''}
function swTick(){const W=E.W;if(!W)return;const t=now();
 if(!W.ph){swPair();return}
 if(W.ph==='pair'){if(t>=W.pe){W.ph='duel';W.pe=t+SWT.cap;W.du.forEach(d=>swCard(d,d.tu))}return}
 if(W.ph==='duel'){W.du.forEach(d=>{if(d.w!==-1)return;const sd=d.tu,ti=sd?d.b:d.a;
   if(swRem(d,sd)<=0){d.ck[sd]=0;d.ts=t;swEnd(d,1-sd);return}
   const m=swMem(ti),cl=d.cl[sd];const auto=ti<0||!m.some(k=>!E.pl[k].bot)||(cl&&E.pl[cl]&&E.pl[cl].bot);
   if(auto&&t>=d.bt){const pr=ti<0?.7:Math.min(.92,.78/DK());swHit(d,ti<0?null:cl,Math.random()<pr)}});
  if(W.du.every(d=>d.w!==-1)||t>=W.pe){swStop();W.ph='show';W.pe=t+SWT.show}return}
 if(W.ph==='show'&&t>=W.pe)swPair()}
const swRank=()=>E.teams.slice().sort((a,b)=>(b.sec||0)-(a.sec||0)||(b.dw||0)-(a.dw||0)||(b.bc||0)-(a.bc||0));

/* Sonar: a hidden rule. Students ping deck terms and an echo comes back only if the term fits. Then the class predicts and names the rule */
const SOR=[
 {n:'The term is more than one word',f:d=>/\s/.test(String(d.t).trim())},
 {n:'The term has 9 or more letters',f:d=>String(d.t).replace(/[^A-Za-z]/g,'').length>=9},
 {n:'The term starts with a letter from A to M',f:d=>/^[a-m]/i.test(String(d.t).trim())},
 {n:'The term ends in a vowel',f:d=>/[aeiou]$/i.test(String(d.t).replace(/[^A-Za-z]/g,''))},
 {n:'The term has a double letter, like ll or ee',f:d=>/([a-z])\1/i.test(String(d.t))},
 {n:'The term ends in -tion, -sion, -ment, -ing, -ness or -ity',f:d=>/(tion|sion|ment|ing|ness|ity)$/i.test(String(d.t).trim())},
 {n:'The term contains the letter R',f:d=>/r/i.test(String(d.t))},
 {n:'The meaning is 8 words or fewer',f:d=>String(d.d).trim().split(/\s+/).length<=8},
 {n:'The meaning mentions people',f:d=>/\b(people|person|users?|anyone|someone|team|you|they|audience|customers?|stakeholders?|students?|designers?|others)\b/i.test(String(d.d))},
 {n:'The meaning starts with "A" or "An"',f:d=>/^(a|an)\b/i.test(String(d.d).trim())},
 {n:'The meaning has a comma or the word "or"',f:d=>/,|\bor\b/i.test(String(d.d))}];
const SOT={ping:50000,pred:14000,name:22000,show:9000};
const SOP=3;
function soFits(ri,d){if(!d)return false;const S=E.S;if(ri>=SOR.length){const c=(S.cr||[])[ri-SOR.length];return !!c&&c.y.includes(String(d.t).toLowerCase())}return SOR[ri].f(d)}
function soSplit(ri){const y=DECK.filter(d=>soFits(ri,d)).length;return [y,DECK.length-y]}
function soValid(ri){const[y,n]=soSplit(ri);const k=DECK.length;return y>=2&&n>=2&&y/k>=.25&&y/k<=.75}
function soInit(){fill();const cr=(Array.isArray(E.cfg.sr)?E.cfg.sr:[]).slice(0,12).map(r=>({n:String(r&&r.n||'').slice(0,80),y:(Array.isArray(r&&r.y)?r.y:[]).slice(0,80).map(x=>String(x).toLowerCase().slice(0,40))})).filter(r=>r.n&&r.y.length);
 E.S={rd:0,ph:'',pe:0,ri:-1,cr,used:[],pg:[],hand:{},us:{},pi:-1,pr:{},op:[],vt:{},last:null,sum:0,n:0,hist:[],sv:{},bq:[]}}
function soRules(){const S=E.S;const all=[...SOR.map((x,i)=>i),...S.cr.map((x,i)=>SOR.length+i)];return all}
const soName=ri=>ri>=SOR.length?((E.S.cr||[])[ri-SOR.length]||{}).n||'':SOR[ri].n;
function soDive(){const S=E.S;if(!S)return;S.rd++;let pool=soRules().filter(r=>soValid(r)&&!S.used.includes(r));if(!pool.length){S.used=[];pool=soRules().filter(soValid)}if(!pool.length)pool=soRules();
 const cu=pool.filter(r=>r>=SOR.length);S.ri=cu.length&&Math.random()<.7?pick(cu):pick(pool);S.used.push(S.ri);S.pg=[];S.hand={};S.us={};S.pr={};S.vt={};S.pi=-1;S.op=[];
 const ids=Object.keys(E.pl);let deck=shuffle(DECK.map((x,i)=>i)),j=0;const per=E.cfg.dif==='easy'?4:3;
 ids.forEach(k=>{const h=[];for(let q=0;q<per;q++){if(j>=deck.length){deck=shuffle(deck);j=0}if(!h.includes(deck[j]))h.push(deck[j]);j++}S.hand[k]=h});
 const bots=shuffle(ids.filter(k=>E.pl[k].bot)).slice(0,Math.max(0,8-humans().length));S.bq=bots.map(k=>[now()+rnd(5000,SOT.ping*.8),k]);
 S.ph='ping';S.ps=now();S.pe=now()+Math.round(SOT.ping*(E.cfg.dif==='easy'?1.2:E.cfg.dif==='hard'?.85:1));logp(`Dive ${S.rd}: ping your terms`)}
function soPing(pid,i){const S=E.S;if(!S||S.ph!=='ping'||curStage().k!=='play')return;i=Number(i);const h=S.hand[pid]||[];if(!h.includes(i))return;if((S.us[pid]||0)>=SOP||S.pg.length>=DECK.length-2)return;
 S.hand[pid]=h.filter(x=>x!==i);const lt=String((DECK[i]||{}).t||'').toLowerCase();if(S.pg.some(x=>x.i===i||String((DECK[x.i]||{}).t||'').toLowerCase()===lt))return;S.us[pid]=(S.us[pid]||0)+1;const p=E.pl[pid];p.pts+=1;const ok=soFits(S.ri,DECK[i])?1:0;S.pg.push({i,ok,by:p.n});
 logp(`${p.n} pinged ${(DECK[i]||{}).t||''}: ${ok?'echo':'silent'}`);
 const left=humans().filter(k=>actv(k)&&(S.us[k]||0)<SOP&&(S.hand[k]||[]).some(x=>!S.pg.some(y=>y.i===x)));if(humans().length&&!left.length)S.pe=Math.min(S.pe,Math.max(now()+8000,(S.ps||0)+20000))}
function soToPred(){const S=E.S;const lc=i=>String((DECK[i]||{}).t||'').toLowerCase();const seen=new Set(S.pg.map(y=>lc(y.i)));const un=DECK.map((x,i)=>i).filter(i=>!seen.has(lc(i)));S.pi=un.length?pick(un):pick(DECK.map((x,i)=>i));S.ph='pred';S.pe=now()+SOT.pred;S.bt=now()+rnd(3000,9000)}
function soPred(pid,v){const S=E.S;if(!S||S.ph!=='pred'||!E.pl[pid]||S.pr[pid]!=null)return;S.pr[pid]=v?1:0;soEarly()}
function soToName(){const S=E.S;const tr=S.ri;const all=soRules().filter(r=>r!==tr);const yes=DECK.map(d=>soFits(tr,d));
 const diff=r=>DECK.reduce((a,d,i)=>a+(soFits(r,d)!==yes[i]?1:0),0);const ok=shuffle(all.filter(r=>diff(r)>=2));const n=E.cfg.dif==='easy'?2:3;
 S.op=shuffle([tr,...ok.slice(0,n)]);S.ph='name';S.pe=now()+SOT.name}
function soVote(pid,v){const S=E.S;v=Number(v);if(!S||S.ph!=='name'||!E.pl[pid]||!S.op.includes(v))return;S.vt[pid]=v;soEarly()}
function soEarly(){const S=E.S;const h=humans().filter(actv);if(!h.length)return;const m=S.ph==='pred'?S.pr:S.vt;if(h.every(k=>m[k]!=null))S.pe=Math.min(S.pe,now()+1500)}
function soShow(){const S=E.S;if(!S||S.ph!=='name')return;const truth=soFits(S.ri,DECK[S.pi])?1:0;const hs=humans();
 Object.keys(E.pl).forEach(k=>{const p=E.pl[k];if(S.pr[k]===truth){p.pts+=2}if(S.vt[k]===S.ri){p.pts+=4;p.c++;S.sv[k]=(S.sv[k]||0)+1}else if(S.vt[k]!=null)p.miss++});
 const use=hs.filter(k=>S.vt[k]!=null||S.pr[k]!=null);const base=use.length?use:Object.keys(E.pl);
 const named=base.filter(k=>S.vt[k]===S.ri).length,pc=base.filter(k=>S.pr[k]===truth).length;const pct=base.length?Math.round(named/base.length*100):0;
 S.sum+=pct;S.n++;S.hist.push(pct);if(S.hist.length>12)S.hist.shift();E.cc+=named;
 const vc=S.op.map(r=>Object.values(S.vt).filter(v=>v===r).length);
 S.last={rd:S.rd,ri:S.ri,rn:soName(S.ri),pi:S.pi,tr:truth,pct,pp:base.length?Math.round(pc/base.length*100):0,vc,op:S.op.slice(),rv:S.op.indexOf(S.ri)};S.ph='show';S.pe=now()+SOT.show;
 logp(`Rule: ${soName(S.ri)}. ${pct}% named it`);chord([523,784])}
function soTick(){const S=E.S;if(!S)return;const t=now();if(!S.ph){soDive();return}
 if(S.ph==='ping'){const due=S.bq.filter(x=>x[0]<=t);S.bq=S.bq.filter(x=>x[0]>t);due.forEach(([_,k])=>{const h=(S.hand[k]||[]).filter(x=>!S.pg.some(y=>y.i===x));if(h.length)soPing(k,pick(h))});if(t>=S.pe)soToPred();return}
 if(S.ph==='pred'){if(t>=S.bt&&!S.bd){S.bd=1;Object.keys(E.pl).forEach(k=>{if(E.pl[k].bot&&S.pr[k]==null)S.pr[k]=Math.random()<.65?(soFits(S.ri,DECK[S.pi])?1:0):(soFits(S.ri,DECK[S.pi])?0:1)})}if(t>=S.pe){S.bd=0;soToName()}return}
 if(S.ph==='name'){if(t>=S.pe-4000&&!S.bd){S.bd=1;Object.keys(E.pl).forEach(k=>{if(E.pl[k].bot&&S.vt[k]==null)S.vt[k]=Math.random()<.55?S.ri:pick(S.op)})}if(t>=S.pe){S.bd=0;soShow()}return}
 if(S.ph==='show'&&t>=S.pe)soDive()}
function soStop(){const S=E.S;if(!S)return;if(S.ph==='name')soShow();S.ph='';S.bd=0}
const soMeter=()=>E.S&&E.S.n?Math.round(E.S.sum/E.S.n):0;

/* private info: the navigator's heading (True North) and the live card (Clear Signal) */
function secOf(pid){const p=E&&E.pl[pid];if(!p)return null;
 if(E.g==='mut'){const t=E.teams[p.team];return p.mut?{m:1,st:t?t.stash:0}:{m:0}}
 if(E.g==='tn'){const N=E.N;return N&&N.nav===pid&&(N.ph==='clue'||N.ph==='guess')?{tg:N.tg}:{n:0}}
 if(E.g==='cs'){const C=E.C;if(C&&C.ph==='go'&&C.ci>=0&&(pid===C.ds||p.team!==C.tm)){const d=DECK[C.ci]||{};return{cd:{t:d.t,d:d.d,ban:C.ban},bz:C.bz[pid]?1:0}}return{n:0}}
 return null}
const CSN=[{n:'Red',c:'#E5344F'},{n:'Green',c:'#5FD39A'}];

function finish(){if(E.res)return;const P=E.pl;const res={rank:[],xc:[],badges:[]};
 if(GAMES[E.g].teams){const r=E.g==='pit'?pitRank():E.g==='mut'?mutRank():E.g==='fp'?fpRank():E.g==='cs'?csRank():E.g==='sw'?swRank():E.teams.slice().sort((a,b)=>b.wp-a.wp||(a.done||9e9)-(b.done||9e9));res.rank=r.map(t=>({n:t.n,c:t.c,v:E.g==='pit'?t.pos:E.g==='sw'?(t.sec||0)+((t.sec||0)===1?' sector':' sectors')+(t.dw?' · '+t.dw+' won':''):E.g==='cs'?(t.sig||0)+((t.sig||0)===1?' signal':' signals'):E.g==='fp'?(t.fp||0)+((t.fp||0)===1?' plan':' plans')+((t.ord||0)?' + '+t.ord+' steps':''):E.g==='mut'?(t.esc?'Escaped '+(['1st','2nd','3rd'][t.esc-1]||''):t.h+'/3 hatches · '+t.ch):t.wp+'/'+WORDS.length}));
  const win=r[0];if(win){const all=win.m.every(k=>P[k].c>0||P[k].pts>0);if(all)res.badges.push({b:'Master Collaborator',who:win.m.map(k=>P[k].n).join(', ')})}
  if(E.g==='pit'){const tk=Object.values(P).sort((a,b)=>b.talk-a.talk)[0];if(tk&&tk.talk>=2)res.badges.push({b:'Resilient Learner',who:tk.n});if(E.cc>=E.goal)res.badges.push({b:'Class goal hit: +10 XC for everyone',who:'Whole class'})}
  if(E.g==='mut'){res.reveal=E.teams.filter(t=>t.mut).map(t=>({team:t.n,c:t.c,n:E.pl[t.mut].n,caught:!!t.caught}));E.teams.filter(t=>t.caught).forEach(t=>res.badges.push({b:'+5 XC: caught the mutineer',who:'Team '+t.n}));E.teams.filter(t=>t.mut&&!t.caught).forEach(t=>{E.pl[t.mut].pts+=10;res.badges.push({b:'+5 XC: mutineer stayed hidden',who:E.pl[t.mut].n})})}
  if(E.g==='cs'&&E.C){const b=Object.entries(E.C.got||{}).sort((a,b)=>b[1]-a[1])[0];if(b&&b[1]>=3&&P[b[0]])res.badges.push({b:'Professional Communicator',who:P[b[0]].n});const st=Object.values(P).filter(p=>!p.bot&&p.warn>=2).sort((a,b)=>b.warn-a.warn)[0];if(st)res.badges.push({b:'Active Listener',who:st.n})}
  if(E.g==='sw'){const P2=Object.values(P).filter(p=>!p.bot);const top=P2.slice().sort((a,b)=>b.c-a.c)[0];if(top&&top.c>=4)res.badges.push({b:'Professional Communicator',who:top.n});E.teams.filter(t=>t.zero&&t.sec>0).forEach(t=>res.badges.push({b:'Resilient Learner',who:'Team '+t.n}))}
  if(E.g==='coo')r.filter(t=>t.done&&t.done<E.stages[E.st-1].s*1000-60000).forEach(t=>res.badges.push({b:'Time Manager',who:t.n}))}
 else if(E.g==='tn'){const N=E.N||{n:0,be:0,nb:{}};const m=tnMeter();res.rank=[{n:m>=70?'True North':m>=45?'Close heading':'Drifting',c:m>=70?'#5FD39A':m>=45?'#4FA3E3':'#FFB21E',v:m+'% on course · '+N.n+' heading'+(N.n===1?'':'s')}];
  const nb=Object.entries(N.nb||{}).filter(([k])=>P[k]&&!P[k].bot).sort((a,b)=>b[1]-a[1])[0];if(nb&&nb[1]>=60)res.badges.push({b:'Professional Communicator',who:P[nb[0]].n});const P2=Object.values(P).filter(p=>!p.bot);const top=P2.slice().sort((a,b)=>b.c-a.c)[0];if(top&&top.c>=3)res.badges.push({b:'Peer Supporter',who:top.n});if(m>=65&&N.n>=3)res.badges.push({b:'Master Collaborator',who:'Whole class'})}
 else if(E.g==='so'){const S=E.S||{n:0,sv:{}};const m=soMeter();res.rank=[{n:m>=70?'Signal decoded':m>=40?'Faint signal':'Lost contact',c:m>=70?'#5FD39A':m>=40?'#4FA3E3':'#FFB21E',v:m+'% named the rule · '+S.n+' dive'+(S.n===1?'':'s')}];
  const sv=Object.entries(S.sv||{}).filter(([k])=>P[k]&&!P[k].bot);const mx=Math.max(0,...sv.map(x=>x[1]));if(mx>=2)res.badges.push({b:'Critical Thinker',who:sv.filter(x=>x[1]===mx).slice(0,4).map(x=>P[x[0]].n).join(', ')});if(m>=65&&S.n>=3)res.badges.push({b:'Master Collaborator',who:'Whole class'})}
 else if(E.g==='dok'){const D=E.D||{dk:0,goal:1};res.rank=[{n:D.dk>=D.goal?'Harbor full':'Docks made',c:D.dk>=D.goal?'#5FD39A':'#4FA3E3',v:D.dk+' docks · goal '+D.goal}];
  const P2=Object.values(P).filter(p=>!p.bot);const g=P2.slice().sort((a,b)=>b.help-a.help)[0];if(g&&g.help)res.badges.push({b:'Peer Supporter',who:g.n});const top=P2.slice().sort((a,b)=>b.c-a.c)[0];if(top&&top.c>=2)res.badges.push({b:'Professional Communicator',who:top.n});if(D.dk>=D.goal)res.badges.push({b:'Master Collaborator',who:'Whole class'})}
 else{const M=E.M;res.rank=[{n:M.arr?'Made port':'Lost at sea',c:M.arr?'#5FD39A':'#E5344F',v:Math.round(M.dist)+'%'}];
  const g=Object.values(P).sort((a,b)=>b.give+b.help-(a.give+a.help))[0];if(g)res.badges.push({b:'Peer Supporter',who:g.n});const w=Object.values(P).filter(p=>p.warn>=2);w.forEach(p=>res.badges.push({b:'Professional Communicator',who:p.n}));if(M.arr)res.badges.push({b:'Master Collaborator',who:'Whole crew'})}
 res.xc=Object.entries(P).map(([k,p])=>({n:p.n,bot:p.bot,v:10+p.pts})).sort((a,b)=>b.v-a.v);E.res=res}

function act(pid,a){if(!E)return;if(a.a==='join'){addPlayer(pid,a.n||'Player');return}if(!E.pl[pid]||E.st<0)return;
 if(a.a==='warm'){const sg=E.stages[E.st];if(sg&&sg.k==='lobby'){const p=E.pl[pid];const t=now();if((p.wu||0)<200&&t-(p._wt||0)>4000){p._wt=t;p.wu=(p.wu||0)+1;E.wu=(E.wu||0)+1;if(p.wu===1||!(p.wu%3))logp(p.n+' cleared a warm-up round')}}return}
 if(E.g==='pit'){if(a.a==='pick')pitPick(pid,a.t);if(a.a==='talk')pitTalk(pid);if(a.a==='use')pitUse(pid)}
 if(E.g==='fp'&&a.a==='place')fpPlace(pid,a.i);if(E.g==='tn'){if(a.a==='clue')tnClue(pid,a.i);if(a.a==='aim')tnAim(pid,a.v,a.lk)}if(E.g==='cs')csAct(pid,a);if(E.g==='sw'&&a.a==='ans')swAns(pid,a.t);if(E.g==='so'){if(a.a==='ping')soPing(pid,a.i);if(a.a==='pred')soPred(pid,a.v);if(a.a==='vote')soVote(pid,a.v)}if(E.g==='dok'){if(a.a==='dock')dokTry(pid,a.cd);if(a.a==='helped')dokHelp(pid)}
 if(E.g==='may')mayAct(pid,a);if(E.g==='coo'&&a.a==='try')cooTry(pid,a.w);if(E.g==='mut')mutAct(pid,a)}

function tick(){const t=now(),dt=Math.min(5,(t-(E&&E._lt||t))/1000);if(E)E._lt=t;if(!E||E.ended)return;if(E._later&&E._later.length){const due=E._later.filter(x=>x[0]<=t);E._later=E._later.filter(x=>x[0]>t);due.forEach(x=>E.pl[x[1]]&&mayAct(x[1],x[2]))}
 if(E.st<0){if(E.startAt&&t>=E.startAt)goStage(0);return}
 if(E.paused){E.ends+=dt*1000;return}
 const s=curStage();if(s.k==='play'){if(E.g==='pit')pitBots();if(E.g==='may'){mayTick(dt);mayBots()}if(E.g==='coo')cooBots();if(E.g==='fp')fpBots();if(E.g==='dok')dokTick();if(E.g==='tn')tnTick();if(E.g==='cs')csTick();if(E.g==='sw')swTick();if(E.g==='so')soTick();if(E.g==='mut'){pitBots();mutTick();mutBots()}}
 if(s.k==='vote'&&E.g==='mut')mutBots();
 if(s.k==='play'&&E.g==='pit'&&E.teams.length&&E.st===E.stages.length-2&&t>E.ends-10000&&!E.fan){E.fan=1;chord([784,988,1175])}
 if(E.g==='coo'&&s.k==='play'&&E.teams.every(x=>x.wp>=WORDS.length)){goStage(E.st+1);return}
 if(t>=E.ends){if(s.k==='end')E.ended=true;else goStage(E.st+1)}}

/* ---------- state packing (host to students) ---------- */
function pack(){if(!E)return null;const t=now();const s=curStage();
 const o={g:E.g,st:E.st,sl:s?s.l:'',sk:s?s.k:'',left:E.st<0?Math.max(0,E.startAt-t):Math.max(0,E.ends-t),stl:E.stages.map(x=>x.l),pa:E.paused?1:0,en:E.ended?1:0,cc:E.cc,goal:E.goal,log:E.log.slice(0,4),
  pl:Object.fromEntries(Object.entries(E.pl).filter(([k,p])=>!p.bot).map(([k,p])=>[k,{n:p.n,t:p.team,pts:p.pts,role:p.role,e:p.e,r:p.r,str:p.str,h:p.helping,c:p.c,mi:p.miss,...(E.g==='tn'&&E.N&&E.N.g[k]&&!E.N.g[k].at?{ng:{v:E.N.g[k].v,lk:E.N.g[k].lk}}:{}),wu:p.wu||0,...(E.g==='so'&&E.S?{so:{h:E.S.hand[k]||[],u:E.S.us[k]||0,p:E.S.pr[k]??null,v:E.S.vt[k]??null}}:{}),...(E.g==='dok'?{dk:p.dk?{i:p.dk.i,s:p.dk.s,cd:p.dk.cd,ok:p.dk.ok,pn:p.dk.pn||'',hp:p.dk.hp?1:0}:null,lk:Math.max(0,(p.lk||0)-t),hp:p.help||0}:{})}])),
  dk:DECK,wd:WORDS,dif:(E.cfg&&E.cfg.dif)||'normal',wu:E.wu||0,trk:E.trk,jc:E.jc||'',ju:E.ju||'',
  bots:Object.entries(E.pl).filter(([k,p])=>p.bot).map(([k,p])=>[k,p.n,p.team,p.role||'',p.str?1:0]),
  teams:E.teams.map(x=>({n:x.n,c:x.c,m:x.m,pos:x.pos,q:x.q,seed:x.seed,hint:x.hint,item:x.item,sh:x.shield,fr:Math.max(0,x.frozen-t),rs:x.rescue?Math.max(1,x.rescue-t):0,wp:x.wp,lk:Math.max(0,x.lock-t),radio:(x.radio||[]).slice(-4),done:x.done,...(E.g==='cs'?{sig:x.sig||0}:{}),...(E.g==='sw'?{sec:x.sec||0,dw:x.dw||0,bc:x.bc||0}:{}),...(E.g==='fp'?{fp:x.fp||0,ord:x.ord||0,stp:x.steps||[],cd:x.cards||{}}:{}),
   ...(E.g==='mut'?{ch:x.ch,h:x.h,lkd:x.leak,hk:x.hk?{to:x.hk.to,o:x.hk.o,l:Math.max(0,x.hk.until-t)}:null,al:x.alarm>t?1:0,dip:x.dip>t?1:0,cau:x.caught,vr:x.vr,esc:x.esc||0,ha:Math.max(0,(x.hackAt||0)-t),vo:s&&s.k==='vote'?Object.fromEntries(Object.entries(x.votes||{}).filter(([k])=>!E.pl[k].bot)):{},vc:Object.keys(x.votes||{}).length}:{})})),
  M:E.M?{d:E.M.dist,s:E.M.sup,sys:E.M.sys,sl:Math.max(0,E.M.stormAt-t),tg:E.M.tg,w:E.M.w,sc:E.M.sc,arr:E.M.arr}:null,D:E.D?{dk:E.D.dk,goal:E.D.goal,tide:E.D.tide,tl:Math.max(0,E.D.next-t),hb:dokHarbor().slice(0,8),rc:(E.D.rc||[]).slice(0,4)}:null,
  N:E.N?(()=>{const N=E.N,el=humans().filter(k=>k!==N.nav&&actv(k));return{rd:N.rd,ph:N.ph,pl:Math.max(0,N.pe-t),nav:E.pl[N.nav]?E.pl[N.nav].n:'',nv:N.nav,ax:TNAX[N.ax]||TNAX[0],op:N.op,cl:N.cl,tg:N.ph==='show'?N.tg:null,gn:el.filter(k=>N.g[k]&&N.g[k].lk).length,gt:el.length,m:tnMeter(),n:N.n,be:N.be,last:N.last,hist:N.hist}})():null,
  W:E.W?(()=>{const W=E.W;return{cols:W.cols,rows:W.rows,g:W.g,ph:W.ph,pl:Math.max(0,W.pe-t),rd:W.rd,du:W.du.map(d=>({a:d.a,b:d.b,tu:d.tu,ck:[Math.max(0,swRem(d,0)),Math.max(0,swRem(d,1))],ci:d.ci,op:d.op,cp:d.cl,cl:d.cl.map(k=>k&&E.pl[k]?E.pl[k].n:''),oc:d.ts&&d.w===-1?t-d.ts:0,w:d.w,n:d.n,s:d.s,lr:d.lr}))}})():null,
  S:E.S?(()=>{const S=E.S,el=humans().filter(actv);const nm=S.ph==='name'||S.ph==='show';return{rd:S.rd,ph:S.ph,pl:Math.max(0,S.pe-t),pg:S.pg,np:SOP,pi:S.ph==='pred'||S.ph==='name'||S.ph==='show'?S.pi:-1,pn:el.filter(k=>S.pr[k]!=null).length,vn:el.filter(k=>S.vt[k]!=null).length,gt:el.length,op:nm?S.op.map(r=>soName(r)):[],ov:nm?S.op:[],m:soMeter(),n:S.n,hist:S.hist,last:S.last}})():null,
  C:E.C?{tm:E.C.tm,ph:E.C.ph,pl:Math.max(0,E.C.pe-t),tl:E.C.ph==='go'?Math.max(0,E.C.te-t):0,ds:E.pl[E.C.ds]?E.pl[E.C.ds].n:'',dk:E.C.ds,tg:E.C.tg||0,last:E.C.last,rc:E.C.rc.slice(0,5),bn:Object.keys(E.C.bz||{}).length,need:E.C.ph==='go'?csNeed():0,tu:E.C.tu}:null,res:E.res,lt:!E.teams.length&&E.lt&&E.lt.length?E.lt.map((m,i)=>({n:(E.cfg.groups&&E.cfg.groups[i]&&E.cfg.groups[i].n)||(E.g==='cs'?CSN:TEAMS)[i].n,c:(E.g==='cs'?CSN:TEAMS)[i].c,m})):null,dif:E.cfg.dif||'normal'};
 return o}
/* a view of state that works the same on host and student devices */
// ---- server API ----
export function step(state, fn){
  E=state||null; if(E){DECK=E.dk&&E.dk.length?E.dk:DECK0;WORDS=E.wd&&E.wd.length?E.wd:WORDS0;}
  let r; try{ if(E) tick(); r=fn?fn():undefined; if(E&&(E.g==='tn'||E.g==='cs')){E.sx={};humans().forEach(k=>E.sx[k]=secOf(k))} }
  finally{ var out=E; E=null; DECK=DECK0; WORDS=WORDS0; }
  return {state:out, r};
}
export function start(cfg){ const s=step(null,()=>{DECK=cfg.dk&&cfg.dk.length?cfg.dk:DECK0;if(cfg.dif==='easy'&&DECK.length>8)DECK=shuffle(DECK).slice(0,8);WORDS=cfg.wd&&cfg.wd.length?cfg.wd:WORDS0;const e=newEngine(cfg);e.dk=DECK;e.wd=WORDS;e.trk=cfg.trk||null;e.sq=Array.isArray(cfg.sq)?cfg.sq.slice(0,12).map(q=>(Array.isArray(q)?q:[]).slice(0,10).map(x=>String(x).slice(0,70))):null;e.jc=cfg.jc||'';e._lt=now();return e}); return s.r; }
export function cmd(c){if(!E||!c)return;const s=curStage();
 if(c.op==='pause')E.paused=1;if(c.op==='resume')E.paused=0;
 if(c.op==='add'){if(E.st<0)E.startAt+=30000;else E.ends+=30000}
 if(c.op==='skip'){if(E.st<0)goStage(0);else if(s&&s.k==='end')E.ended=true;else goStage(E.st+1)}
 if(c.op==='end'){const i=E.stages.findIndex(x=>x.k==='end');if(E.st<0||(s&&s.k!=='end'))goStage(i);else E.ended=true}
 if(c.op==='stage'&&Number.isInteger(c.i)&&c.i>=0&&c.i<E.stages.length)goStage(c.i);
 if(c.op==='shuffle')reshuffle();
 if(c.op==='teams'&&!E.teams.length&&Array.isArray(c.groups)){E.cfg.groups=c.groups.length>=2?c.groups.slice(0,8).map(g=>({n:String(g&&g.n||'').slice(0,14),m:(Array.isArray(g&&g.m)?g.m:[]).slice(0,30).map(x=>String(x).slice(0,30))})):null;E.lt=[];lobbyBuild(false);logp(E.cfg.groups?'Custom teams loaded':'Random teams')}
 if(c.op==='move'&&!E.teams.length&&E.pl[c.pid]&&E.lt&&E.lt[c.to]){E.lt.forEach(m=>{const i=m.indexOf(c.pid);if(i>=0)m.splice(i,1)});E.lt[c.to].push(c.pid)}
 if(c.op==='close'){E.ended=true;E.closed=true}}
export function ensurePlayer(pid,name){if(!E||E.ended)return false;if(E.pl[pid]){E.pl[pid].ls=now();return false}addPlayer(pid,name);logp(String(name).slice(0,14)+' joined');return true}
export function secretFor(pid){if(!E||!E.pl[pid])return null;return secOf(pid)}
export function result(){if(!E||!E.res)return null;const r=E.res;return{game:E.g,title:GAMES[E.g].n,rank:r.rank,badges:r.badges,xc:r.xc.filter(x=>!x.bot),reveal:r.reveal||null}}
export const API={act,pack,goStage,reshuffle,finish,curStage,addPlayer,logp};
export const META={GAMES};
