/* Helm class games (11 Dec 2026). A "Class game" agenda step opens a game on the PFLX games server (helm-games v3),
   the class screen draws it, and the host runs it from a small control bar. Students play from the Student app
   or the join page. The game runs on the server, so it keeps going on its own timers with no host tab.
   Server calls go through the viewer's Supabase connector: helm.game_new / game_cmd / game_poll. */
(() => {
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const now=()=>Date.now();
const SYS={h:'Hull',p:'Power',o:'Oxygen',n:'Navigation'};
const HATCH=[30,50,70];
const ROLES={nav:{n:'Navigator',i:'compass',see:'The course map',do:'Spend cells to push the vessel ahead'},eng:{n:'Engineer',i:'wrench',see:'System damage',do:'Spend cells to repair a system'},med:{n:'Medic',i:'cross',see:'Who is stranded',do:'Spend a cell to bring a crewmate back at once'},com:{n:'Comms',i:'radio',see:'The next storm, early',do:'Warn the crew so the storm hits half as hard'},qm:{n:'Quartermaster',i:'crate',see:'The supply locker',do:'Spend cells to restock supplies'},look:{n:'Lookout',i:'scope',see:'Where the storm will hit',do:'Call out the target systems for the Engineers'}};
const GAMES={
pit:{n:'Pit Crew',tag:'Team race. Answer choices are split across teammates, so the team has to talk.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'rules',l:'How to play',s:15,k:'rules'},{id:'lap1',l:'Lap 1',s:90,k:'play'},{id:'pit1',l:'Pit stop',s:20,k:'break'},{id:'lap2',l:'Lap 2',s:90,k:'play'},{id:'pit2',l:'Pit stop',s:20,k:'break'},{id:'lap3',l:'Final lap',s:90,k:'play'},{id:'end',l:'Podium',s:30,k:'end'}]},
may:{n:'Mayday',tag:'Whole-class survival. Every role is needed, and cells only count once you give them away.',teams:false,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Roles',s:20,k:'rules'},{id:'leg1',l:'Leg 1',s:100,k:'play'},{id:'calm1',l:'Calm water',s:20,k:'break'},{id:'leg2',l:'Leg 2',s:100,k:'play'},{id:'calm2',l:'Calm water',s:20,k:'break'},{id:'leg3',l:'Leg 3',s:100,k:'play'},{id:'end',l:'Port',s:30,k:'end'}]},
mut:{n:'Mutiny',tag:'Team escape with a hidden mutineer. Answers are split across the crew, lockers can be hacked, and one crewmate is working against you.',teams:true,
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:25,k:'rules'},{id:'r1',l:'Round 1',s:150,k:'play'},{id:'v1',l:'Inspection',s:35,k:'vote'},{id:'r2',l:'Round 2',s:150,k:'play'},{id:'v2',l:'Final inspection',s:35,k:'vote'},{id:'end',l:'Results',s:60,k:'end'}]},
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
 stages:[{id:'lobby',l:'Lobby',s:90,k:'lobby'},{id:'brief',l:'Briefing',s:15,k:'rules'},{id:'hunt',l:'Plot the course',s:240,k:'play'},{id:'end',l:'Results',s:30,k:'end'}]}};
function view(o){if(!o)return null;const V=Object.assign({},o);V.at=now();V.who=k=>(o.pl[k]?o.pl[k].n:(o.bots.find(b=>b[0]===k)||[])[1])||'?';V.isBot=k=>!o.pl[k];V.role=k=>o.pl[k]?o.pl[k].role:(o.bots.find(b=>b[0]===k)||[])[3];V.str=k=>o.pl[k]?o.pl[k].str:(o.bots.find(b=>b[0]===k)||[])[4];return V}

/* ---------- class screen ---------- */
function teamCraft(c){return `<g><path d="M-14 -9 L16 0 L-14 9 L-7 0 Z" fill="${c}" stroke="#061018" stroke-width="1.5"/><path d="M-14 -9 L-7 0 L-14 9" fill="rgba(0,0,0,.25)"/></g>`}
function rulesSVG(V){const R={pit:['Teams see the same definition. The matching term is on one teammate\'s screen only.','Say what you hold out loud. Only the right teammate taps.','A wrong tap means a rescue: explain why it was wrong, then tap We talked it over.','Three right in a row opens an item box. The class shares one goal.'],
 may:['You are one crew. Reach port before supplies run out.','Answer questions to earn cells. Cells only work once you give them to a crewmate.','Engineers repair, Navigators push ahead, Quartermasters restock, Medics revive.','Comms and Lookout see the storm early. Warn the room.'],
 mut:['Answers are split across your crew. Say what you hold; only the right crewmate taps.','Right answers charge your crew. Spend charge to open three hatches and escape first.','Spend 5 to hack another crew: pick their lock code and take some of their charge.','One crewmate is secretly the Mutineer. Watch for lost charge, then vote them out at Inspection.'],
 fp:['Each teammate holds some steps of a process.','Read your steps out loud. Work out the order together.','Only the holder of the next step files it. A wrong step locks the team for 5 seconds.','File the whole plan to start the next one. Most plans filed wins.'],
 tn:['Each heading has a navigator who secretly sees where the needle points.','The navigator picks one term as the clue. No hints out loud.','Everyone else turns their needle between the two ends and locks in.','The closer the class gets, the higher the class score. Everyone wins together.'],
 cs:['Red vs Green. One describer at a time gets a term across to their team.','Do not say the term or the banned words on the card.','The other team sees the card too. Two taps of Static! burn it and score for them.','Teams take turns. Most signals through wins.'],
 sw:['Your team holds sectors of the star chart. Paired teams duel on chess clocks.','Your clock runs while your team answers. Your caller taps, so call the answer out together.','A right answer passes the clock to the other team. A wrong one costs 3 seconds.','When a clock hits zero, the other team wins and takes a sector. Most sectors wins.'],
 so:['A hidden rule sorts the terms. Nobody knows it yet.','Ping the terms on your screen. Each one comes back ECHO (fits the rule) or SILENT.','Read the echoes together, predict the test term, then vote for the rule.','The class scores together. The more of you who name the rule, the higher the class decodes.'],
 dok:['You hold half of a pair: a term or its meaning.','Walk, talk and find the classmate with the other half.','Type their dock code to dock. A wrong code locks you for 5 seconds.','Docked? Help others. Cards with no classmate wait in the Harbor on this screen.'],
 coo:['Each teammate holds one piece of every waypoint.','Say your piece out loud. Put the pieces in order to find the word.','Any teammate can plot it. A wrong word locks the team for 8 seconds.','Plot all four waypoints to finish.']}[V.g];
 return `<text x="120" y="230" fill="#F4F8FC" font-size="60" font-family="Source Serif 4" font-weight="600">How to play</text>`+R.map((r,i)=>`<circle cx="140" cy="${330+i*110}" r="26" fill="#4FA3E3"/><text x="140" y="${340+i*110}" text-anchor="middle" fill="#061018" font-size="32" font-weight="700" font-family="IBM Plex Sans">${i+1}</text><text x="196" y="${342+i*110}" fill="#F4F8FC" font-size="38" font-family="IBM Plex Sans">${esc(r)}</text>`).join('')}
const SERIF='Source Serif 4',SANS='IBM Plex Sans',LOGO='helm-mark-white.png';
const T=(x,y,s,txt,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?SERIF:SANS}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.ls?` letter-spacing="${o.ls}"`:''}${o.k?` data-k="${esc(o.k)}"`:''}${o.cu!=null?` data-cu="${esc(o.cu)}"`:''}${o.op?` opacity="${o.op}"`:''}${o.mx?` data-mx="${o.mx}"`:''}>${txt}</text>`};
// the Helm header: logo, game and a segmented stage gauge, timer ring on the right
function headSVG(V){const W=1600;const G=GAMES[V.g];const stl=V.stl||[];const n=stl.length;let h='';
 h+=`<image href="${LOGO}" x="56" y="34" width="64" height="64"/>`+T(136,58,18,'HELM · CLASS GAME',{c:'#4FA3E3',w:700,ls:4})+T(136,100,44,esc(G.n),{serif:1,w:600});
 const sw=Math.min(56,520/Math.max(1,n)),x0=800-(n*sw)/2;
 stl.forEach((l,i)=>{const on=i===V.st,past=i<V.st;h+=`<rect x="${(x0+i*sw+3).toFixed(1)}" y="52" width="${(sw-6).toFixed(1)}" height="12" rx="6" fill="${on?'#4FA3E3':past?'rgba(79,163,227,.45)':'rgba(255,255,255,.12)'}"${on?' class="cg-on"':''}/>`});
 h+=T(800,104,30,esc(V.st<0?'Starting soon':V.pa?'Paused':V.sl||''),{a:'middle',c:V.pa?'#FFB21E':'#B6C7D6',w:600});
 const r=46,cx=W-100,cy=80,C2=2*Math.PI*r;
 h+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(11,29,51,.7)" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle data-arc cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#4FA3E3" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C2.toFixed(1)}" stroke-dashoffset="0" transform="rotate(-90 ${cx} ${cy})"/>`;
 h+=`<text data-t x="${cx-r-26}" y="${cy+26}" text-anchor="end" font-size="76" font-family="${SERIF}" font-weight="600" fill="#F4F8FC">${V.pa?'Paused':mmss(V.left)}</text>`;
 return h}
let QRP={u:'',d:''};
function qrPath(u){if(QRP.u===u)return QRP.d;let d='';try{const q=qrcode(0,'M');q.addData(u);q.make();const n=q.getModuleCount();for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+=`M${c} ${r}h1v1h-1z`;QRP={u,d:d?{d,n}:''};return QRP.d}catch(e){QRP={u,d:''};return ''}}
function lobbySVG(V){const names=Object.values(V.pl).map(p=>p.n);const G=GAMES[V.g];let g='';
 g+=T(110,230,72,esc(G.n),{serif:1,w:600,k:'lt'})+(()=>{const w=String(G.tag).split(' ');const L=[''];w.forEach(x=>{if((L[L.length-1]+' '+x).length>62&&L.length<2)L.push(x);else L[L.length-1]=(L[L.length-1]+' '+x).trim()});return L.map((l,j)=>T(110,276+j*34,28,esc(l),{c:'#B6C7D6',mx:960})).join('')})();
 const ju=V.ju||JOIN;
 g+=`<g data-k="steps">`+[['1','Open '+ju],['2','Type the game code and your first name'],['3','The game opens by itself']].map((s,i)=>`<circle cx="134" cy="${352+i*62}" r="22" fill="#4FA3E3"/>`+T(134,362+i*62,26,s[0],{a:'middle',c:'#061018',w:700})+T(176,363+i*62,30,esc(s[1]),{mx:960})).join('')+`</g>`;
 if(V.jc)g+=`<g data-k="code"><rect x="110" y="520" width="520" height="104" rx="52" fill="#FFB21E"/>`+T(370,594,64,esc(V.jc),{a:'middle',c:'#1b1000',w:700,serif:1,ls:10})+`</g>`+T(650,566,24,'GAME',{c:'#B6C7D6',w:700,ls:3})+T(650,600,24,'CODE',{c:'#B6C7D6',w:700,ls:3});
 const q=qrPath('https://'+ju+(V.jc?'#g='+V.jc:''));if(q){const s=300/q.n;g+=`<g data-k="qr"><rect x="1170" y="170" width="340" height="340" rx="24" fill="#F4F8FC"/><g transform="translate(1190 190) scale(${s.toFixed(3)})"><path d="${q.d}" fill="#0B1D33"/></g></g>`+T(1340,552,24,'Scan to open the game',{a:'middle',c:'#B6C7D6'})}
 g+=T(1340,604,26,V.wu?'Warm-up rounds cleared: '+V.wu:'Warm up on your screen: flashcards and quick match',{a:'middle',c:V.wu?'#5FD39A':'#B6C7D6',w:V.wu?700:400,mx:560});
 g+=T(110,700,34,`<tspan fill="#4FA3E3" font-weight="700" data-cu="joined">${names.length}</tspan> joined`,{});
 if(V.lt&&V.lt.length&&names.length){const n=V.lt.length,gap=16,W=(1380-(n-1)*gap)/n;V.lt.forEach((t,i)=>{const x=110+i*(W+gap),y=726;const mem=t.m.map(k=>V.who(k));
  g+=`<g data-k="lt:${i}:${esc(t.n)}"><rect x="${x}" y="${y}" width="${W}" height="160" rx="18" fill="rgba(9,22,40,.72)" stroke="${t.c}" stroke-opacity=".7"/><rect x="${x}" y="${y}" width="${W}" height="8" rx="4" fill="${t.c}"/>`+T(x+18,y+44,26,esc(t.n),{w:700,c:t.c,mx:W-70})+T(x+W-18,y+44,24,String(mem.length),{a:'end',c:'#B6C7D6',w:700});
  const per=3;mem.slice(0,per).forEach((nm,j)=>{g+=T(x+18,y+82+j*28,n<=4?26:22,esc(nm),{mx:W-36})});if(mem.length>per)g+=T(x+W-18,y+146,20,'+'+(mem.length-per)+' more',{a:'end',c:'#B6C7D6'});g+=`</g>`});
  return g}
 names.slice(0,24).forEach((nm,i)=>{const x=110+(i%8)*176,y=730+Math.floor(i/8)*56;g+=`<g data-k="n:${esc(nm)}:${i}"><rect x="${x}" y="${y}" width="164" height="44" rx="22" fill="rgba(79,163,227,.14)" stroke="rgba(79,163,227,.55)"/>`+T(x+82,y+30,24,esc(nm),{a:'middle',w:600})+`</g>`});
 if(names.length>24)g+=T(110,860,24,'+'+(names.length-24)+' more',{c:'#B6C7D6'});
 if(!names.length)g+=T(110,760,28,'Waiting for the first player…',{c:'#7f93a8'});
 return g}
function waitSVG(V){return T(800,360,40,'The game starts by itself in',{a:'middle',c:'#B6C7D6'})+`<text data-t x="800" y="500" text-anchor="middle" font-size="150" font-family="${SERIF}" font-weight="600" fill="#F4F8FC">${mmss(V.left)}</text>`+T(800,590,32,'Sign in on the Student app'+(V.ju?' or at '+esc(V.ju):''),{a:'middle',c:'#B6C7D6'})+(V.jc?T(800,680,64,esc(V.jc),{a:'middle',c:'#FFB21E',serif:1,w:600,ls:10}):'')}
function resultsSVG(V){const r=V.res;const may=V.g==='may';let g=T(110,215,64,may?'Voyage report':V.g==='mut'?'Escape report':V.g==='tn'?'Heading report':V.g==='so'?'Dive report':V.g==='sw'?'Star chart':'Podium',{serif:1,w:600,k:'rt'});
 const rk=r.rank.slice(0,5);
 if(!may&&rk.length>=2){const slots=[[1,330,210],[0,560,290],[2,790,160]];
  slots.forEach(([i,x,hgt])=>{const t=rk[i];if(!t)return;const y=780-hgt;g+=`<g data-k="pod${i}" class="cg-pod" style="animation-delay:${i===0?0.9:i===1?0.45:0}s"><rect x="${x-100}" y="${y}" width="200" height="${hgt}" rx="14" fill="${t.c}" opacity=".9"/><rect x="${x-100}" y="${y}" width="200" height="${hgt}" rx="14" fill="url(#cgSheen)"/>`+T(x,y+70,64,String(i+1),{a:'middle',c:'#061018',w:700,serif:1})+T(x,y-56,36,esc(t.n),{a:'middle',c:t.c,w:700})+T(x,y-18,28,esc(t.v),{a:'middle',c:'#F4F8FC',cu:'r'+i})+`</g>`});
  g+=`<line x1="200" y1="780" x2="920" y2="780" stroke="rgba(255,255,255,.25)" stroke-width="3"/>`;
  rk.slice(3).forEach((t,j)=>{g+=T(210,830+j*36,26,(j+4)+'. '+esc(t.n)+' · '+esc(t.v),{c:'#B6C7D6',k:'rr'+j})})}
 else rk.forEach((t,i)=>{const y=280+i*96;g+=`<g data-k="rk${i}"><rect x="110" y="${y}" width="820" height="76" rx="18" fill="rgba(11,29,51,.75)" stroke="${t.c}" stroke-width="2"/>`+T(144,y+50,38,(may?'':(i+1)+'  ')+esc(t.n),{c:t.c,w:700})+T(900,y+50,34,esc(t.v),{a:'end'})+`</g>`});
 if(r.badges.length){g+=`<g data-k="rw"><rect x="1000" y="250" width="500" height="${Math.max(140,110+Math.min(5,r.badges.length)*66)}" rx="22" fill="rgba(11,29,51,.78)" stroke="rgba(79,163,227,.45)"/>`+T(1036,300,20,'SUGGESTED REWARDS',{c:'#4FA3E3',w:700,ls:3})+T(1036,330,22,'You confirm them on the Remote',{c:'#7f93a8'});
 r.badges.slice(0,5).forEach((b,i)=>{g+=T(1036,382+i*66,30,esc(b.b),{c:'#FFB21E',w:700})+T(1036,410+i*66,22,esc(b.who),{c:'#B6C7D6'})});g+=`</g>`}
 if(r.reveal&&r.reveal.length)g+=T(1000,800,26,'Mutineers: '+esc(r.reveal.map(x=>x.team+' '+x.n+(x.caught?' (caught)':' (hidden)')).join(' · ')),{c:'#B6C7D6'});
 return g}
