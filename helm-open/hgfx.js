/* Helm games effects: the Johnson Family Game Night sounds and motion, in Helm's colours.
   Synth sound effects (no files), haptics, confetti, count-ups, the sweep transition with a title card,
   a moving background, and the announcer (Kenney Voiceover Pack #1, CC0; clips are files under base+'ann/').
   One copy is used by Helm's class screen and by the student play page. */
window.HGFX=(function(){
"use strict";
const C={navy:'#0B1D33',deep:'#061018',red:'#C8102E',sky:'#4FA3E3',beam:'#FFB21E',ink:'#F4F8FC',dim:'#B6C7D6'};
const reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
let on=true,quiet=1,ctx=null,master=null,base='',voice='female',canSound=()=>true;
try{const v=localStorage.getItem('hgSfx');if(v!==null)on=JSON.parse(v)}catch(e){}
function ac(){if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ctx=new A();master=ctx.createGain();master.gain.value=0.55;master.connect(ctx.destination)}if(ctx.state==='suspended')ctx.resume().catch(()=>{});return ctx}
function tone(freq,dur,o){o=o||{};const c=ac();if(!c)return;const t=c.currentTime+(o.delay||0);const osc=c.createOscillator(),g=c.createGain();osc.type=o.type||'sine';osc.frequency.setValueAtTime(freq,t);if(o.slide)osc.frequency.exponentialRampToValueAtTime(o.slide,t+dur);
 if(o.vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=o.vib;lg.gain.value=freq*0.03;l.connect(lg);lg.connect(osc.frequency);l.start(t);l.stop(t+dur)}
 const v=(o.vol||0.3)*quiet;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+(o.attack||0.008));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+dur+0.05)}
let nb=null;
function noise(dur,o){o=o||{};const c=ac();if(!c)return;if(!nb){nb=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const t=c.currentTime+(o.delay||0);const s=c.createBufferSource();s.buffer=nb;const f=c.createBiquadFilter();f.type=o.ftype||'bandpass';f.frequency.setValueAtTime(o.filter||1500,t);f.Q.value=o.q||1;if(o.sweep)f.frequency.exponentialRampToValueAtTime(o.sweep,t+dur);
 const g=c.createGain();const v=(o.vol||0.2)*quiet;g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(v,t+(o.attack||0.01));g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t);s.stop(t+dur+0.05)}
