'use strict';
// Builds a Pip: instanced fur shells, feather cards, procedural hides, face and accessories.
const C3=v=>new THREE.Color(v);
const LIGHT={uSun:{value:new THREE.Vector3(-.45,.65,.6).normalize()},uSunCol:{value:C3(0xfff0dc)},uSky:{value:C3(0xffffff)},uGnd:{value:C3(0x8a7f88)}};
const uTime={value:0},uScale={value:1};
const ART={canvas:Object.assign(document.createElement('canvas'),{width:512,height:256}),uni:{value:null}};
ART.uni.value=new THREE.CanvasTexture(ART.canvas);
Object.assign(ART.uni.value,{generateMipmaps:false,minFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,premultiplyAlpha:true});
const G={ball:new THREE.SphereGeometry(1,40,30),hi:new THREE.SphereGeometry(1,72,54),mid:new THREE.SphereGeometry(1,40,28),low:new THREE.SphereGeometry(1,16,12),
  cyl:new THREE.CylinderGeometry(1,1,1,32),cone:new THREE.ConeGeometry(1,1,20),tri:new THREE.ConeGeometry(1,1.4,3),torus:new THREE.TorusGeometry(1,.1,10,40),box:new THREE.BoxGeometry(1,1,1)};
const SHARED=new Set(Object.values(G));

// ---------- shared GLSL ----------
const SHAPE=`uniform vec3 sc;uniform vec4 shp;
float wfac(float y){return 1.-shp.y*y+shp.z*exp(-pow(y+.38,2.)*6.)+shp.w*exp(-pow(y+.06,2.)*16.);}
void body(vec3 d,out vec3 pos,out vec3 nor){
 float e=shp.x;vec3 a=abs(d)+1e-5;vec3 u=d/pow(pow(a.x,e)+pow(a.y,e)+pow(a.z,e),1./e);
 float s=wfac(u.y);pos=u*sc*vec3(s,1.,s);
 vec3 g=sign(u)*pow(abs(u)+1e-5,vec3(e-1.));
 float ds=(wfac(u.y+.02)-wfac(u.y-.02))/.04;
 vec3 n=g/(sc*vec3(s,1.,s));n.y-=(g.x*u.x+g.z*u.z)*ds/(s*sc.y);
 nor=normalize(n);}`;
const NOISE=`
vec3 H(vec3 c){c=fract(c*vec3(.1031,.103,.0973));c+=dot(c,c.yxz+33.33);return fract((c.xxy+c.yxx)*c.zyx);}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(H(i).x,H(i+vec3(1,0,0)).x,f.x),mix(H(i+vec3(0,1,0)).x,H(i+vec3(1,1,0)).x,f.x),f.y),mix(mix(H(i+vec3(0,0,1)).x,H(i+vec3(1,0,1)).x,f.x),mix(H(i+vec3(0,1,1)).x,H(i+1.).x,f.x),f.y),f.z);}
// nearest and second nearest cell distance, plus a random id
vec3 cells(vec3 x){vec3 i=floor(x),f=fract(x);float a=8.,b=8.,id=0.;
for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int w=-1;w<=1;w++){vec3 o=vec3(float(w),float(y),float(z));vec3 h=H(i+o);vec3 r=o+h*.85-f;float d=dot(r,r);
if(d<a){b=a;a=d;id=h.x;}else if(d<b)b=d;}
return vec3(sqrt(a),sqrt(b),id);}`;
const PAINT=`uniform float patt,ps,pamt,pseed,blush,bsz,bellys,mask,frk;uniform vec3 col,col2,col3,col4;uniform vec4 eyeA;uniform sampler2D art;uniform float artOn;
vec3 paint(vec3 p,vec3 q,float tip){
 vec3 o=col;float a=0.;vec3 s=p+pseed*1.37;float t=(pamt-.5)*.24;
 if(patt==1.)a=smoothstep(.62,.66,noise(s*6./ps)+t);
 else if(patt==2.)a=smoothstep(.3,.5,sin((p.y+noise(s*3.)*.12)*17./ps)+t*3.);
 else if(patt==3.)a=smoothstep(.52,.55,noise(s*2.4/ps+4.)+t);
 else if(patt==4.)a=smoothstep(.55-t*2.,1.,tip);
 else if(patt==5.)a=1.-smoothstep(-.1,.1,p.y-(ps-1.)*.5-t*2.);
 else if(patt==6.){float n=noise(s*2.1/ps)*.75+noise(s*5.3/ps)*.25;a=smoothstep(.535,.55,n+t);}
 else if(patt==7.){float x=p.y*13./ps+noise(s*3.)*3.2+abs(p.x)*3.;a=smoothstep(.55,.75,sin(x)+t*3.)*smoothstep(.12,.34,abs(p.x)+noise(s*8.)*.15+max(0.,-p.z));}
 else if(patt==8.){vec3 c=cells(s*5.5/ps);float ring=smoothstep(.2,.26,c.x)*(1.-smoothstep(.38,.46,c.x+noise(s*16.)*.1));a=ring*step(c.z,.55+t*2.);o=mix(o,mix(o,col2,.35),(1.-smoothstep(.2,.26,c.x))*step(c.z,.55+t*2.));}
 else if(patt==9.){vec3 c=cells(s*4./ps+noise(s*6.)*.25);a=1.-smoothstep(.07,.13,c.y-c.x-t*.4);a=1.-a;}
 else if(patt==10.)a=1.-smoothstep(-.5,-.4,q.y-t*2.);
 else if(patt==11.){if(eyeA.w>.5)a=1.-smoothstep(.8,1.25,length((vec2(abs(q.x),q.y)-eyeA.xy)/vec2(.26,.22)*ps)+noise(s*9.)*.2);if(mask!=1.)a=0.;}
 else if(patt==12.){float n=noise(s*2.6/ps);o=mix(o,col2,smoothstep(.35,.7,n+t));o+=vec3(step(.985,H(floor(s*34.)).x))*.9;o=mix(o,o*vec3(.7,.8,1.35),noise(s*4.+9.)*.6);}
 else if(patt==13.)a=smoothstep(.72,.76,noise(s*22./ps)+t)*smoothstep(-.1,.3,p.y);
 o=mix(o,col2,a);
 if(mask==1.&&q.z>0.){
  o=mix(o,col3,1.-smoothstep(.9,1.08,length((q.xy-vec2(0,-.5))/(vec2(.62,.45)*bellys))+noise(p*14.)*.12));
  o=mix(o,col4,blush*.7*(1.-smoothstep(.4,1.3,length((vec2(abs(q.x),q.y)-vec2(.62,-.1))/(vec2(.17,.11)*bsz)))));
  if(frk>.5)o=mix(o,o*vec3(.55,.4,.35),step(.78,noise(q*26.))*(1.-smoothstep(.6,1.2,length((vec2(abs(q.x),q.y)-vec2(.5,-.04))/vec2(.24,.15)))));
 }
 if(mask==2.&&q.z>0.)o=mix(o,col3,1.-smoothstep(.8,1.05,length(q.xy/vec2(.55,.75))));
 if(artOn>.5){vec3 d=normalize(q);vec4 a=texture2D(art,vec2(atan(d.x,d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5));o=o*(1.-a.a)+a.rgb;}
 return o;}`;
const LIT=`uniform vec3 uSun,uSunCol,uSky,uGnd;
vec3 ambient(vec3 N){return mix(uGnd,uSky,N.y*.5+.5);}`;

// ---------- fur shells ----------
const furVS=`uniform float len,t,zm,flow,fuzz,flip;uniform vec4 holes[4];attribute float ih;varying float h;varying vec3 p,q,n,w;
${SHAPE}
void main(){h=ih;q=position;vec3 pos,nl;body(position,pos,nl);p=pos;
 float keep=1.;for(int i=0;i<4;i++){if(holes[i].z>0.&&position.z>0.)keep*=mix(.04,1.,smoothstep(holes[i].z,holes[i].z*1.9,length(pos.xy-holes[i].xy)));}
 float L=len*keep;n=normalize(mat3(modelMatrix)*nl);vec4 v=modelMatrix*vec4(pos,1.);
 vec3 down=vec3(0.,-1.,0.),fl=down-n*dot(down,n);
 v.xyz+=(n*h*L*.7+(fl*1.5*pow(h,1.6)+down*.4*h*h)*L*flow+vec3(sin(t*1.6+position.y*3.)*.008,0.,cos(t*1.3+position.x*4.)*.005)*h*h*flow)*zm;
 w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`;
