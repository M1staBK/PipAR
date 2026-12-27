'use strict';
// Every customizable option, the defaults, and the inventory (up to 50 Pips).
const SKINS={Fluffy:{fur:1,len:.085,shells:30,dens:80},Plush:{fur:1,len:.035,shells:18,dens:105},Silky:{fur:1,len:.17,shells:36,dens:95,flow:1.6},
'Curly wool':{fur:2,len:.095,shells:28,dens:34,flow:.15},Spiky:{fur:3,len:.17,shells:32,dens:21,flow:.08},Velvet:{fur:1,len:.014,shells:10,dens:125},
'Cow hide':{fur:1,len:.018,shells:12,dens:100},Feathers:{feather:1,fw:.135,fl:.25,count:820},'Downy chick':{fur:1,len:.13,shells:30,dens:46,flow:.2},
Scales:{surf:1},'Fish scales':{surf:2},Crocodile:{surf:3},'Pig skin':{surf:4},Frog:{surf:5},Elephant:{surf:6},Jelly:{surf:7},Vinyl:{surf:8},Knitted:{surf:9},Metal:{surf:10},Stone:{surf:11}};
const PATTS=['Solid','Spots','Stripes','Patches','Tips','Two-tone','Cow','Tiger','Leopard','Giraffe','Socks','Mask','Galaxy','Freckled'];
const SHAPES={Round:{},Pear:{taper:.2,belly:.08},Bean:{wide:.86,tall:1.12,belly:.1},Egg:{taper:.14,tall:1.1},Chunky:{wide:1.2,square:2.7,belly:.06},Cube:{square:4},Drop:{taper:.3,tall:1.08},Mochi:{wide:1.25,tall:.8,belly:.12},'Tiny head':{taper:.36}};
const PAL=['#4fb8b0','#9b7fe0','#f08fb4','#f2a14c','#f4d35e','#86c563','#3f7d4a','#5a97e8','#2b3f7a','#f4e2bd','#f2b8a8','#e8705c','#c23b3b','#6a3b1c','#b98a5a','#f5f5f5','#8d8f9c','#2f2b3a','#d94f70','#f2c14e'];

// tab -> list of controls.  c:colour  r:slider  o:options  h:heading
const TABS={
Body:[['o','shape','Body shape',Object.keys(SHAPES)],['r','size','Size',.6,1.3],['r','wide','Width',.72,1.35],['r','tall','Height',.72,1.3],['r','deep','Depth',.75,1.3],['r','taper','Head and hip balance',-.25,.4],['r','square','Boxiness',2,4],['r','belly','Belly',0,.22],['r','puff','Cheek puff',0,.18]],
Skin:[['o','skin','Skin type',Object.keys(SKINS)],['r','flen','Fur or feather length',.3,2],['r','dense','Fineness',.65,1.5],['r','bumpy','Texture depth',0,1.8],['r','gloss','Shine',0,2],['r','clump','Fur clumping',0,2]],
Colors:[['c','fur','Main colour'],['c','bellyc','Belly colour'],['o','bellyOn','Belly patch',['On','Off']],['r','bellys','Belly patch size',.5,1.5]],
Pattern:[['o','patt','Pattern',PATTS],['c','pcol','Pattern colour'],['r','pscale','Pattern size',.45,2],['r','pamt','Pattern amount',0,1],['r','pseed','Shuffle markings',0,20]],
Eyes:[['o','eye','Eye style',['Classic','Sparkle','Big anime','Gentle','Button','Dot','Sleepy','Cat slit','Goat','Starry','Bulgy']],['o','ecount','Number of eyes',['Two','One','Three']],['c','iris','Iris colour'],['o','odd','Odd eyes',['Off','On']],['c','iris2','Second iris colour'],
 ['r','esize','Size',.6,1.5],['r','ew','Width',.7,1.35],['r','eh','Height',.65,1.4],['r','egap','Spacing',.7,1.5],['r','ehigh','Position',-.5,2],['r','etilt','Tilt',-.6,.6],['r','irisz','Iris size',.6,1.3],['r','pupil','Pupil size',.5,1.6],['o','lash','Lashes',['Off','Short','Long']],['r','lids','Eyelids',0,.75]],
Brows:[['o','brow','Brow style',['None','Soft','Bushy','Arched','Flat','Dots']],['c','browc','Brow colour'],['r','bthick','Thickness',.5,2],['r','blen','Length',.6,1.6],['r','btilt','Tilt',-.6,.6],['r','bhigh','Height',-.08,.18]],
Nose:[['o','nose','Nose',['Button','Triangle','Heart','Dot','Snout','Beak','Muzzle','Nostrils','None']],['c','nosec','Nose colour'],['r','nsize','Size',.5,2],['r','nwide','Width',.6,1.6],['r','nhigh','Position',-.14,.12]],
Mouth:[['o','mouth','Mouth',['Smile','Cat','Tooth','Buck teeth','Fangs','Tongue','Open grin','Little o','Flat','Wavy','None']],['r','msize','Size',.55,1.8],['r','mwide','Width',.6,1.8],['r','mhigh','Position',-.18,.1]],
Cheeks:[['o','blush','Blush',['On','Off']],['c','bcol','Blush colour'],['r','bsize','Blush size',.5,1.8],['o','freckles','Freckles',['Off','On']],['o','whisk','Whiskers',['None','Short','Long']]],
Ears:[['o','ear','Ears',['Bunny','Bear','Cat','Fox','Floppy','Mouse','Elf','Fins','Frills','None']],['r','earsize','Size',.5,1.7],['r','earlen','Length',.6,1.7],['r','earsp','Spread',.6,1.35],['r','eartilt','Tilt',-.6,.8],['c','inner','Inner colour']],
Horns:[['o','horn','Horns',['None','Nubs','Devil','Ram','Unicorn','Antlers','Antennae','Spikes']],['c','hornc','Horn colour'],['r','hsize','Size',.5,1.8],['o','tuft','Head tuft',['None','Sprout','Curl','Mohawk','Tuft','Leaf']],['c','tuftc','Tuft colour']],
Arms:[['o','arm','Arms',['Stubby','Long','Paws','Flippers','Claws','None']],['r','armsize','Size',.55,1.6],['r','armpos','Position',-.3,.3],['o','beans','Toe beans',['On','Off']],['c','feet','Paw and foot colour']],
Legs:[['o','leg','Legs',['Feet','Long','Tiny','Hooves','Webbed','Claws','None']],['r','legsize','Size',.55,1.6],['r','stance','Stance',.6,1.5]],
Tail:[['o','tail','Tail',['None','Puff','Long','Fox','Croc','Fish','Curly pig','Devil']],['r','tsize','Size',.5,1.8],['c','tailc','Tail tip colour'],['o','wing','Wings',['None','Angel','Bat','Fairy','Dragon']],['r','wsize','Size',.5,1.7],['c','wingc','Wing colour']],
Wear:[['o','hat','Hat',['None','Bow','Top hat','Crown','Beanie','Cap','Wizard','Party','Halo','Flower','Headphones']],['c','wcol','Hat colour'],['o','glasses','Glasses',['None','Round','Square','Shades','Monocle']],['c','gcol','Frame colour'],['o','neck','Neck',['None','Bow tie','Scarf','Bell collar']],['c','ncol','Neck colour']],
Soul:[['o','nature','Personality',['Cheerful','Playful','Shy','Lazy','Grumpy']],['r','voice','Voice pitch',.55,1.7]],
Scene:[]};

