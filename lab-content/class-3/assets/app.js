/* AI Starter IDE (BITworks AI Lab, Class 3) — editor, engine, study guide, quiz and badges.
   Depends on blocks.js and learn.js. Desktop edition: works fully offline, no network calls.
   Progress is saved in localStorage under LS; the desktop app's lab bridge reads S.done from it
   (mission m1..m32 = experiment 1..32, Free Build = 33) and reports only those numbers. */
'use strict';
(()=>{
const $=id=>document.getElementById(id);
const cv=$('cv'),world=$('world'),svg=$('wires');
const NW=188; // node width

/* ---------------- state & persistence ---------------- */
const LS='bw3.asi.v2';
let S=load();
let cur=S.cur&&P.some(p=>p.k===S.cur)?S.cur:'m1';
let nodes=[],edges=[],uid=0,sel=null,pend=null,tmp=null;
let view={x:40,y:30,z:1};
let running=false,RID=0,stepWait=null,results={},hist=[],fut=[];
let SPD=S.speed?1300-S.speed*120:340;
const CLOUD={ai:null,share:false,checked:false};

function load(){
  let s={};try{s=JSON.parse(localStorage.getItem(LS)||'null')||{}}catch(e){}
  if(!s||typeof s!=='object')s={};
  s.v=2;s.boards=s.boards||{};s.done=s.done||{};
  s.badges=s.badges||{};s.read=s.read||{};s.quiz=s.quiz||{best:0,answers:{}};s.quiz.answers=s.quiz.answers||{};
  return s;
}
function migrateNode(n){
  const cfg=defaults(n.id);
  if(typeof n.cfg==='string'){if(n.id==='text')cfg.text=n.cfg;if(n.id==='emojipick')cfg.emojis=n.cfg}
  else if(n.cfg&&typeof n.cfg==='object')Object.assign(cfg,n.cfg);
  return{u:+n.u,id:n.id,x:+n.x||0,y:+n.y||0,cfg};
}
function defaults(id){const c={};(B[id]?.f||[]).forEach(f=>c[f.k]=f.def);return c}
let saveT=0;
function save(){clearTimeout(saveT);saveT=setTimeout(()=>{try{S.cur=cur;S.boards[cur]={nodes,edges};localStorage.setItem(LS,JSON.stringify(S))}catch(e){}},150)}
const snapshot=()=>JSON.stringify({nodes,edges});
function restore(s){const o=JSON.parse(s);nodes=o.nodes;edges=o.edges;uid=Math.max(0,...nodes.map(n=>n.u));if(sel&&!nodes.some(n=>n.u===sel))sel=null;results={};draw();inspector();save()}
function pushHist(s){hist.push(s??snapshot());if(hist.length>100)hist.shift();fut=[];undoBtns()}
function mutate(fn){pushHist();fn();draw();inspector();save()}
function undo(){if(!hist.length)return;fut.push(snapshot());restore(hist.pop());undoBtns();toast('Undone')}
function redo(){if(!fut.length)return;hist.push(snapshot());restore(fut.pop());undoBtns();toast('Redone')}
function undoBtns(){$('undo').disabled=!hist.length;$('redo').disabled=!fut.length}

/* ---------------- helpers ---------------- */
const node=u=>nodes.find(n=>n.u===u);
const mission=()=>P.find(p=>p.k===cur);
function rob(t){$('bub').textContent=t;const r=document.querySelector('.robo');r.classList.remove('talk');void r.offsetWidth;r.classList.add('talk')}
function toast(t,bad){const d=document.createElement('div');d.className='toast'+(bad?' bad':'');d.textContent=t;$('toasts').appendChild(d);setTimeout(()=>d.remove(),2600)}
const typing=e=>{const t=e.target;return t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- view: pan & zoom ---------------- */
function applyView(){world.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;
  cv.style.backgroundPosition=`${view.x}px ${view.y}px`;cv.style.backgroundSize=`${24*view.z}px ${24*view.z}px`;
  $('zoomLvl').textContent=Math.round(view.z*100)+'%'}
function toWorld(cx,cy){const r=cv.getBoundingClientRect();return[(cx-r.left-view.x)/view.z,(cy-r.top-view.y)/view.z]}
function zoomAt(z,cx,cy){z=Math.max(.35,Math.min(1.8,z));const r=cv.getBoundingClientRect();cx??=r.left+r.width/2;cy??=r.top+r.height/2;
  const [wx,wy]=toWorld(cx,cy);view.z=z;view.x=cx-r.left-wx*z;view.y=cy-r.top-wy*z;applyView()}
function fit(){if(!nodes.length){view={x:40,y:30,z:1};applyView();return}
  const els=nodes.map(n=>$('n'+n.u)).filter(Boolean);
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;nodes.forEach(n=>{const h=$('n'+n.u)?.offsetHeight||120;x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+NW);y1=Math.max(y1,n.y+h)});
  const W=cv.clientWidth-60,H=cv.clientHeight-70;view.z=Math.max(.35,Math.min(1.15,W/(x1-x0),H/(y1-y0)));
  view.x=30+(W-(x1-x0)*view.z)/2-x0*view.z;view.y=25+(H-(y1-y0)*view.z)/2-y0*view.z;applyView();void els}

let pan=null;
cv.addEventListener('pointerdown',e=>{
  if(e.target.closest('.node,.zoom,.w-hit')||e.button!==0&&e.pointerType==='mouse')return;
  if(pend){pend=null;draw()}
  if(sel!==null){sel=null;markSel();inspector()}
  pan={x:e.clientX,y:e.clientY,vx:view.x,vy:view.y};cv.setPointerCapture(e.pointerId);cv.classList.add('panning')});
cv.addEventListener('pointermove',e=>{if(!pan)return;view.x=pan.vx+e.clientX-pan.x;view.y=pan.vy+e.clientY-pan.y;applyView()});
const endPan=()=>{pan=null;cv.classList.remove('panning')};
cv.addEventListener('pointerup',endPan);cv.addEventListener('pointercancel',endPan);
cv.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomAt(view.z*Math.exp(-e.deltaY*.0025),e.clientX,e.clientY);else{view.x-=e.deltaX;view.y-=e.deltaY;applyView()}},{passive:false});
$('zoomIn').onclick=()=>zoomAt(view.z*1.2);$('zoomOut').onclick=()=>zoomAt(view.z/1.2);$('zoomLvl').onclick=()=>zoomAt(1);$('zoomFit').onclick=fit;

/* ---------------- wires ---------------- */
function portPos(u,side){const n=node(u),el=$('n'+u);const h=el?el.offsetHeight:100;return side==='out'?[n.x+NW+2,n.y+h/2]:[n.x-2,n.y+h/2]}
const curve=(a,b)=>{const d=Math.max(46,Math.abs(b[0]-a[0])*.5);return`M${a[0]},${a[1]} C${a[0]+d},${a[1]} ${b[0]-d},${b[1]} ${b[0]},${b[1]}`};
function wires(){
  let h='<defs><marker id="ah" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--wire)"/></marker></defs>';
  edges.forEach((e,i)=>{if(!node(e.f)||!node(e.t))return;const d=curve(portPos(e.f,'out'),portPos(e.t,'in'));
    const dim=results[e.f]&&results[e.f].status!=='ok'?' dim':'';
    h+=`<path class="w-hit" data-i="${i}" d="${d}"><title>Click to cut this arrow</title></path><path class="w${dim}" id="w${i}" d="${d}" marker-end="url(#ah)"/>`});
  if(tmp)h+=`<path class="w tmp" d="${curve(portPos(tmp.f,'out'),[tmp.x,tmp.y])}"/>`;
  svg.innerHTML=h;
  svg.querySelectorAll('.w-hit').forEach(p=>p.onclick=ev=>{ev.stopPropagation();const i=+p.dataset.i;mutate(()=>edges.splice(i,1));rob('Arrow cut ✂️ Pull a new one from a ● dot.')});
}
function reach(a,b){const s=[a],v=new Set();while(s.length){const x=s.pop();if(x===b)return true;if(v.has(x))continue;v.add(x);edges.forEach(e=>{if(e.f===x)s.push(e.t)})}return false}
function canLink(f,t){if(f===t)return'A block can’t connect to itself.';if(edges.some(e=>e.f===f&&e.t===t))return'Those blocks are already connected.';if(reach(t,f))return'Oops! Arrows can’t go in circles 🔄';return null}
function link(f,t){const why=canLink(f,t);if(why){rob(why);return false}
  mutate(()=>edges.push({f,t}));rob('Connected! ➡️ Data now flows from '+B[node(f).id].n+' to '+B[node(t).id].n+'.');return true}

