#!/usr/bin/env node
// Every gesture through the scripted mouse of the built page. Exit code 1 when one does not do what it should.
//   node devices/hocket/proto/lasso/gestures.mjs [folder for pictures]
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? "build/hocket/lasso/gestures";
spawnSync("mkdir", ["-p", out]);
const page = join(here, "index.html");
const shoot = join(here, "..", "shoot.mjs");
/** run a script in the page; the script returns an object; optional picture */
function run(name, js, theme = "light", scene = "bean") {
	const file = join(out, name + ".png");
	const code = `(async()=>{const V=HK.view,snap=()=>JSON.stringify([V.s,V.p]),good=()=>V.checks.every(c=>c.ok),path=()=>V.c.laps[0].path,sc=([x,y])=>[296+x,84.5+y],on=e=>e.on,plainRope=()=>{const p=path(),E=V.c.laps[0].ev;let b=null,bd=0;p.forEach((q,i)=>{if(Math.abs(q[0])>250||Math.abs(q[1])>60)return;const d=Math.min(...E.map(e=>Math.hypot(e.x-q[0],e.y-q[1])),Math.hypot(q[0]-p[0][0],q[1]-p[0][1]));if(d>bd){bd=d;b=i}});return b};const stroke=async(pts,o,rel=true)=>{const cv=document.querySelector('canvas');const b=cv.getBoundingClientRect();const pe=(t,x,y)=>cv.dispatchEvent(new PointerEvent(t,{clientX:b.left+x,clientY:b.top+y,button:0,pointerId:1,bubbles:true,...(o||{})}));pe('pointermove',pts[0][0],pts[0][1]);pe('pointerdown',pts[0][0],pts[0][1]);for(const p of pts)pe('pointermove',p[0],p[1]);if(rel)pe('pointerup',pts.at(-1)[0],pts.at(-1)[1]);await new Promise(r=>setTimeout(r,60))};${js}})()`;
	const r = spawnSync("node", [shoot, page, file, "--w", "720", "--h", "169", "--theme", theme, "--query", `face=1&scene=${scene}`, "--eval", code], { encoding: "utf8" });
	const m = (r.stderr + r.stdout).match(/\[eval\] (.*)/);
	if (r.status !== 0 || !m) return { error: (r.stderr + r.stdout).trim().slice(0, 400) };
	let v = JSON.parse(m[1]);
	if (typeof v === "string") v = JSON.parse(v);
	return v;
}
let bad = 0;
function check(name, res, ...conds) {
	const ok = !res.error && conds.every(([, f]) => f(res));
	if (!ok) bad++;
	console.log(`${ok ? "ok  " : "FAIL"} ${name}  ${JSON.stringify(res)}`);
	if (!ok && !res.error) for (const [t, f] of conds) if (!f(res)) console.log("     not true: " + t);
}
const J = (o) => `return JSON.stringify(${o})`;
// 1 hover: every target says what it is and changes the picture
check("hover: each target has its own state", run("hover-rope", `
const kinds={};const p=path();const on1=async(n,x,y)=>{await HK.hover(x,y);kinds[n]=V.ui.hot&&V.ui.hot.kind};
const mid=sc(p[plainRope()]);const nt=V.c.laps[0].ev.find(e=>e.on&&Math.hypot(e.x-p[0][0],e.y-p[0][1])>20&&Math.abs(e.y)<60);await on1('note',...sc([nt.x,nt.y]));await on1('rope',...mid);
await on1('start',...sc(p[0]));
let inner=null;for(let y=20;y<150&&!inner;y+=6)for(let x=40;x<560;x+=6){await HK.hover(x,y);if(V.ui.hot&&V.ui.hot.kind==='inside'){inner=[x,y];break}}
kinds.inside=inner?'inside':null;
let edge=null;for(let x=20;x<570&&!edge;x+=3){await HK.hover(x,6);if(V.ui.hot.kind==='line')edge=[x,6]}kinds.line=edge?'line':null;
let open=null;for(let x=570;x>200&&!open;x-=7){await HK.hover(x,150);if(V.ui.hot.kind==='open')open=[x,150]}kinds.open=open?'open':null;
await HK.hover(...mid);${J("kinds")}`), ["6 kinds", (r) => ["note", "rope", "start", "inside", "line", "open"].every((k) => r[k] === k)]);
// 2 move the loop
check("move loop: X and Y change, the loop shape does not, rules hold", run("drag-move", `
const p=path();let inner=null;for(let y=20;y<150&&!inner;y+=6)for(let x=40;x<560;x+=6){await HK.hover(x,y);if(V.ui.hot.kind==='inside'){inner=[x,y];break}}
const before=JSON.stringify(V.s);const m0=V.notes.map(n=>n.midi).join();await HK.drag(inner[0],inner[1],inner[0]+40,inner[1]-25,null,false);const mid=V.ui.drag&&V.ui.drag.hot.kind;
const r={x:V.p.x,y:V.p.y,kept:JSON.stringify(V.s)===before,notesChanged:V.notes.map(n=>n.midi).join()!==m0,rules:good(),during:mid};
await HK.drag(inner[0]+40,inner[1]-25,inner[0],inner[1]);${J("r")}`), ["moved", (r) => r.x === 40 && r.y === 25 && r.kept && r.notesChanged && r.rules]);
// 3 pull
check("pull rope: the point follows the mouse, rules hold, start stays", run("drag-pull", `
const p=path();const i=plainRope();const a=sc(p[i]);const st0=JSON.stringify(V.s.pins);const n0=V.notes.length;
await HK.drag(a[0],a[1],a[0]+10,a[1]+34,null,false);const q=V.c.laps[0].path;const near=Math.min(...q.map(c=>Math.hypot(296+c[0]-a[0]-10,84.5+c[1]-a[1]-34)));
const pin0=V.c.laps[0].path[0];const r={near:+near.toFixed(1),rules:good(),bars:V.c.bars,n0,n:V.notes.length};
await HK.drag(a[0],a[1],a[0]+10,a[1]+34);${J("r")}`), ["near < 4 px", (r) => r.near < 4 && r.rules]);
// 4 start point
check("start: slides along the rope, loop does not move, all notes stay", run("drag-start", `
const p=path();const a=sc(p[0]);const b=sc(p[Math.floor(p.length*.3)]);const area=JSON.stringify(p.map(q=>q.map(v=>Math.round(v))).sort()).length;
const key=()=>V.c.laps[0].ev.map(e=>e.voice+':'+e.midi).sort().join();const k0=key();
await HK.drag(a[0],a[1],b[0],b[1]);const q=path();const s=sc(q[0]);
${J("{moved:+Math.hypot(s[0]-a[0],s[1]-a[1]).toFixed(0),at:+Math.hypot(s[0]-b[0],s[1]-b[1]).toFixed(1),sameNotes:key()===k0,rules:good()}")}`), ["at the mouse, same notes", (r) => r.moved > 40 && r.at < 7 && r.rules && r.sameNotes]);
// 5 spread and turn and shift a family
check("lines: pull at the border spreads, Shift moves, table turns and spreads, click mutes", run("drag-line", `
let e=null;for(let x=20;x<570&&!e;x+=3){await HK.hover(x,6);if(V.ui.hot.kind==='line'&&V.ui.hot.a>0)e=[x,6,V.ui.hot.a]}
const f=e[2];const p0=V.s.fam[f].pitch,s0=V.s.fam[f].shift;await HK.drag(e[0],e[1],e[0]+18,e[1]);const p1=V.s.fam[f].pitch;
let e2=null;for(let x=20;x<570&&!e2;x+=3){await HK.hover(x,6);if(V.ui.hot.kind==='line'&&V.ui.hot.a===f)e2=[x,6]}
await HK.drag(e2[0],e2[1],e2[0]+9,e2[1],{shiftKey:true});const s1=V.s.fam[f].shift;const rulesA=good();
const d0=V.s.fam[4].dir;await HK.drag(613,60,649,60);const d1=V.s.fam[4].dir;const w0=V.s.fam[3].pitch;await HK.drag(613,76,613,56);const w1=V.s.fam[3].pitch;
await HK.click(613,124);const muted=!V.s.fam[0].on;await HK.click(613,124);
${J("{spread:p0!==p1,shift:s0!==s1,turn:d0!==d1,wide:w0!==w1,muted,back:V.s.fam[0].on,rules:good(),rulesA,odd:V.s.fam.every(q=>q.pitch%2===1)}")}`), ["all", (r) => r.spread && r.shift && r.turn && r.wide && r.muted && r.back && r.rules && r.rulesA && r.odd]);
// 6 role, note
check("interval and note in the table", run("table", `
const r0=V.s.fam[2].role;await HK.click(704,92);const r1=V.s.fam[2].role;await HK.click(704,92);await HK.click(704,92);const h0=V.s.fam[4].home;await HK.drag(640,60,640,30);
${J("{role:r0!==r1,home:V.s.fam[4].home-h0,rules:good()}")}`), ["all", (r) => r.role && r.home > 3 && r.rules]);
// 7 parts
check("form: + adds a part 24 px to the right, a letter shows it, its box drags it, minus removes it", run("parts", `
const n0=V.s.pins.length;const last=V.s.pins[n0-1].slice();await HK.click(708,12);const n1=V.s.pins.length;const step=V.s.pins[n1-1][0]-last[0];
const sel=V.ui.place;await HK.click(616,20);const sel2=V.ui.place;
const t=V.s.pins[n1-1].slice();const b=[296+t[0]+V.p.x,84.5+t[1]-V.p.y];await HK.hover(...b);const kind=V.ui.hot.kind;await HK.drag(b[0],b[1],b[0]+30,b[1]+6);const u=V.s.pins[n1-1];
for(let i=0;i<5;i++)await HK.click(708,12);const most=V.s.pins.length;await HK.click(616,20);const before=JSON.stringify(V.s.pins);await HK.drag(616,20,690,20);const dragKeeps=JSON.stringify(V.s.pins)===before;
await HK.click(708,28);const less=V.s.pins.length;
${J("{n0,n1,step,sel,sel2,kind,moved:[u[0]-t[0],u[1]-t[1]],most,dragKeeps,less,rules:good()}")}`), ["all", (r) => r.n1 === r.n0 + 1 && r.step === 24 && r.sel === r.n0 && r.sel2 === 0 && r.kind === "place" && r.moved[0] === 30 && r.most === 4 && r.dragKeeps && r.less === 3 && r.rules]);
check("form while it plays: pressing a letter shows that part as a thin line", run("peek", `
await HK.goto(5.3);const cv=document.querySelector('canvas');const b=cv.getBoundingClientRect();const pe=(t,x,y)=>cv.dispatchEvent(new PointerEvent(t,{clientX:b.left+x,clientY:b.top+y,button:0,pointerId:1,bubbles:true}));
pe('pointermove',640,20);pe('pointerdown',640,20);const peek=V.ui.peek;await new Promise(r=>setTimeout(r,60));const u=cv.toDataURL();pe('pointerup',640,20);await new Promise(r=>setTimeout(r,60));const w=cv.toDataURL();
${J("{peek,after:V.ui.peek,differs:u!==w}")}`), ["all", (r) => r.peek === 1 && r.after === -1 && r.differs]);
// 8 settings: one row each, on two tabs
check("settings: lap, answer; tab Play: keep beat, one voice, ring, pick, loop x and y", run("settings", `
const q={};const l0=V.p.lap;await HK.click(700,140);q.lap=(V.p.lap-l0+7)%7;const f0=V.p.answer;await HK.click(700,156);q.answer=(V.p.answer-f0+4)%4;
await HK.click(671,44);q.tab=V.ui.tab;await HK.click(620,60);q.keep=V.p.keep;await HK.click(700,60);await HK.click(700,76);q.one=V.p.one;await HK.click(620,76);q.on=[V.p.keep,V.p.one];
await HK.drag(700,92,700,52);q.ring=V.p.ring;await HK.drag(700,108,700,132);q.pick=V.p.pick;await HK.dbl(700,108);q.reset=V.p.pick;
await HK.drag(700,124,700,114);q.x=V.p.x;await HK.drag(700,140,700,130);q.y=V.p.y;await HK.dbl(700,124);await HK.dbl(700,140);q.home=[V.p.x,V.p.y];await HK.click(625,44);q.tab0=V.ui.tab;
q.rules=good();${J("q")}`), ["all", (r) => r.tab === 1 && r.tab0 === 0 && r.keep === 0 && r.one === 0 && r.on.join() === "1,1" && r.answer === 1 && r.lap === 1 && r.ring > 1.3 && r.pick < 0.5 && r.reset === 0.5 && r.x > 10 && r.y > 3 && r.home.join() === "0,0" && r.rules]);
// one note
check("one note: along the rope = other step, click = silent, double-click = normal, across = pull", run("one-note", `
const p=path(),E=V.c.laps[0].ev;const S=V.c.slots;const i=S.findIndex((q,k)=>k>1&&k+1<S.length&&S[k+1].base-q.base>3&&(e=>e&&Math.hypot(e.x-p[0][0],e.y-p[0][1])>30&&Math.abs(e.y)<62)(E.find(e=>e.key===q.key)));
const key=S[i].key;const e=E.find(q=>q.key===key);const a=sc([e.x,e.y]);const k=Math.round(e.u*p.length);const ahead=sc(p[(k+Math.round(p.length/V.c.S*2.2))%p.length]);
const rope=JSON.stringify(V.s.rope);await HK.drag(a[0],a[1],ahead[0],ahead[1],null,false);const during=V.ui.drag.mode;await HK.drag(a[0],a[1],ahead[0],ahead[1]);const m=V.c.slots[i].step-S[i].base;const same=JSON.stringify(V.s.rope)===rope;
await HK.hover(300,100);await new Promise(r=>setTimeout(r,400));await HK.click(a[0],a[1]);const off=V.c.slots[i].off;await new Promise(r=>setTimeout(r,400));await HK.dbl(a[0],a[1]);const back=JSON.stringify(V.s.marks);
await new Promise(r=>setTimeout(r,400));const f=V.c.laps[0].path,f0=f[(k+3)%f.length],f1=f[(k+f.length-3)%f.length],l=Math.hypot(f0[0]-f1[0],f0[1]-f1[1]);await HK.drag(a[0],a[1],a[0]-(f0[1]-f1[1])/l*16,a[1]+(f0[0]-f1[0])/l*16);
${J("{during,moved:m,same,off,back,pulled:JSON.stringify(V.s.rope)!==rope,marks:JSON.stringify(V.s.marks),rules:good()}")}`), ["all", (r) => r.during === "along" && r.moved >= 1 && r.same && r.off && r.back === "{}" && r.pulled && r.marks === "{}" && r.rules]);
// the loop stays in the field
check("the drag stops at the edge: some of the loop is always inside", run("limit", `
let inner=null;for(let y=20;y<150&&!inner;y+=6)for(let x=40;x<560;x+=6){await HK.hover(x,y);if(V.ui.hot.kind==='inside'){inner=[x,y];break}}
const r=[];for(const [dx,dy] of [[-900,0],[900,0],[0,-400],[0,400],[-900,-400]]){await HK.drag(inner[0],inner[1],inner[0]+dx,inner[1]+dy,null,false);const p=path();const X=p.map(q=>q[0]),Y=p.map(q=>q[1]);r.push([Math.round(Math.min(Math.max(...X),292)-Math.max(Math.min(...X),-292)),Math.round(Math.min(Math.max(...Y),80)-Math.max(Math.min(...Y),-80))]);await HK.drag(inner[0]+dx,inner[1]+dy,inner[0],inner[1]);V.set('x',0);V.set('y',0)}
${J("{r,rules:good()}")}`), ["24 px", (r) => r.r.every((q) => q[0] >= 23 && q[1] >= 23) && r.rules]);
check("moving the loop keeps the rhythm", run("keep", `
const st=()=>new Set(V.notes.map(n=>n.step));const a=st();V.set('x',20);await new Promise(r=>setTimeout(r,80));const b=st();const k=[...a].filter(q=>b.has(q)).length/new Set([...a,...b]).size;${J("{kept:+k.toFixed(2)}")}`), ["kept", (r) => r.kept > 0.85]);
// 9 drawing: many strokes. Each must give one good loop
const draws = {
	"tiny circle": "Array.from({length:30},(_,i)=>[330+14*Math.cos(i/29*6.28),40+14*Math.sin(i/29*6.28)])",
	"round": "Array.from({length:50},(_,i)=>[330+62*Math.cos(i/49*6.28),80+60*Math.sin(i/49*6.28)])",
	"overshoot": "Array.from({length:70},(_,i)=>[330+62*Math.cos(i/49*6.28),80+60*Math.sin(i/49*6.28)])",
	"half circle": "Array.from({length:30},(_,i)=>[330+60*Math.cos(i/29*3.6),80+60*Math.sin(i/29*3.6)])",
	"straight line": "Array.from({length:30},(_,i)=>[300+3.6*i,60+.7*i])",
	"short line": "Array.from({length:12},(_,i)=>[300+2.5*i,60])",
	"there and back": "Array.from({length:60},(_,i)=>[300+3.4*(i<30?i:60-i),60+(i<30?0:2)])",
	"wave": "Array.from({length:60},(_,i)=>[290+2.2*i,90+30*Math.sin(i/6)])",
	"scribble": "Array.from({length:240},(_,i)=>[330+70*Math.sin(i*.31)*Math.cos(i*.067),80+60*Math.sin(i*.23+1)*Math.cos(i*.041)])",
	"dense scribble": "Array.from({length:900},(_,i)=>[330+90*Math.sin(i*.37),85+75*Math.sin(i*.53)])",
	"shaky": "Array.from({length:80},(_,i)=>[330+(60+8*Math.sin(i*2.3))*Math.cos(i/79*6.28),80+(52+9*Math.cos(i*3.1))*Math.sin(i/79*6.28)])",
	"outside the frame": "Array.from({length:50},(_,i)=>[420+90*Math.cos(i/49*6.28),80+110*Math.sin(i/49*6.28)])",
	"square corner": "[[290,30],[400,30],[400,140],[290,140],[290,40]].flatMap((p,i,a)=>i?Array.from({length:15},(_,k)=>[a[i-1][0]+(p[0]-a[i-1][0])*k/14,a[i-1][1]+(p[1]-a[i-1][1])*k/14]):[])",
};
for (const [name, pts] of Object.entries(draws)) {
	const r = run("draw-" + name.replace(/ /g, "-"), `
let pts=${pts};
// start in open space: try offsets until the mouse is over open field
let ok=null;for(const dy of [0,40,-40,70,-70])for(const dx of [0,-200,60,-120]){if(ok)break;await HK.hover(pts[0][0]+dx,pts[0][1]+dy);if(V.ui.hot&&V.ui.hot.kind==='open')ok=[dx,dy]}
pts=pts.map(p=>[p[0]+(ok?ok[0]:0),p[1]+(ok?ok[1]:0)]);const before=JSON.stringify(V.s.rope);await stroke(pts);
const p=V.c.laps[0].path;const b=[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))];let len=0;p.forEach((q,i)=>{const r=p[(i+1)%p.length];len+=Math.hypot(r[0]-q[0],r[1]-q[1])});
const ev=V.c.laps[0].ev.filter(e=>!e.out);
let turn=0;for(let i=0;i<p.length;i++){const a=p[(i+p.length-6)%p.length],b=p[i],c=p[(i+6)%p.length];const t=Math.atan2(c[1]-b[1],c[0]-b[0])-Math.atan2(b[1]-a[1],b[0]-a[0]);turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(t),Math.cos(t))))}
${J("{started:!!ok,changed:JSON.stringify(V.s.rope)!==before,len:Math.round(len),w:Math.round(b[1]-b[0]),h:Math.round(b[3]-b[2]),inField:b[0]>=-292&&b[1]<=292&&b[2]>=-80&&b[3]<=80,bars:V.c.bars,perBar:+(ev.length/V.c.bars).toFixed(1),first:ev[0]&&[ev[0].step,ev[0].voice],sharpest:+turn.toFixed(2),rules:good(),n:ev.length}")}`);
	check("draw: " + name, r, ["changed", (q) => q.changed], ["at least one bar long", (q) => q.len > 170], ["big enough", (q) => Math.max(q.w, q.h) >= 50], ["in the field", (q) => q.inField], ["whole bars", (q) => Number.isInteger(q.bars) && q.bars >= 1], ["rules", (q) => q.rules], ["3 to 14 notes per bar", (q) => q.perBar >= 3 && q.perBar <= 14], ["first note on beat 1", (q) => q.first && q.first[0] === 0], ["no spikes", (q) => q.sharpest < 2.2]);
}
// a stroke that begins on the border strip: it draws, unless a line end is right under the mouse
check("border: a drag on a line end pulls the line, a drag beside it draws", run("border", `
let line=null,free=null;for(let x=20;x<570;x+=2){await HK.hover(x,6);const q=V.ui.hot.kind;if(q==='line'&&!line)line=x}
const p0=JSON.stringify(V.s.fam),r0=JSON.stringify(V.s.rope);await HK.drag(line,6,line+14,6);const pulled=JSON.stringify(V.s.fam)!==p0&&JSON.stringify(V.s.rope)===r0;
for(let x=20;x<570&&free===null;x+=2){await HK.hover(x,6);if(V.ui.hot.kind==='open')free=x}
let drew=null;if(free!==null){const r1=JSON.stringify(V.s.rope);await stroke(Array.from({length:40},(_,i)=>[free+55-55*Math.cos(i/39*6.28),6+60*Math.sin(i/39*3.14)]));drew=JSON.stringify(V.s.rope)!==r1}
${J("{line,free,pulled,drew,rules:good()}")}`), ["line pulled", (r) => r.pulled && r.rules], ["beside it draws", (r) => r.free === null || r.drew]);
// 10 a click on open space changes nothing
check("click on open field: nothing changes", run("click-open", `
let o=null;for(let x=570;x>200&&!o;x-=7){await HK.hover(x,150);if(V.ui.hot.kind==='open')o=[x,150]}const s0=snap();await HK.click(o[0],o[1]);${J("{same:snap()===s0}")}`), ["same", (r) => r.same]);
// 11 drag states as pictures
run("state-drawing", `let o=[570,150];for(let x=570;x>200;x-=7){await HK.hover(x,150);if(V.ui.hot.kind==='open'){o=[x,150];break}}await stroke(Array.from({length:30},(_,i)=>[o[0]-i*3.4,o[1]-40-40*Math.sin(i/6)]),null,false);return JSON.stringify(1)`);
console.log(bad ? `${bad} FAILED` : "all gestures ok");
process.exit(bad ? 1 : 0);