const furFS=`precision highp float;uniform float dens,fuzz,gloss,clumpAmt;varying float h;varying vec3 p,q,n,w;
${NOISE}${PAINT}${LIT}
void main(){
 vec3 sw=vec3(0.);
 if(fuzz==2.)sw=vec3(sin(h*11.+p.y*40.),cos(h*11.+p.x*40.),sin(h*11.+p.z*40.+2.))*h*.55/dens;   // curls
 vec3 cl=vec3(noise(p*11.),noise(p*11.+7.),noise(p*11.+13.))-.5;
 vec3 g=(p+sw+cl*h*h*.055*clumpAmt)*dens,c=floor(g),k=H(c);
 if(h>0.){
  float top=(k.z>.86?1.:.82)*(.7+.3*k.x);
  float rad=fuzz==3.?.9*(1.-h*.92):fuzz==2.?.62:.95*(1.-h*.6);
  if(h>top||length(fract(g)-.5-(k-.5)*.3)>rad)discard;
 }
 vec3 o=paint(p,q,h);
 vec3 N=normalize(n),L=uSun,V=normalize(cameraPosition-w),T=normalize(L+V);
 float wrap=clamp(dot(N,L)*.6+.4,0.,1.),rim=pow(1.-clamp(dot(N,V),0.,1.),2.5);
 float ao=mix(.52,1.12,pow(h,.75));
 vec3 base=o*(.93+.14*k.y)*(.92+.16*noise(p*6.));
 base=mix(base,base*vec3(1.16,1.05,.86),k.z*.12);
 vec3 lit=base*(ambient(N)*.72+uSunCol*wrap*.72)*ao;
 vec3 along=normalize(N*.55+vec3(0.,-1.,0.)+(k-.5)*.12);float th=dot(along,T),sp=pow(sqrt(max(0.,1.-th*th)),36.);
 lit+=rim*h*(base*.3+.12)*uSky+sp*h*wrap*(.08+base*.24)*uSunCol*gloss;
 gl_FragColor=vec4(lit,1.);}`;

// ---------- skin surfaces (scales, croc, pig ...) and the under-layer of feathers ----------
const surfVS=`uniform float zm,surf,bumpy;varying vec3 p,q,n,w;
${SHAPE}
void main(){q=position;vec3 pos,nl;body(position,pos,nl);p=pos;
 if(surf==11.){pos+=nl*(sin(position.x*9.+position.y*4.)*sin(position.y*11.+position.z*7.)*.022)*bumpy;}
 n=normalize(mat3(modelMatrix)*nl);vec4 v=modelMatrix*vec4(pos,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`;
const surfFS=`precision highp float;uniform float surf,dens,bumpy,gloss,t;uniform vec3 sc;varying vec3 p,q,n,w;
${NOISE}${PAINT}${LIT}
// Rows of tiles that wrap a part without pinching at the top: every row gets its own column count.
// g.x: -0.5..0.5 across the tile, g.y: position in rows. Returns (row, column).
vec2 tile(vec3 x,float rh,float tw,float stagger,out vec2 g){
 float R=(sc.x+sc.z)*.5,lat=asin(clamp(x.y/sc.y,-1.,1.)),v=lat*(sc.y+R)*.5/rh,row=floor(v);
 float c=cos(clamp((row+.5)*rh/((sc.y+R)*.5),-1.5,1.5));
 float num=max(5.,floor(6.2831853*R*c/tw+.5)),u=(atan(x.x,x.z)/6.2831853+.5)*num+mod(row,2.)*stagger;
 g=vec2(fract(u)-.5,v);return vec2(row,mod(floor(u),num));}
// returns height (0..1); writes shade multiplier and random id
float hide(vec3 x,out float shade,out float id){
 shade=1.;id=.5;float d=dens;
 if(surf==1.){vec3 c=cells(x*15.*d);float e=c.y-c.x;shade=mix(.55,1.,smoothstep(0.,.14,e));id=c.z;return smoothstep(0.,.35,e)*.8+(1.-c.x)*.2;}
 if(surf==2.){ // fish: overlapping rounded scales pointing head to tail
   float rh=.082/d,tw=.135/d;vec2 g;vec2 c=tile(x,rh,tw,.5,g);float v=g.y,y=v-c.x;
   float yb=.78*(1.-sqrt(max(0.,1.-3.9*g.x*g.x)));
   if(y<yb){vec2 g2;vec2 c2=tile(x-vec3(0.,rh*1.02,0.),rh,tw,.5,g2);c=c2;g=g2;y=g2.y-c2.x+1.;y=clamp(y,0.,2.);yb=.78*(1.-sqrt(max(0.,1.-3.9*g.x*g.x)));}
   float e=clamp(y-yb,0.,1.2);id=H(vec3(c,3.)).x;
   float ring=sin(length(vec2(g.x*1.7,(y-1.25)*.9))*34.);
   shade=mix(1.16,.7,smoothstep(.08,.95,e))*(1.+.045*ring)*mix(.62,1.,smoothstep(0.,.075,e))+.22*(1.-smoothstep(.04,.16,abs(e-.12)));
   return (1.-smoothstep(0.,1.1,e))*smoothstep(0.,.09,e)*.75+.012*ring;}
 if(surf==3.){ // crocodile: keeled plates on the back, rows of rectangles on the belly, small scales on the sides, cracked plates on the head
   vec3 qn=normalize(q);float wob=(noise(x*9.)-.5)*.16;
   float belly=smoothstep(.2,.34,qn.z+wob)*smoothstep(-.02,-.12,qn.y+wob);
   float back=smoothstep(-.18,-.34,qn.z+wob);
   float head=smoothstep(.34,.46,qn.y+wob)*(1.-back);
   vec2 g;float hgt;
   if(belly>.5){vec2 c=tile(x,.075/d,.105/d,.5,g);float ex=.5-abs(g.x),ey=.5-abs(fract(g.y)-.5),e=min(ex*1.35,ey)-.09*(1.-smoothstep(0.,.22,max(ex*1.35,ey)));
     shade=mix(.64,1.,smoothstep(.0,.13,e))*(.95+.1*H(vec3(c,1.)).x);id=.8;hgt=smoothstep(0.,.26,e)*.55;}
   else if(back>.5){vec2 c=tile(x,.14/d,.15/d,0.,g);vec2 f=vec2(g.x,fract(g.y)-.5);float e=.5-max(abs(f.x),abs(f.y));
     float keel=(1.-smoothstep(.02,.2,abs(f.x+f.y*.06)))*smoothstep(-.5,-.15,f.y)*(1.-smoothstep(.2,.48,f.y));
     shade=mix(.36,.92,smoothstep(.02,.13,e))*(1.+.5*keel)*(.85+.3*noise(x*38.));id=H(vec3(c,2.)).x;hgt=smoothstep(0.,.2,e)*.6+keel*1.1;}
   else{float f=head>.5?8.5:17.;vec3 c=cells(x*f*d+noise(x*7.)*.35);float e=c.y-c.x;id=c.z;
     shade=mix(.42,1.,smoothstep(.0,head>.5?.085:.14,e))*(.88+.24*c.z);hgt=smoothstep(0.,.3,e)*.6+(1.-c.x)*.4;
     float pit=step(.8,H(floor(x*46.*d)).x)*(1.-smoothstep(.2,.42,length(fract(x*46.*d)-.5)));if(head>.5)shade*=1.-.45*pit;}
   return hgt+noise(x*55.)*.07;}
 if(surf==4.){float wr=1.-abs(noise(x*vec3(5.,13.,5.))*2.-1.);float po=cells(x*34.*d).x;shade=1.-.1*(1.-smoothstep(.08,.25,po))-.05*pow(wr,6.);return .5+noise(x*9.)*.2-pow(wr,8.)*.12-(1.-smoothstep(.05,.3,po))*.08;}
 if(surf==5.){vec3 c=cells(x*9.*d);float wart=(1.-smoothstep(.12,.42,c.x))*step(c.z,.5);shade=1.+wart*.12-.12*noise(x*18.);id=c.z;return wart*.8+noise(x*40.)*.06;}
 if(surf==6.){float nn=noise(x*3.5);float wr=pow(1.-abs(noise(x*vec3(4.,15.,4.)*d+nn*2.5)*2.-1.),4.),wr2=pow(1.-abs(noise(x*vec3(14.,6.,14.)*d+7.)*2.-1.),5.);
   float gr=noise(x*38.);shade=(1.-.3*wr-.14*wr2)*(.9+.2*gr);return .7-wr*.55-wr2*.25+gr*.18;}
 if(surf==7.){shade=1.;return noise(x*5.+vec3(0.,t*.25,0.))*.25;}
 if(surf==8.)return .5;
 if(surf==9.){float u=atan(x.x,x.z)/6.28318*floor(40.*d),v=x.y*24.*d;vec2 g=vec2(fract(u)-.5,fract(v+abs(fract(u)-.5)*1.3)-.5);
   float side=abs(abs(g.x)-.23);float yarn=(1.-smoothstep(.1,.27,side))*(1.-smoothstep(.3,.56,abs(g.y)));shade=mix(.62,1.08,yarn)*mix(.93,1.07,noise(x*90.));return yarn;}
 if(surf==10.){vec3 f=abs(fract(x*2.3*d)-.5);float seam=smoothstep(.455,.5,max(f.x,max(f.y,f.z)));float riv=1.-smoothstep(.03,.05,length(f.xy-.4));shade=1.-seam*.38+riv*.2;id=noise(x*vec3(2.,60.,2.));return 1.-seam+riv*.4;}
 if(surf==11.){vec3 c=cells(x*5.*d);float e=c.y-c.x;shade=mix(.7,1.,smoothstep(0.,.05,e))*mix(.75,1.2,noise(x*24.))*(.9+.2*c.z);return noise(x*11.)*.6+smoothstep(0.,.08,e)*.4;}
 return .5;}
void main(){
 float shade,id;float hgt=hide(p,shade,id);
 vec3 N=normalize(n);
 // screen-space bump
 vec3 dx=dFdx(w),dy=dFdy(w);float amp=(surf==3.?.042:surf==2.?.022:surf==7.?.012:surf==10.?.006:surf==0.?0.:.028)*bumpy;
 float hx=dFdx(hgt)*amp,hy=dFdy(hgt)*amp;vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);
 N=normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2));
 vec3 o=paint(p,q,hgt)*shade;
 if(surf==1.)o*=.9+.22*id;
 if(surf==2.){ // countershading, silvery belly and a thin-film shimmer
   vec3 V0=normalize(cameraPosition-w);float nv=clamp(dot(normalize(n),V0),0.,1.);
   o*=mix(1.12,.72,smoothstep(-.5,.75,normalize(q).y));
   o=mix(o,vec3(.86,.9,.94)*shade,smoothstep(.0,-.8,normalize(q).y)*.3);
   o*=1.+(.03+.09*(1.-nv))*cos(6.2831853*(vec3(0.,.33,.67)+nv*.9+id*.08+p.y*.2));}
 if(surf==3.){vec3 qn=normalize(q);float band=smoothstep(.45,.68,noise(p*vec3(3.2,8.5,3.2)+3.));
   float belly=smoothstep(.15,.4,qn.z)*smoothstep(.05,-.2,qn.y);
   o*=1.-.42*band*(1.-belly);o=mix(o,o*vec3(1.22,1.08,.72),smoothstep(.55,.8,noise(p*13.))*.45);
   o=mix(o,vec3(.83,.77,.52)*shade,belly*.5);}
 vec3 L=uSun,V=normalize(cameraPosition-w),T=normalize(L+V);
 float wrap=clamp(dot(N,L)*.62+.38,0.,1.),fr=pow(1.-clamp(dot(N,V),0.,1.),3.);
 float power=12.,amt=.12;
 if(surf==1.){power=30.;amt=.3;} if(surf==2.){power=38.;amt=.85;} if(surf==3.){power=18.;amt=.2;} if(surf==4.){power=14.;amt=.14;}
 if(surf==5.){power=70.;amt=.7;} if(surf==7.){power=110.;amt=1.;} if(surf==8.){power=40.;amt=.35;} if(surf==10.){power=50.;amt=.9;} if(surf==9.||surf==11.){power=8.;amt=.05;}
 vec3 lit=o*(ambient(N)*.68+uSunCol*wrap*.7);
 if(surf==4.)lit+=vec3(.28,.06,.03)*(1.-wrap)*o+fr*vec3(.22,.08,.06);
 if(surf==7.)lit=mix(lit,lit*1.5+.12,fr)+o*pow(clamp(dot(N,-L)*.5+.5,0.,1.),2.)*.35;
 if(surf==10.){vec3 R=reflect(-V,N);lit=o*mix(uGnd*.6,uSky*1.25,smoothstep(-.35,.45,R.y))*(.85+.3*id)+o*wrap*.25*uSunCol;}
 lit+=uSunCol*pow(max(dot(N,T),0.),power)*amt*gloss+uSky*fr*(amt*.45*gloss+.06);
 gl_FragColor=vec4(lit,1.);}`;