/* ---------------- nodes ---------------- */
function addNode(id,x,y,cfg,opts={}){
  const n={u:++uid,id,x:Math.round(x),y:Math.round(y),cfg:Object.assign(defaults(id),cfg||{})};
  if(!opts.noHist)pushHist();nodes.push(n);
  if(opts.from&&!canLink(opts.from,n.u))edges.push({f:opts.from,t:n.u});
  draw();save();return n;
}
function smartAdd(id){
  let x,y,from=null;const s=sel!==null&&node(sel);
  if(s){from=s.u;x=s.x+NW+60;y=s.y;const busy=nodes.filter(n=>Math.abs(n.x-x)<NW&&Math.abs(n.y-y)<100);if(busy.length)y=Math.max(...busy.map(n=>n.y))+150}
  else{const r=cv.getBoundingClientRect();[x,y]=toWorld(r.left+r.width*.35,r.top+r.height*.3);
    let k=0;while(nodes.some(n=>Math.abs(n.x-x)<60&&Math.abs(n.y-y)<60)&&k<20){x+=28;y+=28;k++}}
  const n=addNode(id,x,y,null,{from});select(n.u);ensureVisible(n);
  rob(B[id].i+' '+B[id].n+': '+B[id].t+(from?' It is connected after '+B[node(from).id].n+'.':''));
  closeSheets();
}
function ensureVisible(n){const r=cv.getBoundingClientRect(),sx=n.x*view.z+view.x,sy=n.y*view.z+view.y;
  if(sx<10||sy<10||sx+NW*view.z>r.width-10||sy+140*view.z>r.height-10){view.x=r.width/2-(n.x+NW/2)*view.z;view.y=r.height/3-n.y*view.z;applyView()}}
function removeNode(u){mutate(()=>{nodes=nodes.filter(n=>n.u!==u);edges=edges.filter(e=>e.f!==u&&e.t!==u);if(sel===u)sel=null;delete results[u]})}
function dupNode(u,dx=30,dy=150){const n=node(u);if(!n)return;const c=addNode(n.id,n.x+dx,n.y+dy,JSON.parse(JSON.stringify(n.cfg)));select(c.u)}
function select(u){sel=u;markSel();inspector();if(u!==null&&innerWidth<=1180)$('insp').classList.add('open')}
function markSel(){document.querySelectorAll('.node.sel').forEach(e=>e.classList.remove('sel'));if(sel!==null)$('n'+sel)?.classList.add('sel')}

function fieldEl(n,f,where){
  const w=document.createElement('label');w.className='fld';
  const lab=document.createElement('span');lab.textContent=f.label||f.k;w.appendChild(lab);
  let el;
  const set=v=>{n.cfg[f.k]=v;syncField(n.u,f.k,el);save();if(where==='ins')codeView()};
  let pre=null;const focus=()=>{pre=snapshot()},commit=()=>{if(pre&&pre!==snapshot())pushHist(pre);pre=null;codeView()};
  if(f.type==='emoji'){
    const box=document.createElement('div');const disp=document.createElement('div');disp.className='emo-sel';disp.dataset.fu=n.u;disp.dataset.fk=f.k;disp.textContent=n.cfg[f.k]||'';disp.setAttribute('aria-label','Picked emojis');
    const g=document.createElement('div');g.className='emo-grid';
    [...Object.keys(EM),'⌫'].forEach(x=>{const b=document.createElement('button');b.type='button';b.textContent=x;b.title=x==='⌫'?'Delete last':EM[x];
      b.onclick=ev=>{ev.preventDefault();const s0=snapshot();const v=x==='⌫'?Array.from(n.cfg[f.k]||'').slice(0,-1).join(''):(n.cfg[f.k]||'')+x;pushHist(s0);n.cfg[f.k]=v;disp.textContent=v;syncField(n.u,f.k,disp);save()};g.appendChild(b)});
    box.append(disp,g);w.appendChild(box);el=disp;return w;
  }
  if(f.type==='select'){el=document.createElement('select');f.opts.forEach(([v,l])=>{const o=document.createElement('option');o.value=v;o.textContent=l;el.appendChild(o)});el.value=n.cfg[f.k]??f.def;el.onfocus=focus;el.onchange=()=>{set(el.value);commit()}}
  else if(f.type==='textarea'){el=document.createElement('textarea');el.rows=where==='ins'?5:3;el.value=n.cfg[f.k]??'';el.oninput=()=>set(el.value);el.onfocus=focus;el.onchange=commit;el.onblur=commit}
  else{el=document.createElement('input');el.type=f.type==='number'?'number':'text';if(f.min!=null){el.min=f.min;el.max=f.max}el.value=n.cfg[f.k]??'';el.oninput=()=>set(f.type==='number'?+el.value:el.value);el.onfocus=focus;el.onchange=commit}
  el.dataset.fu=n.u;el.dataset.fk=f.k;w.appendChild(el);
  el.addEventListener('pointerdown',e=>e.stopPropagation());el.addEventListener('keydown',e=>e.stopPropagation());
  return w;
}
function syncField(u,k,src){document.querySelectorAll(`[data-fu="${u}"][data-fk="${k}"]`).forEach(el=>{if(el===src)return;const v=node(u).cfg[k]??'';if(el.classList.contains('emo-sel'))el.textContent=v;else el.value=v})}