const DEF={art:'',name:'Pip',shape:'Round',size:1,wide:1,tall:1,deep:1,taper:0,square:2,belly:0,puff:0,
skin:'Fluffy',flen:1,dense:1,bumpy:1,gloss:1,clump:1,fur:'#4fb8b0',bellyc:'#f4e2bd',bellyOn:'On',bellys:1,patt:'Solid',pcol:'#2f6f75',pscale:1,pamt:.5,pseed:0,
eye:'Classic',ecount:'Two',iris:'#6a3b1c',odd:'Off',iris2:'#5a97e8',esize:1,ew:1,eh:1,egap:1,ehigh:1,etilt:0,irisz:1,pupil:1,lash:'Off',lids:0,
brow:'None',browc:'#2f2b3a',bthick:1,blen:1,btilt:0,bhigh:0,nose:'Button',nosec:'#3a1c22',nsize:1,nwide:1,nhigh:0,mouth:'Smile',msize:1,mwide:1,mhigh:0,
blush:'On',bcol:'#f28b8b',bsize:1,freckles:'Off',whisk:'None',ear:'Bunny',earsize:1,earlen:1,earsp:1,eartilt:0,inner:'#ee8577',
horn:'None',hornc:'#f4e2bd',hsize:1,tuft:'None',tuftc:'#4fb8b0',arm:'Stubby',armsize:1,armpos:0,beans:'On',feet:'#e8705c',leg:'Feet',legsize:1,stance:1,
tail:'Puff',tsize:1,tailc:'#f5f5f5',wing:'None',wsize:1,wingc:'#f5f5f5',hat:'None',wcol:'#d94f70',glasses:'None',gcol:'#2f2b3a',neck:'None',ncol:'#c23b3b',nature:'Cheerful',voice:1};

const MAX_PIPS=50;
const pick=l=>l[Math.random()*l.length|0];
const rnd=(a,b)=>a+Math.random()*(b-a);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const NAMES=['Pip','Mochi','Biscuit','Nimbus','Pudding','Sprout','Waffle','Pebble','Clover','Momo','Tofu','Bramble','Noodle','Peaches','Cosmo','Fig','Pickle','Juniper','Bubbles','Toast','Kiwi','Marble','Dumpling','Ziggy','Olive','Poppy','Comet','Truffle','Bean','Sunny'];