const notes=(a,o)=>a.forEach(([f,d,at])=>tone(f,d,Object.assign({},o,{delay:(o&&o.delay||0)+at})));
const S={
 tap:()=>tone(720,0.05,{type:'triangle',vol:0.1}),
 pop:()=>tone(420,0.08,{slide:980,vol:0.18}),
 join:()=>notes([[523,0.1,0],[784,0.16,0.08],[1047,0.2,0.16]],{type:'triangle',vol:0.22}),
 flip:()=>{noise(0.16,{vol:0.22,filter:1800,sweep:6500,q:0.7});tone(300,0.08,{slide:600,vol:0.06})},
 deal:()=>{for(let i=0;i<6;i++)noise(0.06,{vol:0.16,filter:3200,q:1.5,delay:i*0.075})},
 whoosh:()=>noise(0.45,{vol:0.2,filter:350,sweep:3200,q:0.8}),
 tick:()=>tone(1250,0.035,{type:'square',vol:0.07}),
 buzzer:()=>{tone(130,0.7,{type:'sawtooth',vol:0.2});tone(138,0.7,{type:'sawtooth',vol:0.16})},
 vote:()=>tone(880,0.09,{vol:0.16,slide:1400}),
 drum:(len)=>{len=len||0.9;let t=0,gap=0.09;while(t<len){noise(0.05,{vol:0.13+0.12*(t/len),filter:1800,q:0.9,delay:t});t+=gap;gap=Math.max(0.03,gap*0.9)}noise(0.25,{vol:0.3,filter:900,q:0.6,delay:len})},
 win:()=>{notes([[523,0.14,0],[659,0.14,0.12],[784,0.14,0.24],[1047,0.5,0.36]],{type:'square',vol:0.12});notes([[262,0.5,0.36],[392,0.5,0.36]],{type:'triangle',vol:0.14})},
 lose:()=>notes([[392,0.32,0],[370,0.32,0.32],[349,0.32,0.64],[330,0.9,0.96]],{type:'sawtooth',vol:0.12,vib:6}),
 accept:()=>notes([[784,0.12,0],[1175,0.24,0.09]],{type:'triangle',vol:0.24}),
 reject:()=>tone(190,0.3,{type:'square',vol:0.14,slide:110}),
 share:()=>{noise(0.35,{vol:0.12,filter:600,sweep:4200,q:0.9});notes([[880,0.12,0.18],[1319,0.22,0.27]],{type:'triangle',vol:0.16})},
 revive:()=>notes([[392,0.12,0],[523,0.12,0.08],[659,0.12,0.16],[784,0.12,0.24],[1047,0.4,0.32]],{type:'triangle',vol:0.2}),
 lockon:()=>{tone(1568,0.16,{type:'sine',vol:0.2});tone(1568,0.5,{type:'sine',vol:0.1,delay:0.22})},
 radio:()=>{noise(0.08,{vol:0.1,filter:2400,q:2});tone(1800,0.05,{type:'square',vol:0.05,delay:0.09});tone(1400,0.05,{type:'square',vol:0.05,delay:0.16})},
 thunder:()=>{noise(1.4,{vol:0.38,filter:180,sweep:60,q:0.5});noise(0.25,{vol:0.2,filter:2600,q:0.6})},
 alarm:()=>{for(let i=0;i<3;i++){tone(880,0.14,{type:'square',vol:0.08,delay:i*0.3});tone(660,0.14,{type:'square',vol:0.08,delay:i*0.3+0.15})}},
 recall:()=>notes([[1319,0.6,0],[1976,0.9,0.12]],{type:'sine',vol:0.14}),
 combo:()=>notes([[523,0.3,0],[659,0.3,0.02],[784,0.3,0.04],[1047,0.5,0.06]],{type:'triangle',vol:0.12}),
 solve:()=>notes([[1047,0.1,0],[1319,0.1,0.07],[1568,0.1,0.14],[2093,0.3,0.21]],{vol:0.18}),
 swoosh:()=>noise(0.25,{vol:0.12,filter:2400,sweep:600,q:0.6})};
function play(n,a){if(!on||!S[n]||!canSound())return;try{S[n](a)}catch(e){}}
function vibrate(p){try{if(on&&navigator.vibrate)navigator.vibrate(p)}catch(e){}}

/* announcer */
const cache={};let q=[],busy=false;const lastAt={};
const LINES={win:['mission_completed','objective_achieved','you_win','congratulations'],lose:['mission_failed','game_over'],tie:['its_a_tie'],hurry:['hurry_up'],timeout:['time_over'],correct:['correct'],wrong:['wrong'],first:['new_highscore'],power:['power_up'],level:['level_up'],final:['final_round']};
function clip(n){const k=voice+'/'+n;if(!cache[k]){const a=new Audio(base+'ann/'+voice+'/'+n+'.mp3');a.preload='auto';cache[k]=a}return cache[k]}
function nextClip(){if(busy||!q.length)return;const n=q.shift();const a=clip(n).cloneNode();busy=true;const done=()=>{busy=false;setTimeout(nextClip,40)};a.onended=done;a.onerror=done;a.play().catch(done)}
function say(){if(!on||voice==='off'||!canSound())return;for(const n of arguments)q.push(n);nextClip()}
function line(k,o){o=o||{};const t=Date.now();if(o.throttle&&t-(lastAt[k]||0)<o.throttle)return;lastAt[k]=t;const l=LINES[k];if(l)say(l[Math.floor(Math.random()*l.length)])}
function round(n){if(n>=1&&n<=10)say('round',String(n));else say('round')}
function readySetGo(){say('ready','set','go')}