function screenSVG(V){let g='';const defs=`<defs><linearGradient id="cgSheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
 const head=headSVG(V);
 if(V.st<0)return defs+head+waitSVG(V);
 if(V.sk==='lobby')return defs+head+lobbySVG(V);
 if(V.sk==='rules')return defs+head+rulesSVG(V);
 if(V.sk==='vote')return defs+head+voteSVG(V);
 if(V.sk==='end'&&V.res)return defs+head+resultsSVG(V);
 if(V.sk==='break'&&(V.dk||[]).length>=2)return defs+head+recapSVG(V);
 if(V.g==='pit')g=pitSVG(V);if(V.g==='may')g=maySVG(V);if(V.g==='coo')g=cooSVG(V);if(V.g==='mut')g=mutSVG(V);if(V.g==='fp')g=fpSVG(V);if(V.g==='dok')g=dokSVG(V);if(V.g==='tn')g=tnSVG(V);if(V.g==='cs')g=csSVG(V);if(V.g==='sw')g=swSVG(V);if(V.g==='so')g=soSVG(V);
 const lg=V.g==='tn'||V.g==='sw'||V.g==='so'?'':(V.log||[]).slice(0,3).map((t,i)=>T(60,856-i*36,28,esc(t),{c:i?'#7f93a8':'#B6C7D6',k:'lg:'+t})).join('');
 return defs+head+g+lg}
function pitSVG(V){const cx=800,cy=470,rx=560,ry=250;let g=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(150,200,255,.12)" stroke-width="70"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(150,200,255,.35)" stroke-width="2" stroke-dasharray="14 14"/>`;
 (V.trk||['Empathize','Ideate','Prototype','Test']).forEach((n,i)=>{const a=-Math.PI/2+i*Math.PI/2+Math.PI/4;g+=`<text x="${cx+Math.cos(a)*(rx-150)}" y="${cy+Math.sin(a)*(ry-90)}" text-anchor="middle" fill="#4FA3E3" font-size="30" font-family="IBM Plex Sans" opacity=".8">${n}</text>`});
 g+=`<line x1="${cx}" y1="${cy-ry-38}" x2="${cx}" y2="${cy-ry+38}" stroke="#F4F8FC" stroke-width="4"/>`;
 const lane=(i,n)=>(i-(n-1)/2)*12;
 V.teams.forEach((t,i)=>{const f=(t.pos%100)/100,a=-Math.PI/2+f*2*Math.PI,l=lane(i,V.teams.length),x=cx+Math.cos(a)*(rx+l),y=cy+Math.sin(a)*(ry+l),rot=Math.atan2(Math.cos(a)*(ry+l),-Math.sin(a)*(rx+l))*180/Math.PI;
  g+=`<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(1.5)">${teamCraft(t.c)}${t.fr?'<circle r="18" fill="none" stroke="#bfe6ff" stroke-width="3"/>':''}${t.sh?'<circle r="21" fill="none" stroke="#5FD39A" stroke-width="2" stroke-dasharray="4 3"/>':''}</g>`});
 const rk=V.teams.slice().sort((a,b)=>b.pos-a.pos);
 rk.forEach((t,i)=>{const y=cy-120+i*Math.min(40,260/rk.length);g+=`<text x="${cx}" y="${y}" text-anchor="middle" fill="${t.c}" font-size="30" font-weight="${i?500:700}" font-family="IBM Plex Sans">${i+1}. ${esc(t.n)}  ·  L${Math.floor(t.pos/100)+1}  ${t.pos}${t.rs?'  · rescue':''}${t.fr?'  · frozen':''}</text>`});
 const pct=Math.min(1,V.cc/Math.max(1,V.goal));g+=`<text x="${W2}" y="150" fill="#B6C7D6" font-size="28" font-family="IBM Plex Sans">Class goal ${V.cc} of ${V.goal}</text><rect x="${W2}" y="162" width="360" height="14" rx="7" fill="rgba(255,255,255,.1)"/><rect x="${W2}" y="162" width="${360*pct}" height="14" rx="7" fill="#FFB21E"/>`;return g}
const W2=60;
function gauge(x,y,label,v){const a=Math.PI*(1-v/100),r=70;const ex=x+Math.cos(a)*r,ey=y-Math.sin(a)*r;const col=v<30?'#E5344F':v<55?'#FFB21E':'#5FD39A';
 return `<path d="M${x-r} ${y} A${r} ${r} 0 0 1 ${x+r} ${y}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="14" stroke-linecap="round"/><path d="M${x-r} ${y} A${r} ${r} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round"/><line x1="${x}" y1="${y}" x2="${(x+Math.cos(a)*(r-24)).toFixed(1)}" y2="${(y-Math.sin(a)*(r-24)).toFixed(1)}" stroke="#F4F8FC" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="6" fill="#F4F8FC"/><text x="${x}" y="${y+40}" text-anchor="middle" fill="#B6C7D6" font-size="28" font-family="IBM Plex Sans">${label} ${Math.round(v)}</text>`}
function maySVG(V){const M=V.M;if(!M)return'';let g='';const x0=120,x1=1480,y=330;
 g+=`<path d="M${x0} ${y} C 500 ${y-90}, 900 ${y+90}, ${x1} ${y}" fill="none" stroke="rgba(150,200,255,.35)" stroke-width="3" stroke-dasharray="12 12"/>`;
 g+=`<g transform="translate(${x1},${y})"><path d="M0 -40 L0 40 M0 -40 L46 -24 L0 -8" stroke="#5FD39A" stroke-width="4" fill="#5FD39A"/><text y="74" text-anchor="middle" fill="#5FD39A" font-size="28" font-family="IBM Plex Sans">Port</text></g>`;
 const f=M.d/100,bx=x0+(x1-x0)*f,by=y+Math.sin(f*Math.PI*2)*-40;
 g+=`<g transform="translate(${bx.toFixed(1)},${by.toFixed(1)})"><path d="M-46 0 L46 0 L30 22 L-30 22 Z" fill="#E8F1FA"/><path d="M-4 0 V-56 L30 -10 Z" fill="#4FA3E3"/><path d="M-8 -8 V-44 L-32 -8 Z" fill="#B6C7D6"/></g>`;
 const sx=Math.min(x1,bx+120+(M.sl/30000)*500);g+=`<g transform="translate(${sx.toFixed(0)},${y-150})" opacity="${M.tg?.95:.5}"><ellipse cx="0" cy="0" rx="110" ry="46" fill="#2a3e57"/><ellipse cx="-60" cy="12" rx="70" ry="34" fill="#22344a"/><ellipse cx="60" cy="14" rx="76" ry="36" fill="#22344a"/><path d="M-10 40 L-30 90 L0 80 L-16 130" stroke="#FFB21E" stroke-width="6" fill="none"/></g>`;
 g+=`<text x="${x0}" y="160" fill="#F4F8FC" font-size="38" font-family="Source Serif 4" font-weight="600">${M.arr?'Port reached':M.tg?'Storm in '+Math.ceil(M.sl/1000)+' s':'Clear for now'}</text>`;
 if(M.tg&&M.sc)g+=`<text x="${x0}" y="200" fill="#FFB21E" font-size="30" font-family="IBM Plex Sans">Lookout: it will hit ${M.tg.map(k=>SYS[k]).join(' and ')}</text>`;
 if(M.w)g+=`<text x="${x0}" y="236" fill="#5FD39A" font-size="30" font-family="IBM Plex Sans">Comms warned the crew: damage halved</text>`;
 Object.keys(SYS).forEach((k,i)=>g+=gauge(240+i*300,560,SYS[k],M.sys[k]));
 g+=gauge(1420,560,'Supplies',M.s);
 const str=[...Object.keys(V.pl).filter(k=>V.pl[k].str),...V.bots.filter(b=>b[4]).map(b=>b[0])];
 g+=`<text x="${x1}" y="160" text-anchor="end" fill="${str.length?'#E5344F':'#B6C7D6'}" font-size="32" font-family="IBM Plex Sans">${str.length?'Stranded: '+esc(str.map(V.who).join(', ')):'Whole crew at stations'}</text><text x="${x1}" y="200" text-anchor="end" fill="#B6C7D6" font-size="28" font-family="IBM Plex Sans">Distance ${Math.round(M.d)}%</text>`;
 return g}
function mutSVG(V){let g='';const n=V.teams.length,cols=n<=2?n:n<=4?2:4,rows=Math.ceil(n/cols),W=(1480-(cols-1)*24)/cols,H=Math.min(300,(600-(rows-1)*20)/rows);
 V.teams.forEach((t,i)=>{const x=60+(i%cols)*(W+24),y=150+Math.floor(i/cols)*(H+20);const nx=HATCH[t.h];
  g+=`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="22" fill="rgba(255,255,255,.05)" stroke="${t.esc?'#5FD39A':t.al?'#E5344F':t.c}" stroke-width="${t.al?4:2}"/>`;
  g+=`<text x="${x+24}" y="${y+50}" fill="${t.c}" font-size="38" font-weight="700" font-family="IBM Plex Sans">${esc(t.n)}</text><text x="${x+W-24}" y="${y+52}" text-anchor="end" fill="#F4F8FC" font-size="44" font-family="Source Serif 4" font-weight="600">${t.ch}</text><text x="${x+W-24}" y="${y+78}" text-anchor="end" fill="#B6C7D6" font-size="22" font-family="IBM Plex Sans">charge</text><text x="${x+24}" y="${y+88}" fill="#B6C7D6" font-size="24" font-family="IBM Plex Sans">${esc(t.m.map(V.who).join(', ').slice(0,Math.floor(W/11)))}</text>`;
  for(let h=0;h<3;h++){const hx=x+24+h*86,hy=y+H-110;const open=h<t.h;g+=`<rect x="${hx}" y="${hy}" width="70" height="80" rx="12" fill="${open?'rgba(95,211,154,.25)':'rgba(0,0,0,.3)'}" stroke="${open?'#5FD39A':'rgba(150,200,255,.35)'}" stroke-width="2"/><circle cx="${hx+35}" cy="${hy+40}" r="18" fill="none" stroke="${open?'#5FD39A':'#7f93a8'}" stroke-width="3"/><path d="M${hx+35} ${hy+22}V${hy+58}M${hx+17} ${hy+40}H${hx+53}" stroke="${open?'#5FD39A':'#7f93a8'}" stroke-width="3" transform="rotate(${open?45:0} ${hx+35} ${hy+40})"/>`}
  const st=t.esc?'Escaped':(nx!=null?`Next hatch ${nx}`:'');const tags=[t.al?'Being hacked':'',t.hk?'Hacking '+(V.teams[t.hk.to]||{}).n:'',t.lkd?'Code leaked':'',t.cau?'Mutineer caught':''].filter(Boolean).join(' · ');
  g+=`<text x="${x+290}" y="${y+H-72}" fill="${t.esc?'#5FD39A':'#F4F8FC'}" font-size="30" font-family="IBM Plex Sans">${st}</text><text x="${x+290}" y="${y+H-38}" fill="#FFB21E" font-size="24" font-family="IBM Plex Sans">${esc(tags)}</text>`});
 return g}
function voteSVG(V){let g=`<text x="120" y="210" fill="#F4F8FC" font-size="56" font-family="Source Serif 4" font-weight="600">Inspection</text><text x="120" y="262" fill="#B6C7D6" font-size="32" font-family="IBM Plex Sans">Each crew votes on its own screens for the crewmate they think is the Mutineer. Talk quietly.</text>`;
 V.teams.forEach((t,i)=>{const y=330+i*62;g+=`<text x="120" y="${y}" fill="${t.c}" font-size="36" font-weight="700" font-family="IBM Plex Sans">${esc(t.n)}</text><text x="520" y="${y}" fill="#F4F8FC" font-size="32" font-family="IBM Plex Sans">${t.cau?'Mutineer already caught':t.vc+' of '+t.m.length+' voted'}</text><text x="1000" y="${y}" fill="#B6C7D6" font-size="28" font-family="IBM Plex Sans">${t.vr==='caught'?'Last vote: caught':t.vr==='wrong'?'Last vote: wrong crewmate, lost 10':t.vr==='none'?'Last vote: no majority':''}</text>`});return g}
function cooSVG(V){let g='';const pts=[[260,560],[620,360],[980,560],[1340,360]];
 g+=`<path d="M${pts.map(p=>p.join(' ')).join(' L')}" fill="none" stroke="rgba(150,200,255,.35)" stroke-width="3" stroke-dasharray="10 10"/>`;
 for(let x=120;x<1500;x+=80)g+=`<line x1="${x}" y1="200" x2="${x}" y2="720" stroke="rgba(150,200,255,.06)"/>`;for(let y=200;y<=720;y+=80)g+=`<line x1="120" y1="${y}" x2="1480" y2="${y}" stroke="rgba(150,200,255,.06)"/>`;
 pts.slice(0,V.wd.length).forEach((p,i)=>g+=`<circle cx="${p[0]}" cy="${p[1]}" r="46" fill="#0B1D33" stroke="#4FA3E3" stroke-width="3"/><text x="${p[0]}" y="${p[1]+12}" text-anchor="middle" fill="#F4F8FC" font-size="38" font-family="Source Serif 4" font-weight="600">${i+1}</text>`);
 V.teams.forEach((t,i)=>{const p=t.wp>=V.wd.length?[1480,250]:t.wp===0?[150,660]:pts[t.wp-1];const a=i/V.teams.length*Math.PI*2;g+=`<circle cx="${(p[0]+Math.cos(a)*62).toFixed(0)}" cy="${(p[1]+Math.sin(a)*62).toFixed(0)}" r="16" fill="${t.c}" stroke="#061018" stroke-width="3"/>`});
 V.teams.slice().sort((a,b)=>b.wp-a.wp||(a.done||9e9)-(b.done||9e9)).forEach((t,i)=>g+=`<text x="1480" y="${150+i*36}" text-anchor="end" fill="${t.c}" font-size="30" font-family="IBM Plex Sans">${esc(t.n)} ${t.wp>=V.wd.length?'done':'waypoint '+(t.wp+1)}${t.lk?' · locked':''}</text>`);
 return g}

function fpSVG(V){let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};
 const n=Math.max(1,V.teams.length),top=170,H=Math.min(190,560/n),gap=14;
 V.teams.forEach((t,i)=>{const y=top+i*H,steps=t.stp||[],m=Math.max(1,steps.length),x0=360,w=(1480-x0-(m-1)*gap)/m,h=H-gap;
  g+=`<g data-k="fp${i}"><rect x="100" y="${y}" width="1400" height="${h}" rx="16" fill="rgba(9,22,40,.72)" stroke="${t.c}" stroke-opacity=".55"/><rect x="100" y="${y}" width="8" height="${h}" rx="4" fill="${t.c}"/>`;
  g+=tx(128,y+h/2-4,Math.min(42,h*.32),esc(t.n),{c:t.c,w:700})+tx(128,y+h/2+Math.min(34,h*.28),Math.min(28,h*.22),(t.fp||0)+' filed'+(t.lk?' · locked':''),{c:t.lk?'#FFB21E':'#B6C7D6'});
  steps.forEach((s,j)=>{const x=x0+j*(w+gap),on=j<(t.ord||0),nx=j===(t.ord||0);
   g+=`<rect x="${x.toFixed(0)}" y="${y+10}" width="${w.toFixed(0)}" height="${h-20}" rx="12" fill="${on?t.c:'rgba(255,255,255,.04)'}" fill-opacity="${on?.9:1}" stroke="${nx?'#F4F8FC':'rgba(150,200,255,.3)'}" stroke-width="${nx?3:1.5}"${nx?' class="cg-on"':''}/>`;
   g+=tx((x+16).toFixed(0),y+10+Math.min(34,h*.26),Math.min(24,h*.18),'STEP '+(j+1),{c:on?'#061018':'#7f93a8',w:700});
   const lines=[];let cur='';const per=Math.max(8,Math.floor(w/(Math.min(28,h*.2)*.55)));String(on?s:'').split(' ').forEach(wd=>{if((cur+' '+wd).trim().length>per){lines.push(cur.trim());cur=wd}else cur+=' '+wd});if(cur.trim())lines.push(cur.trim());
   lines.slice(0,h>150?3:h>110?2:1).forEach((l,k)=>{g+=tx((x+16).toFixed(0),(y+10+Math.min(34,h*.26)+(k+1)*Math.min(32,h*.22)).toFixed(0),Math.min(28,h*.2),esc(cut(l,per)),{c:'#061018',w:600})});
   if(!on&&nx)g+=tx((x+16).toFixed(0),(y+h-26).toFixed(0),Math.min(26,h*.18),'Who holds it?',{c:'#F4F8FC',w:600})});
  g+=`</g>`});
 return g}
