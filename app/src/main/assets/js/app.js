'use strict';
const $=id=>document.getElementById(id);
const stage=$('stage'),panel=$('body'),tabs=$('tabs'),nameBox=$('name');
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),now=()=>performance.now()/1000;
function el(tag,props,parent){const e=Object.assign(document.createElement(tag),props);if(parent)parent.append(e);return e}

const R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
let pixels=Math.min(devicePixelRatio,2);R.setPixelRatio(pixels);stage.prepend(R.domElement);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(32,1,.1,60),cv=R.domElement;
function resize(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;R.setSize(w,h);C.aspect=w/h;C.updateProjectionMatrix()}
addEventListener('resize',resize);

store.load();
let me=store.cur(),cfg=me.cfg,joy=me.joy,P=null,trash=[];
const world=makeWorld(R,S,stage);
stage.prepend(custom.layer);
let drawing=false,fit={h:1.5,w:1.3,c:0};
const UI={tab:'Body',scroll:{}};
try{Object.assign(UI,JSON.parse(localStorage.getItem('pipui')))}catch(e){}
let uiT=0;const saveUI=()=>{clearTimeout(uiT);uiT=setTimeout(()=>{try{localStorage.setItem('pipui',JSON.stringify(UI))}catch(e){}},300)};
function goScene(){
  const id=me.scene;world.blur(me.blur===undefined?.4:me.blur);world.load(id,me.turn,sceneFail);
  if(isMine(id))custom.show(id,im=>world.flat(im),()=>{if(me.scene==id){me.scene='studio';persist();world.load('studio');show()}});
  else custom.hide();
}

// ---------- model ----------
function rebuild(){
  const next=buildPip(cfg);
  if(P){S.remove(P.group);next.group.position.copy(P.group.position);next.group.rotation.copy(P.group.rotation);next.group.scale.copy(P.group.scale);trash.push(P)}
  P=next;S.add(P.group);uScale.value=cfg.size*.95;
  const b=P.box;fit={h:(b.max.y-b.min.y)/2,w:Math.max(b.max.x,-b.min.x),c:(b.max.y+b.min.y)/2};
}
let pending=0,saveT=0,thumbT=0;
function persist(){clearTimeout(saveT);saveT=setTimeout(()=>{me.joy=joy;if(!store.save())toast('Storage is full — delete a Pip to keep saving')},250)}
function touchThumb(){clearTimeout(thumbT);thumbT=setTimeout(snap,900)}
function set(k,v){
  cfg[k]=v;persist();touchThumb();
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;rebuild()});
}

// ---------- thumbnails ----------
function snap(){
  if(!P)return;
  const g=P.group,pos=g.position.clone(),rot=g.rotation.clone(),scl=g.scale.clone(),aspect=C.aspect,z=uScale.value;
  world.hideAll(true);uScale.value=1;g.position.set(0,0,0);g.rotation.set(0,-.18,0);g.scale.set(1,1,1);
  P.shut.forEach(m=>m.visible=false);P.eyes.forEach(e=>{e.visible=true;e.scale.y=1});
  P.open.visible=P.frown.visible=P.tear.visible=false;P.mouth.visible=true;P.brows.forEach(b=>b.visible=b.userData.show);
  const h=cv.height,w=cv.width,side=Math.min(w,h);
  C.aspect=w/h;C.clearViewOffset();C.position.set(0,fit.c+.02,Math.max(fit.h,fit.w/C.aspect)*1.08/.2867+P.D);C.lookAt(0,fit.c,0);C.updateProjectionMatrix();
  R.render(S,C);
  const c=el('canvas',{width:144,height:144}),x=c.getContext('2d');x.drawImage(cv,(w-side)/2,(h-side)/2,side,side,0,0,144,144);
  me.thumb=c.toDataURL('image/webp',.82);
  g.position.copy(pos);g.rotation.copy(rot);g.scale.copy(scl);uScale.value=z;C.aspect=aspect;C.updateProjectionMatrix();world.hideAll(false);
  persist();
}