function draw(){
  world.querySelectorAll('.node').forEach(e=>e.remove());
  nodes.forEach(n=>{
    const b=B[n.id];if(!b)return;const r=results[n.u];
    const e=document.createElement('div');e.className='node c-'+b.c+(r?' '+r.status:'')+(sel===n.u?' sel':'');e.id='n'+n.u;e.style.left=n.x+'px';e.style.top=n.y+'px';
    e.innerHTML=`<div class="hd"><span class="ni">${b.i}</span><span class="nm">${esc(b.n)}</span><button class="x" title="Delete block" aria-label="Delete ${esc(b.n)}">✕</button></div><div class="bd"></div><div class="ft"><span>${esc(TG(n.id))}</span><span class="st">${r?(r.status==='ok'?r.ms+' ms':r.status==='skip'?'skipped':'error'):''}</span></div><i class="port in" title="Input"></i><i class="port out${pend===n.u?' pend':''}" title="Output: drag to another block"></i>${r?`<span class="badge-s">${r.status==='ok'?'✓':r.status==='skip'?'–':'!'}</span>`:''}`;
    const bd=e.querySelector('.bd');(b.f||[]).filter(f=>f.inline).forEach(f=>bd.appendChild(fieldEl(n,f,'node')));
    const hd=e.querySelector('.hd');
    e.addEventListener('pointerdown',ev=>{if(!ev.target.closest('.port,.fld,.x'))select(n.u)});
    hd.onpointerdown=ev=>{if(ev.target.closest('.x'))return;ev.preventDefault();hd.setPointerCapture(ev.pointerId);
      const [wx,wy]=toWorld(ev.clientX,ev.clientY),ox=wx-n.x,oy=wy-n.y,s0=snapshot();let mv=false;
      hd.onpointermove=m=>{const [mx,my]=toWorld(m.clientX,m.clientY);const nx=Math.round(mx-ox),ny=Math.round(my-oy);if(!mv&&Math.abs(nx-n.x)+Math.abs(ny-n.y)<3)return;mv=true;n.x=nx;n.y=ny;e.style.left=n.x+'px';e.style.top=n.y+'px';wires()};
      hd.onpointerup=()=>{hd.onpointermove=hd.onpointerup=null;if(mv){pushHist(s0);save()}else rob(b.i+' '+b.n+': '+b.t)}};
    e.querySelector('.x').onclick=ev=>{ev.stopPropagation();removeNode(n.u)};
    e.querySelector('.in').onclick=ev=>{ev.stopPropagation();if(pend){const f=pend;pend=null;if(!link(f,n.u))draw()}else rob('This is the ● INPUT dot. First tap an OUTPUT dot (right side) on another block.')};
    const o=e.querySelector('.out');
    o.onpointerdown=ev=>{ev.preventDefault();ev.stopPropagation();let mv=false,hover=null;const [sx,sy]=[ev.clientX,ev.clientY];
      const m=x=>{if(!mv&&Math.hypot(x.clientX-sx,x.clientY-sy)<5)return;mv=true;[tmp]=[{f:n.u,x:0,y:0}];[tmp.x,tmp.y]=toWorld(x.clientX,x.clientY);wires();
        const t=document.elementFromPoint(x.clientX,x.clientY)?.closest('.node');if(hover&&hover!==t)hover.classList.remove('target');hover=t&&t.id!=='n'+n.u?t:null;hover?.classList.add('target')};
      const u=x=>{removeEventListener('pointermove',m);removeEventListener('pointerup',u);tmp=null;hover?.classList.remove('target');
        const t=document.elementFromPoint(x.clientX,x.clientY)?.closest('.node');
        if(mv){if(t&&t.id!=='n'+n.u){pend=null;if(!link(n.u,+t.id.slice(1)))wires()}else wires()}
        else{pend=pend===n.u?null:n.u;rob(pend?'Output chosen! Now tap the left ● dot (or any part) of the next block ➡️':'Cancelled.');draw()}};
      addEventListener('pointermove',m);addEventListener('pointerup',u)};
    e.addEventListener('click',ev=>{if(pend&&pend!==n.u&&!ev.target.closest('.port,.x,.fld')){const f=pend;pend=null;if(!link(f,n.u))draw()}});
    world.appendChild(e);
  });
  $('empty').hidden=nodes.length>0;wires();codeView();
}

/* ---------------- palette ---------------- */
function drawPal(){
  const q=$('q').value.trim().toLowerCase(),p=$('pal');p.innerHTML='';
  CATS.forEach(([c,label,desc])=>{
    const ids=Object.keys(B).filter(id=>B[id].c===c&&(!q||(B[id].n+' '+B[id].t+' '+TG(id)).toLowerCase().includes(q)));if(!ids.length)return;
    const sec=document.createElement('div');sec.className='cat c-'+c;sec.innerHTML=`<div class="cat-h"><i></i>${label} <small>· ${desc}</small></div>`;
    const ch=document.createElement('div');ch.className='chips';
    ids.forEach(id=>{const b=document.createElement('button');b.className='chip c-'+c;b.draggable=true;b.title=B[id].t;
      b.innerHTML=`<span class="ci">${B[id].i}</span><span>${esc(B[id].n)}</span>${c==='cloud'?'<span class="cloudtag">'+(CLOUD.ai?'☁️':'💻')+'</span>':''}`;
      b.ondragstart=e=>{e.dataTransfer.setData('text/x-block',id);e.dataTransfer.effectAllowed='copy'};b.onclick=()=>smartAdd(id);ch.appendChild(b)});
    sec.appendChild(ch);p.appendChild(sec)});
  if(!p.children.length)p.innerHTML='<p class="pal-tip">No blocks match “'+esc(q)+'”.</p>';
}
$('q').oninput=drawPal;
cv.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('text/x-block')){e.preventDefault();cv.classList.add('dropping')}});
cv.addEventListener('dragleave',()=>cv.classList.remove('dropping'));
cv.addEventListener('drop',e=>{cv.classList.remove('dropping');const id=e.dataTransfer.getData('text/x-block');if(!B[id])return;e.preventDefault();const [x,y]=toWorld(e.clientX,e.clientY);const n=addNode(id,x-NW/2,y-20);select(n.u);rob(B[id].i+' '+B[id].n+': '+B[id].t)});

/* ---------------- cloud client ---------------- */
/* Desktop edition: no cloud. The Smart AI blocks always use the offline brain in blocks.js,
   so nothing a student types ever leaves this computer. */