// ---------- feather cards ----------
const feaVS=`uniform float zm,t,fw,fl;uniform vec4 holes[4];attribute vec3 idir;attribute float irnd;varying vec3 p,q,n,w;varying vec2 uvf;varying float rv;
${SHAPE}
void main(){q=idir;rv=irnd;vec3 pos,nl;body(idir,pos,nl);p=pos;uvf=position.xy;
 float keep=1.,near=1.;for(int i=0;i<4;i++){if(holes[i].z>0.&&idir.z>0.){float d=length(pos.xy-holes[i].xy);keep*=step(holes[i].z*.85,d);near*=mix(.6,1.,smoothstep(holes[i].z,holes[i].z*2.3,d));}}
 vec3 down=vec3(0.,-1.,.0001),fwd=normalize(down-nl*dot(down,nl)),side=normalize(cross(nl,fwd));
 // small on the head and face, long toward the bottom
 float s=(.88+.24*irnd)*keep*near*mix(.94,1.32,smoothstep(.75,-.85,idir.y)),along=position.y,x=position.x;
 float lift=(.004+along*(.02+.004*sin(t*1.7+irnd*20.))+irnd*.006-x*x*.012)*mix(.5,1.,near)*keep;
 vec3 local=pos+side*x*fw*s+fwd*(along-.3)*fl*s+nl*lift;
 n=normalize(mat3(modelMatrix)*normalize(nl+fwd*-.08+side*x*.22));
 vec4 v=modelMatrix*vec4(local,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`;
const feaFS=`precision highp float;uniform float gloss;varying vec3 p,q,n,w;varying vec2 uvf;varying float rv;
${NOISE}${PAINT}${LIT}
void main(){
 float x=uvf.x*2.,y=uvf.y;
 float wid=sqrt(max(0.,1.-pow(y*1.75-.75,2.)))*(1.-.22*smoothstep(.7,1.,y));
 float split=step(.86,fract(y*9.+abs(x)*3.+rv*7.))*step(.6,abs(x))*.14*step(.55,rv);
 float edge=wid-split-abs(x),alpha=smoothstep(0.,.13,edge);
 if(alpha<.12)discard;
 vec3 o=paint(p,q,y);
 float barb=sin((y*30.-abs(x)*9.)*3.14159+noise(vec3(uvf*20.,rv*9.))*1.6);
 float shaft=(1.-smoothstep(.015,.07,abs(x)))*(1.-smoothstep(.55,.9,y));
 o*=(.95+.1*rv)*mix(.84,1.04,smoothstep(.05,.6,y))*(1.+.075*barb);
 o=mix(o,o*1.18+.04,max(shaft*.45,(1.-smoothstep(.02,.22,edge))*smoothstep(.35,.8,y)*.42));
 vec3 N=normalize(n),V=normalize(cameraPosition-w);if(dot(N,V)<0.)N=-N;
 vec3 T=normalize(uSun+V);float wrap=clamp(dot(N,uSun)*.6+.4,0.,1.),fr=pow(1.-clamp(dot(N,V),0.,1.),3.);
 vec3 lit=o*(ambient(N)*.72+uSunCol*wrap*.7)+uSunCol*pow(max(dot(N,T),0.),14.)*(.05+o*.16)*gloss+uSky*fr*o*.22;
 gl_FragColor=vec4(lit,alpha);}`;