// ---------- small dialogs (plain WebView has no confirm/prompt) ----------
function toast(m){const t=$('toast');t.textContent=m;t.className='show';clearTimeout(t._h);t._h=setTimeout(()=>t.className='',2200)}
function ask(title,value,ok,done){
  const box=$('dialog');box.innerHTML='';box.hidden=false;const d=el('div',{className:'card'},box);el('h3',{textContent:title},d);
  const input=value===null?null:el('input',{value,maxLength:16,className:'field'},d),row=el('div',{className:'row end'},d);
  el('button',{textContent:'Cancel',onclick:()=>box.hidden=true},row);
  el('button',{textContent:ok,className:'on',onclick:()=>{box.hidden=true;done(input&&input.value)}},row);
  if(input){input.focus();input.select()}
}

// ---------- inventory ----------
function select(id){
  if(me.id!=id){me.joy=joy;snap()}
  store.data.sel=id;me=store.cur();cfg=me.cfg;joy=me.joy;store.save();
  emo='happy';ox=oy=vx=vy=0;rebuild();goScene();nameBox.value=cfg.name;show();paint.load(cfg.art,touchThumb);
}
function inventory(){
  const box=$('inv');snapIfStale();box.hidden=false;box.innerHTML='';
  const head=el('div',{className:'invhead'},box);el('h3',{textContent:'My Pips  '+store.data.list.length+' / '+MAX_PIPS},head);
  el('button',{textContent:'Close',onclick:()=>box.hidden=true},head);
  const add=el('div',{className:'row pad'},box),full=store.data.list.length>=MAX_PIPS;
  const create=c=>{me.joy=joy;snap();const p=store.add(c);if(!p){toast('All 50 slots are full');return}const id=p.id;me=p;select(id);box.hidden=true};
  el('button',{textContent:'+ New Pip',disabled:full,className:'on',onclick:()=>create({...DEF,name:pick(NAMES),fur:pick(PAL)})},add);
  el('button',{textContent:'+ Surprise Pip',disabled:full,className:'on',onclick:()=>create({...surprise(),name:pick(NAMES)})},add);
  el('button',{textContent:'Copy current',disabled:full,onclick:()=>create({...cfg})},add);
  const grid=el('div',{className:'grid'},box);
  for(const p of store.data.list){
    const card=el('div',{className:'pipcard'+(p.id==me.id?' sel':'')},grid);
    const pic=el('div',{className:'pic',onclick:()=>{select(p.id);box.hidden=true}},card);
    if(p.thumb)el('img',{src:p.thumb,loading:'lazy'},pic);else{pic.style.background='radial-gradient(circle,'+p.cfg.fur+' 52%,transparent 54%)'}
    el('b',{textContent:p.cfg.name},card);el('small',{textContent:p.cfg.skin+' · joy '+Math.round(p.id==me.id?joy:p.joy)+'%'},card);
    const row=el('div',{className:'row mini'},card);
    el('button',{textContent:'Rename',onclick:()=>ask('Rename '+p.cfg.name,p.cfg.name,'Save',v=>{store.rename(p.id,v);if(p.id==me.id)nameBox.value=cfg.name;inventory()})},row);
    el('button',{textContent:'Delete',disabled:store.data.list.length<2,onclick:()=>ask('Say goodbye to '+p.cfg.name+'?',null,'Delete',()=>{
      const was=p.id==me.id;store.remove(p.id);if(was){me=store.cur();select(me.id)}inventory()})},row);
  }
}
function snapIfStale(){clearTimeout(thumbT);snap()}