async function cloud(){return null}
function listen(lang){return new Promise(res=>{
  const T=window.SpeechRecognition||window.webkitSpeechRecognition;tab('result');
  const ask=why=>{$('out').innerHTML=`<p><b>${esc(why)}</b></p><div class="ask"><input id="ti" placeholder="Type what you would say…" aria-label="Type what you would say"><button class="btn run" id="tb">Use this</button></div>`;
    const f=()=>res($('ti').value.trim());$('tb').onclick=f;$('ti').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')f()};$('ti').focus()};
  if(!T)return ask('This computer can’t listen right now. Type what you would say instead:');
  const r=new T();r.lang=lang||'en-US';r.interimResults=true;let done=false;$('out').innerHTML='<p class="rtext">🎤 Listening… speak now!</p><p class="hint" id="interim"></p>';
  r.onresult=e=>{const res0=e.results[e.results.length-1];if($('interim'))$('interim').textContent=res0[0].transcript;if(res0.isFinal){done=true;res(res0[0].transcript)}};
  r.onerror=e=>{if(done)return;done=true;const m={'not-allowed':'🔒 The microphone is blocked. Ask your teacher, or type instead:','service-not-allowed':'🔒 Speech service is blocked here. Type instead:','no-speech':'🤫 I heard nothing. Type it instead:','audio-capture':'🎤 No microphone found. Type instead:','network':'🌐 Listening needs the internet on this computer. Type what you would say instead:'};ask(m[e.error]||'Mic error ('+e.error+'). Type instead:')};
  r.onend=()=>{if(!done){done=true;ask('🤫 I heard nothing. Type it instead:')}};
  try{r.start()}catch(e){ask('Could not start the microphone. Type instead:')}})}

/* ---------------- engine ---------------- */
function topo(){const indeg={},order=[];nodes.forEach(n=>indeg[n.u]=0);edges.forEach(e=>{if(indeg[e.t]!=null)indeg[e.t]++});
  const q=nodes.filter(n=>!indeg[n.u]).sort((a,b)=>a.y-b.y||a.x-b.x).map(n=>n.u);
  while(q.length){const u=q.shift();order.push(u);edges.filter(e=>e.f===u).sort((a,b)=>node(a.t).y-node(b.t).y).forEach(e=>{if(--indeg[e.t]===0)q.push(e.t)})}
  return order}
function merge(list){if(!list.length)return{};if(list.length===1)return structuredClone(list[0]);
  const d={},parts=[];list.forEach(p=>{for(const k in p){if(k==='text')parts.push(p.text);else if(k==='parts')continue;else if(Array.isArray(p[k])&&Array.isArray(d[k]))d[k]=[...new Set([...d[k],...p[k]])];else d[k]=structuredClone(p[k])}});
  if(parts.length){d.parts=parts;d.text=parts.join(' ')}return d}
function packet(i){return new Promise(r=>{const p=$('w'+i);if(!p||reduced)return r();const L=p.getTotalLength(),c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('r',8);c.setAttribute('class','pkt');svg.appendChild(c);const t0=performance.now(),dur=Math.max(120,SPD*1.4);
  (function f(t){const k=Math.min(1,(t-t0)/dur),q=p.getPointAtLength(L*k);c.setAttribute('cx',q.x);c.setAttribute('cy',q.y);k<1?requestAnimationFrame(f):(c.remove(),r())})(t0)})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const snapData=d=>{const o={};for(const k in d)if(!['raw'].includes(k)||d[k])o[k]=d[k];return o};

async function run(stepMode=false){
  if(running){if(stepWait){const f=stepWait;stepWait=null;f()}return}
  if(!nodes.length){rob('Add some blocks first! 🧩');toast('Add some blocks first');return}
  running=true;const rid=++RID;results={};pend=null;draw();setRunUI(true,stepMode);
  $('log').innerHTML='';$('logCount').textContent='';$('logCount').classList.remove('bad');
  $('out').innerHTML='<p class="hint">Running…</p>';tab(stepMode?'log':'result');
  const outs=[],data={},order=topo();let errors=0,i=0;
  for(const u of order){
    if(rid!==RID)return;const n=node(u),b=B[n.id],el=$('n'+u);i++;
    const ins=edges.map((e,ix)=>({...e,ix})).filter(e=>e.t===u);
    const blocked=ins.filter(e=>results[e.f]?.status!=='ok');
    if(ins.length&&blocked.length===ins.length){results[u]={status:'skip',msg:'Skipped: the block before it did not finish.',ms:0};logRow(n,results[u]);el?.classList.add('skip');continue}
    await Promise.all(ins.filter(e=>results[e.f]?.status==='ok').map(e=>packet(e.ix)));
    if(rid!==RID)return;
    el?.classList.add('active');
    if(stepMode){rob('⏸ Next up: '+b.i+' '+b.n+'. Press ⏭ Next to run it.');await new Promise(r=>stepWait=r);if(rid!==RID)return}
    const d=merge(ins.filter(e=>results[e.f]?.status==='ok').map(e=>data[e.f]));
    const notes=[];const ctx={cloud:(t,x,o)=>cloud(t,x,o,m=>notes.push(m)),listen,emit:o=>outs.push({...o,from:b}),note:m=>notes.push(m)};
    const t0=performance.now();let r;
    try{const msg=await b.run(d,n.cfg,ctx);r={status:'ok',msg,ms:Math.round(performance.now()-t0),data:snapData(d),notes};data[u]=d}
    catch(e){if(e instanceof Skip)r={status:'skip',msg:e.message,ms:Math.round(performance.now()-t0),notes};else{errors++;r={status:'bad',msg:e.message||String(e),ms:0,notes}}}
    if(rid!==RID)return;
    results[u]=r;logRow(n,r);
    if(el){el.classList.remove('active');el.classList.add(r.status);el.querySelector('.st').textContent=r.status==='ok'?r.ms+' ms':r.status==='skip'?'skipped':'error';
      el.insertAdjacentHTML('beforeend',`<span class="badge-s">${r.status==='ok'?'✓':r.status==='skip'?'–':'!'}</span>`)}
    if(r.status==='bad')rob('Oops! '+b.i+' '+b.n+': '+r.msg);
    if(sel===u)inspector();
    if(!stepMode)await sleep(SPD);
  }
  running=false;setRunUI(false);wires();
  if(!errors){award('run');if(stepMode)award('stepper');
    if(cur==='free'&&outs.length&&order.length>=3&&edges.length>=2){const first=!S.done.free;S.done.free=true;save();award('inventor');if(first)rob('🧪 Great invention! Free Build counts as done.')}}
  if(errors){$('logCount').textContent=errors;$('logCount').classList.add('bad')}else $('logCount').textContent=order.length;
  showOutputs(outs,errors);
  const isolated=nodes.length>1&&nodes.filter(n=>!edges.some(e=>e.f===n.u||e.t===n.u));
  if(isolated&&isolated.length)toast(isolated.length+' block'+(isolated.length>1?'s are':' is')+' not connected with arrows');
  if(!errors){const m=mission(),c=chain();if(m.s.length&&c.join()===m.s.join()&&nodes.length===c.length)win();else if(!outs.length)rob('It worked! Add an Output block (Show or Speak) to see a result.');else rob('✨ Done! Click any block to see the data it made.')}
  if(sel!==null)inspector();
}
function setRunUI(on,stepMode){$('run').classList.toggle('busy',on);$('run').innerHTML=on?'<span aria-hidden="true">⏳</span> Running':'<span aria-hidden="true">▶</span> Run';$('stepTxt').textContent=on&&stepMode?'Next':'Step'}
function stop(){RID++;running=false;if(stepWait){stepWait=null}try{speechSynthesis.cancel()}catch(e){}setRunUI(false);document.querySelectorAll('.node.active').forEach(e=>e.classList.remove('active'));svg.querySelectorAll('.pkt').forEach(c=>c.remove());$('out').innerHTML='<p class="hint">⏹ Stopped.</p>';rob('Stopped. Press ▶ Run to go again.')}
function logRow(n,r){const b=B[n.id],li=document.createElement('li');li.className=r.status;
  const ic={ok:'✅',bad:'⚠️',skip:'⏭️'}[r.status];
  li.innerHTML=`<span>${ic}</span><span class="lm">${b.i} <b>${esc(b.n)}</b> — ${esc(r.msg)}</span><span class="lt">${r.status==='ok'?r.ms+' ms':''}</span>`+
    (r.notes&&r.notes.length?`<span class="lg">${r.notes.map(esc).join('<br>')}</span>`:'')+
    (r.data?`<details class="lg"><summary>Data after this step</summary><pre>${esc(JSON.stringify(r.data,null,1))}</pre></details>`:'');
  li.onclick=e=>{if(!e.target.closest('details'))select(n.u)};$('log').appendChild(li);$('pane-log').scrollTop=1e9}
function showOutputs(outs,errors){
  if(!outs.length){$('out').innerHTML=errors?'<p class="hint">Something is missing. Open the 🔍 Steps tab to read the ⚠️ tip.</p>':'<p class="hint">Done! Add an Output block (Show Text, Speak, Chart…) to see a result here.</p>';return}
  $('out').innerHTML=outs.map(o=>{const k=`<div class="rk">${o.from.i} ${esc(o.from.n)}</div>`;
    switch(o.kind){
      case'text':return`<div class="ritem">${k}<div class="rtext">${esc(o.text)}</div></div>`;
      case'emoji':return`<div class="ritem">${k}<div class="remoji">${o.emojis.join(' ')}</div></div>`;
      case'stats':return`<div class="ritem">${k}<dl class="rstats">${o.rows.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${typeof b==='string'&&b.includes('<code>')?b:esc(b)}</dd>`).join('')}</dl></div>`;
      case'chart':{const mx=Math.max(...o.bars.map(b=>b[1]));return`<div class="ritem">${k}<div class="rk">${esc(o.title)}</div><div class="rchart">${o.bars.map(([l,v],i)=>`<span>${esc(l)}</span><div class="bar" style="width:${Math.max(4,v/mx*100)}%;animation-delay:${i*60}ms"></div><b>${v}</b>`).join('')}</div></div>`}
      case'cloud':{const mx=o.words[0][1],pal=['var(--ai)','var(--cloud)','var(--input)','var(--output)','var(--process-d)'];return`<div class="ritem">${k}<div class="rcloud">${o.words.map(([w,v],i)=>`<span style="font-size:${14+Math.round(v/mx*26)}px;color:${pal[i%pal.length]}">${esc(w)}</span>`).join('')}</div></div>`}
      case'speak':return`<div class="ritem">${k}<div class="rtext">🔊 “${esc(o.text)}”</div></div>`;
      default:return`<div class="ritem">${k}<div>${esc(o.text)}</div></div>`}}).join('');
}
function chain(){const root=nodes.filter(n=>!edges.some(e=>e.t===n.u));if(root.length!==1)return[];const c=[],seen=new Set();let u=root[0].u;
  while(u&&!seen.has(u)){seen.add(u);c.push(node(u).id);const out=edges.filter(e=>e.f===u);if(out.length>1)return[];u=out[0]?.t}return c}
function win(){const m=mission();const first=!S.done[cur];S.done[cur]=true;save();progress();inspector();checkBadges();
  rob('🎉 Mission complete! You built a real AI pipeline!'+(first?' ⭐ +1 star':''));
  if(reduced)return;for(let i=0;i<26;i++){const s=document.createElement('span');s.className='cf';s.textContent=['⭐','🎉','✨','🤖','🏆'][i%5];s.style.left=Math.random()*100+'vw';s.style.animationDelay=Math.random()*.8+'s';document.body.appendChild(s);setTimeout(()=>s.remove(),3200)}void m}

/* ---------------- inspector ---------------- */
function inspector(){
  const box=$('insp');const close='<button class="btn icon ins-close" id="insClose" aria-label="Close panel">✕</button>';
  if(sel!==null&&node(sel)){const n=node(sel),b=B[n.id],r=results[n.u];
    box.innerHTML=`<div class="ins c-${b.c}"><div class="ins-hd"><span class="ii">${b.i}</span><div class="grow"><h2>${esc(b.n)}</h2><small>${CATS.find(c=>c[0]===b.c)[1]} block</small></div>${close}</div>
      <p>${esc(b.t)}</p><div class="tech"><b>${esc(TG(n.id))}</b>${esc(LG(n.id))}</div><div id="insF"></div>
      <h3>Last run</h3><div class="lastrun">${r?`<b>${{ok:'✅ Worked',bad:'⚠️ Problem',skip:'⏭️ Skipped'}[r.status]}</b>${r.ms?' · '+r.ms+' ms':''}<div>${esc(r.msg)}</div>${(r.notes||[]).map(x=>'<div class="hint">'+esc(x)+'</div>').join('')}${r.data?'<pre>'+esc(JSON.stringify(r.data,null,1))+'</pre>':''}`:'<span class="hint">Press ▶ Run to see what this block makes.</span>'}</div>
      <div class="row"><button class="btn" id="insDup">⧉ Duplicate</button><button class="btn" id="insDel">🗑 Delete</button></div></div>`;
    const F=$('insF');if(b.f&&b.f.length){F.innerHTML='<h3>Settings</h3>';b.f.forEach(f=>F.appendChild(fieldEl(n,f,'ins')))}
    $('insDup').onclick=()=>dupNode(n.u);$('insDel').onclick=()=>removeNode(n.u);
  }else{const m=mission(),c=new Set(nodes.map(n=>n.id));
    const pairs=new Set(edges.map(e=>node(e.f)?.id+'>'+node(e.t)?.id));
    box.innerHTML=`<div class="ins"><div class="ins-hd c-ai" style="--c:var(--panel2);--cd:var(--line);--on:var(--ink)"><span class="ii">${m.e.split(/(?=→)/)[0]}</span><div class="grow"><h2>${esc(m.n)}</h2><small>Mission ${P.indexOf(m)+1} of ${P.length}</small></div>${close}</div>
      ${S.done[cur]?'<span class="done-badge">⭐ Completed</span>':''}<p class="goal">${esc(m.m)}</p>
      ${m.s.length?`<h3>Recipe — blocks in this order</h3><ol class="recipe">${m.s.map((id,i)=>{const has=c.has(id),lk=i<m.s.length-1?pairs.has(id+'>'+m.s[i+1]):null;
        return`<li class="c-${B[id].c} ${has?'hit':'missing'}"><span class="ri">${B[id].i}</span>${esc(B[id].n)}<span class="rs">${has?'✅':'—'}</span></li>`+(lk===null?'':`<div class="link ${lk?'ok':''}" title="${lk?'Connected':'Not connected yet'}"></div>`)}).join('')}</ol>`:'<p class="hint">No recipe. Mix any blocks and press Run!</p>'}
      <h3>Tips</h3><p class="hint">Click a block to change its settings and see the data it made. Drag from a block’s right ● dot to another block to connect them. One block can feed many blocks.</p></div>`;
  }
  $('insClose')&&($('insClose').onclick=()=>box.classList.remove('open'));
}

/* ---------------- code view (Python) ---------------- */
function codeView(){
  const order=topo();const lines=['# '+mission().n+' — generated by Ai Starter IDE','# Each block becomes one step. Data flows top to bottom.',''];
  if(!order.length)lines.push('# Add blocks to see code here.');
  order.forEach((u,i)=>{const n=node(u),b=B[n.id],ins=edges.filter(e=>e.t===u);
    lines.push(`# ${i+1}. ${b.n}`+(ins.length>1?'  (joins '+ins.map(e=>B[node(e.f).id].n).join(' + ')+')':''));
    if(ins.length>1)lines.push('parts = ['+ins.map(()=> 'text').join(', ')+']  # one text from each arrow');
    lines.push((b.py?b.py(n.cfg||{}):'# '+b.n),'')});
  $('code').innerHTML=lines.map(l=>{const e=esc(l);if(l.startsWith('#'))return'<span class="cm">'+e+'</span>';
    return e.replace(/(&quot;.*?&quot;|'[^']*')/g,'<span class="s">$1</span>').replace(/\b(if|not|return|for|in|import|open|print|join)\b/g,'<span class="kw">$1</span>')}).join('\n');
}
$('copyCode').onclick=async()=>{try{await navigator.clipboard.writeText($('code').textContent);toast('Code copied')}catch(e){toast('Copying was blocked by the browser',true)}};

/* ---------------- missions ---------------- */
function progress(){const total=P.filter(p=>p.s.length).length,d=P.filter(p=>p.s.length&&S.done[p.k]).length;$('progTxt').textContent=d+'/'+total;$('ring').style.strokeDashoffset=94.25*(1-d/total);$('prog').title=d+' of '+total+' missions completed';$('prog').setAttribute('aria-label',d+' of '+total+' missions completed')}
function openMission(k,{quiet}={}){
  if(k===cur&&nodes.length&&!quiet){closeDlg();return}
  save();cur=k;const bd=S.boards[k]||{nodes:[],edges:[]};nodes=(bd.nodes||[]).map(migrateNode);edges=(bd.edges||[]).filter(e=>nodes.some(n=>n.u===e.f)&&nodes.some(n=>n.u===e.t));
  uid=Math.max(0,...nodes.map(n=>n.u));sel=null;pend=null;results={};hist=[];fut=[];undoBtns();
  const m=mission();$('mEmoji').textContent=m.e.split(/(?=→)/)[0];$('mName').textContent=m.n;
  $('log').innerHTML='';$('logCount').textContent='';$('out').innerHTML='<p class="hint">Press ▶ Run to see the result.</p>';
  draw();inspector();progress();requestAnimationFrame(fit);save();closeDlg();
  rob('🎯 '+m.n+': '+m.m+(m.s.length?' Use: '+m.s.map(x=>B[x].i).join(' → '):''));
}
function missionsDlg(){
  const groups=[['all','All'],['todo','To do'],['done','Done ⭐']];let f='all';
  const render=()=>{$('dlgBody').innerHTML=`<h2>Missions</h2><p class="lead">Each mission is a real AI pipeline. Build it block by block, then press Run. ${P.filter(p=>S.done[p.k]).length} done so far.</p>
    <div class="mfilter">${groups.map(([k,l])=>`<button class="btn ${k===f?'act':''}" data-f="${k}">${l}</button>`).join('')}</div>
    <div class="mgrid">${P.map((p,i)=>({p,i})).filter(({p})=>f==='all'||(f==='done')===!!S.done[p.k]).map(({p,i})=>`<button class="mcard ${p.k===cur?'cur':''}" data-k="${p.k}"><span class="me">${p.e}</span><span class="mn">${i+1}. ${esc(p.n)}</span><span class="md">${esc(p.m)}</span>${S.done[p.k]?'<span class="mt">⭐ Completed</span>':''}</button>`).join('')}</div>`;
    $('dlgBody').querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{f=b.dataset.f;render()});
    $('dlgBody').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>openMission(b.dataset.k,{quiet:true}))};
  render();$('dlg').showModal();
}
function buildForMe(){
  const m=mission();const s=m.s.length?m.s:['rand','clean','tok','chart'];
  mutate(()=>{nodes=[];edges=[];results={};
    s.forEach((id,i)=>{const cfg=Object.assign(defaults(id),(MISSION_DEFAULTS[cur]||{})[id]||{});if(id==='emojipick')cfg.emojis='😊❤️🎉';const narrow=cv.clientWidth<620;nodes.push({u:++uid,id,x:narrow?20+(i%2)*230:20+i*240,y:narrow?20+i*120:40+(i%2)*60,cfg})});
    for(let i=0;i<nodes.length-1;i++)edges.push({f:nodes[i].u,t:nodes[i+1].u})});
  requestAnimationFrame(fit);rob('Here it is! Press ▶ Run and watch the data fly along the arrows 🚀');
}
function check(){const m=mission();sel=null;markSel();inspector();if(innerWidth<=1180)$('insp').classList.add('open');
  if(!m.s.length){rob('🧪 Free Build has no checklist. Just press Run and explore!');return}
  const c=chain();if(c.join()===m.s.join()&&nodes.length===c.length){rob('🎉 Perfect! Press ▶ Run.');return}
  const miss=m.s.filter(id=>!nodes.some(n=>n.id===id));const extra=nodes.filter(n=>!m.s.includes(n.id));
  rob(miss.length?'Not yet. You still need: '+miss.map(id=>B[id].i+' '+B[id].n).join(', ')+'.':extra.length?'Remove the extra blocks: '+[...new Set(extra.map(n=>B[n.id].i+' '+B[n.id].n))].join(', ')+'.':'All the blocks are here! Now join them with arrows in the recipe order.')}

/* ---------------- sharing, import/export ---------------- */
const b64u={enc:u8=>btoa(String.fromCharCode(...u8)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),dec:s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))};
async function pack(o){const raw=new TextEncoder().encode(JSON.stringify(o));
  if(window.CompressionStream){const z=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());return'z'+b64u.enc(z)}return'j'+b64u.enc(raw)}