/* confetti in Helm colours */
let cv=null,parts=[],raf=0;
function confetti(amount,host){if(reduce)return;const box=host||document.body;
 if(!cv||cv.parentNode!==box){if(cv)cv.remove();cv=document.createElement('canvas');cv.className='hg-confetti';cv.style.cssText='position:'+(host?'absolute':'fixed')+';inset:0;width:100%;height:100%;pointer-events:none;z-index:50';box.appendChild(cv)}
 const W=box===document.body?innerWidth:box.clientWidth,H=box===document.body?innerHeight:box.clientHeight;const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;
 const cols=[C.sky,C.red,C.beam,C.ink,'#7cc4ff'];const n=amount||160;const k=Math.max(1,W/900);
 for(let i=0;i<n;i++)parts.push({x:W*(0.15+Math.random()*0.7),y:H*0.35,vx:(Math.random()-0.5)*14*k,vy:(-Math.random()*16-6)*k,s:(5+Math.random()*7)*k,r:Math.random()*6,vr:(Math.random()-0.5)*0.4,c:cols[i%cols.length],life:0,gk:k});
 cancelAnimationFrame(raf);const g=cv.getContext('2d');
 (function step(){g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);parts.forEach(p=>{p.life++;p.vy+=0.45*p.gk;p.vx*=0.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.globalAlpha=Math.max(0,1-p.life/160);g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()});
  parts=parts.filter(p=>p.y<H+40&&p.life<170);if(parts.length)raf=requestAnimationFrame(step);else g.clearRect(0,0,W,H)})()}
function countUp(el,from,to,ms){if(reduce||from===to){el.textContent=String(to);return}const t0=performance.now();ms=ms||900;(function f(t){const k=Math.min(1,(t-t0)/ms);const e=1-Math.pow(1-k,3);el.textContent=String(Math.round(from+(to-from)*e));if(k<1)requestAnimationFrame(f)})(t0)}