function tnArc(cx,cy,r,v){const a=Math.PI*(1-v/100);return[cx+Math.cos(a)*r,cy-Math.sin(a)*r]}
function tnSVG(V){const N=V.N;if(!N)return'';let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.cu?` data-cu="${o.cu}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};const dk=V.dk||[];const cx=800,cy=740,R=470;const ax=N.ax||['',''];const pl=Math.max(0,N.pl-(V.at?now()-V.at:0));
 const m=N.m||0;g+=`<g data-k="tn-m">`+tx(60,150,26,'CLASS ON COURSE',{c:'#4FA3E3',w:700})+tx(330,152,34,N.n?m+'%':'–',{w:700,cu:'tnm'})+`<rect x="60" y="166" width="380" height="14" rx="7" fill="rgba(255,255,255,.1)"/><rect x="60" y="166" width="${Math.max(14,380*m/100).toFixed(0)}" height="14" rx="7" fill="${m>=70?'#5FD39A':m>=45?'#4FA3E3':'#FFB21E'}"/>`+tx(60,214,24,N.n+' heading'+(N.n===1?'':'s')+(N.be?' · '+N.be+' bullseye'+(N.be>1?'s':''):''),{c:'#B6C7D6'})+`</g>`;
 g+=`<path d="M${cx-R} ${cy} A${R} ${R} 0 0 1 ${cx+R} ${cy}" fill="none" stroke="rgba(150,200,255,.14)" stroke-width="90"/>`;
 if(N.ph==='show'&&N.tg!=null){const k={easy:.6,hard:1.5}[V.dif]||1;[[20,'rgba(79,163,227,.28)'],[12,'rgba(95,211,154,.32)'],[5,'rgba(255,178,30,.55)']].forEach(([b,c])=>{const lo=Math.max(0,N.tg-b/k),hi=Math.min(100,N.tg+b/k);const[a1,b1]=tnArc(cx,cy,R,lo),[a2,b2]=tnArc(cx,cy,R,hi);g+=`<path d="M${a1.toFixed(1)} ${b1.toFixed(1)} A${R} ${R} 0 0 1 ${a2.toFixed(1)} ${b2.toFixed(1)}" fill="none" stroke="${c}" stroke-width="90"/>`})}
 for(let v=0;v<=100;v+=10){const[a,b]=tnArc(cx,cy,R+52,v),[c,d]=tnArc(cx,cy,R+38,v);g+=`<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="rgba(182,199,214,.5)" stroke-width="3"/>`}
 g+=tx(cx-R,cy+66,34,esc(cut(ax[0],22)),{a:'middle',w:700,c:'#B6C7D6'})+tx(cx+R,cy+66,34,esc(cut(ax[1],22)),{a:'middle',w:700,c:'#B6C7D6'});
 g+=`<circle cx="${cx}" cy="${cy}" r="16" fill="#F4F8FC"/>`;
 if(N.ph==='clue'){const op=(N.op||[]).map(i=>dk[i]).filter(Boolean);g+=tx(cx,390,48,esc(N.nav)+' is setting a heading',{a:'middle',serif:1,w:600})+tx(cx,436,28,'Only the navigator sees the heading. Clue options:',{a:'middle',c:'#B6C7D6'});
  const per=Math.ceil(op.length/2),w=226;op.forEach((d,i)=>{const row=Math.floor(i/per),n=row?op.length-per:per,j=i-row*per,x=cx-(n*(w+14)-14)/2+j*(w+14),y=468+row*76;g+=`<rect x="${x.toFixed(0)}" y="${y}" width="${w}" height="62" rx="31" fill="rgba(255,255,255,.08)" stroke="rgba(150,200,255,.32)"/>`+tx((x+w/2).toFixed(0),y+41,28,esc(cut(d.t,14)),{a:'middle',w:600})});
  g+=tx(cx,cy-36,40,Math.ceil(pl/1000)+' s',{a:'middle',c:'#FFB21E',w:700})}
 if(N.ph==='guess'){const d=dk[N.cl]||{};g+=tx(cx,380,28,'THE CLUE FROM '+esc(String(N.nav).toUpperCase()),{a:'middle',c:'#4FA3E3',w:700})+tx(cx,458,76,esc(cut(d.t,20)),{a:'middle',serif:1,w:600})+tx(cx,508,30,'Where does it sit on this scale?',{a:'middle',c:'#B6C7D6'});
  g+=tx(cx,cy-90,60,(N.gn||0)+' of '+(N.gt||0),{a:'middle',serif:1,w:600,cu:'tng'})+tx(cx,cy-44,28,'locked in · '+Math.ceil(pl/1000)+' s',{a:'middle',c:'#B6C7D6'})}
 if(N.ph==='show'&&N.last){const L=N.last,d=dk[L.cl]||{};(L.gs||[]).filter(x=>x[3]).forEach(x=>{const[a,b]=tnArc(cx,cy,R+2,x[1]);g+=`<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="13" fill="${x[2]>=4?'#FFB21E':x[2]>=3?'#5FD39A':x[2]?'#4FA3E3':'#7f93a8'}" stroke="#071526" stroke-width="3"/>`});
  const[ex,ey]=tnArc(cx,cy,R-30,L.tg);g+=`<line class="cg-on" x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#FFB21E" stroke-width="12" stroke-linecap="round"/>`;
  g+=tx(cx,380,28,'HEADING '+L.tg+' · CLUE FROM '+esc(String(L.nav).toUpperCase()),{a:'middle',c:'#FFB21E',w:700})+tx(cx,458,76,esc(cut(d.t,20)),{a:'middle',serif:1,w:600})+tx(cx,512,34,'Class '+L.avg+'% on course'+(L.be?' · '+L.be+' bullseye'+(L.be>1?'s':''):''),{a:'middle',c:'#5FD39A',w:600})}
 return g}
function csSVG(V){const C=V.C;if(!C)return'';let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.cu?` data-cu="${o.cu}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};const dk=V.dk||[];const el=V.at?now()-V.at:0;
 V.teams.slice(0,2).forEach((t,i)=>{const x=i?840:100,on=C.tm===i;g+=`<g data-k="cs${i}"><rect x="${x}" y="130" width="660" height="210" rx="22" fill="${on?'rgba(9,22,40,.9)':'rgba(9,22,40,.6)'}" stroke="${t.c}" stroke-width="${on?4:1.5}" stroke-opacity="${on?1:.5}"${on?' class="cg-on"':''}/><rect x="${x}" y="130" width="12" height="210" rx="6" fill="${t.c}"/>`+tx(x+44,196,40,esc(t.n),{c:t.c,w:700})+tx(x+44,240,26,on?(C.ph==='go'?'ON AIR':'UP NEXT'):'LISTENING FOR STATIC',{c:on?'#FFB21E':'#7f93a8',w:700})+tx(x+620,300,140,String(t.sig||0),{a:'end',serif:1,w:600,cu:'cs'+i})+tx(x+44,310,24,'signals',{c:'#B6C7D6'})+`</g>`});
 const tm=V.teams[C.tm]||{n:'',c:'#4FA3E3'};
 if(C.ph==='hand'){g+=tx(800,450,30,'NEXT ON AIR',{a:'middle',c:tm.c,w:700})+tx(800,530,72,esc(tm.n)+': '+esc(C.ds)+' describes',{a:'middle',serif:1,w:600})+tx(800,590,32,'Starting in '+Math.ceil(Math.max(0,C.pl-el)/1000)+' s. '+esc(C.ds)+', get your device ready.',{a:'middle',c:'#B6C7D6'})}
 if(C.ph==='go'){const tl=Math.max(0,C.tl-el),f=Math.min(1,tl/45000);g+=tx(800,430,30,esc(tm.n).toUpperCase()+' · '+(C.tg||0)+' THIS TURN',{a:'middle',c:tm.c,w:700})+tx(800,510,68,esc(C.ds)+' is describing',{a:'middle',serif:1,w:600})+tx(800,562,30,esc(tm.n)+', shout your guesses. Other team, listen for banned words.',{a:'middle',c:'#B6C7D6'});
  g+=`<rect x="300" y="590" width="1000" height="18" rx="9" fill="rgba(255,255,255,.1)"/><rect x="300" y="590" width="${Math.max(18,1000*f).toFixed(0)}" height="18" rx="9" fill="${tl<10000?'#FFB21E':tm.c}"/>`+tx(800,650,30,Math.ceil(tl/1000)+' s left'+(C.bn?' · static calls '+C.bn+' of '+C.need:''),{a:'middle',c:C.bn?'#FFB21E':'#B6C7D6',w:600})}
 const L=C.last;if(L&&dk[L.i]){const d=dk[L.i],col=L.ok===1?'#5FD39A':L.ok===-1?'#E5344F':'#FFB21E';g+=`<g data-k="csl"><rect x="200" y="652" width="1200" height="96" rx="18" fill="rgba(9,22,40,.78)" stroke="${col}" stroke-opacity=".6"/>`+tx(232,688,22,L.ok===1?'SIGNAL THROUGH':L.ok===-1?'LOST IN STATIC':'PASSED',{c:col,w:700})+tx(232,728,32,esc(cut(d.t,30)),{w:700})+tx(640,718,22,esc(cut(d.d,70)),{c:'#B6C7D6'})+`</g>`}
 return g}
function swSVG(V){const W=V.W;if(!W)return'';let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.ls?` letter-spacing="${o.ls}"`:''}${o.cu?` data-cu="${o.cu}"`:''}${o.mx?` data-mx="${o.mx}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};const el=V.at?now()-V.at:0;const tm=i=>i>=0&&V.teams[i]?V.teams[i]:{n:'Drift',c:'#7f93a8'};
 const mm=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const cols=W.cols,rows=W.rows,cs=Math.min(760/cols,430/rows),x0=70,y0=150,won=new Set((W.du||[]).filter(d=>W.ph==='show'&&d.s>=0).map(d=>d.s));
 g+=`<g data-k="sw-chart"><rect x="${x0-14}" y="${y0-14}" width="${cols*cs+28}" height="${rows*cs+28}" rx="22" fill="rgba(9,22,40,.55)" stroke="rgba(150,200,255,.18)"/>`;
 for(let i=0;i<cols*rows;i++){const c=i%cols,r=Math.floor(i/cols),x=x0+c*cs,y=y0+r*cs,o=W.g[i],t=o>=0?tm(o):null,hot=won.has(i);
  g+=`<rect x="${(x+5).toFixed(1)}" y="${(y+5).toFixed(1)}" width="${(cs-10).toFixed(1)}" height="${(cs-10).toFixed(1)}" rx="16" fill="${t?t.c:'rgba(255,255,255,.04)'}" fill-opacity="${t?.5:1}" stroke="${hot?'#FFB21E':t?t.c:'rgba(150,200,255,.22)'}" stroke-width="${hot?6:2}"${hot?' class="cg-on"':''}/>`;
  g+=tx((x+18).toFixed(1),(y+38).toFixed(1),24,String.fromCharCode(65+r)+(c+1),{w:700,c:t?'#F4F8FC':'#7f93a8'});
  if(!t){const sx=x+cs*.62,sy=y+cs*.6;g+=`<path d="M${sx.toFixed(1)} ${(sy-9).toFixed(1)}l2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6z" fill="rgba(182,199,214,.35)"/>`}}
 g+=`</g>`;
 const st=V.teams.map((t,i)=>({...t,i})).sort((a,b)=>(b.sec||0)-(a.sec||0)||(b.dw||0)-(a.dw||0));const rh=Math.min(84,440/Math.max(1,st.length));
 g+=tx(880,170,24,'SECTORS HELD',{c:'#4FA3E3',w:700,ls:3});
 st.forEach((t,j)=>{const y=190+j*rh;g+=`<g data-k="sws:${esc(t.n)}"><rect x="880" y="${y.toFixed(1)}" width="650" height="${(rh-10).toFixed(1)}" rx="14" fill="rgba(9,22,40,.72)" stroke="${t.c}" stroke-opacity=".55"/><rect x="880" y="${y.toFixed(1)}" width="10" height="${(rh-10).toFixed(1)}" rx="5" fill="${t.c}"/>`+tx(910,(y+rh/2+6).toFixed(1),Math.min(34,rh*.46).toFixed(0),esc(cut(t.n,14)),{w:700,c:t.c})+tx(1300,(y+rh/2+6).toFixed(1),Math.min(28,rh*.4).toFixed(0),(t.dw?t.dw+' won':'')+(t.bc?' · '+t.bc+' beacon'+(t.bc>1?'s':''):''),{a:'end',c:'#B6C7D6'})+tx(1500,(y+rh/2+12).toFixed(1),Math.min(48,rh*.62).toFixed(0),String(t.sec||0),{a:'end',serif:1,w:600,cu:'sw'+t.i})+`</g>`});
 const du=W.du||[],nd=Math.max(1,du.length),gap=18,cw=(1460-(nd-1)*gap)/nd,y=640,pl=Math.max(0,W.pl-el);
 g+=tx(70,620,26,W.ph==='pair'?'DUELS START IN '+Math.ceil(pl/1000)+' S':W.ph==='duel'?'DUELS LIVE · ROUND '+W.rd:W.ph==='show'?'DUEL RESULTS':'',{c:W.ph==='duel'?'#FFB21E':'#4FA3E3',w:700,ls:3});
 du.forEach((d,j)=>{const x=70+j*(cw+gap),A=tm(d.a),B=tm(d.b),live=d.w===-1&&W.ph==='duel';const fs=nd>3?26:30;
  g+=`<g data-k="swd${j}:${d.a}:${d.b}:${W.rd}"><rect x="${x.toFixed(1)}" y="${y}" width="${cw.toFixed(1)}" height="130" rx="18" fill="rgba(9,22,40,.8)" stroke="rgba(150,200,255,.25)"/>`;
  [[A,0,y+48],[B,1,y+102]].forEach(([T,sd,yy])=>{const on=live&&d.tu===sd,ck=Math.max(0,d.ck[sd]-(on?el:0)),win=d.w===sd;
   if(on)g+=`<rect x="${(x+8).toFixed(1)}" y="${yy-34}" width="${(cw-16).toFixed(1)}" height="46" rx="12" fill="${T.c}" fill-opacity=".22"/>`;
   g+=`<circle cx="${(x+26).toFixed(1)}" cy="${yy-11}" r="9" fill="${T.c}"/>`+tx((x+44).toFixed(1),yy,fs,esc(cut(T.n,12)),{w:700,c:win?'#FFB21E':'#F4F8FC',mx:(cw*.55).toFixed(0)});
   g+=tx((x+cw-20).toFixed(1),yy,fs+4,W.ph==='pair'?'':W.ph==='show'||d.w!==-1?(win?'WINS':d.w===-2?'EVEN':String(d.n[sd]||0)+' right'):mm(ck),{a:'end',serif:1,w:600,c:on?(ck<8000?'#FFB21E':'#F4F8FC'):win?'#FFB21E':'#B6C7D6'})});
  g+=`</g>`});
 if(W.ph==='show'){const tk=du.filter(d=>d.s>=0);if(tk.length)g+=tx(800,800,26,tk.map(d=>esc(tm(d.w?d.b:d.a).n)+' took '+String.fromCharCode(65+Math.floor(d.s/cols))+(d.s%cols+1)).join(' · '),{a:'middle',c:'#5FD39A',w:600,mx:1400})}
 else if(W.ph==='duel'&&nd===1&&du[0].w===-1&&du[0].ci>=0){const d=du[0],q=(V.dk||[])[d.ci]||{};g+=tx(800,806,26,esc(cut(q.d,90)),{a:'middle',c:'#B6C7D6',mx:1400})}
 return g}