async function unpack(s){const bytes=b64u.dec(s.slice(1));const raw=s[0]==='z'?new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()):bytes;return JSON.parse(new TextDecoder().decode(raw))}
const projectObj=()=>({v:2,title:mission().n,mission:cur,nodes,edges});
function loadProject(o,label){
  if(!o||!Array.isArray(o.nodes)||!o.nodes.every(n=>B[n.id]))throw new Error('not a project');
  const k=P.some(p=>p.k===o.mission)?o.mission:'free';
  if(k!==cur)openMission(k,{quiet:true});
  pushHist();nodes=o.nodes.map(migrateNode);edges=(o.edges||[]).filter(e=>nodes.some(n=>n.u===+e.f)&&nodes.some(n=>n.u===+e.t)).map(e=>({f:+e.f,t:+e.t}));uid=Math.max(0,...nodes.map(n=>n.u));results={};sel=null;
  draw();inspector();save();requestAnimationFrame(fit);rob(label);
}
function exportJson(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(projectObj(),null,1)],{type:'application/json'}));a.download=(mission().n.replace(/\W+/g,'-').toLowerCase()||'project')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Project exported')}
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{loadProject(JSON.parse(r.result),'📂 Project loaded!')}catch(x){toast('That file is not an Ai Starter project',true)}};r.readAsText(f);e.target.value=''};
function exportSvg(){if(!nodes.length){toast('The board is empty');return}
  const css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim();
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;nodes.forEach(n=>{x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x+NW);y1=Math.max(y1,n.y+($('n'+n.u)?.offsetHeight||90))});
  const pad=30,W=x1-x0+pad*2,H=y1-y0+pad*2;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x0-pad} ${y0-pad} ${W} ${H}" font-family="Lexend,system-ui,sans-serif"><rect x="${x0-pad}" y="${y0-pad}" width="${W}" height="${H}" fill="${v('--paper')}"/>`;
  edges.forEach(e=>s+=`<path d="${curve(portPos(e.f,'out'),portPos(e.t,'in'))}" fill="none" stroke="${v('--wire')}" stroke-width="3.5" stroke-linecap="round"/>`);
  nodes.forEach(n=>{const b=B[n.id],h=$('n'+n.u)?.offsetHeight||90,c=v('--'+b.c),cd=v('--'+b.c+'-d');
    s+=`<rect x="${n.x}" y="${n.y+5}" width="${NW}" height="${h}" rx="14" fill="${cd}"/><rect x="${n.x}" y="${n.y}" width="${NW}" height="${h}" rx="14" fill="${v('--panel')}" stroke="${c}" stroke-width="2"/><path d="M${n.x} ${n.y+14}a14 14 0 0 1 14-14h${NW-28}a14 14 0 0 1 14 14v18h-${NW}z" fill="${c}"/><text x="${n.x+10}" y="${n.y+22}" font-size="13" font-weight="600" fill="${b.c==='process'?'#2A1C00':'#fff'}">${b.i} ${esc(b.n)}</text><text x="${n.x+10}" y="${n.y+h-10}" font-size="11" fill="${v('--mut')}">${esc(TG(n.id))}</text>`});
  s+='</svg>';const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));a.download='my-ai-pipeline.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Picture saved')}
