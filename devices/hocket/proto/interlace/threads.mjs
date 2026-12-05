// Level, brightness and envelope of each thread alone: node devices/hocket/proto/interlace/threads.mjs
const D=new URL('../', import.meta.url).href;
const {core}=await import(D+'interlace/core.ts');const {dsp}=await import(D+'interlace/dsp.ts');
const sr=48000;
function one(v,midi,vel,len,p){const d=dsp.create(sr,p,6);const hz=440*2**((midi-69)/12);const N=sr*1.2|0;const L=new Float32Array(N),R=new Float32Array(N);d.noteOn({voice:v,hz,samples:Math.round(len*sr),vel,x:[0],midi});d.process(L,R,0,N,0,0);return{L,R,hz};}
function A(f){const f2=f*f;return (12194**2*f2*f2)/((f2+20.6**2)*Math.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2))*1.2589;}
const p=Object.fromEntries(core.params.map(d=>[d.id,d.def]));
for(const [v,m] of [[0,43],[1,48],[2,55],[3,60],[4,69],[5,74]])for(const vel of [0.5,1]){const {L,R,hz}=one(v,m,vel,0.4,p);
 // spectrum by DFT at partials over 60..300 ms
 const a=Math.round(.06*sr),n=Math.round(Math.floor(.2*hz)/hz*sr);let amp=[];let e=0,aw=0,c=0;
 for(let q=1;q<=12;q++){let re=0,im=0;for(let i=0;i<n;i++){const w=2*Math.PI*q*hz*i/sr;const y=L[a+i]+R[a+i];re+=y*Math.cos(w);im+=y*Math.sin(w);}const m2=2*Math.hypot(re,im)/n;amp.push(m2);e+=m2*m2;aw+=(m2*A(q*hz))**2;c+=m2*q*hz;}
 const pk=Math.max(...L.map(Math.abs),...R.map(Math.abs));
 const env=[0.002,0.005,0.01,0.03,0.1,0.2,0.39,0.41,0.45,0.5].map(t=>{let m=0;for(let i=Math.round((t-.001)*sr);i<Math.round((t+.006)*sr);i++)m=Math.max(m,Math.abs(L[i]+R[i]));return m.toFixed(2);});
 console.log('thread',v+1,'midi',m,hz.toFixed(0)+'Hz vel',vel,'rms dB',(10*Math.log10(e/2)).toFixed(1),'A-wt',(10*Math.log10(aw/2)).toFixed(1),'centroid',(c/amp.reduce((x,y)=>x+y)).toFixed(0),'peak',pk.toFixed(2),'partials dB',amp.slice(0,8).map(x=>Math.round(20*Math.log10(x/amp[0]+1e-6))).join(' '),'env',env.join(' '));}