function soSVG(V){const S=V.S;if(!S)return'';let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.ls?` letter-spacing="${o.ls}"`:''}${o.cu?` data-cu="${o.cu}"`:''}${o.mx?` data-mx="${o.mx}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};const el=V.at?now()-V.at:0;const dk=V.dk||[];const pl=Math.ceil(Math.max(0,S.pl-el)/1000);
 const pg=S.pg||[],ec=pg.filter(p=>p.ok),si=pg.filter(p=>!p.ok);const G='#5FD39A',Q='#7f93a8';
 g+=`<g data-k="so-m">`+tx(70,170,24,'CLASS DECODED',{c:'#4FA3E3',w:700,ls:3})+tx(330,172,32,S.n?S.m+'%':'–',{w:700,cu:'som'})+`</g>`;
 const ph={ping:'PING YOUR TERMS',pred:'ECHO OR SILENT?',name:'NAME THE RULE',show:'RULE REVEALED'}[S.ph]||'STAND BY';
 g+=tx(1530,170,26,'DIVE '+(S.rd||1)+' · '+ph+(S.ph&&S.ph!=='show'?' · '+pl+' S':''),{a:'end',c:S.ph==='show'?G:'#FFB21E',w:700,ls:2});
 if(S.ph==='ping'||S.ph==='pred'||!S.ph){
  const col=(x,title,c,list,k)=>{let h=`<g data-k="${k}">`+tx(x,240,34,title,{c,w:700,ls:4})+tx(x+440,240,34,String(list.length),{a:'end',serif:1,w:600,c,cu:k});
   list.slice(0,9).forEach((p,i)=>{const y=262+i*56;h+=`<rect x="${x}" y="${y}" width="440" height="46" rx="23" fill="${c}" fill-opacity="${c===G?.16:.1}" stroke="${c}" stroke-opacity=".55"/>`+tx(x+22,y+32,28,esc(cut((dk[p.i]||{}).t,24)),{w:600,mx:400})});
   if(list.length>9)h+=tx(x,790,24,'+'+(list.length-9)+' more',{c:'#B6C7D6'});return h+`</g>`};
  g+=col(80,'ECHO',G,ec,'soe')+col(1080,'SILENT',Q,si,'sos');
  const cx=800,cy=430,R=200;g+=`<g data-k="so-r"><circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(9,22,40,.6)" stroke="rgba(95,211,154,.35)" stroke-width="3"/>`+[0.33,0.66].map(f=>`<circle cx="${cx}" cy="${cy}" r="${(R*f).toFixed(0)}" fill="none" stroke="rgba(95,211,154,.18)" stroke-width="2"/>`).join('')+`<line x1="${cx-R}" y1="${cy}" x2="${cx+R}" y2="${cy}" stroke="rgba(95,211,154,.14)"/><line x1="${cx}" y1="${cy-R}" x2="${cx}" y2="${cy+R}" stroke="rgba(95,211,154,.14)"/>`;
  const sw=((Date.now()/4000)%1)*Math.PI*2;g+=`<path d="M${cx} ${cy}L${(cx+Math.cos(sw)*R).toFixed(1)} ${(cy+Math.sin(sw)*R).toFixed(1)}A${R} ${R} 0 0 0 ${(cx+Math.cos(sw-.5)*R).toFixed(1)} ${(cy+Math.sin(sw-.5)*R).toFixed(1)}Z" fill="rgba(95,211,154,.12)"/>`;
  pg.forEach((p,i)=>{const a=(p.i*2.399)%(Math.PI*2),r=R*(.25+((p.i*37)%60)/100);g+=`<circle cx="${(cx+Math.cos(a)*r).toFixed(1)}" cy="${(cy+Math.sin(a)*r).toFixed(1)}" r="${p.ok?12:8}" fill="${p.ok?G:Q}"${i===pg.length-1?' class="cg-on"':''}/>`});
  g+=`</g>`;
  if(S.ph==='ping')g+=tx(cx,cy+R+56,30,'Tap Ping on your screen. '+pg.length+' ping'+(pg.length===1?'':'s')+' so far',{a:'middle',c:'#B6C7D6'})+tx(cx,cy+R+96,26,'What do the echoes have in common?',{a:'middle',c:'#F4F8FC',w:600});
  if(S.ph==='pred'){const d=dk[S.pi]||{};g+=`<g data-k="so-p${S.rd}"><rect x="${cx-250}" y="${cy-70}" width="500" height="140" rx="24" fill="rgba(9,22,40,.94)" stroke="#FFB21E" stroke-width="3"/>`+tx(cx,cy-26,24,'TEST TERM',{a:'middle',c:'#FFB21E',w:700,ls:3})+tx(cx,cy+40,56,esc(cut(d.t,22)),{a:'middle',serif:1,w:600,mx:460})+`</g>`+tx(cx,cy+R+60,30,'Echo or silent?'+(S.gt?' '+(S.pn||0)+' of '+S.gt+' answered':' Answer on your screen'),{a:'middle',c:'#B6C7D6',cu:'sopn'})}
  if(!S.ph)g+=tx(cx,cy+R+60,30,'The first dive is coming',{a:'middle',c:'#B6C7D6'});
  return g}
 const L=S.ph==='show'?S.last:null,rv=L?L.rv:-1,tot=L?Math.max(1,(L.vc||[]).reduce((a,b)=>a+b,0)):1;
 (S.op||[]).forEach((n,i)=>{const y=212+i*88,ok=i===rv,c=ok?G:'rgba(150,200,255,.35)';g+=`<g data-k="soo${S.rd}:${i}"><rect x="200" y="${y}" width="1200" height="74" rx="18" fill="${ok?'rgba(95,211,154,.16)':'rgba(9,22,40,.78)'}" stroke="${c}" stroke-width="${ok?4:2}"${ok?' class="cg-on"':''}/><circle cx="246" cy="${y+37}" r="22" fill="${ok?G:'#4FA3E3'}"/>`+tx(246,y+47,26,'ABCD'[i],{a:'middle',c:'#061018',w:700})+tx(290,y+48,32,esc(n),{w:ok?700:500,mx:L?800:1080});
  if(L){const v=(L.vc||[])[i]||0;g+=`<rect x="1170" y="${y+24}" width="200" height="26" rx="13" fill="rgba(255,255,255,.1)"/><rect x="1170" y="${y+24}" width="${Math.max(10,200*v/tot).toFixed(0)}" height="26" rx="13" fill="${ok?G:'#4FA3E3'}"/>`+tx(1160,y+48,26,String(v),{a:'end',c:'#B6C7D6',w:700})}g+=`</g>`});
 if(S.ph==='name')g+=tx(800,592,30,(S.gt?(S.vn||0)+' of '+S.gt+' voted. ':'')+'Talk it over: which rule fits every echo?',{a:'middle',c:'#B6C7D6',cu:'sovn'});
 if(L){const d=dk[L.pi]||{};g+=tx(800,592,30,esc(cut(d.t,24))+' was '+(L.tr?'an ECHO':'SILENT')+' · '+L.pp+'% predicted it · '+L.pct+'% named the rule',{a:'middle',c:G,w:600,mx:1400})}
 const chips=(y,title,c,list)=>{let h=tx(80,y+32,24,title,{c,w:700,ls:3});let x=230;list.forEach(p=>{const t=esc(cut((dk[p.i]||{}).t,18));const w=Math.min(300,28+String((dk[p.i]||{}).t||'').slice(0,18).length*14);if(x+w>1530)return;h+=`<rect x="${x}" y="${y}" width="${w}" height="44" rx="22" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-opacity=".5"/>`+tx(x+w/2,y+30,24,t,{a:'middle',w:600});x+=w+10});return h};
 g+=`<g data-k="so-ch">`+chips(640,'ECHO',G,ec)+chips(704,'SILENT',Q,si)+`</g>`;
 return g}
function dokSVG(V){const D=V.D||{dk:0,goal:1,hb:[],tl:0};let g='';const tx=(x,y,s,t,o)=>{o=o||{};return `<text x="${x}" y="${y}" font-size="${s}" font-family="${o.serif?'Source Serif 4':'IBM Plex Sans'}" fill="${o.c||'#F4F8FC'}"${o.a?` text-anchor="${o.a}"`:''}${o.w?` font-weight="${o.w}"`:''}${o.cu?` data-cu="${o.cu}"`:''}>${t}</text>`};
 const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};
 const f=Math.min(1,D.dk/Math.max(1,D.goal));
 g+=`<g data-k="dk-c">`+tx(110,230,26,'DOCKS MADE',{c:'#4FA3E3',w:700})+tx(110,370,150,String(D.dk),{serif:1,w:600,cu:'dk'})+tx(110,430,36,D.dk>=D.goal?'Harbor full. Keep docking for points.':'of '+D.goal+' to fill the harbor',{c:D.dk>=D.goal?'#5FD39A':'#B6C7D6'})+`</g>`;
 g+=`<rect x="110" y="470" width="640" height="26" rx="13" fill="rgba(255,255,255,.1)"/><rect x="110" y="470" width="${Math.max(26,640*f).toFixed(0)}" height="26" rx="13" fill="${f>=1?'#5FD39A':'#4FA3E3'}"/>`;
 const free=Object.values(V.pl||{}).filter(p=>p.dk&&!p.dk.ok).length,done=Object.values(V.pl||{}).filter(p=>p.dk&&p.dk.ok).length;
 g+=tx(110,570,34,done+' docked · '+free+' still searching',{w:600})+tx(110,620,30,'New cards at the next tide in '+Math.ceil((D.tl||0)/1000)+' s',{c:'#B6C7D6'});
 g+=tx(110,690,28,'Docked already? Help a classmate find their match.',{c:'#FFB21E',w:600});
 const hb=D.hb||[];g+=`<g data-k="hb"><rect x="860" y="190" width="640" height="${Math.max(170,120+hb.length*66)}" rx="22" fill="rgba(9,22,40,.78)" stroke="rgba(79,163,227,.45)"/>`+tx(896,240,24,'THE HARBOR',{c:'#4FA3E3',w:700})+tx(896,272,22,'Cards with no classmate. Match one? Enter its code.',{c:'#7f93a8'});
 if(!hb.length)g+=tx(896,330,26,'Every card is with a classmate right now.',{c:'#B6C7D6'});
 const hbH=Math.max(170,120+hb.length*66),rc=(D.rc||[]).slice(0,hb.length>3?2:3);if(rc.length){const y0=190+hbH+28;g+=tx(896,y0+24,24,'JUST DOCKED',{c:'#5FD39A',w:700});rc.forEach((r,i)=>{const d=(V.dk||[])[r.i]||{},y=y0+44+i*92;g+=`<rect x="896" y="${y}" width="604" height="80" rx="16" fill="rgba(95,211,154,.10)" stroke="rgba(95,211,154,.4)"/>`+tx(920,y+32,26,esc(cut(d.t,36)),{w:700})+tx(920,y+62,20,esc(cut(d.d,58)),{c:'#B6C7D6'})})}
 hb.slice(0,8).forEach((h,i)=>{const y=310+i*66;g+=`<rect x="896" y="${y}" width="104" height="48" rx="24" fill="#FFB21E"/>`+tx(948,y+35,28,esc(h.cd),{a:'middle',c:'#1b1000',w:700})+tx(1018,y+22,18,h.s==='t'?'TERM':'MEANING',{c:'#7f93a8',w:700})+tx(1018,y+44,h.s==='t'?26:20,esc(cut(h.x,h.s==='t'?32:44)),{w:h.s==='t'?700:400})});
 return g+`</g>`}
/* ---------- student seat ---------- */
const CSS=`.cg-quick{margin-top:12px;display:flex;flex-direction:column;gap:8px}.cg-quick .cg-qh{margin:0}.cg-quick .gl-rm-tile i svg{display:block}.cg-quick .gl-rm-tile.on{border-color:var(--gl-sky);box-shadow:0 0 0 1px var(--gl-sky) inset}.cg-quick .gl-chip.on{background:var(--gl-sky);color:#061018;border-color:transparent}.cg-qn{margin:0;font-size:13px;color:#B6C7D6}.cg-w{padding:0!important}.cg-w>.gl-rail{display:none}.cg-svg [font-family="IBM Plex Sans"]{font-family:var(--gl-sans,"IBM Plex Sans"),var(--font-anthropic-sans),system-ui,sans-serif}.cg-svg [font-family="Source Serif 4"]{font-family:var(--gl-serif,"Source Serif 4"),var(--font-anthropic-serif),Georgia,serif}.cg-stage{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 90% at 75% -10%,rgba(79,163,227,.28),rgba(6,16,24,0) 60%),linear-gradient(160deg,#0B1D33,#061018);--hg-serif:var(--gl-serif,Georgia,serif);--hg-sans:var(--gl-sans,system-ui,sans-serif);font-size:clamp(12px,1.6vmin,26px)}.cg-svgh{position:absolute;inset:0;z-index:1}.cg-svgh>svg{width:100%;height:100%;display:block}.cg-svg .hg-in,.cg-svg .hg-stamp,.cg-svg .cg-warn{transform-box:fill-box;transform-origin:center}.cg-svg .cg-warn{animation:hgPulse 1s ease-in-out infinite}.cg-svg .cg-pod,.cg-svg .cg-pod.hg-in{transform-box:fill-box;transform-origin:50% 100%;animation:cgPod .9s cubic-bezier(.2,1.2,.4,1) both}@keyframes cgPod{0%{opacity:0;transform:scaleY(.05)}60%{opacity:1}100%{opacity:1;transform:none}}.cg-svg .cg-on{animation:hgPulse 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.cg-svg{width:100%;height:100%;max-height:100%;display:block}
.cg-wait{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.4em;color:#F4F8FC;font:600 2.2em/1.3 var(--hg-serif)}.cg-wait img{width:4em;height:4em;animation:hgPulse 1.6s ease-in-out infinite}.cg-wait p{margin:0;text-align:center;max-width:80%}
.cg-bar{position:fixed;left:12px;bottom:12px;z-index:2147483000;max-width:min(560px,calc(100vw - 24px));padding:12px 14px;border-radius:14px;background:rgba(9,22,40,.92);color:#F4F8FC;border:1px solid rgba(79,163,227,.45);box-shadow:0 10px 30px rgba(0,0,0,.35);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font:14px/1.4 'IBM Plex Sans',system-ui,sans-serif}
.cg-bar[hidden]{display:none}.cg-h{margin:0 0 4px;font-weight:600}.cg-j{margin:0 0 8px;color:#B6C7D6;font-size:13px}.cg-j b{color:#FFB21E;letter-spacing:.08em;font-size:16px}
.cg-btns{display:flex;flex-wrap:wrap;gap:6px}.cg-btns .gl-chip{min-height:36px}
.cg-form select,.cg-form textarea,.cg-form input[type=number]{max-width:100%}
.cg-tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px;margin:4px 0 10px}
.cg-tl{display:flex;flex-direction:column;font-size:12px;gap:2px}.cg-tl input{width:100%}
.cg-row{display:flex;flex-wrap:wrap;gap:10px 16px;margin:6px 0}.cg-row label{display:flex;align-items:center;gap:6px;font-size:13px}
.cg-set{width:min(760px,100%)}.cg-set-sm{width:min(560px,100%)}.cg-set .pv-hd{display:flex;align-items:center;gap:12px}.cg-set .pv-hd h3{flex:1;margin:0;font-family:var(--gl-serif)}.cg-set-logo{width:28px;height:28px}.cg-set-bd .cg-set-g{display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:14px;align-items:start}.cg-set-cover{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid rgba(150,200,255,.2)}@media (max-width:520px){.cg-set-bd .cg-set-g{grid-template-columns:1fr}}.cg-quick .gl-rm-tile .cg-qimg{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;margin-bottom:6px}.cg-cover{position:absolute;inset:0;background:center/cover no-repeat;opacity:0;transition:opacity .8s ease;z-index:0;pointer-events:none}.cg-cover.on{opacity:1;z-index:3}
.cg-set-bd{display:flex;flex-direction:column;gap:16px;padding:16px 20px;overflow:auto}.cg-set-bd section{display:flex;flex-direction:column;gap:6px}.cg-set-2{display:grid!important;grid-template-columns:1fr 1fr;gap:12px 20px;align-items:start}@media (max-width:620px){.cg-set-2{grid-template-columns:1fr}}
.cg-set-l{margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.75}.cg-seg{display:flex;flex-wrap:wrap;gap:6px}.cg-seg .gl-chip.on{background:var(--gl-sky,#4FA3E3);border-color:var(--gl-sky,#4FA3E3);color:#061018}
.cg-set input,.cg-set select,.cg-set textarea{font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--color-border-line,rgba(150,200,255,.3));background:transparent;color:inherit;width:100%;box-sizing:border-box}.cg-set-in{display:flex;flex-direction:column;gap:6px;font-size:13px}
.cg-set details summary{cursor:pointer;font-size:14px;font-weight:600}.cg-set details[open] summary{margin-bottom:8px}.cg-tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.cg-set-ft{display:flex;align-items:center;gap:8px;padding:12px 20px;border-top:1px solid var(--color-border-line,rgba(150,200,255,.2))}.cg-set-cd{flex:1;margin:0;font-size:13px;opacity:.8}.cg-set-sm .cg-set-ft{justify-content:flex-end}.cg-go{background:var(--gl-beam,#FFB21E)!important;border-color:var(--gl-beam,#FFB21E)!important;color:#1b1000!important;font-weight:700}
.cg-hint,.cg-sub{margin:4px 0;font-size:12px;opacity:.8}`;