// ---------- customization panel ----------
let tab=UI.tab in TABS?UI.tab:'Body';
function hsl(hex){const o={};C3(hex).getHSL(o);return o}
function control(d){
  const[type,k,label]=d;
  if(type=='o'){el('h4',{textContent:label},panel);const row=el('div',{className:'row'},panel);
    for(const o of d[3])el('button',{textContent:o,className:cfg[k]==o?'on':'',onclick:e=>{set(k,o);[...row.children].forEach(c=>c.className=c==e.target?'on':'')}},row)}
  if(type=='r'){const h=el('h4',{textContent:label},panel),def=el('span',{textContent:'reset',className:'reset'},h);
    const s=el('input',{type:'range',min:d[3],max:d[4],step:(d[4]-d[3])/200,value:cfg[k],oninput:()=>set(k,+s.value)},panel);
    def.onclick=()=>{s.value=DEF[k];set(k,DEF[k])}}
  if(type=='c'){const h=el('h4',{textContent:label},panel),chip=el('i',{className:'chip',style:'background:'+cfg[k]},h);
    const row=el('div',{className:'row'},panel),more=el('div',{className:'mixer',hidden:true},panel);
    const use=v=>{chip.style.background=v;set(k,v)};
    for(const c of PAL)el('button',{className:'sw',style:'background:'+c,onclick:()=>use(c)},row);
    el('button',{className:'sw any',textContent:'＋',onclick:()=>{more.hidden=!more.hidden;if(more.hidden)return;more.innerHTML='';const v=hsl(cfg[k]);
      const sl=[['Hue',v.h,'hue'],['Saturation',v.s,'sat'],['Lightness',v.l,'lig']].map(([n,val,cls])=>{el('small',{textContent:n},more);return el('input',{type:'range',min:0,max:1,step:.005,value:val,className:cls},more)});
      sl.forEach(s=>s.oninput=()=>use('#'+new THREE.Color().setHSL(+sl[0].value*.999,+sl[1].value,clamp(+sl[2].value,.04,.96)).getHexString()))}},row)}
}
const sceneFail=()=>toast('That scene did not load');
function sceneTab(){
  el('h4',{textContent:'Where does '+cfg.name+' hang out?'},panel);const grid=el('div',{className:'scenes'},panel);
  const choose=id=>{me.scene=id;persist();goScene();show()};
  const tile=(id,name,thumb)=>{const b=el('button',{className:'scene'+(me.scene==id?' on':''),onclick:()=>choose(id)},grid);
    if(thumb)el('img',{src:thumb},b);else el('i',{},b);el('span',{textContent:name},b)};
  for(const id in SCENES)if(haveScene(id))tile(id,SCENES[id][0],(window.SCENE_THUMBS||{})[id]);
  custom.all().forEach((r,i)=>tile(r.id,(r.gif?'My GIF ':'My photo ')+(i+1),r.thumb));
  if(custom.all().length<custom.MAX){const b=el('button',{className:'scene add',onclick:()=>$('file').click()},grid);el('i',{textContent:'＋'},b);el('span',{textContent:'Picture or GIF'},b)}
  const mine=isMine(me.scene)&&custom.get(me.scene);
  if(mine){
    for(const[k,label,min,max]of[['zoom','Zoom',1,2.5],['x','Move left or right',0,100],['y','Move up or down',0,100],['dim','Darken',0,.7]]){
      el('h4',{textContent:label},panel);const r=el('input',{type:'range',min,max,step:(max-min)/100,value:mine.view[k],oninput:()=>{mine.view[k]=+r.value;custom.apply(yaw)},onchange:()=>custom.save(mine.id)},panel)}
    el('p',{},panel);el('button',{textContent:'Remove this picture',onclick:()=>ask('Remove this picture?',null,'Remove',()=>custom.remove(mine.id).then(()=>choose('studio'),()=>toast('Could not remove it')))},panel);
  }else if(me.scene!='studio'){el('h4',{textContent:'Turn the backdrop'},panel);
    const s=el('input',{type:'range',min:0,max:1,step:.005,value:me.turn||0,oninput:()=>{me.turn=+s.value;persist();world.load(me.scene,me.turn)}},panel);
    el('h4',{textContent:'Background blur'},panel);const bl=el('input',{type:'range',min:0,max:1,step:.01,value:me.blur===undefined?.4:me.blur,oninput:()=>{me.blur=+bl.value;persist();world.blur(me.blur)}},panel)}
  el('p',{className:'note',textContent:'Panoramas and ground textures from Poly Haven (CC0). Your own pictures stay on this phone.'},panel);
}
$('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;toast('Adding your picture…');
  try{const r=await custom.add(f);me.scene=r.id;persist();goScene();show();toast('Added')}catch(x){toast(x&&x.message||'Could not add that file')}
};
let filling=false;
function show(){
  filling=true;const x=tabs.scrollLeft;tabs.innerHTML='';panel.innerHTML='';let active;
  for(const k in TABS){const b=el('button',{textContent:k,className:k==tab?'on':'',onclick:()=>{tab=UI.tab=k;saveUI();show()}},tabs);if(k==tab)active=b}
  tabs.scrollLeft=x;
  if(active&&(active.offsetLeft<tabs.scrollLeft||active.offsetLeft+active.offsetWidth>tabs.scrollLeft+tabs.clientWidth))tabs.scrollLeft=active.offsetLeft-tabs.clientWidth/2+active.offsetWidth/2;
  if(tab=='Scene')sceneTab();
  else{if(tab=='Pattern'){const b=el('button',{textContent:'✏️ Draw on '+cfg.name,className:'on wide',onclick:()=>setDraw(true)},panel)}TABS[tab].forEach(control)}
  panel.scrollTop=UI.scroll[tab]||0;filling=false;
}
panel.addEventListener('scroll',()=>{if(!filling&&panel.clientHeight){UI.scroll[tab]=panel.scrollTop;saveUI()}},{passive:true});
// put the panel back exactly where it was after inspecting, playing or drawing
function resume(){show()}

