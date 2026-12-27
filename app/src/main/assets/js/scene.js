'use strict';
// Scenes are facades: one 360° photo projected onto a floor and a dome, so it behaves like a
// place you can turn around in while costing a single texture. Photos: Poly Haven (CC0).
const SCENES={studio:['Studio',''],meadow:['Meadow','petals'],evening:['Evening field','fireflies'],park:['Autumn meadow','leaves'],forest:['Rainforest','dust'],
garden:['Garden','petals'],beach:['Beach','dust'],sunset:['Venice sunset','dust'],snow:['Snowy forest','snow'],lounge:['Wooden lounge','dust'],
room:['Lounge room','dust'],fireside:['Fireside','embers'],night:['Starry night','fireflies'],cave:["Hiker's cave",'fireflies']};
const FLOOR=-1.35;
const isMine=id=>String(id).startsWith('my:');
const haveScene=id=>id=='studio'||isMine(id)||(window.SCENE_LIST||[]).includes(id);

function makeWorld(R,scene,stage){
  const u={map:{value:null},camPos:{value:new THREE.Vector3()},fw:{value:new THREE.Vector3()},rt:{value:new THREE.Vector3()},up:{value:new THREE.Vector3()},turn:{value:0},shift:{value:0},blur:{value:.4}};
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:u,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`precision highp float;uniform sampler2D map;uniform vec3 camPos,fw,rt,up;uniform float turn,shift,blur;varying vec2 v;
    vec2 where(vec3 d){return vec2(fract(atan(d.z,d.x)/6.2831853+.5+turn),asin(clamp(d.y,-1.,1.))/3.14159265+.5);}
    void main(){vec3 d=normalize(fw+rt*v.x+up*(v.y+shift));vec2 uv=where(d);
      vec3 col=texture2D(map,uv).rgb;
      if(blur>.01){float total=1.;for(int i=1;i<17;i++){float fi=float(i),a=fi*2.39996,r=sqrt(fi/16.)*blur*.0042;
        col+=texture2D(map,uv+vec2(cos(a)*r*.5/max(.25,cos(asin(d.y))),sin(a)*r)).rgb;total+=1.;}col/=total;}
      col*=1.-.16*dot(v*.72,v*.72);
      gl_FragColor=vec4(col,1.);}`}));
  sky.frustumCulled=false;sky.renderOrder=-10;sky.visible=false;scene.add(sky);

  // contact shadow
  const tex=(draw,s)=>{const c=document.createElement('canvas');c.width=c.height=s||64;draw(c.getContext('2d'),c.width);return new THREE.CanvasTexture(c)};
  const radial=stops=>(x,s)=>{const g=x.createRadialGradient(s/2,s/2,1,s/2,s/2,s/2);stops.forEach(([a,c])=>g.addColorStop(a,c));x.fillStyle=g;x.fillRect(0,0,s,s)};
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.8,2),new THREE.MeshBasicMaterial({map:tex(radial([[0,'rgba(8,4,14,.72)'],[.45,'rgba(8,4,14,.38)'],[1,'rgba(8,4,14,0)']]),128),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=FLOOR+.005;scene.add(shadow);

  const dot=tex(radial([[0,'rgba(255,255,255,1)'],[.35,'rgba(255,255,255,.8)'],[1,'rgba(255,255,255,0)']]));
  const petal=tex((x,s)=>{x.fillStyle='#fff';x.beginPath();x.ellipse(s/2,s/2,s*.42,s*.22,.6,0,7);x.fill()});
  const KINDS={ // colour, size, count, fall speed, sway, blend
    petals:['#ffd3e0',.13,36,.25,.5,petal],leaves:['#e8902f',.19,26,.38,.7,petal],snow:['#ffffff',.09,130,.55,.3,dot],
    fireflies:['#e9ff8a',.14,28,0,.9,dot,true],dust:['#fff4da',.05,45,.03,.25,dot],embers:['#ff9a3c',.08,40,-.45,.3,dot,true]};
  let parts=null;
  function particles(kind){
    if(parts){scene.remove(parts);parts.geometry.dispose();parts.material.dispose();parts=null}
    const k=KINDS[kind];if(!k)return;
    const n=k[2],pos=new Float32Array(n*3),base=new Float32Array(n*4);
    for(let i=0;i<n;i++)base.set([(Math.random()-.5)*11,Math.random()*6,(Math.random()-.5)*9,Math.random()*9],i*4);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    parts=new THREE.Points(g,new THREE.PointsMaterial({color:k[0],size:k[1],map:k[5],transparent:true,depthWrite:false,blending:k[6]?THREE.AdditiveBlending:THREE.NormalBlending,opacity:kind=='dust'?.55:.92}));
    parts.userData={base,k};parts.frustumCulled=false;scene.add(parts);
  }

  // ----- lighting taken from the photo -----
  const hemi=new THREE.HemisphereLight(0xfff6ee,0x554a55,.7),sun=new THREE.DirectionalLight(0xffefdc,.8),back=new THREE.DirectionalLight(0xc5d8ff,.45);
  sun.position.set(-3,6,4);back.position.set(4,2,-3);scene.add(hemi,sun,back,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;sun.shadow.radius=3;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:30});
  const set=makeSet(scene),haze=new THREE.Color(0x888888);
  const DEFAULT={sky:[1.0,.97,.95],gnd:[.56,.5,.56],sun:[1,.93,.85],dir:[-.45,.65,.6]};
  function light(L){
    LIGHT.uSky.value.setRGB(...L.sky);LIGHT.uGnd.value.setRGB(...L.gnd);LIGHT.uSunCol.value.setRGB(...L.sun);LIGHT.uSun.value.set(...L.dir).normalize();
    hemi.color.setRGB(...L.sky);hemi.groundColor.setRGB(...L.gnd);sun.color.setRGB(...L.sun);const d=LIGHT.uSun.value;sun.position.set(d.x,Math.max(.75,d.y),d.z).normalize().multiplyScalar(12);back.color.setRGB(...L.sky);
  }
  function sample(img,turn){
    const c=document.createElement('canvas');c.width=64;c.height=32;const x=c.getContext('2d');x.drawImage(img,0,0,64,32);
    const d=x.getImageData(0,0,64,32).data,avg=(a,b)=>{const s=[0,0,0];for(let i=a*256;i<b*256;i+=4)for(let j=0;j<3;j++)s[j]+=d[i+j];return s.map(v=>v/(64*(b-a))/255)};
    let best=0,bi=0;for(let i=0;i<64*22*4;i+=4){const v=d[i]+d[i+1]+d[i+2];if(v>best){best=v;bi=i/4}}
    // keep the mood of the photo but never let it drown the Pip's own colours
    const tone=(rgb,lum)=>{const l=(rgb[0]+rgb[1]+rgb[2])/3||.01,k=lum/l;return rgb.map(v=>Math.min(1.25,(v*.6+l*.4)*k))};
    const all=avg(0,32),night=(all[0]+all[1]+all[2])/3<.22?.78:1;
    const lon=((bi%64+.5)/64-turn-.5)*Math.PI*2,lat=(.5-((bi/64|0)+.5)/32)*Math.PI;
    const dir=[Math.cos(lat)*Math.cos(lon)*.45-.3,Math.max(.25,Math.sin(lat))*.45+.38,Math.cos(lat)*Math.sin(lon)*.45+.45];
    const mid=avg(15,18);haze.setRGB(mid[0],mid[1],mid[2]);set.haze(haze);
    const spot=[d[bi*4]/255,d[bi*4+1]/255,d[bi*4+2]/255];
    light({sky:tone(avg(0,13),.98*night),gnd:tone(avg(20,32),.55*night),sun:tone(spot,.94*night),dir});
  }

  function flat(image){
    const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.drawImage(image,0,0,16,16);
    const d=x.getImageData(0,0,16,16).data,avg=(a,b)=>{const s=[0,0,0];for(let i=a*64;i<b*64;i+=4)for(let j=0;j<3;j++)s[j]+=d[i+j];return s.map(v=>v/(16*(b-a))/255)};
    const tone=(rgb,lum)=>{const l=(rgb[0]+rgb[1]+rgb[2])/3||.01;return rgb.map(v=>Math.min(1.2,(v*.45+l*.55)*lum/l))};
    const top=avg(0,7),bot=avg(9,16),dim=(top[0]+top[1]+top[2]+bot[0]+bot[1]+bot[2])/6<.22?.8:1;
    light({sky:tone(top,.98*dim),gnd:tone(bot,.58*dim),sun:tone(top,.92*dim),dir:[-.4,.65,.65]});
  }
  let current=null,img=null,token=0;
  function drop(){if(u.map.value){u.map.value.dispose();u.map.value=null}img=null}
  function load(id,turn,fail){
    u.turn.value=turn||0;
    if(!haveScene(id))id='studio';
    if(id==current&&(id=='studio'||img)){if(img)sample(img,u.turn.value);return}
    set.load(id);
    current=id;const my=++token;particles(SCENES[id]?SCENES[id][1]:'');
    stage.style.background='radial-gradient(circle at 50% 40%,#d9dbe8,#6d7190)';
    if(isMine(id))stage.style.background='#000';
    if(id=='studio'||isMine(id)){drop();sky.visible=false;light(DEFAULT);return}
    const s=document.createElement('script');s.src='scenes/'+id+'.js';
    s.onerror=()=>{s.remove();if(my==token){current='studio';set.load('studio');drop();sky.visible=false;light(DEFAULT);fail&&fail()}};
    s.onload=()=>{s.remove();const data=(window.PANO||{})[id];if(!data){s.onerror();return}delete window.PANO[id];
      const im=new Image();im.onload=()=>{if(my!=token)return;drop();img=im;
        const t=new THREE.Texture(im);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.needsUpdate=true;
        u.map.value=t;sky.visible=true;sample(im,u.turn.value)};
      im.src=data};
    document.head.appendChild(s);
  }
  light(DEFAULT);

  const tanBg=Math.tan(23*Math.PI/180),m=new THREE.Vector3();
  function update(t,dt,cam){
    set.update(t);
    if(sky.visible){
      cam.updateMatrixWorld();u.camPos.value.copy(cam.position);
      u.rt.value.setFromMatrixColumn(cam.matrixWorld,0).multiplyScalar(tanBg*Math.min(cam.aspect,1.7));
      u.up.value.setFromMatrixColumn(cam.matrixWorld,1).multiplyScalar(tanBg);
      cam.getWorldDirection(u.fw.value);
    }
    if(parts){const{base,k}=parts.userData,p=parts.geometry.attributes.position;
      for(let i=0;i<p.count;i++){const j=i*4,ph=base[j+3];let y=base[j+1];
        if(k[3])y=((y-k[3]*t)%6+6)%6;else y=1.6+Math.sin(t*.6+ph)*1.3+Math.sin(ph*7)*.8;
        p.setXYZ(i,base[j]+Math.sin(t*.7+ph)*k[4],FLOOR+y,base[j+2]+Math.cos(t*.5+ph*2)*k[4])}
      p.needsUpdate=true;
      if(k[6])parts.material.opacity=.65+Math.sin(t*3)*.25;
    }
  }
  return{load,update,shadow,flat,set,blur(v){u.blur.value=v},shift(v){u.shift.value=v},hideAll(h){set.visible(!h);sky.visible=!h&&current!='studio'&&!!img;shadow.visible=!h;if(parts)parts.visible=!h},get id(){return current}};
}
