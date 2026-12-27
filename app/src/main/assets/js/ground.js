'use strict';
// Real 3D sets around the Pip: photo-textured ground, grass that moves in the wind, stones, leaves
// and props, all receiving real shadows. The 360° photo is only the far distance behind them.

// tex: ground photo (see assets.gradle)  tile: size of one repeat  fade: where the ground blends into the photo
const SETS={
  meadow:  {tex:'grass', tile:6, fade:[13,26],grass:520,h:.42,flowers:90,rocks:7},
  evening: {tex:'dry',   tile:6, fade:[13,26],grass:430,h:.6, flowers:25,rocks:9,tint:'#d9b36a'},
  park:    {tex:'leaves',tile:6, fade:[13,26],grass:160,h:.34,leaves:520,rocks:8},
  forest:  {tex:'forest',tile:6, fade:[12,24],grass:230,h:.5, leaves:260,rocks:16},
  garden:  {tex:'grass', tile:5, fade:[12,24],grass:360,h:.3, flowers:220,rocks:6},
  beach:   {tex:'sand',  tile:6, fade:[14,30],rocks:46,small:true},
  sunset:  {tex:'planks',tile:7, fade:[9,18], rocks:0,blocks:4},
  snow:    {tex:'snow',  tile:7, fade:[14,30],mounds:26,rocks:6,grass:40,h:.34,tint:'#8a7a5c'},
  lounge:  {tex:'wood',  tile:7, fade:[8,16], blocks:9,balls:3},
  room:    {tex:'planks',tile:7, fade:[8,16], blocks:11,balls:4},
  fireside:{tex:'wood',  tile:7, fade:[8,16], blocks:6,balls:2},
  night:   {tex:'rock',  tile:7, fade:[13,26],rocks:34,grass:90,h:.3},
  cave:    {tex:'rock',  tile:6, fade:[11,22],rocks:46}
};