// ---------- pet behaviour ----------
let yaw=0,pitch=.17,zoom=1,aimY=0,ox=0,oy=0,vx=0,vy=0,sq=0,sqv=0,lean=0,leanv=0,flop=0,flopv=0,spin=0,hop=8;
let emo='happy',until=0,last=now(),mode=null,tx=0,ty=0,stroke=0,travel=0,pokes=[],fx0=0,told='',ac,tap0=0,inspect=false,autoSpin=false,view=null;
const pointers=new Map();
const status=$('status');
function tell(m){if(m!=told){told=m;window.Android&&Android.mood(m)}}
function chirp(f,g){try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime,p=f*cfg.voice;o.type=cfg.nature=='Grumpy'?'triangle':'sine';
  o.frequency.setValueAtTime(p,t);o.frequency.exponentialRampToValueAtTime(p*g,t+.14);v.gain.setValueAtTime(.12,t);v.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(v).connect(ac.destination);o.start();o.stop(t+.2)}catch(e){}}
const FEEL={happy:['😊 Happy',700,1.3,0],love:['🥰 Loved',620,1.6,8],giggle:['😆 Ticklish',900,1.5,4],surprised:['😮 Whoa!',500,2,0],dizzy:['😵 Dizzy',420,.5,-4],angry:['😠 Grumpy',220,.7,-10],eat:['😋 Yummy',560,1.2,10],sad:['🥺 Lonely',380,.6,0],sleepy:['😴 Sleepy',260,.8,0]};
function feel(e,sec){if(emo!=e){const f=FEEL[e];if(e!='sleepy')chirp(f[1],f[2]);joy=clamp(joy+f[3],0,100);if(f[3])persist()}emo=e;until=now()+sec;tell(e=='love'?'love':e=='sad'?'sad':e=='sleepy'?'sleepy':'happy')}
function screenPos(){const at=P.group.position.clone(),z=cfg.size*.95;at.y+=fit.c*z*.5;const v=at.clone().project(C),h=stage.clientHeight,d=C.position.distanceTo(at);
  return{x:(v.x+1)/2*stage.clientWidth,y:(1-v.y)/2*h,r:Math.max(P.base,P.A)*z*h/(2*d*.287)*1.1}}
const ray=new THREE.Raycaster();
function bodyHit(p){ // where on the body a screen point lands
  ray.setFromCamera({x:p[0]/stage.clientWidth*2-1,y:1-p[1]/stage.clientHeight*2},C);
  P.group.updateMatrixWorld(true);const inv=P.group.matrixWorld.clone().invert(),r=ray.ray.clone().applyMatrix4(inv);
  return P.hit(r);
}
function keep(art){if(art!==null&&art!==cfg.art){cfg.art=art;persist();touchThumb()}}
function fx(ch){const e=el('div',{textContent:ch,className:'fx'},stage),p=screenPos();e.style.left=(p.x-10+(Math.random()-.5)*p.r)+'px';e.style.top=(p.y-p.r)+'px';
  e.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(-90px)',opacity:0}],1300).onfinish=()=>e.remove()}

const local=e=>{const b=cv.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);const p=local(e);pointers.set(e.pointerId,p);last=now();view=null;
  if(pointers.size>1){if(mode=='paint')paint.cancel();mode='pinch';return}
  if(drawing){const d=bodyHit(p);travel=0;if(d){mode='paint';paint.start(d)}else mode='orbit';return}
  const s=screenPos();mode=!inspect&&Math.hypot(p[0]-s.x,p[1]-s.y)<s.r?'touch':'orbit';travel=stroke=0;tap0=now();
  if(mode=='touch'){sqv-=1.6;leanv+=(p[0]-s.x)/s.r*1.5}};