/* the sweep transition: three bars in Helm red, sky and beam, then a title card */
const CSS=`.hg-trans{position:absolute;inset:0;z-index:40;display:grid;place-items:center;pointer-events:none;visibility:hidden;overflow:hidden}
.hg-trans.go{visibility:visible}.hg-trans::before{content:"";position:absolute;inset:0;background:rgba(6,16,24,.72);opacity:0}
.hg-trans .hb{position:absolute;inset:0}.hg-trans .hb i{position:absolute;top:-25%;height:150%;width:34%;transform:translateX(-140vw) skewX(-14deg)}
.hg-trans .hb i:nth-child(1){left:0;background:${C.red}}.hg-trans .hb i:nth-child(2){left:33%;background:${C.sky}}.hg-trans .hb i:nth-child(3){left:66%;background:${C.beam}}
.hg-tc{position:relative;display:flex;flex-direction:column;align-items:center;gap:.25em;text-align:center;padding:.9em 1.6em 1em;border-radius:24px;background:rgba(11,29,51,.94);border:1px solid rgba(79,163,227,.55);box-shadow:0 0 0 1px rgba(255,255,255,.04) inset,0 24px 70px rgba(0,0,0,.55),0 0 60px rgba(79,163,227,.25);opacity:0;max-width:88%}
.hg-tc img{width:2.4em;height:2.4em;opacity:.95}.hg-tc small{font:700 .8em/1.2 var(--hg-sans);letter-spacing:.22em;text-transform:uppercase;color:${C.sky}}
.hg-tc b{font:600 3.2em/1 var(--hg-serif);color:${C.ink};overflow-wrap:anywhere}
.hg-trans.bare .hg-tc,.hg-trans.bare::before{display:none}
.hg-trans.v-iris .hb i{display:none}.hg-trans.v-iris .hb::before{content:"";position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;background:${C.sky};box-shadow:0 0 0 30px ${C.red},0 0 0 60px ${C.beam};opacity:0}
.hg-trans.v-stripes .hb i{top:auto;left:-20%!important;width:140%;height:34%;transform:translateX(140vw) skewY(-6deg)}.hg-trans.v-stripes .hb i:nth-child(1){top:0}.hg-trans.v-stripes .hb i:nth-child(2){top:33%}.hg-trans.v-stripes .hb i:nth-child(3){top:66%}
.hg-trans.v-curtain .hb i{top:0;height:100%;width:51%;transform:translateX(-100%)}.hg-trans.v-curtain .hb i:nth-child(2){display:none}.hg-trans.v-curtain .hb i:nth-child(3){left:auto;right:0;transform:translateX(100%)}
@media (prefers-reduced-motion:no-preference){
.hg-trans.go .hb i{animation:hgBar .75s cubic-bezier(.7,0,.3,1) both}.hg-trans.go .hb i:nth-child(2){animation-delay:.05s}.hg-trans.go .hb i:nth-child(3){animation-delay:.1s}
.hg-trans.go::before{animation:hgDim 1.5s ease both}.hg-trans.go .hg-tc{animation:hgCard 1.5s cubic-bezier(.2,1.3,.4,1) both}.hg-trans.go.long::before{animation-duration:1.9s}.hg-trans.go.long .hg-tc{animation-duration:1.9s}
.hg-trans.go.v-iris .hb::before{animation:hgIris .8s cubic-bezier(.7,0,.3,1) both}
.hg-trans.go.v-stripes .hb i{animation:hgStripe .75s cubic-bezier(.7,0,.3,1) both}.hg-trans.go.v-stripes .hb i:nth-child(2){animation-delay:.06s}.hg-trans.go.v-stripes .hb i:nth-child(3){animation-delay:.12s}
.hg-trans.go.v-curtain .hb i:nth-child(1){animation:hgCurL .85s cubic-bezier(.7,0,.3,1) both}.hg-trans.go.v-curtain .hb i:nth-child(3){animation:hgCurR .85s cubic-bezier(.7,0,.3,1) both}
.hg-in{animation:hgIn .6s cubic-bezier(.2,1.3,.4,1) both}.hg-stamp{animation:hgStamp .45s cubic-bezier(.3,1.5,.5,1) both}.hg-shake{animation:hgShake .45s ease both}.hg-rise{animation:hgRise .5s ease both}.hg-pulse{animation:hgPulse 1s ease-in-out infinite}.hg-glow{animation:hgGlow 2.4s ease-in-out infinite}}
@media (prefers-reduced-motion:reduce){.hg-trans .hb{display:none}.hg-trans.go .hg-tc{animation:hgFade 1.4s ease both}}
@keyframes hgBar{0%{transform:translateX(-140vw) skewX(-14deg)}100%{transform:translateX(140vw) skewX(-14deg)}}
@keyframes hgStripe{0%{transform:translateX(140vw) skewY(-6deg)}100%{transform:translateX(-140vw) skewY(-6deg)}}
@keyframes hgCurL{0%{transform:translateX(-100%)}40%,55%{transform:none}100%{transform:translateX(-100%)}}@keyframes hgCurR{0%{transform:translateX(100%)}40%,55%{transform:none}100%{transform:translateX(100%)}}
@keyframes hgIris{0%{transform:scale(0);opacity:1}55%{transform:scale(90);opacity:1}100%{transform:scale(140);opacity:0}}
@keyframes hgDim{0%,100%{opacity:0}18%,75%{opacity:1}}@keyframes hgFade{0%,100%{opacity:0}20%,80%{opacity:1}}
@keyframes hgCard{0%{opacity:0;transform:scale(.4) rotate(-6deg)}22%{opacity:1;transform:scale(1.06) rotate(1deg)}32%{transform:none}78%{opacity:1;transform:none}100%{opacity:0;transform:scale(1.15) translateY(-20px)}}
@keyframes hgIn{0%{opacity:0;transform:scale(.6) translateY(14px)}70%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:none}}
@keyframes hgStamp{0%{opacity:0;transform:scale(1.8)}60%{opacity:1;transform:scale(.94)}100%{transform:scale(1)}}
@keyframes hgShake{0%,100%{transform:none}20%{transform:translateX(-10px)}40%{transform:translateX(9px)}60%{transform:translateX(-6px)}80%{transform:translateX(4px)}}
@keyframes hgRise{0%{opacity:0;transform:translateY(16px)}100%{opacity:1;transform:none}}
@keyframes hgPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes hgGlow{0%,100%{filter:drop-shadow(0 0 0 rgba(255,178,30,0))}50%{filter:drop-shadow(0 0 18px rgba(255,178,30,.6))}}`;
function css(){if(document.getElementById('hg-css'))return;const s=document.createElement('style');s.id='hg-css';s.textContent=CSS;document.head.appendChild(s)}
function transition(host,big,small,o){o=o||{};css();if(!host)return 0;let box=host.querySelector(':scope>.hg-trans');
 if(!box){box=document.createElement('div');box.className='hg-trans';box.innerHTML='<div class="hb"><i></i><i></i><i></i></div><div class="hg-tc">'+(o.logo?'<img alt="" src="'+o.logo+'">':'')+'<small></small><b></b></div>';host.appendChild(box)}
 box.querySelector('.hg-tc b').textContent=big||'';box.querySelector('.hg-tc small').textContent=small||'';
 box.classList.toggle('bare',!big);box.classList.remove('go','long','v-bars','v-iris','v-stripes','v-curtain');void box.offsetWidth;
 const vs=['v-bars','v-iris','v-stripes','v-curtain'];box.classList.add('go',o.variant||vs[Math.floor(Math.random()*vs.length)]);if(o.long)box.classList.add('long');
 const len=big?(o.long?1900:1500):750;clearTimeout(box._t);box._t=setTimeout(()=>box.classList.remove('go'),len+60);if(big&&!o.quiet)play('swoosh');return len}