// ===== Activity Guide content (guide/data.json, the same file the Guide tab reads) =====
const DECK0=[{t:'Prototype',d:'An early model built to test an idea'},{t:'Iteration',d:'One cycle of improving a design after testing it'},{t:'Constraint',d:'A limit the design must work within, such as time or budget'},{t:'User feedback',d:'What the people you design for tell you after using it'},{t:'Criteria',d:'The standards used to judge whether a design succeeds'},{t:'Empathize',d:'Understand the needs and feelings of the people you design for'},{t:'Ideate',d:'Generate many possible solutions before choosing one'},{t:'Evaluation',d:'Judging a design against its criteria and suggesting fixes'}];
let GUIDE={terms:[],cps:[]};
const guideP=fetch('guide/data.json').then(r=>r.json()).then(d=>{
 const terms=d&&d.terms&&typeof d.terms==='object'?Object.entries(d.terms).filter(([k,v])=>typeof v==='string'):[];
 const cps=Array.isArray(d&&d.checkpoints)?d.checkpoints.map(c=>({id:String(c.id||''),n:String(c.name||c.id||''),due:c.due||null,ican:String(c.ican||''),st:(Array.isArray(c.steps)?c.steps:[]).map(s=>({s:String(s.short||s.title||''),l:String(s.line||'')}))})).filter(c=>c.id):[];
 GUIDE={terms,cps};formCps();}).catch(()=>{});
const deEmoji=x=>String(x||'').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,'').replace(/\s+/g,' ').trim();
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const curCp=()=>GUIDE.cps.find(c=>c.due&&c.due>=today())||GUIDE.cps[GUIDE.cps.length-1]||null;
const cpOf=c=>GUIDE.cps.find(x=>x.id===c.cp)||curCp();
function parseQuizlet(txt){return String(txt||'').split(/\r?\n/).map(l=>{l=l.trim();if(!l)return null;let p=l.split('\t');if(p.length<2)p=l.split(/\s+[-–]\s+/);if(p.length<2)p=l.split(/,(.+)/);if(p.length<2||!p[0].trim()||!p[1].trim())return null;return{t:p[0].trim(),d:p.slice(1).join(' ').trim()}}).filter(Boolean)}
function buildDeck(c){const cp=cpOf(c);const src=c.src||{l:1,e:1,g:1};let d=[];
 if(src.l)GUIDE.terms.forEach(([t,x])=>d.push({t,d:x}));
 if(src.e&&cp)cp.st.forEach(s=>d.push({t:s.s,d:s.l}));
 if(src.g&&cp){if(cp.ican)d.push({t:cp.n,d:cp.ican});const seen=new Set([cp.ican]);GUIDE.cps.slice().reverse().forEach(x=>{if(x!==cp&&x.ican&&!seen.has(x.ican)&&d.length<60){seen.add(x.ican);d.push({t:x.n,d:x.ican})}})}
 d=d.concat(parseQuizlet(c.qz));
 const out=[],seen=new Set();for(const x of d){const t=deEmoji(x.t).slice(0,40),dd=deEmoji(x.d).slice(0,170);if(!t||!dd||seen.has(t.toLowerCase()))continue;seen.add(t.toLowerCase());out.push({t,d:dd})}
 return out.length>=4?out.slice(0,80):DECK0.concat(out).slice(0,80)}
// Battle Arena decks on PFLX (app_data pflx_ba_decks): the shared term/definition library. Helm reads them; a game can use one in place of the Guide deck.
let BA=null,baP=null;
function baDecks(){if(BA)return Promise.resolve(BA);if(baP)return baP;baP=sbq("select d->>'id' id, d->>'name' n, coalesce(d->>'subject','') s, jsonb_array_length(d->'cards') c from public.app_data, jsonb_array_elements(data->'decks') d where key='pflx_ba_decks'").then(r=>{BA=(r||[]).filter(x=>x&&x.id).map(x=>({id:String(x.id),n:String(x.n||'Deck'),s:String(x.s||''),c:Number(x.c)||0}));return BA}).catch(()=>{baP=null;return []});return baP}
function deckOpts(sel){if(!sel)return;const v=sel.value;sel.innerHTML='<option value="">Guide: this checkpoint</option>'+(BA||[]).map(d=>`<option value="ba:${esc(d.id)}">Battle Arena: ${esc(d.n)} (${d.c})</option>`).join('');sel.value=v}
// a Quizlet paste becomes a Battle Arena deck too (the teacher 11 Dec: Battle Arena is the one deck library). Same paste = same deck id, so it is updated, never duplicated.
function saveQz(c){const cards=parseQuizlet(c.qz).map(x=>({t:deEmoji(x.t).slice(0,60),d:deEmoji(x.d).slice(0,300)})).filter(x=>x.t&&x.d);if(cards.length<4)return;
 let h=0;const src=cards.map(x=>x.t).join('|');for(let i=0;i<src.length;i++)h=(h*31+src.charCodeAt(i))>>>0;const id='helm_qz_'+h.toString(36);
 const cp=cpOf(c);const js=JSON.stringify(cards);if(js.indexOf('$d$')>=0)return;const nm=('Quizlet: '+cards[0].t+' +'+(cards.length-1)).replace(/\$/g,'');
 sbq(`select helm.ba_deck_put('${id}',$n$${nm}$n$,'Class decks','quizlet',$d$${js}$d$::jsonb,'admin-1')`).then(()=>{BA=null;baP=null}).catch(()=>{})}
async function deckFor(c){if(c.deck&&c.deck.startsWith('ba:')){const id=c.deck.slice(3).replace(/[^A-Za-z0-9_-]/g,'');try{const r=await sbq(`select c->>'term' t, c->>'definition' d from public.app_data, jsonb_array_elements(data->'decks') dk, jsonb_array_elements(dk->'cards') c where key='pflx_ba_decks' and dk->>'id'='${id}'`);
  const d=buildDeck(Object.assign({},c,{src:{l:0,e:0,g:0},qz:(r||[]).map(x=>String(x.t||'').replace(/\t/g,' ')+'\t'+String(x.d||'').replace(/[\t\n]/g,' ')).join('\n')+'\n'+(c.qz||'')}));if(d.length>=4)return d}catch(e){}}
 return buildDeck(c)}
function buildSeq(c){const out=[];try{const cp=cpOf(c);const add=x=>{if(!x||!x.st)return;const q=x.st.map(y=>deEmoji(y.s).slice(0,70)).filter(Boolean);if(q.length>=3)out.push(q)};add(cp);GUIDE.cps.slice().reverse().forEach(x=>{if(x!==cp&&out.length<6)add(x)})}catch(e){}return out.length?out:null}
function buildWords(d){const a=d.filter(x=>/^[A-Za-z ]+$/.test(x.t)&&x.t.replace(/ /g,'').length>=4&&x.t.replace(/ /g,'').length<=12);for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}const w=a.slice(0,4).map(x=>({w:x.t.replace(/ /g,'').toUpperCase(),m:x.d}));return w.length>=2?w:null}
function buildTrack(c){const cp=cpOf(c);const st=cp?cp.st.map(s=>deEmoji(s.s)).filter(Boolean).slice(0,4):[];return st.length===4?st:null}

// ===== the games server on PFLX, through the viewer's Supabase connector =====
const PFLX='hyxiagexyptzvetqjmnj';
const JOIN=location.host+location.pathname.replace(/[^/]*$/,'')+'student.html';
let SB=null;
const cgErr=(code)=>Object.assign(new Error(code),{code});
const toText=(r)=>{if(r==null)return'';if(typeof r==='string')return r;const p=r.payload!==undefined?r.payload:r;if(typeof p==='string')return p;if(p&&typeof p.result==='string')return p.result;if(p&&Array.isArray(p.content))return p.content.map(x=>x&&x.text||'').join('\n');if(r&&Array.isArray(r.content))return r.content.map(x=>x&&x.text||'').join('\n');return JSON.stringify(p)};
async function sbq(q){
 const mcp=await claude.use('mcp');if(!mcp)throw cgErr('nomcp');
 if(!SB){let names=[];try{const lt=await mcp.listTools();names=(lt.servers||[]).map(s=>s.server)}catch(e){}SB=names.find(n=>/supabase/i.test(n))||'Supabase'}
 const r=await mcp.callTool(SB,'execute_sql',{project_id:PFLX,query:q},{cache:false});
 let t=toText(r);if(t&&t[0]==='{'){try{const o=JSON.parse(t);if(typeof o.result==='string')t=o.result;else if(o.error)throw cgErr('sql')}catch(e){if(e.code)throw e}}
 const m=/<untrusted-data-[^>]*>\s*([\s\S]*?)\s*<\/untrusted-data/.exec(t);const body=m?m[1]:t;
 const a=body.indexOf('['),b=body.lastIndexOf(']');if(a<0||b<a)throw cgErr(/error/i.test(t)?'sql':'parse');
 return JSON.parse(body.slice(a,b+1))}
window.__helmSql=sbq; // 12 Dec: app.js sends the bridge outbox through the same Supabase connector
const CG={code:'',key:'',pub:null,got:0,busy:false,err:'',starting:false,lastSt:null,lastTick:-1,timer:0,cmdBusy:false};
const isCode=c=>/^\d{6}$/.test(String(c||''));
async function poll(code){
 if(!isCode(code)||CG.busy)return;CG.busy=true;
 try{const r=await sbq(`select helm.game_poll('${code}') as r`);const o=r&&r[0]&&r[0].r;
  if(o&&o.pub){if(code!==CG.code){CG.code=code;CG.lastSt=null;if(window.__sceneSync)window.__sceneSync()}CG.pub=o.pub;CG.got=Date.now();CG.active=!!o.active;CG.err=''}
  else if(!o)CG.err='This game was not found.';}
 catch(e){CG.err=e&&e.code==='nomcp'?'Class games need a Prototype Suite sign-in.':'Cannot reach the games server right now. Trying again.'}
 finally{CG.busy=false}
 paint()}
function wantCode(){if(SCR.follow&&LIVE&&LIVE.scene==='cgame')return LIVE.msg;if(!SCR.follow&&SCR.scene==='cgame')return SCR.msg;return ''}
setInterval(()=>{const c=wantCode();if(isCode(c)&&!document.hidden)poll(c)},1500);

// ===== class screen =====
// The SVG is rebuilt only when the game changes; the timer and ring tick on their own, so Game Night style
// animations (new players pop in, scores count up, podium rises) play through instead of restarting.
const FX=window.HGFX||null;
if(FX){FX.setBase('audio/');FX.setGate(()=>!!(SCR.follow&&typeof SND!=='undefined'&&SND.on));}
function liveView(){if(!CG.pub)return null;const o=CG.pub;const V=view(o);const el=o.pa?0:Date.now()-CG.got;V.left=Math.max(0,(o.left||0)-el);V.ju=JOIN;return V}
let g3=null,evPrev=null,evSndAt=0;let screenEl=null,svgHost=null,bgFx=null,lastSig='',seen=new Set(),cuPrev={},stLen=1,stKey='',hurried='',lastLogTop='',lastJoined=-1;
const moodOf=V=>V.sk==='end'?'party':V.sk==='vote'?'tense':V.sk==='play'?(V.left<15000?'tense':'hype'):'calm';
// game music. Most games use Helm's own set, made in the teacher's Suno for each moment (11 Dec): lobby, race rounds, the last 30 s of a round,
// breaks, podium, and a theme each for Mayday, Mutiny and Coordinates. Every third game (by code) plays the classic mix instead:
// the Game Night beds and the teacher's library tracks, taking turns.
window.__cgMus=()=>{const o=CG.pub;const n=Number(CG.code||0),cl=n%3===2,su=Math.floor(n/3)%2===1;
 if(cl){if(!o)return su?'slob':'glob';if(o.sk==='end')return su?'sparty':'gparty';
  if(o.sk==='play'||o.sk==='vote')return su?(o.g==='may'||o.g==='mut'||o.g==='dok'?'sfire':'sgrind'):'gtense';
  if(o.sk==='break')return su?'sshow':'gdeal';return su?'slob':'glob'}
 if(!o)return 'hlob';
 if(o.sk==='end')return 'hpod';
 if(o.sk==='play'||o.sk==='vote'){if(!o.pa&&o.left>0&&o.left<30000)return 'hfinal';return o.g==='may'?'hmay':o.g==='mut'?'hmut':o.g==='coo'||o.g==='fp'||o.g==='tn'||o.g==='so'?'hcoo':o.g==='dok'?'hmay':'hrace'}
 if(o.sk==='break')return 'hbrk';
 return 'hlob'};
function musNow(){try{if(SCR.follow&&typeof MUS!=='undefined'){MUS.ctx=window.__cgMus();MUS.endAt=0;MUS.hush=false;musSync()}}catch(e){}}
function stageTitle(V){const G=GAMES[V.g];const plays=G.stages.filter(s=>s.k==='play');const pi=plays.findIndex(s=>s.l===V.sl);
 if(V.sk==='lobby')return [G.n,'Up next'];if(V.sk==='rules')return ['How to play',G.n];if(V.sk==='play')return [V.sl,pi===plays.length-1&&plays.length>1?'Final round':G.n];
 if(V.sk==='vote')return [V.sl,'Vote now'];if(V.sk==='break')return [V.sl,G.n];if(V.sk==='end')return ['Results',G.n];return [V.sl||G.n,G.n]}
// ===== X-Live show FX (PflxFx, copied from PFLX) on the class screen, and the same moments relayed to X-Live screens =====
const XF=()=>window.PflxFx||null;let xlCfg=false;const xlSent=new Set();
function xlSend(kind,fx,label,secs){if(typeof CAN_EDIT!=='undefined'&&!CAN_EDIT)return;if(SCR.follow)return;const k=CG.code+'|'+kind+'|'+(fx||label)+'|'+(CG.pub?CG.pub.st:'');if(xlSent.has(k))return;xlSent.add(k);
 sbq(`select helm.xlive_fx('${kind}',${fx?`'${fx}'`:'null'},${label?'$xl$'+String(label).replace(/\$/g,'').slice(0,60)+'$xl$':'null'},${secs?Math.round(secs):'null'},'helm')`).catch(()=>{})}
function xlStage(V){const x=XF();if(x&&!xlCfg){xlCfg=true;try{x.configure({shakeSelector:'.cg-stage',alarmRepeats:2,pillTop:'auto'})}catch(e){}}
 if(x)try{x.cancelAll()}catch(e){}
 const G=GAMES[V.g];const plays=(V.stl||[]).filter((l,i)=>G&&G.stages[i]&&['play','vote'].includes(G.stages[i].k));
 if(V.sk==='lobby'){if(x)x.playShow('intro');xlSend('show','intro');return}
 if(V.sk==='play'){const first=G.stages.findIndex(s=>s.k==='play')===V.st;const last=G.stages.map(s=>s.k).lastIndexOf('play')===V.st;
  if(x){x.playShow(first?'go':last?'drumroll':'hit');if(V.left>12000&&!V.pa)x.startCountdown({id:'cg:'+CG.code+':'+V.st,endsAt:Date.now()+V.left,label:(V.sl||'ROUND').toUpperCase(),soft:true})}
  xlSend('show',first?'go':'hit');if(V.left>12000)xlSend('countdown',null,G.n+': '+(V.sl||'Round'),V.left/1000);return}
 if(V.sk==='vote'){if(x){x.playShow('drumroll');if(V.left>12000)x.startCountdown({id:'cg:'+CG.code+':'+V.st,endsAt:Date.now()+V.left,label:'VOTE',soft:true})}xlSend('show','drumroll');return}
 if(V.sk==='break'){if(x)x.playShow('glitch');return}
 if(V.sk==='end'){if(x)setTimeout(()=>x.playShow('win'),1200);xlSend('show','win')}}
function xlEvent(line){const x=XF();if(!x)return;if(/Port reached|escaped|plotted the whole course|filed flight plan/i.test(line)){x.slam(line.split(/[.!]/)[0].slice(0,28).toUpperCase(),{tint:'win'})}
 else if(/caught their mutineer/i.test(line)){x.slam('MUTINEER CAUGHT',{tint:'go'})}else if(/Storm hit/i.test(line)){x.playShow('alarm')}else if(/cracked|leaked/i.test(line)){x.playShow('glitch')}else if(/opened an item box/i.test(line)){x.playShow('boom')}else if(/Tide change/i.test(line)){x.playShow('intro')}else if(/Static!/i.test(line)){x.playShow('glitch')}else if(/bullseye/i.test(line)){x.playShow('hit')}else if(/went off course/i.test(line)){x.playShow('fail')}}