cv.onpointermove=e=>{const o=pointers.get(e.pointerId);if(!o)return;const p=local(e),dx=p[0]-o[0],dy=p[1]-o[1];
  if(pointers.size==2){const gap=()=>{const[a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])},d0=gap();pointers.set(e.pointerId,p);if(d0>10)zoom=clamp(zoom*gap()/d0,.55,inspect||drawing?3.4:2);if(drawing){yaw-=dx*.006;pitch=clamp(pitch+dy*.003,-.12,1.35)}return}
  pointers.set(e.pointerId,p);last=now();travel+=Math.hypot(dx,dy);
  if(mode=='orbit'){yaw-=dx*.012;pitch=clamp(pitch+dy*.006,-.12,inspect||drawing?1.35:.9)}
  else if(mode=='paint'){const d=bodyHit(p);if(d)paint.move(d)}
  else if(mode=='touch'){const s=screenPos();stroke+=Math.hypot(dx,dy);leanv+=dx*.012;sqv-=Math.abs(dy)*.012;
    if(Math.hypot(p[0]-s.x,p[1]-s.y)>s.r*1.15){mode='grab';tx=ox;ty=oy;feel('surprised',9)}else if(stroke>160)feel('love',2.5)}
  if(mode=='grab'){const k=C.position.distanceTo(P.group.position)*.574/stage.clientHeight;tx+=dx*k;ty-=dy*k}};
function up(e){if(!pointers.delete(e.pointerId))return;
  if(mode=='paint')keep(paint.end());
  else if(mode=='grab')feel(Math.hypot(vx,vy)>6?'surprised':'happy',1.5);
  else if(mode=='touch'&&travel<14){const s=screenPos(),p=local(e),t=now();pokes=pokes.filter(x=>t-x<3).concat(t);sqv-=2.5;
    if(pokes.length>(cfg.nature=='Grumpy'?2:5))feel('angry',4);else if(p[1]<s.y-s.r*.25)feel('love',2);else if(p[1]>s.y+s.r*.15)feel('giggle',1.6);
    else if(cfg.nature=='Shy'){feel('surprised',1.2);leanv+=2}else{feel('happy',1.5);vy=3}}
  else if(mode=='orbit'&&travel<10&&now()-tap0<.3&&!inspect&&!drawing){yaw=0;pitch=.17;zoom=1}
  mode=pointers.size?'pinch':null}
cv.onpointerup=cv.onpointercancel=up;

// ---------- buttons ----------
$('pips').onclick=inventory;
$('snack').onclick=()=>{const e=el('div',{textContent:pick(['🍪','🍓','🥕','🍩','🍎','🧁']),className:'fx'},stage),s=screenPos();e.style.cssText='font-size:34px;left:'+(s.x-17)+'px;top:0';
  last=now();e.animate([{transform:'translateY(0)'},{transform:'translateY('+(s.y-10)+'px) scale(.6)'}],600).onfinish=()=>{e.remove();feel('eat',2.2)}};