// ---------- builder ----------
let QUALITY=1;
const CASTER=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
const featherQuad=(()=>{const g=new THREE.PlaneGeometry(1,1,2,4);g.translate(0,.5,0);return g})();
function partUniforms(c,o){
  return{sc:{value:new THREE.Vector3(...o.scale)},shp:{value:new THREE.Vector4(...(o.shape||[2,0,0,0]))},zm:uScale,t:uTime,
    patt:{value:o.plain?0:PATTS.indexOf(c.patt)},ps:{value:c.pscale},pamt:{value:c.pamt},pseed:{value:c.pseed},mask:{value:o.mask||0},
    blush:{value:c.blush=='On'?1:0},bsz:{value:c.bsize},bellys:{value:c.bellyOn=='On'?c.bellys:.001},frk:{value:c.freckles=='On'?1:0},
    col:{value:C3(o.col||c.fur)},col2:{value:C3(c.pcol)},col3:{value:C3(o.inner||c.bellyc)},col4:{value:C3(c.bcol)},
    eyeA:{value:o.eyeA||new THREE.Vector4()},art:ART.uni,artOn:{value:o.mask==1?1:0},holes:{value:o.holes||[0,1,2,3].map(()=>new THREE.Vector4())},
    gloss:{value:c.gloss},uSun:LIGHT.uSun,uSunCol:LIGHT.uSunCol,uSky:LIGHT.uSky,uGnd:LIGHT.uGnd};
}
// A skinned blob: body, ear, limb, tail segment ...
function blob(c,parent,o){
  const g=new THREE.Group();g.position.set(...o.pos||[0,0,0]);parent.add(g);
  // invisible stand-in that casts this part's shadow, far cheaper than shadowing every hair
  const caster=new THREE.Mesh(G.low,CASTER);caster.scale.set(...o.scale);caster.castShadow=true;caster.userData.caster=true;g.add(caster);
  const sk=SKINS[c.skin],u=partUniforms(c,o),big=o.scale[0]*o.scale[1]>.3;
  const lenK=(o.len===undefined?1:o.len)*c.flen;
  if(sk.fur){
    const N=Math.max(8,Math.round(sk.shells*(big?1:.6)*QUALITY));
    const src=big?G.ball:G.mid,geo=new THREE.InstancedBufferGeometry();
    geo.index=src.index;geo.attributes.position=src.attributes.position;geo.instanceCount=N+1;
    const h=new Float32Array(N+1);for(let i=0;i<=N;i++)h[i]=(N-i)/N;    // outermost first, saves overdraw
    geo.setAttribute('ih',new THREE.InstancedBufferAttribute(h,1));
    Object.assign(u,{len:{value:sk.len*lenK*(big?1:.75)},dens:{value:sk.dens*c.dense},fuzz:{value:sk.fur},flow:{value:sk.flow===undefined?1:sk.flow},clumpAmt:{value:c.clump}});
    const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({vertexShader:furVS,fragmentShader:furFS,uniforms:u}));m.frustumCulled=false;g.add(m);
  }else{
    Object.assign(u,{surf:{value:sk.surf||0},dens:{value:c.dense},bumpy:{value:c.bumpy}});
    const m=new THREE.Mesh(big?G.hi:G.mid,new THREE.ShaderMaterial({vertexShader:surfVS,fragmentShader:surfFS,uniforms:u,extensions:{derivatives:true}}));m.frustumCulled=false;g.add(m);
    if(sk.feather){
      const area=Math.pow((o.scale[0]*o.scale[1]+o.scale[1]*o.scale[2]+o.scale[0]*o.scale[2])/2.2,.8);
      const n=Math.max(90,Math.round(sk.count*area*QUALITY)),geo=new THREE.InstancedBufferGeometry();
      geo.index=featherQuad.index;geo.attributes.position=featherQuad.attributes.position;geo.instanceCount=n;
      const dir=new Float32Array(n*3),r=new Float32Array(n);
      for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,rr=Math.sqrt(1-y*y),a=i*2.39996;dir.set([Math.cos(a)*rr,y,Math.sin(a)*rr],i*3);r[i]=(Math.sin(i*91.7)*43758.5453%1+1)%1}
      geo.setAttribute('idir',new THREE.InstancedBufferAttribute(dir,3));geo.setAttribute('irnd',new THREE.InstancedBufferAttribute(r,1));
      const size=big?1:.6;
      const f=new THREE.Mesh(geo,new THREE.ShaderMaterial({vertexShader:feaVS,fragmentShader:feaFS,uniforms:{...u,fw:{value:sk.fw*size/Math.sqrt(c.dense)},fl:{value:sk.fl*size*lenK}},side:THREE.DoubleSide,alphaToCoverage:true}));
      f.frustumCulled=false;g.add(f);
    }
  }
  return g;
}
function solid(parent,col,pos,scale,rough,geo,extra){
  const m=new THREE.Mesh(geo||G.ball,new THREE.MeshStandardMaterial(Object.assign({color:col,roughness:rough===undefined?.35:rough,fog:false},extra)));
  m.position.set(...pos);m.scale.set(...scale);m.castShadow=!(extra&&extra.transparent);parent.add(m);return m;
}
function tube(parent,pts,r,col,rough,extra){
  const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),Math.max(12,pts.length*7),r,8);
  const m=solid(parent,col,[0,0,0],[1,1,1],rough===undefined?.6:rough,geo,extra);
  for(const p of[pts[0],pts[pts.length-1]])solid(parent,col,p,[r,r,r],rough===undefined?.6:rough,G.mid,extra);
  return m;
}
// Tapering horn or tentacle made of one mesh.
function horn(parent,pts,r0,r1,col,rough,rings){
  const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),S=24,R=10;
  const geo=new THREE.TubeGeometry(curve,S,1,R),pos=geo.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<=S;i++){const c=curve.getPointAt(i/S),k=(r0+(r1-r0)*(i/S))*(rings?1+.09*Math.sin(i*2.4):1);
    for(let j=0;j<=R;j++){const n=i*(R+1)+j;v.fromBufferAttribute(pos,n).sub(c).multiplyScalar(k).add(c);pos.setXYZ(n,v.x,v.y,v.z)}}
  geo.computeVertexNormals();
  const m=solid(parent,col,[0,0,0],[1,1,1],rough===undefined?.4:rough,geo);
  solid(parent,col,pts[pts.length-1],[r1,r1,r1],rough,G.mid);return m;
}
function flatShape(parent,pts,col,opacity){
  const s=new THREE.Shape();s.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++){const p=pts[i];p.length==4?s.quadraticCurveTo(...p):s.lineTo(...p)}
  const geo=new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:10});
  return solid(parent,col,[0,0,0],[1,1,1],.55,geo,opacity<1?{transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide,emissive:C3(col),emissiveIntensity:.2}:{side:THREE.DoubleSide});
}
const shade=(hex,k)=>'#'+C3(hex).multiplyScalar(k).getHexString();