function onStage(V,first){const G=GAMES[V.g];stLen=Math.max(1000,V.left);hurried='';try{xlStage(V)}catch(e){}
 if(bgFx)bgFx.mood(moodOf(V));musNow();if(!FX||first)return;
 const [big,small]=stageTitle(V);
 if(V.sk==='end'){FX.play('drum',1.1);setTimeout(()=>{FX.transition(screenEl,big,small,{long:1,logo:LOGO,quiet:1});FX.play('win');FX.line('win');setTimeout(()=>FX.confetti(220,screenEl),700)},1150);return}
 FX.transition(screenEl,big,small,{logo:LOGO});
 const plays=G.stages.filter(s=>s.k==='play');const pi=plays.findIndex(s=>s.l===V.sl);
 if(V.sk==='play'){setTimeout(()=>{if(pi===0)FX.readySetGo();else if(pi===plays.length-1&&plays.length>1)FX.line('final');else FX.round(pi+1)},500)}
 else if(V.sk==='vote')FX.play('vote');else if(V.sk==='rules')FX.play('deal');}
function drawScreen(){if(!screenEl||!screenEl.isConnected)return;
 const V=liveView();
 if(!svgHost||!screenEl.contains(svgHost)){if(g3){g3.dispose();g3=null}screenEl.innerHTML='';bgFx=FX?FX.background(screenEl):null;svgHost=document.createElement('div');svgHost.className='cg-svgh';screenEl.append(svgHost);lastSig='';evPrev=null;g3=window.HG3D&&!/[?&]no3d/.test(location.search)?HG3D.mount(screenEl):null;}
 {let cv=screenEl.querySelector('.cg-cover');if(!cv){cv=document.createElement('div');cv.className='cg-cover';screenEl.insertBefore(cv,svgHost)}
  const g=V&&GAMES[V.g]?V.g:'';if(g&&CG.introCode!==CG.code){CG.introCode=CG.code;CG.introUntil=(V.sk==='lobby'||V.st<0)?Date.now()+4500:0}const on=!!g&&Date.now()<(CG.introUntil||0);const u=g?`url("img/games/cover-${g}.jpg")`:'';
  if(cv._u!==u){cv.style.backgroundImage=u;cv._u=u}cv.classList.toggle('on',on)}
 if(!V){const m=`<div class="cg-wait"><img src="${LOGO}" alt=""><p>${esc(CG.err||'Starting the class game…')}</p></div>`;if(svgHost._m!==m){svgHost.innerHTML=m;svgHost._m=m;lastSig=''}return}
 svgHost._m='';
 if(g3)g3.set(V);evScan(V);{const x=XF();if(x){const id='cg:'+CG.code+':'+V.st;if(V.pa||V.en){if(x.isRunning(id))x.cancel(id)}else if((V.sk==='play'||V.sk==='vote')&&V.left>11000&&!x.isRunning(id))x.startCountdown({id,endsAt:Date.now()+V.left,label:(V.sk==='vote'?'VOTE':(V.sl||'ROUND')).toUpperCase(),soft:true})}}
 const k=CG.code+':'+V.st;const first=stKey==='';if(k!==stKey){stKey=k;seen=new Set();onStage(V,first)}
 const o=CG.pub;const sig=JSON.stringify([o.st,o.pa,o.en,o.pl,o.teams,o.cc,o.log,o.M,o.res,o.jc,o.lt,o.wu,o.D,o.N,o.C,o.W,o.S,V.sk==='break'?recapPhase(V):0]);
 if(sig!==lastSig){lastSig=sig;
  svgHost.innerHTML=`<svg viewBox="0 0 1600 900" class="cg-svg" role="img" aria-label="${esc(GAMES[V.g].n)} class screen">${screenSVG(V)}</svg>`;
  fitText(svgHost);let pops=0;
  svgHost.querySelectorAll('[data-k]').forEach((e,i)=>{const kk=e.getAttribute('data-k');if(!seen.has(kk)){seen.add(kk);e.classList.add('hg-in');if(!e.classList.contains('cg-pod'))e.style.animationDelay=Math.min(0.9,(seen.size>1&&pops<20?pops*0.04:0))+'s';pops++}});
  svgHost.querySelectorAll('[data-cu]').forEach(e=>{const kk=e.getAttribute('data-cu');const v=parseFloat(e.textContent);if(isNaN(v))return;const p=cuPrev[kk];cuPrev[kk]=v;
   if(FX&&p!=null&&p!==v){FX.countUp(e,p,v,700);const host=e.closest('g')||e;FX.anim(host,'hg-stamp');}});
  const nJ=Object.keys(V.pl||{}).length;if(FX&&lastJoined>=0&&nJ>lastJoined)FX.play('join');lastJoined=nJ;
}
 // timer and ring every tick
 const tx=svgHost.querySelector('[data-t]');if(tx){const t=V.pa?'Paused':mmss(V.left);if(tx.textContent!==t)tx.textContent=t;const warn=V.sk==='play'&&V.left<10000&&!V.pa;tx.setAttribute('fill',warn?'#FFB21E':'#F4F8FC');tx.classList.toggle('cg-warn',warn)}
 const arc=svgHost.querySelector('[data-arc]');if(arc){const C2=parseFloat(arc.getAttribute('stroke-dasharray'));const f=Math.max(0,Math.min(1,V.left/stLen));arc.setAttribute('stroke-dashoffset',(C2*(1-f)).toFixed(1));arc.setAttribute('stroke',V.left<10000&&V.sk==='play'?'#FFB21E':'#4FA3E3')}
 if(FX&&SCR.follow&&!V.pa){const s=Math.ceil(V.left/1000);
  if(V.sk==='play'&&s<=10&&s>5&&hurried!==k){hurried=k;FX.line('hurry')}
  if(V.sk!=='lobby'&&s<=5&&s>0&&CG.lastTick!==k+':'+s){CG.lastTick=k+':'+s;FX.play('tick')}
  if(V.sk==='play'&&s===0&&CG.lastTick!==k+':0'){CG.lastTick=k+':0';FX.play('buzzer');FX.line('timeout')}}
 if(bgFx&&V.sk==='play')bgFx.mood(moodOf(V))}

// ===== teamwork moments: each new log line and team change becomes a sound and a 3D cue on the class screen =====
const EVR=[[/sent a cell to/i,'share','share'],[/brought .* back|revived/i,'revive','revive'],[/repaired/i,'lockon','repair'],[/^(Comms|Lookout) /,'radio','radio'],
 [/reached waypoint|plotted the whole course|filed flight plan/i,'lockon','waypoint'],[/docked with/i,'share','share'],[/signal through/i,'lockon','waypoint'],[/Static!/i,'reject','miss'],[/set a heading/i,'radio','radio'],[/on course/i,'lockon','waypoint'],[/Tide change/i,'deal','radio'],[/escaped/i,'solve','escape'],[/opened hatch/i,'accept','item'],[/caught their mutineer|lock held|changed their lock code/i,'combo','waypoint'],
 [/opened an item box|used /i,'accept','item'],[/Storm hit/i,'thunder','storm'],[/storm incoming/i,'radio','radio'],[/is hacking|cracked|leaked/i,'alarm','hack'],
 [/missed\. Locked|went off course|missed a dock|owes a rescue|shield took a miss|voted for the wrong/i,'reject','miss'],[/Port reached/i,'win','win'],[/took sector|won a beacon/i,'accept','item'],[/held off|ended even/i,'radio','radio'],[/: echo$/i,'lockon','waypoint'],[/: silent$/i,'tap','radio'],[/^Rule: /,'solve','escape'],[/^Dive \d+: ping/,'deal','radio']];
let rpLast='';function evScan(V){if(V.sk==='break'){const r=CG.code+':'+V.st+':'+recapPhase(V);if(r!==rpLast){if(rpLast&&FX)FX.play('recall');rpLast=r}}const P=evPrev;evPrev={log:(V.log||[]).slice(),pos:(V.teams||[]).map(t=>t.pos||0),st:V.st};if(!P||P.st!==V.st&&V.sk!=='play')return;
 const fresh=[];const L=V.log||[];const j=P.log.length?L.indexOf(P.log[0]):-1;for(let i=0;i<(j<0?Math.min(1,L.length):j);i++)fresh.push(L[i]);
 const tc=line=>{const t=(V.teams||[]).find(t=>line.indexOf(t.n)===0);return t?t.c:null};
 fresh.reverse().forEach((line,i)=>{const r=EVR.find(x=>x[0].test(line));if(!r)return;setTimeout(()=>{if(FX&&SCR.follow!==undefined)FX.play(r[1]);if(g3)g3.ev(r[2],tc(line));try{xlEvent(line)}catch(e){}},i*260)});
 if(V.sk==='play')(V.teams||[]).forEach((t,i)=>{if((t.pos||0)>(P.pos[i]||0)){if(g3)g3.ev('correct',t.c);if(FX&&Date.now()-evSndAt>350){evSndAt=Date.now();FX.play('tap')}}})}
// ===== recall huddle: break stages show two Guide terms; teams say the meaning out loud before it appears =====
function recapPhase(V){const el=(stLen||1)-(V.left||0);return el>11000?2:el>6000?1:0}
function recapSVG(V){const dk=V.dk||[];const bi=(V.stl||[]).slice(0,V.st+1).length;const a=dk[(bi*2)%dk.length],b=dk[(bi*2+1)%dk.length];const ph=recapPhase(V);
 const card=(x,c,show,i)=>{const X=x;let g=`<g data-k="rc${i}"><rect x="${X}" y="250" width="640" height="420" rx="28" fill="rgba(9,24,44,.82)" stroke="${c}" stroke-width="3"/>`;
  g+=T(X+40,320,26,'TERM '+(i+1),{c:c,w:700,ls:4});g+=T(X+40,410,72,esc(x0(a,b,i).t),{w:800,mx:560});
  g+=show?wrapT(X+40,480,34,esc(x0(a,b,i).d),560,'#F4F8FC'):T(X+40,500,32,'Say what it means with your team',{c:'#B6C7D6'})+T(X+40,550,28,show===false&&ph<i+1?'Meaning shows in '+Math.max(1,Math.ceil(((i?11000:6000)-((stLen||1)-(V.left||0)))/1000))+' s':'',{c:c});
  return g+'</g>'};
 let g=T(800,200,44,'Recall huddle',{a:'middle',serif:1,w:600})+T(800,236,26,'Turn to your team. Say each meaning before it appears.',{a:'middle',c:'#B6C7D6'});
 g+=card(120,'#4FA3E3',ph>=1,0)+card(840,'#FFB21E',ph>=2,1);return g}
function x0(a,b,i){return i?b:a}
function wrapT(x,y,fs,txt,w,c){const per=Math.max(12,Math.floor(w/(fs*0.52)));const words=String(txt).split(' ');const lines=[];let cur='';words.forEach(wd=>{if((cur+' '+wd).trim().length>per){lines.push(cur.trim());cur=wd}else cur+=' '+wd});if(cur.trim())lines.push(cur.trim());return lines.slice(0,5).map((l,i)=>T(x,y+i*fs*1.3,fs,l,{c})).join('')}
// keep long lines inside the 1600-wide screen whatever font the viewer has
function fitText(root){root.querySelectorAll('text').forEach(t=>{const an=t.getAttribute('text-anchor');const x=Number(t.getAttribute('x'))||0;const mx=Number(t.getAttribute('data-mx'))||0;const max=mx||(an==='middle'?Math.min(x,1600-x)*2-40:an==='end'?x-40:1560-x);if(max<=40)return;let w=0;try{w=t.getComputedTextLength()}catch(e){return}if(w>max){t.setAttribute('textLength',String(Math.round(max)));t.setAttribute('lengthAdjust','spacingAndGlyphs')}})}
setInterval(drawScreen,250);
const prevScene=window.__rxScene;
window.__rxScene=(w,E,sc)=>{if(sc!=='cgame')return prevScene?prevScene(w,E,sc):false;
 w.classList.add('cg-w');screenEl=document.createElement('div');screenEl.className='cg-stage';w.append(screenEl);svgHost=null;
 if(isCode(E.msg)&&E.msg!==CG.code){CG.pub=null;stKey='';poll(E.msg)}setTimeout(drawScreen,0);setTimeout(musNow,50);return true};
document.addEventListener('pointerdown',()=>{if(FX)FX.unlock()},{once:true});

// ===== the agenda step =====
const clampN=(v,a,b,d)=>{const n=Math.round(Number(v));return isFinite(n)?Math.max(a,Math.min(b,n)):d};
window.__cgClean=(c)=>{if(!c||typeof c!=='object')c={};const g=GAMES[c.g]?c.g:'pit';const t={};GAMES[g].stages.forEach(s=>{t[s.id]=clampN(c.t&&c.t[s.id],5,900,s.s)});
 const src=c.src&&typeof c.src==='object'?c.src:{l:1,e:1,g:1};
 return{g,t,cp:typeof c.cp==='string'?c.cp.slice(0,8):'',src:{l:src.l?1:0,e:src.e?1:0,g:src.g?1:0},qz:typeof c.qz==='string'?c.qz.slice(0,4000):'',nt:clampN(c.nt,2,8,4),size:clampN(c.size,0,30,0),mode:c.mode==='auto'?'auto':'live',delay:clampN(c.delay,0,3600,60),who:c.who==='test'?'test':'class',dif:['easy','hard'].includes(c.dif)?c.dif:'normal',tm:['custom','seat'].includes(c.tm)?c.tm:'random',groups:cleanGroups(c.groups),max:clampN(c.max,0,90,0),deck:typeof c.deck==='string'?c.deck.slice(0,60):'',ask:c.ask===0||c.ask===false?0:1}};