function setPlay(on){document.body.classList.toggle('play',on);$('play').textContent=on?'↩ '+tab:'Play';resize();if(!on)resume()}
$('play').onclick=()=>setPlay(!document.body.classList.contains('play'));
$('rand').onclick=()=>ask('Give '+cfg.name+' a random new look?',null,'Surprise me',()=>{Object.assign(cfg,surprise(),{name:cfg.name});persist();paint.load('',touchThumb);rebuild();show()});
$('reset').onclick=()=>ask('Reset '+cfg.name+' to the classic look? Any drawing is erased too.',null,'Reset',()=>{Object.assign(cfg,DEF,{name:cfg.name});persist();paint.load('',touchThumb);rebuild();show()});
nameBox.onchange=()=>{store.rename(me.id,nameBox.value);nameBox.value=cfg.name;nameBox.blur()};
function setInspect(on){
  inspect=on;autoSpin=false;view=null;$('spin').className='';document.body.classList.toggle('inspect',on);
  if(on){ox=oy=vx=vy=0;sq=0;feel('happy',0);$('done').textContent='↩ Back to '+tab}else{yaw=0;pitch=.17;zoom=1;faceAim=false}resize();if(!on)resume();
}
$('look').onclick=()=>setInspect(true);$('done').onclick=()=>setInspect(false);
function setDraw(on){
  drawing=on;view=null;autoSpin=false;document.body.classList.toggle('draw',on);
  if(on){ox=oy=vx=vy=0;sq=0;feel('happy',0);$('drawdone').textContent='↩ Back to '+tab;drawTools()}else{yaw=0;pitch=.17;zoom=1}resize();if(!on)resume();
}
function drawTools(){
  const st=paint.state,tools=$('tools'),inks=$('inks');tools.innerHTML='';inks.innerHTML='';
  for(const t of paint.tools)el('button',{textContent:t,className:st.tool==t?'on':'',onclick:()=>{st.tool=t;const x=tools.scrollLeft;drawTools();tools.scrollLeft=x}},tools);
  for(const c of PAL)el('button',{className:'sw'+(st.color==c?' cur':''),style:'background:'+c,onclick:()=>{st.color=c;const x=inks.scrollLeft;drawTools();inks.scrollLeft=x}},inks);
  $('brush').value=st.size;$('mirror').className=st.mirror?'on':'';$('ink').style.background=st.color;
}
$('drawdone').onclick=()=>setDraw(false);
$('undo').onclick=()=>keep(paint.undo());
$('clear').onclick=()=>ask('Erase the whole drawing?',null,'Erase',()=>keep(paint.clear()));
$('mirror').onclick=()=>{paint.state.mirror=!paint.state.mirror;drawTools()};
$('brush').oninput=()=>paint.state.size=+$('brush').value;
$('hue').oninput=()=>{paint.state.color='#'+new THREE.Color().setHSL($('hue').value*.999,.75,.55).getHexString();$('ink').style.background=paint.state.color};
$('flip').onclick=()=>{view={yaw:Math.round(yaw/Math.PI)*Math.PI+Math.PI,pitch:.17,zoom:1,face:0}};
// the phone's back button steps out of whatever is open
window.goBack=()=>{
  if(!$('dialog').hidden){$('dialog').hidden=true;return true}
  if(!$('inv').hidden){$('inv').hidden=true;resume();return true}
  if(drawing){setDraw(false);return true}
  if(inspect){setInspect(false);return true}
  if(document.body.classList.contains('play')){setPlay(false);return true}
  return false;
};
$('spin').onclick=()=>{autoSpin=!autoSpin;$('spin').className=autoSpin?'on':'';view=null};
const VIEWS={front:[0,.17,1,0],side:[Math.PI/2,.17,1,0],back:[Math.PI,.14,1,0],top:[0,1.25,.95,0],face:[0,.03,1.75,.1]};
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{autoSpin=false;$('spin').className='';const v=VIEWS[b.dataset.view];
  view={yaw:v[0]+Math.round((yaw-v[0])/(Math.PI*2))*Math.PI*2,pitch:v[1],zoom:v[2],face:v[3]}};

