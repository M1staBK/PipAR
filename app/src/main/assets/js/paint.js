'use strict';
// Draw mode: brushes and shape stamps painted straight onto the body.
// The drawing is a small 512x256 picture wrapped around the Pip, saved with that Pip.
const paint=(()=>{
  const W=ART.canvas.width,H=ART.canvas.height,ctx=ART.canvas.getContext('2d');
  let img=ctx.createImageData(W,H),history=[],stroke=null,token=0,dirty=false;
  // shapes in a -1..1 square, y up
  const poly=pts=>(x,y)=>{let c=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const[a,b]=pts[i],[d,e]=pts[j];if((b>y)!=(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
  const disc=(x,y,cx,cy,r)=>(x-cx)*(x-cx)+(y-cy)*(y-cy)<=r*r;
  const star=poly([...Array(10)].map((_,i)=>{const a=Math.PI/2+i*Math.PI/5,r=i%2?.44:1;return[Math.cos(a)*r,Math.sin(a)*r]}));
  const SHAPES={
    Brush:(x,y)=>disc(x,y,0,0,1),Spray:(x,y)=>disc(x,y,0,0,1),Eraser:(x,y)=>disc(x,y,0,0,1),
    Heart:(x,y)=>{const a=x*1.15,b=y*1.2+.12,k=a*a+b*b-1;return k*k*k-a*a*b*b*b<=0},
    Star:star,Ring:(x,y)=>{const r=x*x+y*y;return r<=1&&r>=.42},
    Square:(x,y)=>Math.abs(x)<=.82&&Math.abs(y)<=.82,Triangle:poly([[0,1],[.92,-.62],[-.92,-.62]]),
    Diamond:(x,y)=>Math.abs(x)*1.35+Math.abs(y)<=1,
    Paw:(x,y)=>((x/.62)**2+((y+.35)/.52)**2<=1)||disc(x,y,-.68,.18,.25)||disc(x,y,-.26,.62,.27)||disc(x,y,.26,.62,.27)||disc(x,y,.68,.18,.25),
    Flower:(x,y)=>disc(x,y,0,0,.34)||[0,1,2,3,4].some(i=>disc(x,y,Math.cos(i*1.2566+1.5708)*.62,Math.sin(i*1.2566+1.5708)*.62,.38)),
    Bolt:poly([[.2,1],[-.55,-.08],[-.04,-.08],[-.28,-1],[.58,.2],[.06,.2],[.5,1]]),
    Moon:(x,y)=>disc(x,y,0,0,1)&&!disc(x,y,.45,.25,.85)
  };
  const state={tool:'Brush',color:'#e8705c',size:.1,mirror:false};

  function stamp(d,shape,r){
    const inside=SHAPES[shape],n=parseInt(state.color.slice(1),16),rgb=[n>>16,n>>8&255,n&255];
    let ux=0,uy=1,uz=0;if(Math.abs(d.y)>.985){uy=0;uz=d.y>0?-1:1}
    // right = up x d, up = d x right
    let rx=uy*d.z-uz*d.y,ry=uz*d.x-ux*d.z,rz=ux*d.y-uy*d.x;const l=Math.hypot(rx,ry,rz);rx/=l;ry/=l;rz/=l;
    const tx=d.y*rz-d.z*ry,ty=d.z*rx-d.x*rz,tz=d.x*ry-d.y*rx;
    const lat=Math.asin(Math.max(-1,Math.min(1,d.y))),lon=Math.atan2(d.x,d.z),R=r*1.45;
    const y0=Math.max(0,Math.floor((.5-(lat+R)/Math.PI)*H)),y1=Math.min(H-1,Math.ceil((.5-(lat-R)/Math.PI)*H));
    const pole=Math.abs(lat)+R>1.35,half=pole?W/2:Math.ceil(R/Math.cos(Math.abs(lat)+R)/(2*Math.PI)*W)+1,mid=Math.floor((lon/(2*Math.PI)+.5)*W);
    const spray=shape=='Spray',data=img.data;
    for(let y=y0;y<=y1;y++){
      for(let dx=-half;dx<(pole?half:half+1);dx++){
        const x=((mid+dx)%W+W)%W;let cover=0;
        for(const[ox,oy]of[[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
          const a=(.5-(y+oy)/H)*Math.PI,o=((x+ox)/W-.5)*2*Math.PI,c=Math.cos(a),vx=c*Math.sin(o),vy=Math.sin(a),vz=c*Math.cos(o);
          if(vx*d.x+vy*d.y+vz*d.z<.3)continue;
          if(inside((vx*rx+vy*ry+vz*rz)/r,(vx*tx+vy*ty+vz*tz)/r))cover+=.25;
        }
        if(!cover)continue;
        if(spray){if(Math.random()>.16)continue;cover*=.85}
        const i=(y*W+x)*4;
        if(shape=='Eraser'){data[i+3]=data[i+3]*(1-cover);continue}
        const oa=data[i+3]/255,na=cover+oa*(1-cover);
        for(let k=0;k<3;k++)data[i+k]=(rgb[k]*cover+data[i+k]*oa*(1-cover))/na;
        data[i+3]=na*255;
      }
    }
    dirty=true;
  }
  function put(d){
    const r=state.size;stamp(d,state.tool,r);
    if(state.mirror&&Math.abs(d.x)>.02)stamp(new THREE.Vector3(-d.x,d.y,d.z),state.tool,r);
  }
  function flush(){if(!dirty)return;dirty=false;ctx.putImageData(img,0,0);ART.uni.value.needsUpdate=true}
  function commit(){const empty=!img.data.some((v,i)=>i%4==3&&v>3);return empty?'':ART.canvas.toDataURL('image/png')}
  return{
    state,tools:Object.keys(SHAPES),flush,
    start(d){history.push(img.data.slice());if(history.length>12)history.shift();stroke=d.clone();put(d)},
    move(d){
      if(!stroke)return;
      const smooth=['Brush','Spray','Eraser'].includes(state.tool),gap=state.size*(smooth?.35:2.3),dist=stroke.angleTo(d);
      if(dist<gap||dist>1.2)return;
      const from=stroke.clone(),n=Math.floor(dist/gap);
      for(let i=1;i<=n;i++){const p=from.clone().lerp(d,i*gap/dist).normalize();put(p);stroke=p}
    },
    end(){if(!stroke)return null;stroke=null;flush();return commit()},
    cancel(){if(!stroke)return;stroke=null;const h=history.pop();if(h){img.data.set(h);dirty=true;flush()}},
    undo(){const h=history.pop();if(!h)return null;img.data.set(h);dirty=true;flush();return commit()},
    clear(){history.push(img.data.slice());img.data.fill(0);dirty=true;flush();return''},
    // show the drawing that belongs to a Pip
    load(url,done){
      const my=++token;history=[];stroke=null;img.data.fill(0);dirty=true;flush();
      if(!url){done&&done();return}
      const im=new Image();im.onload=()=>{if(my!=token)return;ctx.clearRect(0,0,W,H);ctx.drawImage(im,0,0,W,H);img=ctx.getImageData(0,0,W,H);ART.uni.value.needsUpdate=true;done&&done()};
      im.src=url;
    }
  };
})();