function cleanGroups(g){if(!Array.isArray(g))return null;const o=g.slice(0,8).map((x,i)=>{if(Array.isArray(x))x={m:x};if(!x||typeof x!=='object')return null;const m=(Array.isArray(x.m)?x.m:[]).map(v=>String(v||'').trim().slice(0,30)).filter(Boolean).slice(0,30);return m.length?{n:String(x.n||'').trim().slice(0,14),m}:null}).filter(Boolean);return o.length>=2?o:null}
// "Sky: Ana, Ben" one team per line  <->  [{n,m}]
function parseTeams(txt){return cleanGroups(String(txt||'').split(/\r?\n/).map(l=>{l=l.trim();if(!l)return null;let n='',m=l;const k=l.indexOf(':');if(k>0&&k<20){n=l.slice(0,k);m=l.slice(k+1)}return{n,m:m.split(/[,;\t]/)}}).filter(Boolean))}
const teamsText=g=>(g||[]).map(t=>(t.n?t.n+': ':'')+t.m.join(', ')).join('\n');
function seatGroups(cls){try{const f=window.__helmSeatGroups;if(typeof f!=='function')return null;const r=f(cls,'table');return cleanGroups((r||[]).map(x=>Array.isArray(x)?{m:x.map(y=>typeof y==='string'?y:(y&&(y.first||y.n||y.name))||'')}:{n:x&&x.n,m:(x&&(x.m||x.members)||[]).map(y=>typeof y==='string'?y:(y&&(y.first||y.n||y.name))||'')}))}catch(e){return null}}
const savedTeams=cls=>{try{return cleanGroups(JSON.parse(localStorage.getItem('cgTeams:'+cls)||'null'))}catch(e){return null}};
const saveTeams=(cls,g)=>{try{localStorage.setItem('cgTeams:'+cls,JSON.stringify(g||null))}catch(e){}};
const $=(id)=>document.getElementById(id);
function formCps(){const s=$('ag-cg-cp');if(!s)return;const v=s.value;s.innerHTML='<option value="">Current checkpoint</option>'+GUIDE.cps.map(c=>`<option value="${esc(c.id)}">${esc(c.id+': '+c.n)}</option>`).join('');s.value=v}
function formTimers(g,t){const box=$('ag-cg-t');if(!box)return;const G=GAMES[g]||GAMES.pit;box.innerHTML=G.stages.map(s=>`<label class="cg-tl">${esc(s.l)}<input type="number" min="5" max="900" step="5" data-cgt="${s.id}" value="${t&&t[s.id]!=null?t[s.id]:s.s}"></label>`).join('')}
function buildForm(){const anchor=document.querySelector('[data-agf="min"]');const kind=$('ag-kind');if(!anchor||!kind||$('ag-cg-g'))return;
 if(!kind.querySelector('option[value="classgame"]')){const o=document.createElement('option');o.value='classgame';o.textContent='Game match (Pit Crew, Mayday, Mutiny, Coordinates)';kind.append(o)}
 const d=document.createElement('div');d.className='gl-ag-f cg-form';d.dataset.agf='cg';d.hidden=true;
 d.innerHTML=`<label for="ag-cg-g">Game</label><select id="ag-cg-g">${Object.keys(GAMES).map(k=>`<option value="${k}">${esc(GAMES[k].n)}</option>`).join('')}</select>
 <p class="cg-hint" id="ag-cg-tag"></p>
 <p class="cg-sub">Timer for each screen, in seconds. Every screen moves on by itself.</p><div class="cg-tgrid" id="ag-cg-t"></div>
 <label for="ag-cg-cp">Questions from</label><select id="ag-cg-cp"></select>
 <label for="ag-cg-deck">Deck</label><select id="ag-cg-deck"><option value="">Guide: this checkpoint</option></select>
 <div class="cg-row"><label><input type="checkbox" id="ag-cg-l" checked> Learning: key terms</label><label><input type="checkbox" id="ag-cg-e" checked> Expectations: the steps</label><label><input type="checkbox" id="ag-cg-gl" checked> Goals: I can</label></div>
 <label for="ag-cg-qz">Quizlet set (optional: in Quizlet use Export, copy, paste here; term, tab, definition on each line)</label><textarea id="ag-cg-qz" rows="3"></textarea>
 <div class="cg-row"><label>Teams up to <select id="ag-cg-nt">${[2,3,4,5,6,7,8].map(n=>`<option${n===4?' selected':''}>${n}</option>`).join('')}</select></label>
 <label>Practice players <select id="ag-cg-size"><option value="0">none</option>${[6,10,16,20,24,30].map(n=>`<option value="${n}">fill to ${n}</option>`).join('')}</select></label></div>
 <div class="cg-row"><label>Start <select id="ag-cg-mode"><option value="live">when this step shows (lobby first)</option><option value="auto">automatically after a wait</option></select></label>
 <label>Wait (s) <input type="number" id="ag-cg-delay" min="0" max="3600" step="10" value="60"></label>
 <label>Max time (min) <input type="number" id="ag-cg-max" min="0" max="90" step="1" value="0" title="0 = no limit. The lobby keeps its time; the rest of the game shrinks to fit."></label></div>
 <div class="cg-row"><label>Who can join <select id="ag-cg-who"><option value="class">the class on screen</option><option value="test">anyone signed in (test)</option></select></label></div>`;
 anchor.after(d);
 $('ag-cg-g').addEventListener('change',()=>{const g=$('ag-cg-g').value;formTimers(g);$('ag-cg-tag').textContent=GAMES[g].tag});
 formTimers('pit');$('ag-cg-tag').textContent=GAMES.pit.tag;formCps();baDecks().then(()=>deckOpts($('ag-cg-deck')));
 if(!document.getElementById('cg-css')){const st=document.createElement('style');st.id='cg-css';st.textContent=CSS;document.head.append(st)}}
window.__cgRead=()=>{if(!$('ag-cg-g'))return null;const t={};document.querySelectorAll('[data-cgt]').forEach(i=>t[i.dataset.cgt]=Number(i.value));
 return window.__cgClean({g:$('ag-cg-g').value,t,cp:$('ag-cg-cp').value,src:{l:$('ag-cg-l').checked,e:$('ag-cg-e').checked,g:$('ag-cg-gl').checked},qz:$('ag-cg-qz').value,nt:$('ag-cg-nt').value,size:$('ag-cg-size').value,mode:$('ag-cg-mode').value,delay:$('ag-cg-delay').value,who:$('ag-cg-who').value,max:$('ag-cg-max')?$('ag-cg-max').value:0,deck:$('ag-cg-deck')?$('ag-cg-deck').value:''})};
window.__cgFill=(c)=>{buildForm();if(!$('ag-cg-g'))return;c=window.__cgClean(c);$('ag-cg-g').value=c.g;$('ag-cg-tag').textContent=GAMES[c.g].tag;formTimers(c.g,c.t);formCps();$('ag-cg-cp').value=c.cp;
 $('ag-cg-l').checked=!!c.src.l;$('ag-cg-e').checked=!!c.src.e;$('ag-cg-gl').checked=!!c.src.g;$('ag-cg-qz').value=c.qz;$('ag-cg-nt').value=String(c.nt);$('ag-cg-size').value=String(c.size);$('ag-cg-mode').value=c.mode;$('ag-cg-delay').value=String(c.delay);$('ag-cg-who').value=c.who;if($('ag-cg-max'))$('ag-cg-max').value=String(c.max||0);if($('ag-cg-deck')){baDecks().then(()=>{deckOpts($('ag-cg-deck'));$('ag-cg-deck').value=c.deck||''})}};
// a Class game step goes on screen: open a game for the class on the games server (once per step and class)
window.__cgGo=async(st,i,ok)=>{
 const c=window.__cgClean(st.cg),cls=c.who==='test'?'Test':SCR.cls,key=i+'|'+cls+'|'+JSON.stringify(c);
 if(CG.key===key&&isCode(CG.code)&&CG.active!==false){SCR.msg=CG.code;rmTouch();return}
 if(!ok&&c.ask&&c.mode==='live'&&!SCR.follow&&(typeof CAN_EDIT==='undefined'||CAN_EDIT)){openSettings(c,i,(c2)=>window.__cgGo({cg:c2},i,true));return}
 if(CG.starting)return;CG.starting=true;CG.key=key;CG.code='';CG.pub=null;CG.err='';SCR.msg='';paint();
 try{await guideP;c.t=fitTimes(c);saveQz(c);const dk=await deckFor(c),G=GAMES[c.g];
  const total=G.stages.reduce((a,s)=>a+c.t[s.id],0)+(c.mode==='auto'?c.delay:0);
  const groups=c.tm==='custom'?c.groups:c.tm==='seat'?seatGroups(cls):null;
  const cfg={g:c.g,title:G.n,mode:c.mode,delay:c.delay,size:c.size,nt:c.nt,t:c.t,total,dif:c.dif,groups:G.teams?groups:null,dk,wd:buildWords(dk),trk:buildTrack(c),sq:c.g==='fp'?buildSeq(c):null,url:'https://'+JOIN};
  const js=JSON.stringify(cfg);if(js.indexOf('$cg$')>=0)throw cgErr('bad');
  const r=await sbq(`select helm.game_new('${HELM_CK(cls)}', $cg$${js}$cg$::jsonb, 'helm') as r`);
  const code=r&&r[0]&&r[0].r&&r[0].r.code;if(!isCode(code))throw cgErr('nocode');
  CG.code=code;CG.active=true;if(SCR.step===i&&SCR.scene==='cgame'){SCR.msg=code;rmTouch();if(i<0&&typeof CAN_EDIT!=='undefined'&&CAN_EDIT&&typeof pjSend==='function')pjSend()}poll(code)}
 catch(e){CG.key='';CG.err=e&&e.code==='nomcp'?'Class games need a Prototype Suite sign-in.':(e&&e.code==='signin'?'Sign in with your Prototype Suite account, then press Restart.':'Could not start the game. Press Restart to try again.')}
 finally{CG.starting=false;paint()}};
// ===== host settings pop-up before every launch (quick launch and agenda step) =====
// Launches by itself after a countdown unless the host touches it, so hands-free agendas keep moving.
const lastCfg=g=>{try{return JSON.parse(localStorage.getItem('cgLast:'+g)||'null')}catch(e){return null}};
const LEN={short:.7,std:1,long:1.4};
// cap the whole game at the agenda step's max minutes: the lobby keeps its time, every other screen shrinks in proportion (min 5 s)
function fitTimes(c){const G=GAMES[c.g];if(!c.max)return c.t;const cap=c.max*60;const lob=G.stages.filter(s=>s.k==='lobby').reduce((a,s)=>a+c.t[s.id],0);
 const rest=G.stages.filter(s=>s.k!=='lobby');const sum=rest.reduce((a,s)=>a+c.t[s.id],0);if(lob+sum<=cap)return c.t;
 const room=Math.max(rest.length*5,cap-lob),f=room/sum,t=Object.assign({},c.t);rest.forEach(s=>t[s.id]=Math.max(5,Math.floor(c.t[s.id]*f)));return t}
window.__cgFit=fitTimes;
const DIFS={easy:'Fewer answer choices. Short lockouts after a miss.',normal:'The standard game.',hard:'Longer lockouts after a miss. Storms hit harder and sooner.'};
let setEl=null;
function closeSettings(){if(setEl){clearInterval(setEl._iv);setEl.remove();setEl=null}}
function openSettings(c0,i,go){closeSettings();c0=window.__cgClean(c0);
 const root=document.querySelector('.gl')||document.body;
 const ov=document.createElement('div');ov.className='pv-ov cg-set-ov';setEl=ov;
 let c=JSON.parse(JSON.stringify(c0)),cnt=25,len='std';const cls=()=>c.who==='test'?'Test':(SCR.cls||'');
 if(c.tm==='random'&&!c.groups){const sv=savedTeams(cls());if(sv)c.groups=sv}
 const chips=(k,opts,cur)=>`<div class="cg-seg" role="group">${opts.map(([v,l,dis])=>`<button type="button" class="gl-chip${v===cur?' on':''}" data-s="${k}" data-v="${v}" aria-pressed="${v===cur}"${dis?' disabled':''}>${esc(l)}</button>`).join('')}</div>`;
 const draw=()=>{const G=GAMES[c.g];const ft=fitTimes(c);const tot=G.stages.reduce((a,s)=>a+(ft[s.id]||0),0);const seat=!!window.__helmSeatGroups;
  ov.innerHTML=`<div class="pv-pn cg-set" role="dialog" aria-modal="true" aria-labelledby="cg-set-h">
  <div class="pv-hd"><img src="helm-mark-white.png" alt="" class="cg-set-logo"><h3 id="cg-set-h">Host settings</h3><button type="button" class="gl-chip pv-x" data-s="cancel">Cancel</button></div>
  <div class="pv-bd cg-set-bd">
   <section class="cg-set-g"><img class="cg-set-cover" src="img/games/thumb-${c.g}.jpg" alt="${esc(G.n)} cover"><div><p class="cg-set-l">Game</p>${chips('g',Object.keys(GAMES).map(k=>[k,GAMES[k].n]),c.g)}<p class="cg-hint">${esc(G.tag)}</p></div></section>
   <section class="cg-set-2"><div><p class="cg-set-l">Time</p>${chips('len',[['short','Short'],['std','Standard'],['long','Long']],len)}<p class="cg-hint">About ${Math.round(tot/60)} min in all.</p></div>
    <div><p class="cg-set-l">Difficulty</p>${chips('dif',[['easy','Easy'],['normal','Normal'],['hard','Hard']],c.dif)}<p class="cg-hint">${DIFS[c.dif]}</p></div></section>
   <section class="cg-set-2"><div><label class="cg-set-l" for="cg-s-lobby">Lobby timer (seconds)</label><input id="cg-s-lobby" type="number" min="5" max="900" step="5" value="${c.t.lobby}"><p class="cg-hint">Students join here. You can shuffle or load teams while it runs.</p></div>
    <div><label class="cg-set-l" for="cg-s-cp">Questions from</label><select id="cg-s-cp"><option value="">Current checkpoint</option>${GUIDE.cps.map(x=>`<option value="${esc(x.id)}"${x.id===c.cp?' selected':''}>${esc(x.id+': '+x.n)}</option>`).join('')}</select>
     <label class="cg-set-l" for="cg-s-deck">Deck</label><select id="cg-s-deck"><option value="">Guide: this checkpoint</option>${(BA||[]).map(d=>`<option value="ba:${esc(d.id)}"${'ba:'+d.id===c.deck?' selected':''}>Battle Arena: ${esc(d.n)} (${d.c})</option>`).join('')}</select><p class="cg-hint">Lobby flashcards and the game use this deck.</p></div></section>
   <section class="cg-set-2"><div><label class="cg-set-l" for="cg-s-max">Max time (minutes)</label><input id="cg-s-max" type="number" min="0" max="90" step="1" value="${c.max||0}"><p class="cg-hint">${c.max?`Game screens shrink to fit ${c.max} min after the lobby.`:'0 means no limit.'}</p></div><div></div></section>
   ${G.teams?`<section><p class="cg-set-l">Teams</p><div class="cg-set-2"><div>${chips('tm',[['random','Random'],['custom','Custom'],['seat','Table groups',!seat]],c.tm)}</div>
    <label class="cg-set-in"><span class="cg-set-l">Teams up to</span> <select id="cg-s-nt">${[2,3,4,5,6,7,8].map(n=>`<option${n===c.nt?' selected':''}>${n}</option>`).join('')}</select></label></div>
    ${c.tm==='custom'?`<textarea id="cg-s-teams" rows="4" placeholder="Sky: Ana, Ben, Cy&#10;Beam: Dee, Eli, Fay">${esc(teamsText(c.groups))}</textarea><p class="cg-hint">One team per line. Names match by first name. Anyone not listed goes to the smallest team. Saved for ${esc(cls()||'this class')}.</p>`:c.tm==='seat'?`<p class="cg-hint">Teams follow the table groups on the seating chart.</p>`:`<p class="cg-hint">Teams are dealt at random as students join. Shuffle any time in the lobby.</p>`}</section>`:''}
   <section class="cg-set-2"><div><p class="cg-set-l">Who joins</p>${chips('who',[['class','Class on screen'],['test','Test (anyone signed in)']],c.who)}</div>
    <label class="cg-set-in"><span class="cg-set-l">Practice players</span> <select id="cg-s-size"><option value="0">none</option>${[6,10,16,20,24,30].map(n=>`<option value="${n}"${n===c.size?' selected':''}>fill to ${n}</option>`).join('')}</select></label></section>
   <details><summary>Timer for each screen</summary><div class="cg-tgrid">${G.stages.map(s=>`<label class="cg-tl">${esc(s.l)}<input type="number" min="5" max="900" step="5" data-st="${s.id}" value="${c.t[s.id]}"></label>`).join('')}</div></details>
   <details><summary>Quizlet set (optional)</summary><textarea id="cg-s-qz" rows="3" placeholder="term, tab, definition on each line">${esc(c.qz)}</textarea></details>
  </div>
  <div class="cg-set-ft"><p class="cg-set-cd" aria-live="polite">${cnt>0?`Launches by itself in ${cnt} s`:''}</p><button type="button" class="gl-chip" data-s="cancel">Cancel</button><button type="button" class="gl-chip cg-go" data-s="go">Launch game</button></div></div>`};
 const read=()=>{const q=id=>ov.querySelector('#'+id);ov.querySelectorAll('[data-st]').forEach(x=>c.t[x.dataset.st]=Number(x.value));if(q('cg-s-lobby'))c.t.lobby=Number(q('cg-s-lobby').value);
  if(q('cg-s-cp'))c.cp=q('cg-s-cp').value;if(q('cg-s-deck'))c.deck=q('cg-s-deck').value;if(q('cg-s-max'))c.max=Number(q('cg-s-max').value)||0;if(q('cg-s-nt'))c.nt=Number(q('cg-s-nt').value);if(q('cg-s-size'))c.size=Number(q('cg-s-size').value);if(q('cg-s-qz'))c.qz=q('cg-s-qz').value;if(q('cg-s-teams'))c.groups=parseTeams(q('cg-s-teams').value);c=window.__cgClean(c)};
 const stop=()=>{if(cnt>0){cnt=0;const p=ov.querySelector('.cg-set-cd');if(p)p.textContent=''}};
 const launch=()=>{read();if(c.tm==='custom'&&!c.groups){c.tm='random'}if(c.tm==='custom')saveTeams(cls(),c.groups);if(i<0){try{localStorage.setItem('cgLast:'+c.g,JSON.stringify(Object.assign({},c,{groups:null})))}catch(e){}}closeSettings();go(c)};
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;stop();const k=b.dataset.s,v=b.dataset.v;read();
  if(k==='cancel'){closeSettings();CG.err='Launch cancelled. Press Restart to set it up again.';paint();return}
  if(k==='go'){launch();return}
  if(k==='g'){const keep={cp:c.cp,qz:c.qz,who:c.who,dif:c.dif,nt:c.nt,size:c.size,tm:c.tm,groups:c.groups,deck:c.deck,max:c.max};c=window.__cgClean(Object.assign(lastCfg(v)||{},{g:v},keep,{t:null}));len='std'}
  if(k==='len'){len=v;GAMES[c.g].stages.forEach(s=>{if(s.k!=='lobby')c.t[s.id]=Math.max(5,Math.round(s.s*LEN[v]/5)*5)})}
  if(k==='dif')c.dif=v;if(k==='who')c.who=v;
  if(k==='tm'){c.tm=v;if(v==='custom'&&!c.groups)c.groups=savedTeams(cls())}
  draw()});
 ov.addEventListener('input',stop);ov.addEventListener('keydown',e=>{stop();if(e.key==='Escape'){closeSettings();CG.err='Launch cancelled. Press Restart to set it up again.';paint()}});
 ov._iv=setInterval(()=>{if(cnt<=0)return;cnt--;const p=ov.querySelector('.cg-set-cd');if(p)p.textContent=cnt>0?`Launches by itself in ${cnt} s`:'';if(cnt===0)launch()},1000);
 if(!document.getElementById('cg-css')){const st=document.createElement('style');st.id='cg-css';st.textContent=CSS;document.head.append(st)}
 draw();root.append(ov);const f=ov.querySelector('.cg-go');if(f)f.focus();if(!BA)baDecks().then(()=>{if(setEl===ov){read();const a=document.activeElement&&document.activeElement.id;draw();if(a&&ov.querySelector('#'+a))ov.querySelector('#'+a).focus()}})}