// ---------- loop ----------
let prev=0,slow=16,frames=0,lowered=false,faceAim=false,free=1,shiftY=0;
function layout(){ // the part of the stage not covered by buttons: the Pip is centred in it
  const h=stage.clientHeight||1,head=document.querySelector('header');
  const top=drawing?$('drawtop').offsetHeight+16:inspect?16:head.offsetHeight+14;
  const bottom=drawing?$('drawbar').offsetHeight+16:inspect?$('views').offsetHeight+70:54;
  free=clamp((h-top-bottom)/h,.35,1);shiftY=h/2-(top+(h-top-bottom)/2);
  C.setViewOffset(stage.clientWidth||1,h,0,shiftY,stage.clientWidth||1,h);world.shift(-2*shiftY/h);
}
function frame(ms){
  const t=uTime.value=ms/1000,dt=clamp((ms-prev)/1000,0,.033),z=cfg.size*.95,G0=P.group;slow+=(Math.min(ms-prev,100)-slow)*.03;prev=ms;frames++;uScale.value=z;
  if(drawing){last=now();paint.flush();if(view){const k=1-Math.pow(.001,dt);yaw+=(view.yaw-yaw)*k;pitch+=(view.pitch-pitch)*k;zoom+=(view.zoom-zoom)*k;if(Math.abs(view.yaw-yaw)<.01)view=null}}
  if(inspect){last=now();if(autoSpin)yaw+=dt*.8;
    if(view){const k=1-Math.pow(.001,dt);yaw+=(view.yaw-yaw)*k;pitch+=(view.pitch-pitch)*k;zoom+=(view.zoom-zoom)*k;faceAim=!!view.face;if(Math.abs(view.yaw-yaw)+Math.abs(view.zoom-zoom)<.01)view=null}
    if(zoom<1.4)faceAim=false}
  if(!mode&&!inspect&&!drawing&&t>0){const idle=now()-last,lazy=cfg.nature=='Lazy';
    if(now()>until){if(idle>(lazy?22:45))feel('sleepy',1);else if(idle>(lazy?14:25))feel('sad',1);else if(emo!='happy')feel('happy',0)}
    hop-=dt;if(hop<0){hop=cfg.nature=='Playful'?2+Math.random()*4:cfg.nature=='Cheerful'?7+Math.random()*8:20+Math.random()*20;
      if(emo=='happy'&&oy==0&&!lazy&&cfg.nature!='Shy'){vy=cfg.nature=='Playful'?3.6:2.4;if(cfg.nature=='Playful')vx=(Math.random()-.5)*3}}}
  if(emo=='love'&&mode=='touch')until=now()+1.5;
  if(frames%20==1)layout();
  const zf=.95*Math.max(1,cfg.size),base_=Math.max(8.5,fit.h*zf/(.2867*free*.93),fit.w*zf/(.2867*C.aspect*.92));
  const dist=base_/zoom,halfW=dist*.287*C.aspect,still=inspect||drawing;
  if(still){ox+=(0-ox)*.15;oy=0;vx=vy=0}
  else if(mode=='grab'){vx=(tx-ox)*14;vy=(ty-oy)*14;ox+=vx*dt;oy=Math.max(0,oy+vy*dt)}
  else{vy-=14*dt;ox+=vx*dt;oy+=vy*dt;
    if(oy<=0){oy=0;if(vy<-2){sqv+=vy*.55;flopv+=vy*.5;if(vy<-8)feel('dizzy',3);if(vy<-4.5)chirp(160,.6)}vy=vy<-4?-vy*.45:0;vx*=Math.pow(.02,dt)}
    const w=Math.max(.2,halfW-.9);if(Math.abs(ox)>w){ox=clamp(ox,-w,w);if(Math.abs(vx)>5)feel('dizzy',2.5);vx*=-.6;sqv-=2}
    if(oy>4){oy=4;vy=-Math.abs(vy)*.4}
    // walk back to the middle after a moment
    if(!mode&&oy==0&&Math.abs(ox)>.01&&Math.abs(vx)<.6&&now()-last>.6){ox-=Math.sign(ox)*Math.min(Math.abs(ox),(.5+Math.abs(ox))*1.3*dt);if(Math.abs(ox)>.25)sq=Math.sin(t*14)*.035}}
  sqv+=(-160*sq-9*sqv)*dt;sq=clamp(sq+sqv*dt,-.3,.3);
  leanv+=(-60*(lean+vx*.035)-7*leanv)*dt;lean=clamp(lean+leanv*dt,-.6,.6);
  flopv+=(-90*flop-6*flopv+vy*1.4)*dt;flop=clamp(flop+flopv*dt,-.7,.7);
  const br=Math.sin(t*(emo=='sleepy'?1.1:2.3))*.012,giggle=emo=='giggle'?Math.sin(t*24)*.035:0;
  const stretch=br+sq+giggle+(mode=='grab'?clamp(Math.abs(vy)*.02,0,.18):0);
  spin=still?0:emo=='dizzy'?Math.sin(t*5)*.22:emo=='sleepy'?.14:emo=='sad'?.07:Math.sin(t*.7)*.03;
  const right=Math.cos(yaw);
  G0.scale.set(z*(1-stretch*.6),z*(1+stretch),z*(1-stretch*.6));
  G0.rotation.set(emo=='sad'?.12:0,still?0:Math.sin(t*.45)*.07,spin+lean);
  G0.position.set(still?0:ox*right,FLOOR+P.base*z*(1+stretch)+oy,still?0:-ox*Math.sin(yaw));
  aimY+=((faceAim?G0.position.y+.1:FLOOR+(P.base+fit.c)*z)-aimY)*.12;
  C.position.set(Math.sin(yaw)*Math.cos(pitch)*dist,Math.max(FLOOR+.35,aimY+Math.sin(pitch)*dist),Math.cos(yaw)*Math.cos(pitch)*dist);C.lookAt(0,aimY,0);
  face(t);
  if(t>fx0&&!still){const ch={love:'♥',sleepy:'z',angry:'💢',dizzy:'💫',eat:'✨',giggle:'♪'}[emo];if(ch){fx(ch);fx0=t+(emo=='sleepy'?1.3:.35)}}
  status.textContent=drawing?'Draw on the body · drag outside to turn':inspect?'Drag to turn · pinch to zoom':FEEL[emo][0]+' · joy '+Math.round(joy)+'%';
  world.shadow.material.opacity=SETS[me.scene]?.55:1;
  world.shadow.position.set(G0.position.x,FLOOR+.005,G0.position.z);world.shadow.scale.setScalar(z*(P.A/.85)/(1+oy*.35));
  world.update(t,dt,C);
  if(isMine(me.scene))custom.apply(yaw);
  R.render(S,C);
  while(trash.length)disposePip(trash.pop());
  // slow phone: fewer fur layers and pixels, once
  if(!lowered&&frames>240&&slow>36){lowered=true;QUALITY=.62;R.shadowMap.enabled=false;world.set.lighten();pixels=Math.min(pixels,1.4);R.setPixelRatio(pixels);resize();rebuild()}
}
function face(t){
  const joyful=emo=='love'||emo=='giggle',asleep=emo=='sleepy'&&!inspect&&!drawing,blink=t%3.7<.13&&!drawing,closed=joyful||asleep;
  P.eyes.forEach(e=>{e.visible=!closed;e.userData.open.scale.y=cfg.eh*(e.userData.open.scale.x/cfg.ew)*(blink?.12:emo=='angry'?.62:emo=='surprised'?1.15:emo=='sad'?.85:1);
    const L=e.userData.look.position;if(emo=='dizzy')L.set(Math.cos(t*11)*.035,Math.sin(t*11)*.035,L.z);else L.set(Math.sin(t*.9)>.6?.02:Math.sin(t*.9)<-.6?-.02:0,0,L.z)});
  P.shut.forEach(m=>{m.visible=closed;m.scale.y=asleep?-1:1});
  P.brows.forEach(b=>{const m=emo=='angry'||emo=='sad'||emo=='surprised';b.visible=m||b.userData.show;const s=b.userData.s;
    b.userData.inner.rotation.z=b.userData.base+(emo=='angry'?s*.45:emo=='sad'?-s*.4:0);b.userData.inner.position.y=emo=='surprised'?.04:0});
  const open=emo=='surprised'||emo=='giggle'||(emo=='eat'&&Math.sin(t*16)>0),frown=emo=='sad'||emo=='angry'||emo=='dizzy';
  P.open.visible=open;P.frown.visible=frown;P.mouth.visible=!open&&!frown;
  P.tear.visible=emo=='sad';P.tear.position.y=P.tear.userData.y-(t%1.4)*.18;
  const wag=Math.sin(t*14)*.3,br=Math.sin(t*2.3)*.012;
  P.arms.forEach(m=>{const s=m.position.x<0?-1:1;m.rotation.z=s*(mode=='grab'?2+wag:joyful?.9+wag:emo=='angry'?.4+Math.abs(wag):br*4+Math.abs(lean))+flop*s*.5});
  P.ears.forEach(e=>{const s=e.position.x<0?-1:1;e.rotation.z=e.userData.a+s*((emo=='sad'?.5:asleep?.3:emo=='surprised'?-.2:Math.sin(t*1.3)*.04)-flop*.7)});
  P.wings.forEach(w=>{const s=w.userData.s,f=oy>.05?Math.sin(t*22)*.5:joyful?Math.sin(t*10)*.3:Math.sin(t*1.8)*.09;w.rotation.y=s*(.35+f);w.rotation.z=s*flop*.4});
  if(P.tail)P.tail.rotation.y=Math.sin(t*(joyful||emo=='eat'?11:1.6))*(joyful||emo=='eat'?.4:.1)+lean*.6;
}

resize();rebuild();nameBox.value=cfg.name;show();goScene();paint.load(cfg.art,touchThumb);
custom.ready.then(()=>{if(tab=='Scene')show()});
R.setAnimationLoop(frame);
setTimeout(snap,1200);
document.addEventListener('visibilitychange',()=>{if(document.hidden){me.joy=joy;store.save();R.setAnimationLoop(null)}else{prev=performance.now();last=now();R.setAnimationLoop(frame)}});