function tidy(){mutate(()=>{const lv={},dep=u=>lv[u]??(lv[u]=1+Math.max(-1,...edges.filter(e=>e.t===u).map(e=>dep(e.f)))),rows={};
  topo().forEach(u=>{const n=node(u),l=dep(u);n.x=20+l*240;n.y=30+(rows[l]=(rows[l]??-1)+1)*190})});requestAnimationFrame(fit);rob('Tidied up! 🧭')}

/* ---------------- dialogs, menus, command palette ---------------- */
function closeDlg(){if($('dlg').open)$('dlg').close()}
function glossary(){$('dlgBody').innerHTML='<h2>Tech words</h2><p class="lead">The real names engineers use for each block.</p><div class="gl">'+Object.keys(B).map(id=>`<div><b>${B[id].i} ${esc(B[id].n)}</b> <small>— ${esc(TG(id))}</small><br>${esc(LG(id))}</div>`).join('')+'</div>';$('dlg').showModal()}
function keysDlg(){const k=[['Ctrl + Enter','Run'],['F10','Step one block'],['Esc','Stop / close / deselect'],['Ctrl + K','Find a block or action'],['Ctrl + Z','Undo'],['Ctrl + Shift + Z','Redo'],['Delete','Delete selected block'],['Ctrl + D','Duplicate selected block'],['Ctrl + C / V','Copy / paste block'],['Shift + 1','Fit everything in view'],['Ctrl + scroll','Zoom'],['Drag empty space','Move around the board']];
  $('dlgBody').innerHTML='<h2>Keyboard shortcuts</h2><p class="lead">On a Mac use ⌘ instead of Ctrl.</p><div class="keys">'+k.map(([a,b])=>`<span>${a.split(' + ').map(x=>'<kbd>'+x+'</kbd>').join(' + ')}</span><span>${b}</span>`).join('')+'</div>';$('dlg').showModal()}