function makeSet(S){
  const group=new THREE.Group();S.add(group);
  const wind={value:0};
  let own=[],token=0,lite=false,current=null,mats=[];
  const keep=x=>{own.push(x);return x};
  const fog=new THREE.Fog(0x888888,15,38);
  // real shadows also fall on your own photos and the studio
  const catcher=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.ShadowMaterial({opacity:.3}));
  catcher.rotation.x=-Math.PI/2;catcher.position.y=FLOOR+.002;catcher.receiveShadow=true;S.add(catcher);

  function clear(){
    group.clear();own.forEach(x=>x.dispose());own=[];mats=[];S.fog=null;
  }
  // repeatable randomness, so a scene looks the same every visit
  let seed=1;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647,between=(a,b)=>a+rand()*(b-a);
  function spot(min,max,bias){ // a place on the floor, denser near the Pip when bias>1
    const a=rand()*Math.PI*2,r=min+Math.pow(rand(),bias||1)*(max-min);return[Math.cos(a)*r,Math.sin(a)*r,r];
  }
  const dummy=new THREE.Object3D(),colour=new THREE.Color();
  function scatter(geo,mat,n,place,cast){
    if(!n)return;
    const m=new THREE.InstancedMesh(keep(geo),keep(mat),n);
    for(let i=0;i<n;i++){dummy.position.set(0,0,0);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);place(dummy,i,colour.set(0xffffff));dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,colour)}
    m.castShadow=!!cast;m.receiveShadow=true;m.frustumCulled=false;group.add(m);return m;
  }

  function blade(){ // a clump of tapered, bent blades
    const pos=[],col=[],idx=[];let v=0;
    for(let b=0;b<7;b++){
      const a=b*2.4,lean=between(.12,.45),h=between(.55,1),w=between(.022,.038),ox=Math.cos(a)*between(0,.11),oz=Math.sin(a)*between(0,.11),c=Math.cos(a),s=Math.sin(a);
      for(let i=0;i<=4;i++){const t=i/4,half=w*(1-t*t*.92),f=lean*t*t,y=h*(t-.22*t*t*lean*2),shade=.45+t*.75;
        for(const side of[-1,1]){pos.push(ox+c*f-s*half*side,y,oz+s*f+c*half*side);col.push(shade,shade,shade)}
        if(i<4){const k=v+i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}}
      v+=10;
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.setIndex(idx);g.computeVertexNormals();
    const n=g.attributes.normal;for(let i=0;i<n.count;i++){const x=n.getX(i)*.35,y=1,z=n.getZ(i)*.35,l=Math.hypot(x,y,z);n.setXYZ(i,x/l,y/l,z/l)} // lit like the ground it grows from
    return g;
  }
  function windy(mat){
    mat.onBeforeCompile=s=>{s.uniforms.wind=wind;
      s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float ph=instanceMatrix[3].x*1.3+instanceMatrix[3].z*.9;
         transformed.x+=(sin(wind*1.7+ph)*.11+sin(wind*3.9+ph*2.)*.035)*position.y*position.y;
         transformed.z+=cos(wind*1.2+ph)*.06*position.y*position.y;`);
      // blades are lit the same from both sides
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal=normalize(vNormal);geometryNormal=normal;');
    };
    return mat;
  }
  function lump(detail,rough){ // an irregular stone
    const g=new THREE.SphereGeometry(1,14+detail*6,10+detail*4),p=g.attributes.position,v=new THREE.Vector3();
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);
      const k=1+rough*(Math.sin(v.x*2.3+v.y*3.1)*Math.sin(v.z*2.7-v.x*1.9)+.5*Math.sin(v.y*6.1+v.z*5.3)*Math.sin(v.x*5.7));
      const fine=1+rough*.22*Math.sin(v.x*11+v.y*7)*Math.sin(v.z*13-v.y*9);
      v.multiplyScalar(k*fine);p.setXYZ(i,v.x,v.y,v.z)}
    g.computeVertexNormals();
    // join the normals along the seam and poles
    const n=g.attributes.normal,sum={},key=i=>p.getX(i).toFixed(3)+p.getY(i).toFixed(3)+p.getZ(i).toFixed(3);
    for(let i=0;i<p.count;i++){const k=key(i),a=sum[k]||(sum[k]=[0,0,0]);a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i)}
    for(let i=0;i<p.count;i++){const a=sum[key(i)],l=Math.hypot(...a)||1;n.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}
    return g;
  }
  function leafGeo(){
    const g=new THREE.PlaneGeometry(1,1,4,4),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),w=Math.max(.04,1-Math.pow(Math.abs(y*2),1.6));p.setXYZ(i,x*w*.62,y,Math.abs(x)*.22+y*y*.5)}
    g.rotateX(-Math.PI/2);g.computeVertexNormals();return g;
  }
  function flowerGeo(){
    const pos=[],idx=[];pos.push(0,.02,0);
    for(let i=0;i<30;i++){const a=i/30*Math.PI*2,r=.35+.65*Math.pow(Math.abs(Math.cos(a*3)),.6);pos.push(Math.cos(a)*r,.02+r*.22,Math.sin(a)*r)}
    for(let i=0;i<30;i++)idx.push(0,1+(i+1)%30,1+i);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
  }

  function build(cfg,diff,norm,average,stone,stoneNormal){
    seed=cfg.tex.length*7919+cfg.fade[0]*104729+(cfg.grass||1)*31;
    const tex=img=>{const t=keep(new THREE.Texture(img));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.needsUpdate=true;return t};
    const map=diff?tex(diff):null,nmap=norm?tex(norm):null,R=cfg.fade[1]+1;
    if(map){map.repeat.set(R*2/cfg.tile,R*2/cfg.tile);if(nmap)nmap.repeat.copy(map.repeat)}
    const gm=new THREE.MeshStandardMaterial({map,normalMap:nmap,color:map?0xffffff:average,roughness:.96,metalness:0,transparent:true,depthWrite:true});
    gm.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 vFloor;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFloor=position.xy;');
      // broad light and dark patches hide the repeating photo; the rim melts into the backdrop
      s.fragmentShader='varying vec2 vFloor;\n'+s.fragmentShader.replace('#include <dithering_fragment>',
        `#include <dithering_fragment>
         gl_FragColor.rgb*=.92+.09*sin(vFloor.x*.53+sin(vFloor.y*.31)*2.)+.07*sin(vFloor.y*.47-vFloor.x*.21);
         gl_FragColor.a*=1.-smoothstep(${cfg.fade[0].toFixed(1)},${cfg.fade[1].toFixed(1)},length(vFloor));`);
    };
    const floor=new THREE.Mesh(keep(new THREE.CircleGeometry(R,64)),keep(gm));
    floor.rotation.x=-Math.PI/2;floor.position.y=FLOOR;floor.receiveShadow=true;floor.renderOrder=-5;group.add(floor);

    const far=cfg.fade[0],fewer=lite?.45:1;
    if(cfg.grass){
      const base=cfg.tint?new THREE.Color(cfg.tint):average.clone().multiplyScalar(1.3);
      scatter(blade(),windy(new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,shininess:0,specular:0x000000})),Math.round(cfg.grass*fewer),(o,i,c)=>{
        const[x,z,r]=spot(1.1,far,1.25);o.position.set(x,FLOOR-.01,z);o.rotation.y=rand()*7;
        const h=cfg.h*between(.6,1.3)*(.35+.65*Math.min(1,Math.max(0,(r-1.1)/1.8)));o.scale.set(h*1.5,h,h*1.5);
        c.copy(base).offsetHSL(between(-.025,.03),between(-.05,.1),between(-.07,.08))});
    }
    if(cfg.flowers){
      const n=Math.round(cfg.flowers*fewer),spots=[...Array(n)].map(()=>spot(1.4,far*.85,1.2));
      const tones=['#fff6ee','#ffd84d','#ff9ec0','#b9a2ff','#ff8a5c'];
      scatter(flowerGeo(),new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),n,(o,i,c)=>{const[x,z]=spots[i];o.position.set(x,FLOOR+.11+(i%5)*.025,z);o.scale.setScalar(between(.055,.095));o.rotation.set(between(-.25,.25),rand()*7,between(-.25,.25));c.set(tones[rand()*tones.length|0])});
      scatter(new THREE.CylinderGeometry(.006,.009,1,4),new THREE.MeshLambertMaterial({color:average.clone().multiplyScalar(.9)}),n,(o,i)=>{const[x,z]=spots[i],h=.11+(i%5)*.025;o.position.set(x,FLOOR+h/2,z);o.scale.y=h});
    }
    if(cfg.leaves){
      const tones=cfg.tex=='leaves'?['#b5521f','#d98b25','#8a3b1b','#e0b03a','#6f4a22']:['#5d7a34','#7c8f3c','#8a6a2e','#4c5f2a','#a07a35'];
      scatter(leafGeo(),new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),Math.round(cfg.leaves*fewer),(o,i,c)=>{const[x,z]=spot(.5,far,1.3);o.position.set(x,FLOOR+.012+rand()*.03,z);o.rotation.set(between(-.3,.3),rand()*7,between(-.3,.3));o.scale.setScalar(between(.13,.3));c.set(tones[rand()*tones.length|0])});
    }
    if(cfg.rocks)scatter(lump(cfg.small?1:3,cfg.small?.09:.15),new THREE.MeshStandardMaterial({map:stone?tex(stone):null,normalMap:stoneNormal?tex(stoneNormal):null,color:cfg.small?0xf1e8d8:stone?0xd8d4cc:0x8d877c,roughness:.93}),cfg.rocks,(o,i,c)=>{
      const big=!cfg.small&&i<4,[x,z]=spot(big?3.6:1.7,big?7.5:far,1.1),s=cfg.small?between(.03,.11):big?between(.45,.85):between(.07,.25);
      o.position.set(x,FLOOR+s*.22,z);o.rotation.set(rand(),rand()*7,rand()*.4);o.scale.set(s*between(.9,1.4),s*between(.5,.85),s*between(.8,1.2));c.setHSL(.09,.08,between(.75,1))},true);
    if(cfg.mounds)scatter(lump(3,.07),new THREE.MeshStandardMaterial({color:0xf2f6ff,roughness:.85,map:map?tex(diff):null}),cfg.mounds,(o)=>{
      const[x,z]=spot(3,far,1),s=between(.5,1.5);o.position.set(x,FLOOR-.04,z);o.scale.set(s,s*between(.18,.32),s);o.rotation.y=rand()*7},true);
    // indoor toys, placed mostly behind and beside the Pip
    const behind=()=>{const a=Math.PI*between(.95,2.05),r=between(2.3,5.5);return[Math.cos(a)*r,Math.sin(a)*r]};
    if(cfg.blocks){
      const g=new THREE.BoxGeometry(1,1,1,4,4,4),p=g.attributes.position,v=new THREE.Vector3(); // rounded corners
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const q=v.clone().clampScalar(-.38,.38),d=v.clone().sub(q).setLength(.12);v.copy(q).add(d);p.setXYZ(i,v.x,v.y,v.z)}
      g.computeVertexNormals();
      const tones=['#d9534a','#3f7fc4','#e8b23a','#4f9a62','#c9a878','#c9a878'];let px=0,pz=0;
      scatter(g,new THREE.MeshStandardMaterial({map:map?tex(diff):null,roughness:.55}),cfg.blocks,(o,i,c)=>{
        const s=between(.34,.56),stack=i%3==2;if(!stack){[px,pz]=behind()}
        o.position.set(px+(stack?between(-.05,.05):0),FLOOR+s/2+(stack?.45:0),pz);o.rotation.y=rand()*7;o.scale.setScalar(s);c.set(tones[rand()*tones.length|0])},true);
    }
    if(cfg.balls)scatter(new THREE.SphereGeometry(1,32,24),new THREE.MeshStandardMaterial({roughness:.3}),cfg.balls,(o,i,c)=>{
      const[x,z]=behind(),s=between(.25,.45);o.position.set(x,FLOOR+s,z);o.scale.setScalar(s);c.set(['#e0645c','#5a97e8','#f4d35e','#86c563'][i%4])},true);
  }

  const picture=src=>new Promise(ok=>{if(!src)return ok(null);const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src});
  const cache={};
  function textures(key){
    window.GROUND=window.GROUND||{};
    if(cache[key])return cache[key];
    const load=new Promise(ok=>{const s=document.createElement('script');s.src='ground/'+key+'.js';
      const done=()=>{s.remove();const d=window.GROUND[key];delete window.GROUND[key];delete cache[key];ok(d||{})};s.onload=s.onerror=done;document.head.appendChild(s)});
    cache[key]=load;return load;
  }

  return{
    group,
    // id of a 360° scene, or anything else for "no set, shadows only"
    load(id,haze,force){
      const cfg=SETS[id];
      if(id==current&&!force){if(cfg&&haze){fog.color.copy(haze)}return}
      current=id;const my=++token;clear();catcher.visible=!cfg;
      if(!cfg)return;
      textures(cfg.tex).then(async t=>{
        const r=cfg.rocks?await textures('rock'):{};
        const[diff,norm,stone,stoneNormal]=await Promise.all([picture(t.d),picture(t.n),picture(r.d),picture(r.n)]);
        if(my!=token)return;
        const average=new THREE.Color(0x77705f);
        if(diff){const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(diff,0,0,8,8);const d=x.getImageData(0,0,8,8).data;
          let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}average.setRGB(r/64/255,g/64/255,b/64/255)}
        build(cfg,diff,norm,average,stone,stoneNormal);
        if(haze)fog.color.copy(haze);S.fog=fog;
      });
    },
    haze(c){fog.color.copy(c)},
    lighten(){if(!lite){lite=true;if(current)this.load(current,fog.color.clone(),true)}},
    update(t){wind.value=t},
    visible(v){group.visible=v;catcher.visible=v&&!SETS[current]}
  };
}