function buildPip(c){
  const pip=new THREE.Group(),P={group:pip,arms:[],ears:[],eyes:[],wings:[],shut:[],brows:[],mouth:[],nose:[]};
  const sh=SHAPES[c.shape]||{};
  const A=.85*c.wide*(sh.wide||1),B=.9*c.tall*(sh.tall||1),D=.74*c.deep*(1+c.wide*(sh.wide||1))/2;
  const E=Math.max(c.square,sh.square||2),taper=c.taper+(sh.taper||0),belly=c.belly+(sh.belly||0),puff=c.puff;
  const shape=[E,taper,belly,puff];
  const wfac=y=>1-taper*y+belly*Math.exp(-Math.pow(y+.38,2)*6)+puff*Math.exp(-Math.pow(y+.06,2)*16);
  // depth of the body surface at (x,y): where face parts sit
  const front=(x,y)=>{const py=Math.min(.97,Math.abs(y/B))*Math.sign(y),s=wfac(py),px=Math.abs(x/(A*s));
    return D*s*Math.pow(Math.max(.03,1-Math.pow(px,E)-Math.pow(Math.abs(py),E)),1/E)};
  const side=y=>{const py=Math.min(.97,Math.abs(y/B))*Math.sign(y);return A*wfac(py)*Math.pow(1-Math.pow(Math.abs(py),E),1/E)};
  Object.assign(P,{A,B,D});
  const sk=SKINS[c.skin];
  const lift=sk.fur?0:sk.feather?.05:(sk.surf==11||sk.surf==3)?.03:.006;

  // ----- face layout -----
  const r=c.esize,ex=.31*c.egap,ey=.16*c.ehigh;
  const spots=c.ecount=='One'?[[0,ey,1.45]]:c.ecount=='Three'?[[-ex,ey,1],[ex,ey,1],[0,ey+.3*r,.75]]:[[-ex,ey,1],[ex,ey,1]];
  const ny=-.03+c.nhigh,my=-.15+c.mhigh+c.nhigh*.5;
  const holes=[0,1,2,3].map(()=>new THREE.Vector4());
  spots.forEach((s,i)=>holes[i].set(s[0],s[1],.19*r*s[2]*Math.max(c.ew,c.eh),0));
  if(spots.length<4)holes[3].set(0,(ny+my)/2,.14*Math.max(c.msize,c.nsize*.8),0);
  const eyeA=new THREE.Vector4(ex/A,ey/B,0,c.ecount=='One'?0:1);
  blob(c,pip,{scale:[A,B,D],shape,mask:1,holes,eyeA,len:1});

  if(sk.surf==3)for(const s of[-1,1])for(let i=0;i<8;i++){const a=.42+i*.27,py=B*Math.cos(a),sz=(1-Math.abs(i-3)*.09)*Math.min(1.3,c.bumpy);
    const sw=wfac(py/B),x=s*.13*A,z=-D*sw*Math.pow(Math.max(.03,1-Math.pow(Math.abs(x/(A*sw)),E)-Math.pow(Math.abs(py/B),E)),1/E);
    const m=solid(pip,shade(c.fur,.62),[x,py,z-.022],[.038*sz,.2*sz,.09*sz],.55,G.cone);m.lookAt(x*2,py+py/B*.6,z*2);m.rotateX(Math.PI/2);}

  // ----- eyes -----
  const sparkle=['Sparkle','Big anime','Starry'].includes(c.eye);
  spots.forEach(([x,y,k],i)=>{
    const rr=r*k,z=front(x,y)+.018+lift,g=new THREE.Group();g.position.set(x,y,z);
    const nx=x/(A*A)*1.1,nyy=y/(B*B)*1.1,nz=z/(D*D);g.lookAt(x+nx,y+nyy,z+nz);pip.add(g);P.eyes.push(g);
    g.rotateZ((x>0?1:x<0?-1:0)*c.etilt);
    const shell=new THREE.Group();shell.scale.set(rr*c.ew,rr*c.eh,1);g.add(shell);
    const look=new THREE.Group();const iris=c.odd=='On'&&i==1?c.iris2:c.iris,iz=c.irisz,pz=c.pupil;
    const dot=(col,p,s,rough,extra)=>solid(look,col,p,s,rough,G.ball,extra);
    if(c.eye=='Button'){solid(shell,0x120b0b,[0,0,0],[.13,.14,.09],.04);solid(shell,iris,[0,0,.02],[.115,.125,.076],.1);solid(shell,0x120b0b,[0,0,.04],[.1,.11,.064],.04);shell.add(look)}
    else if(c.eye=='Dot'){shell.add(look);dot(0x150e10,[0,0,.01],[.08*pz,.1*pz,.06],.15)}
    else if(c.eye=='Bulgy'){solid(shell,c.fur,[0,.01,-.02],[.2,.21,.11],.6);solid(shell,0xf8f4ec,[0,0,.06],[.17,.18,.11],.12);shell.add(look);look.position.z=0;
      dot(iris,[0,0,.15],[.11*iz,.12*iz,.035],.1);dot(0x050202,[0,0,.175],[.065*pz,.07*pz,.022],.05)}
    else{
      const dark=c.eye=='Sparkle';
      solid(shell,dark?0x140c0c:0xf7f3ee,[0,0,0],[.19,.21,.095],.18);shell.add(look);
      const big=c.eye=='Big anime'?1.3:dark?1.16:1;
      dot(shade(iris,.45),[0,-.01,.052],[.132*iz*big,.145*iz*big,.048],.2);
      dot(iris,[0,-.02,.064],[.115*iz*big,.125*iz*big,.044],.12,{emissive:C3(iris),emissiveIntensity:.18});
      const pw=c.eye=='Cat slit'?[.028,.11]:c.eye=='Goat'?[.095,.034]:[.07,.078];
      dot(0x050202,[0,-.01,.092],[pw[0]*pz*big,pw[1]*pz*big,.022],.05);
      if(c.eye=='Gentle')tube(shell,[[-.19,.03,.085],[-.09,.11,.105],[.02,.13,.11],[.19,.05,.085]],.022,shade(c.fur,.55));
    }
    if(sparkle||!['Dot','Gentle'].includes(c.eye)){
      const zz=c.eye=='Bulgy'?.2:c.eye=='Button'?.11:.125;
      for(const[dx,dy,s]of[[-.055,.065,.038],[.05,-.055,.018],...(sparkle?[[.062,.04,.015],[-.03,-.08,.01]]:[])]){
        const m=new THREE.Mesh(G.mid,new THREE.MeshBasicMaterial({color:0xffffff}));m.position.set(dx,dy,zz);m.scale.set(s,s,.008);look.add(m)}
      if(c.eye=='Starry')for(const a of[0,Math.PI/2]){const m=new THREE.Mesh(G.mid,new THREE.MeshBasicMaterial({color:0xffffff}));m.position.set(-.02,.015,.13);m.scale.set(.085,.012,.006);m.rotation.z=a;look.add(m)}
    }
    const lidAmt=c.eye=='Sleepy'?Math.max(c.lids,.45):c.lids;
    if(lidAmt>.03){const lid=new THREE.Mesh(new THREE.SphereGeometry(1,30,16,0,Math.PI*2,0,Math.PI*lidAmt*.72),new THREE.MeshStandardMaterial({color:c.fur,roughness:.85}));lid.scale.set(.2,.222,.14);shell.add(lid)}
    if(c.lash!='Off'){const long=c.lash=='Long'?1:.55;for(let j=0;j<3;j++){const s=x<0?-1:1,a=s>0?.45+j*.33:Math.PI-.45-j*.33,cs=Math.cos(a),sn=Math.sin(a);
      tube(shell,[[cs*.18,sn*.2,.06],[cs*(.18+.07*long),sn*(.2+.065*long),.085],[cs*(.18+.11*long),sn*(.2+.1*long)+.015*long,.08]],.0105,0x1a0f10)}}
    g.userData={look,open:shell,baseZ:look.position.z};
    // closed-eye arc for blinking with joy or sleeping
    const shut=new THREE.Group();shut.position.set(x,y,z+.075);pip.add(shut);P.shut.push(shut);shut.rotation.z=(x>0?1:x<0?-1:0)*c.etilt;
    const w=.12*rr*c.ew;tube(shut,[[-w,-.03,0],[-w/2,.035,.015],[0,.055,.02],[w/2,.035,.015],[w,-.03,0]],.02,0x3a1c22);
  });

  // ----- brows (also used for moods) -----
  for(const s of[-1,1]){
    const bx=c.ecount=='One'?s*.14:s*ex,by=ey+.27*r*c.eh*(c.ecount=='One'?1.4:1)+c.bhigh,z=front(bx,by)+.075+lift;
    const g=new THREE.Group();g.position.set(bx,by,z);g.rotation.y=Math.atan2(bx/(A*A),front(bx,by)/(D*D))*.8;pip.add(g);
    const inner=new THREE.Group();g.add(inner);inner.rotation.z=s*c.btilt;
    const L=.11*c.blen,T=.022*c.bthick,style=c.brow=='None'?'Soft':c.brow;
    if(style=='Dots')solid(inner,c.browc,[0,0,0],[.04*c.blen,.03*c.bthick,.025],.8);
    else if(style=='Bushy')for(let i=0;i<5;i++){const t=(i-2)/2;solid(inner,c.browc,[t*L*.85,(1-t*t)*.022+((i%2)-.5)*.012,0],[L*.34,T*1.5,.03],.95)}
    else{const h=style=='Arched'?.055:style=='Flat'?0:.026;tube(inner,[[-L,-h*.4,-.008],[-L*.4,h*.8,0],[L*.4,h*.8,0],[L,-h*.4,-.008]],T*.7,c.browc,.8)}
    g.userData={s,show:c.brow!='None',inner,base:s*c.btilt};P.brows.push(g);
  }

  // ----- nose -----
  const nz=front(0,ny)+lift,n=c.nsize,nw=c.nwide,noseRoot=new THREE.Group();pip.add(noseRoot);P.nose.push(noseRoot);
  let mouthZ=0;
  if(c.nose=='Button'){solid(noseRoot,c.nosec,[0,ny,nz+.055],[.062*n*nw,.044*n,.04*n],.18);solid(noseRoot,0xffffff,[-.018*n,ny+.015*n,nz+.055+.039*n],[.012*n,.008*n,.004],.3)}
  if(c.nose=='Triangle'){const m=solid(noseRoot,c.nosec,[0,ny,nz+.055],[.068*n*nw,.05*n,.036],.3,G.tri);m.rotation.x=Math.PI}
  if(c.nose=='Heart'){for(const s of[-1,1])solid(noseRoot,c.nosec,[s*.025*n*nw,ny+.008*n,nz+.055],[.033*n*nw,.03*n,.028],.25);const m=solid(noseRoot,c.nosec,[0,ny-.02*n,nz+.055],[.052*n*nw,.04*n,.028],.25,G.cone);m.rotation.x=Math.PI}
  if(c.nose=='Dot')solid(noseRoot,c.nosec,[0,ny,nz+.04],[.028*n*nw,.022*n,.02],.2);
  if(c.nose=='Nostrils')for(const s of[-1,1])solid(noseRoot,c.nosec,[s*.04*n*nw,ny,nz+.02],[.014*n,.022*n,.014],.6);
  if(c.nose=='Snout'){const col=sk.surf==4?c.fur:'#f2a3a3',m=solid(noseRoot,col,[0,ny,nz+.04],[.13*n*nw,.1,.1*n],.55,G.cyl);m.rotation.x=Math.PI/2;
    solid(noseRoot,col,[0,ny,nz+.09],[.13*n*nw,.1*n,.028],.5);for(const s of[-1,1])solid(noseRoot,'#7a3d45',[s*.045*n*nw,ny,nz+.113],[.022*n,.034*n,.012],.8);mouthZ=0}
  if(c.nose=='Beak'){const m=solid(noseRoot,c.nosec=='#3a1c22'?'#f2a13c':c.nosec,[0,ny-.02,nz+.09*n],[.1*n*nw,.2*n,.072*n],.3,G.cone);m.rotation.x=Math.PI/2+.22}
  if(c.nose=='Muzzle'){for(const s of[-1,1])solid(noseRoot,c.bellyc,[s*.07*n*nw,ny-.04*n,nz+.005],[.11*n*nw,.085*n,.075],.95);solid(noseRoot,c.nosec,[0,ny+.022*n,nz+.082],[.052*n*nw,.036*n,.032],.2);mouthZ=.04*n}

  // ----- mouth -----
  const dark=0x3a1c22,ms=c.msize,mw=c.mwide;
  const M=(x,y,off)=>[x*ms*mw,my+y*ms,front(x*ms*mw,my+y*ms)+(off===undefined?.072:off)+lift+mouthZ*Math.max(0,1-Math.abs(x)*8)];
  const mouthRoot=new THREE.Group(),openRoot=new THREE.Group(),frownRoot=new THREE.Group();pip.add(mouthRoot,openRoot,frownRoot);
  const line=(pts,g,t)=>tube(g||mouthRoot,pts.map(([x,y])=>M(x,y)),t||.012,dark);
  const tooth=(x,y,w,h,cone)=>{const m=solid(mouthRoot,0xfffcf4,M(x,y,.078),[w*ms,h*ms,.012],.25,cone?G.cone:G.ball);if(cone)m.rotation.x=Math.PI};
  const smile=[[-.11,.03],[-.05,-.015],[0,-.025],[.05,-.015],[.11,.03]];
  if(c.mouth=='Smile')line(smile);
  if(c.mouth=='Cat')line([[-.11,.03],[-.055,-.012],[0,.033],[.055,-.012],[.11,.03]]);
  if(c.mouth=='Tooth'){line(smile);tooth(0,-.045,.026,.03)}
  if(c.mouth=='Buck teeth'){line(smile);for(const s of[-1,1])tooth(s*.024,-.05,.022,.038)}
  if(c.mouth=='Fangs'){line(smile);for(const s of[-1,1])tooth(s*.055,-.038,.017,.045,true)}
  if(c.mouth=='Tongue'){line(smile);solid(mouthRoot,0xe8707f,M(.015,-.05,.06),[.043*ms,.048*ms,.022],.5)}
  if(c.mouth=='Open grin'){const g=solid(mouthRoot,dark,M(0,.02,.035),[.115*ms*mw,.085*ms,.045],.8,new THREE.SphereGeometry(1,30,16,0,Math.PI*2,Math.PI/2,Math.PI/2));
    solid(mouthRoot,0xe8707f,M(0,-.035,.062),[.055*ms*mw,.024*ms,.022],.5);line([[-.115,.02],[0,.018],[.115,.02]])}
  if(c.mouth=='Little o'){solid(mouthRoot,dark,M(0,-.01,.05),[.036*ms*mw,.042*ms,.03],.8)}
  if(c.mouth=='Flat')line([[-.07,0],[0,0],[.07,0]]);
  if(c.mouth=='Wavy')line([[-.11,-.005],[-.055,.022],[0,-.01],[.055,.022],[.11,-.005]]);
  solid(openRoot,dark,M(0,-.02,.05),[.075*ms*mw,.085*ms,.045],.75);solid(openRoot,0xe8707f,M(0,-.06,.075),[.044*ms*mw,.028*ms,.022],.5);
  line([[-.09,-.03],[-.045,.01],[0,.02],[.045,.01],[.09,-.03]],frownRoot,.013);
  P.mouth=mouthRoot;P.open=openRoot;P.frown=frownRoot;
  P.tear=solid(pip,0x6cc4ff,[-ex,ey-.2,front(ex,ey-.2)+.13],[.033,.05,.033],.05,G.ball,{transparent:true,opacity:.85});P.tear.userData.y=ey-.18;

  // ----- whiskers -----
  if(c.whisk!='None'){const L=c.whisk=='Long'?.55:.33;for(const s of[-1,1])for(let i=0;i<3;i++){const x=s*.2,y=ny-.04-i*.045;
    tube(pip,[[x,y,front(x,y)+.06],[x+s*L*.55,y+(1-i)*.04,front(x,y)+.12],[x+s*L,y+(1-i)*.09-.04,front(x,y)+.07]],.0045,0xf4f0ea,.4)}}

  // ----- ears -----
  const es=c.earsize,el=c.earlen;
  if(c.ear!='None')for(const s of[-1,1]){
    const g=new THREE.Group();pip.add(g);P.ears.push(g);
    //            x    y    tilt  wx   hy   off
    const T={Bunny:[.5,.8,.2,.2,.45,.28],Bear:[.66,.7,.7,.27,.27,.12],Cat:[.58,.72,.55,.22,.2,.12],Fox:[.6,.7,.45,.25,.27,.17],Floppy:[.78,.55,2.3,.19,.45,.3],
      Mouse:[.72,.68,.75,.38,.38,.22],Elf:[.93,.2,1.35,.13,.36,.24],Fins:[.98,.1,1.4,.2,.22,.14],Frills:[.92,.25,1.2,.1,.2,.13]}[c.ear];
    const y=B*T[1];g.position.set(s*Math.min(side(y)*1.02,A*T[0]*c.earsp),y,0);g.userData.a=-s*(T[2]+c.eartilt);g.rotation.z=g.userData.a;
    const wx=T[3]*es,hy=T[4]*es*el,cy=T[5]*es*el;
    const o={scale:[wx,hy,.13*es],mask:2,inner:c.inner,len:.85,pos:[0,cy,0]};
    if(c.ear=='Cat'||c.ear=='Fox'){
      // pointed ears are a flattened taper
      blob(c,g,{...o,shape:[2,.55,0,0],scale:[wx,hy*1.15,.12*es]});
    }else if(c.ear=='Fins'){const f=flatShape(g,[[0,0],[-.05,.36,.1,.4],[.14,.28],[.24,.3],[.2,.16],[.3,.1],[.18,0,0,0]],c.inner,.85);f.scale.set(es,es*el,1);if(s<0)f.scale.x=-es;f.position.x=-s*.05}
    else if(c.ear=='Frills'){for(let i=0;i<3;i++){const a=(i-1)*.75,px=Math.sin(a)*s,L=.34*es*el;const end=[px*L*.7,Math.cos(a)*L,0];
      horn(g,[[0,0,0],[px*L*.3,Math.cos(a)*L*.55,.02],end],.05*es,.022*es,c.inner,.6);for(let j=1;j<5;j++)solid(g,c.inner,[end[0]*j/5+.035,end[1]*j/5,0],[.03*es,.022*es,.022*es],.6)}}
    else blob(c,g,o);
    if(c.ear=='Fox')blob(c,g,{pos:[0,cy+hy*.95,0],scale:[wx*.26,hy*.28,.07*es],col:'#f5f0ea',plain:true,len:.6,shape:[2,.5,0,0]});
  }

  // ----- horns and head tuft -----
  const hs=c.hsize,hc=c.hornc,top=B*.93;
  if(c.horn=='Unicorn')horn(pip,[[0,B*.9,D*.35],[0,B+.22*hs,D*.45],[0,B+.48*hs,D*.55]],.085*hs,.006,hc,.2,true);
  else if(c.horn!='None')for(const s of[-1,1]){
    const x=s*A*(c.horn=='Ram'?.6:.34),y=top*(c.horn=='Ram'?.86:1-taper*.05);const H=(dx,dy,dz)=>[x+s*dx*hs,y+dy*hs,(dz||0)*hs];
    if(c.horn=='Nubs')horn(pip,[H(0,-.06),H(.03,.07),H(.05,.14)],.085*hs,.045*hs,hc,.4);
    if(c.horn=='Devil')horn(pip,[H(0,-.06),H(.1,.13),H(.09,.3),H(.02,.37)],.085*hs,.008,hc,.25);
    if(c.horn=='Ram')horn(pip,[H(0,-.05),H(.14,.14,-.05),H(.34,.06,-.08),H(.37,-.17,0),H(.24,-.23,.14),H(.19,-.13,.2)],.11*hs,.022*hs,hc,.55,true);
    if(c.horn=='Antlers'){horn(pip,[H(0,-.06),H(.08,.2),H(.22,.37),H(.26,.54)],.045*hs,.018*hs,hc,.7);horn(pip,[H(.09,.21),H(.04,.36),H(.05,.45)],.028*hs,.014*hs,hc,.7);horn(pip,[H(.21,.36),H(.36,.4),H(.43,.48)],.027*hs,.013*hs,hc,.7)}
    if(c.horn=='Antennae'){horn(pip,[H(-.05,-.05),H(.01,.25,.05),H(.14,.45,.1)],.018*hs,.012*hs,hc,.6);solid(pip,hc,H(.14,.47,.1),[.062*hs,.062*hs,.062*hs],.2,G.ball,{emissive:C3(hc),emissiveIntensity:.35})}
    if(c.horn=='Spikes')for(let i=0;i<4;i++){const a=.35+i*.42,py=B*Math.cos(a),pz=-D*Math.sin(a);if(s>0){const m=solid(pip,hc,[0,py*1.04,pz*1.04],[.055*hs,.2*hs*(1-i*.12),.09*hs],.4,G.cone);m.rotation.x=-a}}
  }
  const tc=c.tuftc;
  if(c.tuft=='Sprout'){horn(pip,[[0,B*.95,0],[.02,B+.14,.02],[0,B+.24,.03]],.022,.016,'#5f9e45',.6);for(const s of[-1,1]){const m=solid(pip,'#79bd55',[s*.11,B+.27,.03],[.12,.022,.07],.55);m.rotation.z=s*.45}}
  if(c.tuft=='Leaf'){horn(pip,[[0,B*.95,0],[.03,B+.1,0],[.09,B+.17,0]],.02,.012,'#6b4a2f',.8);const m=solid(pip,tc,[.23,B+.2,0],[.2,.025,.12],.5);m.rotation.z=.3}
  if(c.tuft=='Curl')horn(pip,[[0,B*.94,.1],[-.04,B+.17,.16],[.09,B+.27,.18],[.18,B+.19,.18],[.11,B+.11,.17],[.07,B+.17,.17]],.06,.012,tc,.8);
  if(c.tuft=='Mohawk')for(let i=0;i<7;i++){const a=-.45+i*.27,py=B*Math.cos(a),pz=-D*Math.sin(a);horn(pip,[[0,py*.94,pz*.94],[0,py*1.13,pz*1.13-.01],[0,py*1.24,pz*1.2-.08]],.06,.006,tc,.8)}
  if(c.tuft=='Tuft')for(let i=0;i<7;i++){const a=(i-3)*.28;horn(pip,[[Math.sin(a)*.06,B*.95,.05],[Math.sin(a)*.17,B+.14-Math.abs(a)*.04,.08],[Math.sin(a)*.3,B+.2-Math.abs(a)*.1,.14+(i%2)*.03]],.038,.004,tc,.9)}

  // ----- arms -----
  const az=c.armsize,ay=-.08+c.armpos;
  if(c.arm!='None')for(const s of[-1,1]){
    const g=new THREE.Group();g.position.set(s*side(ay)*.9,ay,.1);pip.add(g);P.arms.push(g);
    if(c.arm=='Flippers'){const b=blob(c,g,{pos:[s*.14*az,-.2*az,.02],scale:[.09*az,.34*az,.2*az],len:.5});b.rotation.z=s*.55;continue}
    const l=(c.arm=='Long'?.42:.28)*az;
    blob(c,g,{pos:[s*l*.42,-l*.8,.05],scale:[.13*az,l,.14*az],len:.65}).rotation.z=s*.48;
    const hx=s*l*.85,hy=-l*1.6;
    if(c.arm=='Paws'){blob(c,g,{pos:[hx,hy,.09],scale:[.19*az,.17*az,.18*az],col:c.feet,plain:true,len:.5});
      if(c.beans=='On'){const pad=shade(c.feet,.62);solid(g,pad,[hx,hy-.04*az,.09+.19*az],[.075*az,.058*az,.03],.55);for(let i=-1;i<2;i++)solid(g,pad,[hx+i*.075*az,hy+.065*az-Math.abs(i)*.018,.09+.175*az],[.033*az,.033*az,.022],.55)}}
    if(c.arm=='Claws'){blob(c,g,{pos:[hx,hy,.09],scale:[.17*az,.14*az,.16*az],len:.4});for(let i=-1;i<2;i++)horn(g,[[hx+i*.07*az,hy-.07*az,.2*az],[hx+i*.085*az,hy-.14*az,.27*az],[hx+i*.09*az,hy-.21*az,.26*az]],.03*az,.003,'#f4ead8',.3)}
  }

  // ----- legs -----
  const ls=c.legsize,fy=-B;
  if(c.leg!='None')for(const s of[-1,1]){
    const x=s*.36*c.wide*c.stance;
    const foot=(px,py,pz,z,col)=>{
      if(c.leg=='Hooves'){const h=solid(pip,'#4a3a30',[px,py-.01,pz-.1],[.19*z,.19*z,.2*z],.3,new THREE.CylinderGeometry(.82,1,1,24));solid(pip,'#2a201a',[px,py-.01,pz-.1+.19*z],[.012,.14*z,.02],.6,G.box);return}
      blob(c,pip,{pos:[px,py,pz],scale:[.23*z,.14*z,.31*z],col:col||c.feet,plain:true,len:.45});
      if(c.leg=='Webbed')for(let i=-1;i<2;i++){horn(pip,[[px,py-.06*z,pz+.1],[px+i*.13*z,py-.09*z,pz+.3*z],[px+i*.21*z,py-.1*z,pz+.42*z]],.06*z,.04*z,c.feet,.5)}
      else if(c.leg=='Claws')for(let i=-1;i<2;i++)horn(pip,[[px+i*.11*z,py-.02,pz+.26*z],[px+i*.12*z,py-.03,pz+.37*z],[px+i*.125*z,py-.11*z,pz+.42*z]],.032*z,.003,'#f4ead8',.3);
      else if(c.beans=='On'&&c.leg!='Tiny')for(let i=-1;i<2;i++)solid(pip,shade(c.feet,.7),[px+i*.1*z,py+.02*z,pz+.3*z-Math.abs(i)*.025],[.04*z,.036*z,.026],.6);
    };
    if(c.leg=='Long'){blob(c,pip,{pos:[x*.85,fy-.14*ls,.05],scale:[.12,.27*ls,.12],len:.6});foot(x*.92,fy-.38*ls,.18,ls*.95)}
    else foot(x,fy+.02,.3,ls*(c.leg=='Tiny'?.62:1));
  }
  P.base=B+(c.leg=='None'?.03:c.leg=='Long'?.38*ls+.14*ls:.02+.12*ls*(c.leg=='Tiny'?.65:1));

  // ----- tail -----
  const ts=c.tsize;
  if(c.tail!='None'){
    const y=-B*.42,z=-front(0,y)*.93,g=new THREE.Group();g.position.set(0,y,z);pip.add(g);P.tail=g;
    const chain=(pts,rad,tipFrom,len)=>pts.forEach((p,i)=>blob(c,g,{pos:p.map(v=>v*ts),scale:[rad[i]*ts,rad[i]*ts,rad[i]*ts*1.25],col:i>=tipFrom?c.tailc:undefined,plain:i>=tipFrom,len}));
    if(c.tail=='Puff')blob(c,g,{pos:[0,0,-.1*ts],scale:[.23*ts,.23*ts,.21*ts],col:c.tailc,plain:true,len:1.5});
    if(c.tail=='Long')chain([[0,-.03,-.08],[0,-.1,-.22],[0,-.1,-.38],[0,-.02,-.52],[0,.12,-.6],[0,.28,-.62],[0,.42,-.58]],[.11,.105,.1,.095,.09,.085,.09],6,.6);
    if(c.tail=='Fox')chain([[0,-.02,-.08],[0,-.03,-.26],[0,.05,-.46],[0,.18,-.62],[0,.34,-.72],[0,.47,-.76]],[.11,.17,.22,.21,.15,.09],4,1.4);
    if(c.tail=='Croc'){const pts=[[0,-.1,-.12],[0,-.22,-.3],[0,-.32,-.48],[0,-.38,-.66],[0,-.4,-.82],[0,-.39,-.96]],rad=[.24,.2,.165,.13,.095,.06];chain(pts,rad,9,.3);
      pts.forEach((p,i)=>{const m=solid(g,shade(c.fur,.65),[0,(p[1]+rad[i]*1.02)*ts,p[2]*ts],[.04*ts,.13*ts*(1-i*.1),.07*ts],.5,G.cone);m.rotation.x=-.4})}
    if(c.tail=='Fish'){chain([[0,-.03,-.1],[0,-.02,-.24],[0,.02,-.36]],[.16,.11,.075],9,.3);const f=flatShape(g,[[0,0],[.14,.1,.34,.32],[.2,.06],[.22,0],[.2,-.08],[.3,-.28],[.1,-.1,0,0]],c.tailc,.9);f.rotation.y=Math.PI/2;f.position.set(0,.03*ts,-.4*ts);f.scale.set(ts,ts,1)}
    if(c.tail=='Curly pig'){const pts=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*4.2,rr=.13*(1-i/40);pts.push([Math.cos(a)*rr*ts,Math.sin(a)*rr*ts+.02,(-.06-i*.013)*ts])}horn(g,pts,.045*ts,.018*ts,c.fur,.55)}
    if(c.tail=='Devil'){const pts=[[0,0,0],[0,-.18,-.28],[0,-.08,-.55],[0,.22,-.62],[0,.42,-.5]].map(p=>p.map(v=>v*ts));horn(g,pts,.05*ts,.028*ts,c.fur,.5);const e=pts[4],m=solid(g,c.tailc,[e[0],e[1]+.06*ts,e[2]+.05*ts],[.11*ts,.18*ts,.05*ts],.4,G.cone);m.rotation.x=.7}
  }

  // ----- wings -----
  const wz=c.wsize,wc=c.wingc;
  if(c.wing!='None')for(const s of[-1,1]){
    const root=new THREE.Group(),y=.12;root.position.set(s*A*.66,y,-front(A*.66,y)*.9);pip.add(root);P.wings.push(root);root.userData.s=s;
    const g=new THREE.Group();g.scale.set(s*wz*1.18,wz*1.18,wz*1.18);root.add(g);
    if(c.wing=='Angel'){const rows=[[9,1,0,.105],[7,.72,.02,.09],[5,.46,.045,.08]];
      for(const[num,k,z,th]of rows)for(let i=0;i<num;i++){const a=1.15-i*(1.9/num),L=(.82-i*.035)*k,m=solid(g,shade(wc,1-(2-rows.length+i%2)*.03),[Math.cos(a)*L*.55+.04,Math.sin(a)*L*.55+.06,-z-i*.004],[L*.5,th,.022],.75,G.mid);m.rotation.z=a}}
    if(c.wing=='Bat'||c.wing=='Dragon'){const dr=c.wing=='Dragon',k=dr?1.2:1;
      const f=flatShape(g,[[0,0],[.3*k,.52*k],[.86*k,.6*k],[.62*k,.38*k,.74*k,.14*k],[.5*k,.26*k,.52*k,-.04*k],[.32*k,.14*k,.3*k,-.16*k],[.18*k,.04,0,-.08]],wc,dr?1:.96);f.position.z=-.02;
      const bone=shade(wc,.6);for(const end of[[.86,.6],[.74,.14],[.52,-.04],[.3,-.16]])horn(g,[[0,0,0],[.3*k,.52*k,0],[end[0]*k,end[1]*k,0]],.028,.006,bone,.6);
      if(dr)solid(g,'#f4ead8',[.3*k,.58*k,0],[.03,.09,.03],.3,G.cone)}
    if(c.wing=='Fairy'){const up=flatShape(g,[[0,0],[.12,.7,.56,.74],[.98,.72,.72,.34],[.5,.02,0,0]],wc,.42),low=flatShape(g,[[0,-.02],[.54,.04,.62,-.28],[.62,-.56,.3,-.44],[.04,-.32,0,-.02]],wc,.42);up.position.z=low.position.z=-.02;
      for(const end of[[.56,.66],[.72,.42],[.46,-.3]])tube(g,[[0,0,0],[end[0]*.5,end[1]*.62,0],[end[0],end[1],0]],.006,0xffffff,.3)}
  }

  // ----- hats -----
  const w=c.wcol,H=B+(sk.fur?.04:.01),hat=c.hat,flat=(E-2)*.07*B;
  if(hat=='Bow'){for(const s of[-1,1])solid(pip,w,[.3+s*.13,H,.3],[.14,.1,.07]).rotation.z=s*.35;solid(pip,w,[.3,H,.34],[.055,.065,.07])}
  if(hat=='Top hat'){solid(pip,w,[0,H+.03,0],[.5,.05,.5],.55,G.cyl);solid(pip,w,[0,H+.25,0],[.3,.4,.3],.55,G.cyl);solid(pip,shade(w,.5),[0,H+.11,0],[.306,.08,.306],.4,G.cyl)}
  if(hat=='Crown'){solid(pip,0xf2c14e,[0,H+.05,0],[.25,.12,.25],.25,G.cyl,{metalness:.6});for(let i=0;i<6;i++){const a=i*Math.PI/3;solid(pip,0xf2c14e,[Math.sin(a)*.21,H+.2,Math.cos(a)*.21],[.06,.18,.06],.25,G.cone,{metalness:.6});solid(pip,w,[Math.sin(a)*.255,H+.05,Math.cos(a)*.255],[.033,.033,.033],.1)}}
  if(hat=='Beanie'){const dome=new THREE.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2);solid(pip,w,[0,B*.72+flat,0],[A*.7,B*.47,D*.72],.95,dome);const t=solid(pip,shade(w,.75),[0,B*.73+flat,0],[A*.7,D*.72,.7],.95,G.torus);t.rotation.x=Math.PI/2;t.scale.z=.8;blob(c,pip,{pos:[0,B*1.22+flat,0],scale:[.15,.15,.15],col:'#f5f0ea',plain:true,len:1.2})}
  if(hat=='Cap'){const dome=new THREE.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2);solid(pip,w,[0,B*.74+flat,0],[A*.66,B*.42,D*.7],.8,dome);solid(pip,shade(w,.7),[0,B*.8+flat,D*.68],[A*.4,.03,D*.42],.7).rotation.x=.15;solid(pip,shade(w,.7),[0,B*1.16+flat,0],[.055,.035,.055],.6)}
  if(hat=='Wizard'){solid(pip,w,[0,H,0],[.55,.04,.55],.8,G.cyl);const m=solid(pip,w,[0,H+.45,-.03],[.34,.9,.34],.8,G.cone);m.rotation.x=-.08;for(const[x,y,z]of[[.1,.2,.27],[-.12,.38,.19],[.02,.6,.11]])solid(pip,0xf4d35e,[x,H+y,z],[.035,.035,.015],.2,G.mid,{emissive:C3(0xf4d35e),emissiveIntensity:.5})}
  if(hat=='Party'){const m=solid(pip,w,[-.2,H+.2,0],[.2,.52,.2],.5,G.cone);m.rotation.z=.25;solid(pip,0xf4d35e,[-.27,H+.47,0],[.065,.065,.065],.9)}
  if(hat=='Halo'){const t=solid(pip,0xffe58a,[0,B+.36,0],[.35,.35,.35],.3,G.torus,{emissive:C3(0xffd34d),emissiveIntensity:.8});t.rotation.x=Math.PI/2}
  if(hat=='Flower'){const y=B*.76,x=-A*.42,z=front(x,y)+.08;for(let i=0;i<6;i++){const a=i*1.047;solid(pip,w,[x+Math.cos(a)*.11,y+Math.sin(a)*.11,z],[.085,.085,.04],.6)}solid(pip,0xffd34d,[x,y,z+.05],[.064,.064,.045])}
  if(hat=='Headphones'){const pts=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI;pts.push([-Math.cos(a)*A*1.09,Math.sin(a)*B*1.09+.06,0])}tube(pip,pts,.05,shade(w,.55),.45);for(const s of[-1,1]){solid(pip,w,[s*side(.08)*1.07,.08,0],[.13,.23,.21],.35);solid(pip,shade(w,.45),[s*side(.08)*1.02,.08,0],[.1,.25,.23],.9)}}

  // ----- glasses -----
  if(c.glasses!='None'){
    const gc=c.gcol,y=ey,x=c.ecount=='One'?0:ex,z=front(x,y)+.22,R=.23*r;
    const sides=c.ecount=='One'?[0]:c.glasses=='Monocle'?[1]:[-1,1];
    for(const s of sides){
      if(c.glasses=='Square'){const q=R*.95;tube(pip,[[s*x-q,y+q*.8,z],[s*x,y+q*.85,z+.01],[s*x+q,y+q*.8,z],[s*x+q*1.02,y,z],[s*x+q*.9,y-q*.8,z],[s*x,y-q*.85,z+.01],[s*x-q*.9,y-q*.8,z],[s*x-q*1.02,y,z],[s*x-q,y+q*.8,z]],.022,gc,.3)}
      else solid(pip,gc,[s*x,y,z],[R,R,R],.3,G.torus);
      if(c.glasses=='Shades')solid(pip,0x0b0d14,[s*x,y,z],[R*.98,R*.98,.02],.05,G.ball,{metalness:.5,transparent:true,opacity:.93});
      else solid(pip,0xcfe6ff,[s*x,y,z],[R*.95,R*.95,.012],.05,G.ball,{transparent:true,opacity:.13,depthWrite:false});
      if(s&&c.glasses!='Monocle')tube(pip,[[s*(x+R),y,z],[s*side(y)*1.03,y+.04,z*.45],[s*side(y)*1.01,y+.02,0]],.017,gc,.3);
    }
    if(sides.length==2)tube(pip,[[-x+R,y,z],[0,y+.05,z+.02],[x-R,y,z]],.018,gc,.3);
    if(c.glasses=='Monocle')tube(pip,[[x+R,y-.04,z],[x+R+.1,y-.28,z-.05],[x+R+.02,y-.55,z-.18]],.006,0xf2c14e,.3);
  }

  // ----- neck -----
  if(c.neck!='None'){
    const y=-B*.4,col=c.ncol,ring=(yy,rad,colr,off)=>{const pts=[];const py=yy/B,s=wfac(py),k=Math.pow(1-Math.pow(Math.abs(py),E),1/E);
      for(let i=0;i<=32;i++){const a=i/32*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a),d=Math.pow(Math.pow(Math.abs(cs),E)+Math.pow(Math.abs(sn),E),1/E);
        pts.push([cs/d*(A*s*k+off),yy+.03*(1-sn),sn/d*(D*s*k+off)])}tube(pip,pts,rad,colr,.75)};
    if(c.neck=='Scarf'){ring(y,.09,col,.08);ring(y-.075,.07,shade(col,.8),.09);const m=tube(pip,[[.28,y,front(.28,y)+.15],[.33,y-.2,front(.33,y-.2)+.17],[.36,y-.4,front(.36,y-.4)+.14]],.085,col,.85)}
    else{ring(y,.035,col,.07);const z=front(0,y)+.13;
      if(c.neck=='Bow tie'){for(const s of[-1,1]){const m=solid(pip,col,[s*.12,y,z],[.085,.13,.05],.5,G.cone);m.rotation.z=s*Math.PI/2}solid(pip,shade(col,.7),[0,y,z+.02],[.048,.052,.045],.4)}
      else{solid(pip,0xf2c14e,[0,y-.09,z],[.085,.085,.075],.2,G.ball,{metalness:.7});solid(pip,0x3a2a10,[0,y-.12,z+.068],[.05,.011,.012],.6)}}
  }

  // size of everything, used to frame the Pip on screen
  pip.updateMatrixWorld(true);const box=new THREE.Box3(),b=new THREE.Box3();
  pip.traverse(m=>{if(!m.isMesh||m.userData.caster)return;const u=m.material.uniforms;
    if(u&&u.sc){const h=u.sc.value;b.min.copy(h).negate().multiplyScalar(1.08);b.max.copy(h).multiplyScalar(1.08)}
    else{if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();b.copy(m.geometry.boundingBox)}
    box.union(b.applyMatrix4(m.matrixWorld))});
  P.box=box;
  // where a ray (in the Pip's own space) meets the body, as a direction on the unit sphere
  const f=(x,y,z)=>{const u=y/B,w=wfac(Math.max(-1,Math.min(1,u)));return Math.pow(Math.abs(x/(A*w)),E)+Math.pow(Math.abs(u),E)+Math.pow(Math.abs(z/(D*w)),E)-1};
  const at=(r,t)=>f(r.origin.x+r.direction.x*t,r.origin.y+r.direction.y*t,r.origin.z+r.direction.z*t);
  P.hit=ray=>{const mid=-ray.origin.dot(ray.direction),R=Math.max(A,B,D)*1.9;
    let prev=mid-R;for(let t=mid-R;t<=mid+R;t+=.03){if(at(ray,t)<0){let lo=prev,hi=t;for(let i=0;i<14;i++){const m=(lo+hi)/2;at(ray,m)<0?hi=m:lo=m}
      const p=ray.direction.clone().multiplyScalar(hi).add(ray.origin),w=wfac(p.y/B);return new THREE.Vector3(p.x/(A*w),p.y/B,p.z/(D*w)).normalize()}prev=t}
    return null};
  return P;
}
function disposePip(P){
  P.group.traverse(m=>{if(m.material&&m.material!==CASTER)m.material.dispose();if(m.geometry&&!SHARED.has(m.geometry)&&m.geometry!==featherQuad&&!m.geometry.isInstancedBufferGeometry)m.geometry.dispose();
    else if(m.geometry&&m.geometry.isInstancedBufferGeometry){
      // free only the per-instance buffers, the base mesh is shared
      m.geometry.index=null;delete m.geometry.attributes.position;m.geometry.dispose()}});
}