function cloudDlg(){$('dlgBody').innerHTML=`<h2>About the AI blocks 💻</h2><p class="lead">Every block runs right here on this computer, even with the internet off. Nothing you type is sent anywhere.</p><p>The blue <b>Smart AI</b> blocks (Chatbot, Summary, Translate, Story Writer, Explain Simply, Change the Style, Smart Feeling) use a small <b>offline brain</b> made of rules and dictionaries. Big online AIs work in the same way, but they learned from far more examples, so their answers are smarter.</p><p class="hint">Even so, never type personal details like your address, phone number or passwords into an AI block, here or anywhere else.</p>`;$('dlg').showModal()}
function theme(){const r=document.documentElement,c=r.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');r.dataset.theme=S.theme=c==='dark'?'light':'dark';save();document.querySelector('meta[name=theme-color]').content=getComputedStyle(r).getPropertyValue('--paper').trim()}
const ACTS={undo,redo,cloud:()=>cloudDlg(),cmd:()=>cmdOpen(),tidy,fit,export:exportJson,import:()=>$('file').click(),png:exportSvg,glossary,keys:keysDlg,theme,
  clear:()=>{if(!nodes.length)return;mutate(()=>{nodes=[];edges=[];sel=null;results={}});$('log').innerHTML='';$('out').innerHTML='<p class="hint">Press ▶ Run to see the result.</p>';toast('Board cleared. Press Ctrl+Z to undo.')},
  reset:()=>{if(confirm('Delete all your boards, stars, badges and quiz answers on this computer? This can’t be undone. (Missions your teacher has already seen stay in their report.)')){localStorage.removeItem(LS);S=load();S.theme=document.documentElement.dataset.theme;openMission('m1',{quiet:true});renderBadges();toast('All progress reset')}}};
const menu=$('moreMenu'),mb=$('moreBtn');
const menuOpen=o=>{menu.hidden=!o;mb.setAttribute('aria-expanded',o);if(o)menu.querySelector('button').focus()};
mb.onclick=e=>{e.stopPropagation();menuOpen(menu.hidden)};
menu.onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;menuOpen(false);ACTS[b.dataset.act]()};
document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest('.menu-wrap'))menuOpen(false)});
menu.addEventListener('keydown',e=>{const items=[...menu.querySelectorAll('button')],i=items.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();items[(i+1)%items.length].focus()}if(e.key==='ArrowUp'){e.preventDefault();items[(i-1+items.length)%items.length].focus()}if(e.key==='Escape'){menuOpen(false);mb.focus()}});

let cmdItems=[],cmdIx=0;
function cmdOpen(){$('cmdQ').value='';cmdRender();$('cmd').showModal();$('cmdQ').focus()}
function cmdRender(){const q=$('cmdQ').value.trim().toLowerCase();
  const acts=[['▶','Run the pipeline',()=>run()],['⏭','Step through one block at a time',()=>run(true)],['🪄','Build this mission for me',buildForMe],['✅','Check my mission',check],['🎯','Choose a mission',missionsDlg],['📖','Open the study guide',()=>showView('learn')],['❓','Take the quiz',()=>showView('quiz')],['🏅','See my badges',()=>showView('badges')],['🧭','Tidy up blocks',tidy],['🔍','Fit everything in view',fit],['⬇','Export project',exportJson],['📂','Import project',()=>$('file').click()],['🌓','Light / dark',theme],['📚','Tech words',glossary]];
  cmdItems=[...Object.keys(B).map(id=>({i:B[id].i,l:'Add '+B[id].n,s:CATS.find(c=>c[0]===B[id].c)[1],c:B[id].c,f:()=>smartAdd(id),k:(B[id].n+' '+TG(id)+' '+B[id].c).toLowerCase()})),...acts.map(([i,l,f])=>({i,l,s:'Action',f,k:l.toLowerCase()}))].filter(x=>!q||q.split(/\s+/).every(w=>x.k.includes(w)||x.l.toLowerCase().includes(w))).slice(0,40);
  cmdIx=0;cmdPaint()}
function cmdPaint(){$('cmdList').innerHTML=cmdItems.map((x,i)=>`<li role="option" data-i="${i}" aria-selected="${i===cmdIx}" class="${x.c?'c-'+x.c:''}">${x.c?'<span class="sw"></span>':''}<span>${x.i}</span>${esc(x.l)}<small>${esc(x.s)}</small></li>`).join('')||'<li>No matches</li>';
  $('cmdList').querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})}
$('cmdQ').oninput=cmdRender;
$('cmdQ').onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();cmdIx=Math.min(cmdItems.length-1,cmdIx+1);cmdPaint()}else if(e.key==='ArrowUp'){e.preventDefault();cmdIx=Math.max(0,cmdIx-1);cmdPaint()}else if(e.key==='Enter'){e.preventDefault();const x=cmdItems[cmdIx];if(x){$('cmd').close();x.f()}}};
$('cmdList').onclick=e=>{const li=e.target.closest('[data-i]');if(li){$('cmd').close();cmdItems[+li.dataset.i].f()}};
$('cmd').addEventListener('click',e=>{if(e.target===$('cmd'))$('cmd').close()});
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg'))closeDlg()});

/* ---------------- drawer tabs & sheets ---------------- */
function tab(name){document.querySelectorAll('.dtab').forEach(b=>{const on=b.dataset.tab===name;b.classList.toggle('act',on);b.setAttribute('aria-selected',on)});document.querySelectorAll('.dpane').forEach(p=>p.classList.toggle('act',p.id==='pane-'+name));$('drawer').classList.remove('min');$('drawerToggle').textContent='▾'}
document.querySelectorAll('.dtab').forEach(b=>b.onclick=()=>{tab(b.dataset.tab);if(b.dataset.tab==='code')award('coder')});
$('drawerToggle').onclick=()=>{const m=$('drawer').classList.toggle('min');$('drawerToggle').textContent=m?'▴':'▾';$('drawerToggle').setAttribute('aria-label',m?'Expand panel':'Collapse panel')};
function closeSheets(){$('palette').classList.remove('open')}
$('palOpen').onclick=()=>$('palette').classList.add('open');$('palClose').onclick=closeSheets;

/* ---------------- views: Build · Learn · Quiz · Badges ---------------- */
let curView='build';
const VIEWS=['build','learn','quiz','badges'];
function showView(v){
  if(!VIEWS.includes(v))v='build';if(v!=='build'&&running)stop();
  curView=v;document.body.dataset.view=v;closeDlg();
  document.querySelectorAll('.vtab').forEach(b=>{const on=b.dataset.view===v;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  $('layout').hidden=v!=='build';VIEWS.slice(1).forEach(x=>$('v-'+x).hidden=x!==v);
  if(v==='learn')renderLesson();else if(v==='quiz')renderQuiz();else if(v==='badges')renderBadges();
  else requestAnimationFrame(()=>{wires();if(nodes.length)fit()});
}
const vtabs=[...document.querySelectorAll('.vtab')];
vtabs.forEach((b,i)=>{b.onclick=()=>showView(b.dataset.view);
  b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(e.key==='Home'||e.key==='End'||d){e.preventDefault();
    const n=e.key==='Home'?0:e.key==='End'?vtabs.length-1:(i+d+vtabs.length)%vtabs.length;vtabs[n].focus();showView(vtabs[n].dataset.view)}}});

/* ---------------- badges ---------------- */
function award(k,quiet){if(S.badges[k]||!BADGES.some(b=>b[0]===k))return;S.badges[k]=Date.now();save();
  if(!quiet){const b=BADGES.find(x=>x[0]===k);toast('🏅 Badge earned: '+b[1]+' '+b[2])}
  if(curView==='badges')renderBadges()}
function checkBadges(quiet){
  const n=P.filter(p=>p.s.length&&S.done[p.k]).length,all=P.filter(p=>p.s.length).length;
  [[1,'first'],[5,'five'],[10,'ten'],[20,'twenty'],[all,'all']].forEach(([t,k])=>{if(n>=t)award(k,quiet)});
  if(VOICE_MISSIONS.some(k=>S.done[k]))award('voice',quiet);
  for(const k in BADGE_SETS)if(BADGE_SETS[k].every(m=>S.done[m]))award(k,quiet);
  if(S.done.free)award('inventor',quiet);
  if(LESSONS.every((L,i)=>S.read[i]))award('bookworm',quiet);
  if((S.quiz.best||0)>=QUIZ_PASS)award('quiz',quiet);
}
function renderBadges(){
  const got=BADGES.filter(b=>S.badges[b[0]]).length;$('xp').textContent='⭐ '+got+' / '+BADGES.length+' badges';
  $('badges').innerHTML=BADGES.map(([k,e,n,how])=>{const on=!!S.badges[k];
    return`<div class="bdg ${on?'':'no'}" role="group" aria-label="${esc(n)}: ${on?'earned':'not earned yet'}"><div class="e" aria-hidden="true">${e}</div><div><b>${esc(n)}</b><span class="hint">${esc(how)}</span>${on?'<span class="earned">✔ Earned</span>':''}</div></div>`}).join('');
  $('mlist').innerHTML=P.map((p,i)=>`<button class="mrow ${S.done[p.k]?'ok':''}" data-k="${p.k}"><span class="mnum">${i+1}</span><span class="me" aria-hidden="true">${p.e}</span><span class="mn">${esc(p.n)}</span><span class="mst">${S.done[p.k]?'⭐ Done':'Not yet'}</span></button>`).join('');
  $('mlist').querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{showView('build');openMission(b.dataset.k,{quiet:true})});
}