// lobby: load custom teams into a running lobby
function teamPanel(){closeSettings();const cls=SCR.cls||'Test';const V=liveView();const root=document.querySelector('.gl')||document.body;
 const ov=document.createElement('div');ov.className='pv-ov cg-set-ov';setEl=ov;const seat=seatGroups(cls);
 ov.innerHTML=`<div class="pv-pn cg-set cg-set-sm" role="dialog" aria-modal="true" aria-labelledby="cg-tp-h"><div class="pv-hd"><h3 id="cg-tp-h">Load teams</h3><button type="button" class="gl-chip pv-x" data-t="x">Close</button></div>
 <div class="pv-bd cg-set-bd"><textarea id="cg-tp" rows="6" placeholder="Sky: Ana, Ben, Cy&#10;Beam: Dee, Eli, Fay">${esc(teamsText(savedTeams(cls)))}</textarea><p class="cg-hint">One team per line. Names match by first name; anyone not listed goes to the smallest team.${V&&V.pl?' Joined: '+esc(Object.values(V.pl).map(p=>p.n).join(', ')):''}</p></div>
 <div class="cg-set-ft">${seat?'<button type="button" class="gl-chip" data-t="seat">Use table groups</button>':''}<button type="button" class="gl-chip" data-t="rand">Random teams</button><button type="button" class="gl-chip cg-go" data-t="load">Load these teams</button></div></div>`;
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;const k=b.dataset.t;
  if(k==='x'){closeSettings();return}
  if(k==='rand'){closeSettings();cmd('teams',{groups:[]});return}
  if(k==='seat'){closeSettings();cmd('teams',{groups:seat});return}
  const g=parseTeams(ov.querySelector('#cg-tp').value);if(!g){ov.querySelector('.cg-hint').textContent='Add at least two teams, one per line.';return}saveTeams(cls,g);closeSettings();cmd('teams',{groups:g})});
 root.append(ov);ov.querySelector('#cg-tp').focus()}
// ===== the host's game controls (Remote and Host desk), never on the class screen =====
let bar=null;
function paint(){
 if(SCR.follow||SCR.scene!=='cgame'){if(bar)bar.hidden=true;return}
 if(!bar){bar=document.createElement('div');bar.className='cg-bar';bar.setAttribute('role','region');bar.setAttribute('aria-label','Class game controls');document.body.append(bar);
  bar.addEventListener('click',e=>{const b=e.target.closest('button[data-cg]');if(!b)return;cmd(b.dataset.cg)});
  if(!document.getElementById('cg-css')){const st=document.createElement('style');st.id='cg-css';st.textContent=CSS;document.head.append(st)}}
 bar.hidden=false;const V=liveView();const code=isCode(SCR.msg)?SCR.msg:'';
 const head=V?`${esc(GAMES[V.g].n)} · ${esc(V.st<0?'Starts soon':V.sl)} · ${mmss(V.left)}${V.pa?' · paused':''}${V.en?' · finished':''}`:(CG.starting?'Starting the class game…':esc(CG.err||'Class game'));
 const nPl=V?Object.keys(V.pl||{}).length:0;
 const btn=(k,l,dis)=>`<button type="button" class="gl-chip" data-cg="${k}"${dis?' disabled':''}>${l}</button>`;
 const html=`<p class="cg-h">${head}</p>${code?`<p class="cg-j">Code <b>${code}</b> · ${nPl} joined · students: ${JOIN}</p>`:''}
 <div class="cg-btns">${V&&!V.en?(V.pa?btn('resume','Resume'):btn('pause','Pause'))+btn('add','+30 s')+btn('skip',V.st<0||V.sk==='lobby'?'Start now':'Skip')+((V.teams&&V.teams.length)||V.lt?btn('shuffle','Shuffle teams'):'')+(V.lt?btn('teams','Load teams'):'')+btn('end','Results'):''}${V&&!V.en?btn('close','Stop game'):btn('restart','Restart')}</div>`;
 if(bar._h!==html){bar.innerHTML=html;bar._h=html}}
setInterval(paint,500);
async function cmd(op,extra){if(op==='teams'&&!extra){teamPanel();return}if(op==='restart'){CG.key='';const i=SCR.step;if(i>=0&&FLOW[i]&&FLOW[i].cg)window.__cgGo(FLOW[i],i);else if(CG.quick)quickGo(CG.quick.g,CG.quick.who,CG.quick.c);return}
 if(!isCode(SCR.msg)||CG.cmdBusy)return;CG.cmdBusy=true;
 try{const js=JSON.stringify(Object.assign({op},extra||{}));if(js.indexOf('$cg$')>=0)throw cgErr('bad');await sbq(`select helm.game_cmd('${SCR.msg}', $cg$${js}$cg$::jsonb) as r`);if(op==='close'){CG.active=false}setTimeout(()=>poll(SCR.msg),600)}
 catch(e){CG.err='That did not go through. Try again.'}finally{CG.cmdBusy=false;paint()}}
setTimeout(buildForm,0);document.addEventListener('DOMContentLoaded',buildForm);

// ===== quick launch on the Remote's Screen tab: one tap puts a game on the class screen, no agenda step needed =====
// Uses each game's default timers and the current checkpoint's Guide (terms, steps, I can).
const QICON={pit:'<path d="M4 17c0-5 4-9 8-9s8 4 8 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 17l4-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="17" r="1.6" fill="currentColor"/>',
 may:'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 4v4.6M12 15.4V20M4 12h4.6M15.4 12H20" stroke="currentColor" stroke-width="1.8"/>',
 mut:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
 fp:'<path d="M4 18l5-6 4 3 7-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4" cy="18" r="1.8" fill="currentColor"/><circle cx="20" cy="6" r="1.8" fill="currentColor"/>',
 dok:'<path d="M3 8h7v3a1.5 1.5 0 0 1 0 2v3H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M21 8h-7v3a1.5 1.5 0 0 0 0 2v3h7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
 tn:'<path d="M4 16a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 16l4-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16" r="1.6" fill="currentColor"/>',
 cs:'<path d="M8 9a5 5 0 0 0 0 6M16 9a5 5 0 0 1 0 6M5 6a9 9 0 0 0 0 12M19 6a9 9 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
 sw:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill="currentColor"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" fill="currentColor"/>',
 so:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".7"/><path d="M12 12l6-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="15.5" cy="14.5" r="1.6" fill="currentColor"/>',
 coo:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 8.5l-2 5-5 2 2-5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'};
let QWHO='class';try{const w=localStorage.getItem('cgQuickWho');if(w==='test'||w==='class')QWHO=w}catch(e){}
function quickGo(g,who,c2){if(typeof CAN_EDIT!=='undefined'&&!CAN_EDIT)return;if(!GAMES[g])return;if(who!=='test'&&!SCR.cls){const n=document.querySelector('#cg-quick .cg-qn');if(n)n.textContent='Pick a class first (Run tab), or choose Test.';return}
 if(!c2){const last=lastCfg(g);openSettings(Object.assign(last||{},{g,who,mode:'live'}),-1,(c)=>quickGo(c.g,c.who,c));return}
 CG.quick={g,who,c:c2};CG.key='';SCR.msg='';
 if(typeof rxShow==='function')rxShow('cgame');else{SCR.scene='cgame';SCR.step=-1;rmTouch()}
 window.__cgGo({cg:c2},-1,true);quickPaint()}
function quickPaint(){const box=document.getElementById('cg-quick');if(!box)return;
 const cur=SCR.scene==='cgame'&&CG.quick?CG.quick.g:'';
 box.querySelectorAll('[data-cgq]').forEach(b=>{const on=b.dataset.cgq===cur;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
 box.querySelectorAll('[data-cgw]').forEach(b=>{const on=b.dataset.cgw===QWHO;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
 const n=box.querySelector('.cg-qn');if(n){const cls=QWHO==='test'?'Test':(SCR.cls||'');n.textContent=CG.starting?'Starting…':(cur&&isCode(SCR.msg)?'Live now · code '+SCR.msg+'. Controls are at the bottom of the screen.':'Tap a game to put it on the class screen'+(cls?' for '+cls:'')+'.')}}
function buildQuick(){const pane=document.querySelector('[data-rm-pane="screen"]');if(!pane||document.getElementById('cg-quick'))return;
 const tiles=pane.querySelector('.gl-rm-tiles');
 const d=document.createElement('div');d.id='cg-quick';d.className='cg-quick';d.setAttribute('role','group');d.setAttribute('aria-label','Class games quick launch');
 d.innerHTML=`<p class="gl-rm-l cg-qh">Class games</p><div class="gl-rm-tiles">${Object.keys(GAMES).map(k=>`<button class="gl-rm-tile" type="button" data-cgq="${k}" aria-pressed="false" title="${esc(GAMES[k].tag)}"><img class="cg-qimg" src="img/games/thumb-${k}.jpg" alt="" loading="lazy"><span>${esc(GAMES[k].n)}</span></button>`).join('')}</div>
 <div class="gl-rm-row"><span class="gl-rm-l">Who joins</span><button class="gl-chip" type="button" data-cgw="class">Class on screen</button><button class="gl-chip" type="button" data-cgw="test">Test (anyone signed in)</button></div><p class="cg-qn"></p>`;
 if(tiles)tiles.after(d);else pane.prepend(d);
 d.addEventListener('click',e=>{const q=e.target.closest('[data-cgq]');if(q){quickGo(q.dataset.cgq,QWHO);return}
  const w=e.target.closest('[data-cgw]');if(w){QWHO=w.dataset.cgw;try{localStorage.setItem('cgQuickWho',QWHO)}catch(x){}quickPaint()}});
 if(!document.getElementById('cg-css')){const st=document.createElement('style');st.id='cg-css';st.textContent=CSS;document.head.append(st)}
 quickPaint()}
setTimeout(buildQuick,0);document.addEventListener('DOMContentLoaded',buildQuick);setInterval(()=>{const n=document.querySelector('#cg-quick .cg-qn');if(n&&/^Pick a class/.test(n.textContent)&&!SCR.cls)return;quickPaint()},1000);


// ===== beam sync: each beamed class screen gets a matching student screen (helm.docs scene/<cls>, read by the Student app) =====
(function(){
 const SS={sig:'',busy:false,again:false,cls:'',err:''};
 const T=(s,n)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n||120);
 const NAMES={overview:'Class overview',pace:'Pace',sessions:'Sessions',grades:'Class grade',shout:'Shout-outs',board:'Class leaderboard',countdown:'Due countdown',today:'Today',work:'Work time',timer:'Timer',message:'Message'};
 function sceneFor(){
  if(typeof SCR==='undefined'||!SCR.live||SCR.off)return{kind:'none'};
  const sc=SCR.scene,sl=SCR.slide||{},end=SCR.end>Date.now()?SCR.end:0;
  if(sc==='poll'&&typeof RX!=='undefined'&&RX.poll&&window.__pollId)return{kind:'poll',id:window.__pollId(),title:'Quick poll',sub:'Answer on your device.',endsAt:end,poll:{id:window.__pollId(),kind:'choice',prompt:T(RX.poll.q)||'Quick poll',options:RX.poll.o.map(o=>T(o.t,40)||'?').slice(0,8)}};
  if(sc==='pause')return{kind:'eyes',title:T(SCR.msg)||'Eyes up',sub:'Give your attention to the instructor.'};
  if(sc==='breathe')return{kind:'eyes',title:'Breathe with the class',sub:'Eyes on the screen.',endsAt:end};
  if(sc==='glrun'||sl.kind==='growthlog')return{kind:'growthlog',title:T(sl.title)||'Daily Growth Log',sub:'Open your Growth Log stage.'};
  if(sc==='cgame')return{kind:'game',title:T(sl.title)||'Game match',sub:'Join the class game.',code:CG.code||''};
  if(sc==='slide'){
   if(sl.kind==='game'&&(sl.site||sl.code))return{kind:'slide',title:T(sl.title)||'Game',sub:T([sl.site,sl.code?('code '+sl.code):''].filter(Boolean).join('  ')),endsAt:end};
   return{kind:'slide',title:T(sl.title)||'Watch the screen',sub:T(sl.text||(Array.isArray(sl.lines)?sl.lines[0]:''))||'Watch the screen.',endsAt:end}}
  if(sc==='message')return{kind:'slide',title:T(SCR.msg)||'Message',sub:'Watch the screen.'};
  return{kind:'slide',title:NAMES[sc]||'Watch the screen',sub:'Watch the screen.',endsAt:end}}
 // 12 Dec pacing: timer soft|strict and what happens at zero (wait|next) ride along with every timed screen (window.__helmPace, app.js)
 function paced(){const d=sceneFor();if(d.kind!=='none'&&d.endsAt){const P=window.__helmPace||{};d.timer=P.timer==='strict'?'strict':'soft';d.onEnd=P.onEnd==='next'?'next':'wait'}return d}
 async function push(){
  if(SS.busy){SS.again=true;return}
  const d=paced(),cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';
  if(!/^[A-Za-z0-9._-]{1,16}$/.test(cls))return;
  const sig=cls+'|'+JSON.stringify(d);
  if(sig===SS.sig)return;
  if(SS.cls&&SS.cls!==cls&&d.kind!=='none'){const old=SS.cls;SS.cls='';try{await sbq("select helm.scene_set('"+old+"','{\"kind\":\"none\"}'::jsonb) as r")}catch(e){}}
  SS.busy=true;
  try{const j=JSON.stringify(d).replace(/\$sc\$/g,'');await sbq(`select helm.scene_set('${cls}',$sc$${j}$sc$::jsonb) as r`);SS.sig=sig;SS.cls=cls;SS.err=''}
  catch(e){SS.err=e&&(e.code||e.message)||'err'}
  finally{SS.busy=false}
  if(SS.again){SS.again=false;push()}}
 window.__sceneSync=()=>{try{push()}catch(e){}};
 // 12 Dec push-out: the screen on now goes to some students only (a group or one student); the rest keep the class screen.
 // helm.scene_to writes scene/<cls>/@<sid>; the newer of that and the class screen shows on each student's screen.
 window.__scenePushTo=async(sids,to,d)=>{const cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';
  if(!/^[A-Za-z0-9._-]{1,16}$/.test(cls))throw cgErr('cls');
  const ids=(sids||[]).map(String).filter(x=>/^[A-Za-z0-9._-]{1,40}$/.test(x)).slice(0,60);if(!ids.length)throw cgErr('nobody');
  d=d||paced();if(d.kind==='none')d={kind:'eyes',title:'Eyes up',sub:'Give your attention to the instructor.'};
  const j=JSON.stringify(d).replace(/\$sc\$/g,''),arr="array["+ids.map(x=>"'"+x+"'").join(',')+"]::text[]";
  const r=await sbq(`select helm.scene_to('${cls}',${arr},$sc$${j}$sc$::jsonb,'helm','${to==='student'?'student':'group'}') as r`);return r&&r[0]&&r[0].r};
 window.__scenePushClear=async()=>{const cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';if(!/^[A-Za-z0-9._-]{1,16}$/.test(cls))return null;
  const r=await sbq(`select helm.scene_clear_to('${cls}') as r`);return r&&r[0]&&r[0].r};
 // who in this class can get a screen: students linked to a PFLX sign-in (ids only)
 window.__scenePflxIds=async()=>{const cls=typeof SCR!=='undefined'?HELM_CK(SCR.cls):'';if(!/^[A-Za-z0-9._-]{1,16}$/.test(cls))return [];
  const r=await sbq(`select dashboard_id id from public.pflx_school_links where school_class='${cls}'`);return (r||[]).map(x=>String(x.id))};
 window.__cgIntro=()=>{CG.introUntil=Date.now()+4500};
 window.__sceneSyncState=()=>Object.assign({},SS,{now:paced()});
})();
})();
