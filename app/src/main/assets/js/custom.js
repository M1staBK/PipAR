'use strict';
// Your own pictures and GIFs as backdrops. Files are kept in IndexedDB (too big for localStorage)
// and drawn by a plain <img> behind the Pip, so GIFs animate without any extra memory tricks.
const custom=(()=>{
  const MAX=8,GIF_LIMIT=15*1048576;
  const layer=document.createElement('div');layer.id='backdrop';layer.hidden=true;
  const pic=document.createElement('img'),dim=document.createElement('i');layer.append(pic,dim);
  let db=null,list=[],url=null,shown=null,token=0;
  const run=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('scenes',mode),r=fn(t.objectStore('scenes'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)});
  const ready=new Promise(ok=>{
    try{const r=indexedDB.open('pipar',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('scenes',{keyPath:'id'});
      r.onsuccess=()=>{db=r.result;run('readonly',s=>s.getAll()).then(all=>{list=all||[];ok()},ok)};
      r.onerror=ok;
    }catch(e){ok()}
  });
  const decode=blob=>new Promise((ok,no)=>{const u=URL.createObjectURL(blob),im=new Image();
    im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('That file is not a picture'))};im.src=u});
  function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
  async function add(file){
    await ready;
    if(!db)throw new Error('This phone would not open storage');
    if(list.length>=MAX)throw new Error('You already have '+MAX+' pictures - remove one first');
    const gif=file.type=='image/gif'||/\.gif$/i.test(file.name||'');
    if(gif&&file.size>GIF_LIMIT)throw new Error('That GIF is over 15 MB');
    const im=await decode(file);
    let blob=file;
    if(!gif){ // shrink photos so they stay light on memory
      const k=Math.min(1,1600/Math.max(im.width,im.height)),c=canvas(Math.round(im.width*k),Math.round(im.height*k)),x=c.getContext('2d');
      x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
      blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.86));
    }
    const t=canvas(200,150),k=Math.max(200/im.width,150/im.height);
    t.getContext('2d').drawImage(im,(200-im.width*k)/2,(150-im.height*k)/2,im.width*k,im.height*k);
    const rec={id:'my:'+Date.now().toString(36),blob,gif,thumb:t.toDataURL('image/jpeg',.75),view:{x:50,y:50,zoom:1,dim:0}};
    await run('readwrite',s=>s.put(rec));list.push(rec);return rec;
  }
  const get=id=>list.find(r=>r.id==id);
  function apply(yaw){
    const r=get(shown);if(!r)return;const v=r.view;
    pic.style.objectPosition=v.x+'% '+v.y+'%';
    pic.style.transformOrigin=v.x+'% '+v.y+'%';
    // a slight slide when you turn the camera gives a sense of depth
    pic.style.transform='translateX('+(Math.sin(yaw||0)*3).toFixed(2)+'%) scale('+(v.zoom*1.07).toFixed(3)+')';
    dim.style.opacity=v.dim;
  }
  function hide(){token++;shown=null;layer.hidden=true;pic.removeAttribute('src');if(url){URL.revokeObjectURL(url);url=null}}
  async function show(id,onLight,onMissing){
    const my=++token;await ready;if(my!=token)return;
    const r=get(id);if(!r){hide();onMissing&&onMissing();return}
    if(shown!=id){
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(r.blob);shown=id;
      pic.onload=()=>{if(shown==id&&onLight)onLight(pic)};pic.src=url;
    }else if(onLight&&pic.complete)onLight(pic);
    layer.hidden=false;apply(0);
  }
  return{layer,ready,add,get,show,hide,apply,MAX,
    all:()=>list,
    save:id=>{const r=get(id);if(r&&db)run('readwrite',s=>s.put(r)).catch(()=>{})},
    async remove(id){await run('readwrite',s=>s.delete(id));list=list.filter(r=>r.id!=id);if(shown==id)hide()}};
})();