/* ---------------- study guide ---------------- */
let curL=0;
function lessonHTML(L,i){const m=P.find(p=>p.k===L[3]);
  return`<div class="hint">Topic ${i+1} of ${LESSONS.length}</div><h2 class="lt"><span aria-hidden="true">${L[0]}</span> ${esc(L[1])}</h2>${L[2]}
    <div class="remember"><b>Remember:</b> ${esc(L[4])}</div>${m?`<p class="hint">Mission to try: ${m.e} <b>${esc(m.n)}</b> — ${esc(m.m)}</p>`:''}`}
function renderLesson(){
  const nav=$('lnav');const read=LESSONS.filter((L,i)=>S.read[i]).length;$('lcount').textContent=read+' of '+LESSONS.length+' topics read';
  nav.innerHTML=LESSONS.map((L,i)=>`<button class="${i===curL?'on':''}" data-i="${i}" aria-current="${i===curL?'true':'false'}"><span aria-hidden="true">${L[0]}</span><span class="lt2">${i+1}. ${esc(L[1])}</span>${S.read[i]?'<span class="ck" aria-label="read">✔</span>':''}</button>`).join('');
  nav.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{curL=+b.dataset.i;renderLesson();$('lesson').focus()});
  const L=LESSONS[curL];
  $('lesson').innerHTML=lessonHTML(L,curL)+`<div class="row lrow">${curL>0?'<button class="btn" id="prevL">← Back</button>':''}<button class="btn run" id="tryIt">▶ Try it in the lab</button>${curL<LESSONS.length-1?'<button class="btn" id="nextL">Next topic →</button>':''}</div>`;
  $('tryIt').onclick=()=>{showView('build');openMission(L[3],{quiet:true})};
  if($('prevL'))$('prevL').onclick=()=>{curL--;renderLesson();$('lesson').focus()};
  if($('nextL'))$('nextL').onclick=()=>{curL++;renderLesson();$('lesson').focus()};
  if(!S.read[curL]){S.read[curL]=1;save();checkBadges()}
}
$('printGuide').onclick=()=>{
  $('printArea').innerHTML=`<h1>🤖 AI Starter IDE · Class 3 study guide</h1>`+LESSONS.map((L,i)=>`<section>${lessonHTML(L,i)}</section>`).join('')+
    `<section><h2>📚 Tech words</h2>${Object.keys(B).map(id=>`<p><b>${B[id].i} ${esc(B[id].n)}</b> (${esc(TG(id))}): ${esc(B[id].t)}</p>`).join('')}</section>`;
  print()};

/* ---------------- quiz ---------------- */
function renderQuiz(){
  const A=S.quiz.answers;let score=0,done=0;
  $('quiz').innerHTML=QUIZ.map((q,i)=>{const order=q[1].map((t,j)=>j);for(let s=order.length-1;s>0;s--){const r=(i*7+s*3)%(s+1);[order[s],order[r]]=[order[r],order[s]]}
    const ans=A[i];if(ans!==undefined){done++;if(ans===q[2])score++}
    return`<li class="q"><fieldset><legend>${esc(q[0])}</legend>${order.map(j=>{const cls=ans===undefined?'':j===q[2]?' right':j===ans?' wrong':'';
      return`<button class="opt${cls}" data-q="${i}" data-a="${j}" ${ans!==undefined?'disabled':''} aria-pressed="${ans===j}">${esc(q[1][j])}${ans!==undefined&&j===q[2]?' <span aria-label="right answer">✅</span>':ans===j?' <span aria-label="your answer">❌</span>':''}</button>`}).join('')}
      ${ans!==undefined?`<p class="expl" role="status">${ans===q[2]?'✅ Right! ':'Not quite. '}${esc(q[3])}</p>`:''}</fieldset></li>`}).join('');
  $('quiz').querySelectorAll('.opt:not(:disabled)').forEach(b=>b.onclick=()=>{const i=+b.dataset.q;A[i]=+b.dataset.a;save();renderQuiz();$('quiz').children[i]?.querySelector('.expl')?.focus?.()});
  if(done===QUIZ.length){S.quiz.best=Math.max(S.quiz.best||0,score);save();checkBadges()}
  $('qscore').textContent=`Score: ${score} / ${QUIZ.length}`+(done===QUIZ.length?(score>=QUIZ_PASS?' 🏆 Well done!':' — try again!'):` · ${QUIZ.length-done} left`)+(S.quiz.best?` · Best: ${S.quiz.best}`:'');
}
$('qreset').onclick=()=>{S.quiz.answers={};save();renderQuiz();$('v-quiz').scrollTop=0};

/* ---------------- wiring up buttons & keys ---------------- */
$('run').onclick=()=>run(false);
$('step').onclick=()=>run(true);
$('stop').onclick=stop;
$('undo').onclick=undo;$('redo').onclick=redo;
$('missionBtn').onclick=missionsDlg;
$('check').onclick=check;
$('starter').onclick=buildForMe;
$('spd').value=S.speed||8;$('spd').oninput=e=>{S.speed=+e.target.value;SPD=1300-S.speed*120;save()};

let clip=null;
addEventListener('keydown',e=>{
  const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(curView!=='build')return;   // shortcuts only act on the board
  if(mod&&k==='enter'){e.preventDefault();run(false);return}
  if(mod&&k==='k'){e.preventDefault();cmdOpen();return}
  if(e.key==='F10'){e.preventDefault();run(true);return}
  if(typing(e)||$('dlg').open||$('cmd').open)return;
  if(mod&&k==='z'&&!e.shiftKey){e.preventDefault();undo()}
  else if(mod&&(k==='y'||k==='z'&&e.shiftKey)){e.preventDefault();redo()}
  else if((e.key==='Delete'||e.key==='Backspace')&&sel!==null){e.preventDefault();removeNode(sel)}
  else if(mod&&k==='d'&&sel!==null){e.preventDefault();dupNode(sel)}
  else if(mod&&k==='c'&&sel!==null){clip=JSON.parse(JSON.stringify(node(sel)));toast('Block copied')}
  else if(mod&&k==='v'&&clip){e.preventDefault();const n=addNode(clip.id,clip.x+40,clip.y+40,clip.cfg);clip.x+=40;clip.y+=40;select(n.u)}
  else if(e.key==='!'&&e.shiftKey||e.code==='Digit1'&&e.shiftKey){fit()}
  else if(e.key==='?'){keysDlg()}
  else if(e.key==='Escape'){if(running)stop();else if(pend){pend=null;draw()}else if(sel!==null){sel=null;markSel();inspector()}$('insp').classList.remove('open');closeSheets()}
});
let rz=0;addEventListener('resize',()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(wires)});

/* ---------------- boot ---------------- */
if(S.theme)document.documentElement.dataset.theme=S.theme;
applyView();drawPal();undoBtns();openMission(cur,{quiet:true});
checkBadges(true);
if(document.fonts)document.fonts.ready.then(()=>wires());
window.__ide={run,nodes:()=>nodes,edges:()=>edges,results:()=>results,openMission,buildForMe,link,addNode,topo,showView,state:()=>S};
})();