function anim(el,cls){if(!el||reduce)return;el.classList.remove(cls);void el.getBoundingClientRect();el.classList.add(cls);clearTimeout(el['_a'+cls]);el['_a'+cls]=setTimeout(()=>el.classList.remove(cls),1200)}

/* moving background: soft Helm-coloured glows drift, with compass points and stars rising slowly. Mood follows the game. */
function background(host){if(!host)return null;const cv=document.createElement('canvas');cv.className='hg-bg';cv.setAttribute('aria-hidden','true');cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';host.prepend(cv);
 const g=cv.getContext('2d');const phone=!!(window.matchMedia&&matchMedia('(hover: none)').matches);let W=0,H=0,dpr=1;
 const MOODS={calm:{b:[C.sky,'#1d6fb8',C.navy],a:.3,s:1,gl:.6},hype:{b:[C.sky,'#1d6fb8',C.beam],a:.3,s:1.8,gl:1},tense:{b:[C.red,'#1d6fb8',C.navy],a:.24,s:.6,gl:.35,tint:'rgba(20,0,10,.16)'},party:{b:[C.beam,C.sky,'#1d6fb8',C.red],a:.34,s:2.2,gl:1.4,sp:1}};
 let mood=MOODS.calm;const cur={a:.3,s:1,gl:.6,t:0};
 const blobs=[];for(let i=0;i<(phone?4:6);i++)blobs.push({x:Math.random(),y:Math.random(),r:.25+Math.random()*.25,a:Math.random()*6.28,s:.00012+Math.random()*.00018});
 const GL=['✦','+','◇','○','✧'];const nq=(any)=>({x:Math.random(),y:any?Math.random():1.08,z:.4+Math.random()*.9,t:GL[Math.floor(Math.random()*GL.length)],rot:Math.random()*6,vr:(Math.random()-.5)*.01,sw:Math.random()*6});
 const gls=[];for(let i=0;i<(phone?12:26);i++)gls.push(nq(true));const sparks=[];
 const hexA=(h,a)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`};
 function size(){dpr=Math.min(phone?1.5:2,window.devicePixelRatio||1);W=host.clientWidth||innerWidth;H=host.clientHeight||innerHeight;cv.width=W*dpr;cv.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)}
 let last=performance.now(),raf=0,run=false;
 function frame(t){if(!cv.isConnected){run=false;return}const dt=Math.min(50,t-last);last=t;if(cv.width!==Math.round((host.clientWidth||W)*dpr))size();
  cur.a+=(mood.a-cur.a)*.03;cur.s+=(mood.s-cur.s)*.03;cur.gl+=(mood.gl-cur.gl)*.03;cur.t+=((mood.tint?1:0)-cur.t)*.03;g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter';
  blobs.forEach((b,i)=>{b.a+=b.s*dt*cur.s;const x=(b.x+Math.cos(b.a)*.18)*W,y=(b.y+Math.sin(b.a*1.3)*.16)*H,r=b.r*Math.max(W,H);const col=mood.b[i%mood.b.length];const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,hexA(col,cur.a*.55));gr.addColorStop(1,hexA(col,0));g.fillStyle=gr;g.fillRect(0,0,W,H)});
  g.globalCompositeOperation='source-over';if(cur.t>.02&&mood.tint){g.globalAlpha=cur.t;g.fillStyle=mood.tint;g.fillRect(0,0,W,H);g.globalAlpha=1}
  g.textAlign='center';g.textBaseline='middle';const k=Math.max(1,W/1000);
  gls.forEach((q,i)=>{q.y-=.00004*dt*q.z*cur.s;q.rot+=q.vr*dt*.1;if(q.y<-.08)gls[i]=nq(false);const x=(q.x+Math.sin(q.y*q.sw)*.015)*W,y=q.y*H;g.save();g.translate(x,y);g.rotate(q.rot*.3);g.globalAlpha=Math.min(.22,.12*q.z*cur.gl);g.fillStyle=q.t==='✦'||q.t==='✧'?C.beam:C.sky;g.font=`${Math.round((16+26*q.z)*k)}px sans-serif`;g.fillText(q.t,0,0);g.restore()});
  if(mood.sp&&sparks.length<(phone?20:50)&&Math.random()<.4)sparks.push({x:Math.random()*W,y:H+10,vy:-(1+Math.random()*2.5)*k,life:0,c:[C.beam,C.ink,C.sky,C.red][Math.floor(Math.random()*4)]});
  for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.y+=s.vy*dt*.06;s.life+=dt;g.globalAlpha=Math.max(0,.7-s.life/4000);g.fillStyle=s.c;g.beginPath();g.arc(s.x+Math.sin(s.life/300)*8,s.y,2.2*k,0,7);g.fill();if(s.y<-10||s.life>4000)sparks.splice(i,1)}
  g.globalAlpha=1;raf=requestAnimationFrame(frame)}
 function start(){if(run||reduce)return;size();run=true;last=performance.now();raf=requestAnimationFrame(frame)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);run=false}else start()});
 start();if(reduce){size();frame(performance.now());cancelAnimationFrame(raf)}
 return {mood(m){if(MOODS[m])mood=MOODS[m]},el:cv}}

return {C,reduce,play,vibrate,say,line,round,readySetGo,confetti,countUp,transition,anim,background,css,
 unlock(){ac()},isOn(){return on},setOn(v){on=!!v;try{localStorage.setItem('hgSfx',JSON.stringify(on))}catch(e){}},
 setQuiet(v){quiet=v},setBase(b){base=b||''},setVoice(v){voice=v},setGate(fn){canSound=fn},clear(){q=[]}};
})();