// Turns any saved or partial object into a complete, valid look.
function clean(c){
  const o={...DEF};
  if(c&&typeof c=='object')for(const k in DEF)if(typeof c[k]==typeof DEF[k])o[k]=c[k];
  for(const t in TABS)for(const d of TABS[t]){const k=d[1];
    if(d[0]=='o'&&!d[3].includes(o[k]))o[k]=DEF[k];
    if(d[0]=='r')o[k]=Math.min(d[4],Math.max(d[3],Number.isFinite(o[k])?o[k]:DEF[k]));
    if(d[0]=='c'&&!/^#[0-9a-f]{6}$/i.test(o[k]))o[k]=DEF[k];}
  if(!o.art.startsWith('data:image/png;base64,'))o.art='';
  o.name=String(o.name).slice(0,16)||'Pip';return o;
}

function surprise(){
  const o={...DEF};
  for(const t in TABS)for(const d of TABS[t]){const k=d[1];
    if(d[0]=='o')o[k]=pick(d[3]);
    if(d[0]=='c')o[k]=pick(PAL);
    if(d[0]=='r')o[k]=DEF[k]+(rnd(d[3],d[4])-DEF[k])*.45;}
  // keep random Pips cute: most of the time skip the rarer extras
  if(Math.random()<.85)o.ecount='Two';
  for(const[k,p]of[['horn',.7],['tuft',.6],['wing',.75],['hat',.6],['glasses',.75],['neck',.7],['whisk',.65],['brow',.5]])if(Math.random()<p)o[k]='None';
  if(Math.random()<.45)o.patt='Solid';
  o.lids=Math.random()<.85?0:o.lids;o.square=Math.random()<.8?2:o.square;o.lash=Math.random()<.7?'Off':o.lash;
  if(o.mouth=='None')o.mouth='Smile';
  if(o.skin=='Cow hide'){o.patt='Cow';o.fur='#f5f5f5';o.pcol='#2f2b3a'}
  if(o.skin=='Pig skin'){o.fur='#f2b8a8';o.patt='Solid';o.nose='Snout';o.tail='Curly pig'}
  if(o.skin=='Crocodile'){o.fur=pick(['#3f7d4a','#86c563','#8d8f9c']);o.tail='Croc';o.bellyc='#f4e2bd'}
  return o;
}

const store={
  data:{sel:null,list:[]},
  load(){
    try{const d=JSON.parse(localStorage.getItem('pips5'));if(d&&Array.isArray(d.list))this.data=d}catch(e){}
    this.data.list=this.data.list.filter(p=>p&&p.id&&p.cfg).slice(0,MAX_PIPS);
    this.data.list.forEach(p=>p.cfg=clean(p.cfg));
    if(!this.data.list.length){   // first run: bring over the Pip from the previous version
      let old=null,joy=70;
      try{old=JSON.parse(localStorage.getItem('pip3'));joy=+localStorage.getItem('pipjoy')||70}catch(e){}
      if(old){
        if(typeof old.belly=='string'){old.bellyc=old.belly;delete old.belly}
        old.dense=(old.dense||105)/105;
        if(old.wear){if(old.wear=='Glasses'){old.glasses='Round';old.gcol=old.wcol}else old.hat=old.wear=='Hat'?'Top hat':old.wear}
        if(old.lash=='On')old.lash='Long';
        old.scene={Studio:'studio',Sunset:'sunset',Night:'night',Meadow:'meadow',Room:'lounge'}[old.scene];
        old.tail='None';
      }
      this.data.list=[{id:uid(),cfg:clean(old),joy,scene:old&&old.scene||'studio',born:Date.now()}];
    }
    if(!this.get(this.data.sel))this.data.sel=this.data.list[0].id;
    this.save();
  },
  save(){try{localStorage.setItem('pips5',JSON.stringify(this.data));return true}catch(e){return false}},
  get(id){return this.data.list.find(p=>p.id==id)},
  cur(){return this.get(this.data.sel)},
  uniqueName(base,skip){
    const used=new Set(this.data.list.filter(p=>p.id!=skip).map(p=>p.cfg.name.toLowerCase()));
    let n=base.slice(0,16),i=2;
    while(used.has(n.toLowerCase())){const s=' '+i++;n=base.slice(0,16-s.length)+s}
    return n;
  },
  add(cfg){
    if(this.data.list.length>=MAX_PIPS)return null;
    const p={id:uid(),cfg:clean(cfg),joy:70,scene:this.cur()?this.cur().scene:'studio',born:Date.now()};
    p.cfg.name=this.uniqueName(p.cfg.name);
    this.data.list.push(p);this.data.sel=p.id;this.save();return p;
  },
  remove(id){
    if(this.data.list.length<2)return false;
    this.data.list=this.data.list.filter(p=>p.id!=id);
    if(this.data.sel==id)this.data.sel=this.data.list[0].id;
    this.save();return true;
  },
  rename(id,name){const p=this.get(id);if(!p)return;p.cfg.name=this.uniqueName(name.trim()||'Pip',id);this.save()}
};
