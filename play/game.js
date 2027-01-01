import {open3d,options} from './world.js';import {LOOKS,KEYS,random,clean,maker} from './people.js';import {TRACKS,lay} from './tracks.js';import {particles} from './fx.js';
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('pp-'+k));v===null?localStorage.removeItem('pp-'+k):localStorage.setItem('pp-'+k,JSON.stringify(v))}catch{return null}};
const clock=ms=>`${Math.floor(ms/60000)}:${(ms%60000/1000).toFixed(1).padStart(4,'0')}`,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let toastT;const say=t=>{$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,4500)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=()=>innerWidth<=760&&innerHeight>480;

/* ---------- you ---------- */
const me={name:store('name')||'',look:clean(store('look')||random()),x:20,z:128,h:Math.PI,speed:0};
let key=store('key');if(!key){key=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');store('key',key)}

/* ---------- the world ---------- */
let cover=[0,0];const D=await(await fetch('data.json')).json();let S,view;
// No trees on the race roads, or just in front of them where they would hide the karts
{const LL0=(a,o)=>[(o-75.587)*97940,(28.364-a)*111195],near=new Set();for(const t of TRACKS)for(const[x,z]of lay(t,D,LL0))for(let i=-3;i<=4;i++)for(let j=-3;j<=4;j++)if(Math.hypot(i-.5,j-.5)<3.6)near.add(Math.floor(x/3+i)+','+Math.floor(z/3+j));options.tree=q=>!near.has(Math.floor(q[0]/3)+','+Math.floor(q[1]/3))}
try{view=open3d($('world'),{data:()=>D,cover:()=>cover,clear:()=>[],dest:()=>null,start:()=>null,pick(){},icon:()=>['#000',''],state:()=>({}),fail:()=>location.reload()});view.setLook('pixel')}
catch(e){console.error(e);$('load').querySelector('span').textContent='This game needs 3D graphics, and this browser could not start them. Try another browser or turn on hardware acceleration.';throw e}
S=view.stage;view.show(false);S.ctl.enabled=false;view.refresh(false);
let hd=null,hdOn=false;const {T,LL,scene}=S,make=maker(T),folk=new T.Group();scene.add(folk);
const hour=new Date().getHours();let eve=hour<6||hour>=18;const light=()=>{view.setSky(eve);if(hd)hd.mood(eve);S.R.shadowMap.needsUpdate=true;$('sky').textContent=eve?'Day':'Evening';$('sky').setAttribute('aria-label',eve?'Show the campus by day':'Show the campus in the evening')};$('sky').onclick=()=>{eve=!eve;light()};light();

/* Where you can't walk: every building, drawn onto a grid of one-metre squares */
const X0=-320,Z0=-300,GW=680,GH=1200,grid=new Uint8Array(GW*GH),low=new Float32Array(GW*GH).fill(-99),grass=new Uint8Array(GW*GH);
{const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();for(const m of S.solids){const h={},mc=m.material.color?.getHSL(h),kind=m.material.map&&h.l>.99&&m.geometry.attributes.position.count<40?1:h.h>.18&&h.h<.34&&h.s>.15&&h.l<.6?2:0;const g=m.geometry,p=g.attributes.position,ix=g.index,n=ix?ix.count:p.count,at=(v,i)=>v.fromBufferAttribute(p,ix?ix.getX(i):i).applyMatrix4(m.matrixWorld);
  for(let i=0;i<n;i+=3){at(a,i);at(b,i+1);at(c,i+2);const d=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z);if(Math.abs(d)<.01)continue;const top=Math.max(a.y,b.y,c.y)>1.3;
    for(let x=Math.ceil(Math.min(a.x,b.x,c.x)-X0-.5);x<=Math.max(a.x,b.x,c.x)-X0;x++)for(let z=Math.ceil(Math.min(a.z,b.z,c.z)-Z0-.5);z<=Math.max(a.z,b.z,c.z)-Z0;z++){const px=x+X0+.5-a.x,pz=z+Z0+.5-a.z,u=(px*(c.z-a.z)-(c.x-a.x)*pz)/d,v=((b.x-a.x)*pz-px*(b.z-a.z))/d;if(u>=-.02&&v>=-.02&&u+v<=1.02&&x>=0&&z>=0&&x<GW&&z<GH){const i=z*GW+x,y=a.y+(b.y-a.y)*u+(c.y-a.y)*v;if(top)grid[i]=1;else if(y>low[i]){low[i]=y;grass[i]=y>-.3?kind:0}}}}}}
const height=(x,z)=>{const i=Math.floor(x-X0),j=Math.floor(z-Z0),y=i<0||j<0||i>=GW||j>=GH?0:low[j*GW+i];return y<-20?0:y};
for(const t of TRACKS)for(const[x,z]of lay(t,D,LL))for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)if(i*i+j*j<50)grid[Math.floor(z-Z0+j)*GW+Math.floor(x-X0+i)]=0;
const wall=(x,z)=>{const i=Math.floor(x-X0),j=Math.floor(z-Z0);return i<8||j<8||i>GW-9||j>GH-9||grid[j*GW+i]===1},blocked=(x,z,r)=>wall(x,z)||wall(x+r,z)||wall(x-r,z)||wall(x,z+r)||wall(x,z-r);
const roads=D.edges.map(e=>[LL(...D.nodes[e[0]]),LL(...D.nodes[e[1]]),/marg/i.test(e[2])]);
const spots=D.places.map(p=>{const[x,z]=LL(p.lat,p.lon);return{n:p.n.replace('New Academic Building (NAB)','NAB').replace(/ \(.*\)/,''),x,z}});
const nearest=(x,z)=>spots.reduce((a,s)=>{const d=Math.hypot(s.x-x,s.z-z);return d<a.d?{n:s.n,d}:a},{n:'',d:1e9});
const onCampus=(x,z)=>x>-310&&x<310&&z>-280&&z<840;
for(const t of TRACKS)t.pts=lay(t,D,LL);

/* names floating in the world */
const tagBox=$('tags'),tags=new Map(),v3=new T.Vector3();
function tag(id,text,cls,x,y,z){let q=tags.get(id);if(!q){q={el:document.createElement('div')};tagBox.append(q.el);tags.set(id,q)}q.seen=true;(q.p||=new T.Vector3).set(x,y,z);if(q.text!==text){q.text=text;q.el.textContent=text}if(q.cls!==cls){q.cls=cls;q.el.className=cls}
  const H=$('world').clientHeight,P=S.pix(),r=v3.set(x,y,z).project(hdOn?cam3:P.eye),sx=(r.x+1)*(hdOn?innerWidth:P.box.w)/2,sy=H-(r.y+1)*(hdOn?H:P.box.h)/2,off=hdOn&&(r.z>1||cam3.position.distanceTo(q.p||=new T.Vector3)>150)||sx<-90||sx>innerWidth+90||sy<-20||sy>innerHeight+60;q.el.style.display=off?'none':'';if(!off)q.el.style.transform=`translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`}

let mine=make.person(me.look);folk.add(mine.g);const put=(g,x,z,h)=>{g.position.set(x,height(x,z),z);g.rotation.y=h};
function redress(){mine.free();folk.remove(mine.g);mine=make.person(me.look);folk.add(mine.g);if(race)mine.g.visible=false}
const turnTo=(a,b,k)=>{const d=Math.atan2(Math.sin(b-a),Math.cos(b-a));return a+clamp(d,-k,k)};

/* ---------- controls ---------- */
const down=new Set(),MOVE={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
addEventListener('keydown',e=>{if(e.key==='Escape'&&open)return shut();if(/INPUT|BUTTON/.test(document.activeElement?.tagName)&&!(document.activeElement.tagName==='BUTTON'&&MOVE[e.code]))return;const m=MOVE[e.code];if(m&&!e.ctrlKey&&!e.metaKey){down.add(m);e.preventDefault()}});
addEventListener('keyup',e=>down.delete(MOVE[e.code]));addEventListener('blur',()=>down.clear());
const stick=[0,0];{const s=$('stick'),k=s.firstElementChild,set=e=>{const b=s.getBoundingClientRect();let x=(e.clientX-b.left)/b.width*2-1,y=(e.clientY-b.top)/b.height*2-1;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}stick[0]=x;stick[1]=y;k.style.transform=`translate(${x*37}px,${y*37}px)`},end=()=>{stick[0]=stick[1]=0;k.style.transform=''};
  s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);set(e)};s.onpointermove=e=>{if(s.hasPointerCapture(e.pointerId))set(e)};s.onpointerup=s.onpointercancel=end}
// Go and Brake: hold to use, with a finger, the mouse or the Space key
const pedal=new Set();for(const[id,k]of[['gas','u'],['brake','d']]){const b=$(id),set=v=>{v?pedal.add(k):pedal.delete(k);b.classList.toggle('on',v)};
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);set(true)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>set(false);b.oncontextmenu=e=>e.preventDefault();b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();set(true)}};b.onkeyup=b.onblur=()=>set(false)}
addEventListener('blur',letGo);function letGo(){pedal.clear();$('gas').classList.remove('on');$('brake').classList.remove('on')}
// The camera looks from the south-east corner, so "up" on the screen is north-west in the world
const toWorld=(x,y)=>[(x+y)*.7071,(-x+y)*.7071];

/* ---------- walking ---------- */
function walk(dt){let x=(down.has('r')?1:0)-(down.has('l')?1:0)+stick[0],y=(down.has('d')?1:0)-(down.has('u')?1:0)+stick[1],l=Math.hypot(x,y);if(open==='avatar')l=0;
  const want=l>.15?12*Math.min(1,l):0;me.speed+=(want-me.speed)*Math.min(1,dt*10);if(want){const[a,b]=hdOn?toView(x/l,y/l):toWorld(x/l,y/l);me.h=turnTo(me.h,Math.atan2(a,b),dt*12);const sx=a*me.speed*dt,sz=b*me.speed*dt;let went=false;if(!blocked(me.x+sx,me.z,.7)){me.x+=sx;went=true}if(!blocked(me.x,me.z+sz,.7)){me.z+=sz;went=true}if(!went)me.speed=0}
  if(open==='avatar')me.h=turnTo(me.h,hdOn?yaw+Math.PI:Math.PI/4,dt*7);put(mine.g,me.x,me.z,me.h);mine.step(calm?0:dt,me.speed);mine.wave(performance.now()<wave)}
let wave=0;

/* ---------- racing ---------- */
const TOP=31;let race=null;const roadMat=new T.MeshLambertMaterial({color:'#8a8f97',side:T.DoubleSide}),kerbA=new T.MeshBasicMaterial({color:'#d95f4a',side:T.DoubleSide}),kerbB=new T.MeshBasicMaterial({color:'#fff8e3',side:T.DoubleSide}),inkMat=new T.MeshLambertMaterial({color:'#34405c',side:T.DoubleSide});
function paint(track){const P=track.pts,n=P.length,g=new T.Group(),nor=P.map((p,i)=>{const a=P[(i+n-2)%n],b=P[(i+2)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[-(b[1]-a[1])/l,(b[0]-a[0])/l]});track.nor=nor;
  const strip=(i0,o1,o2,y,q,len=1)=>{for(let k=0;k<len;k++){const i=(i0+k)%n,j=(i+1)%n,c=(p,m,o)=>{const x=p[0]+m[0]*o,z=p[1]+m[1]*o;return[x,height(x,z)+y,z]},A=c(P[i],nor[i],o1),B=c(P[i],nor[i],o2),E=c(P[j],nor[j],o1),F=c(P[j],nor[j],o2);q.push(...A,...E,...B,...B,...E,...F)}};
  const add=(q,m)=>{const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(q,3));const u=new Float32Array(q.length);for(let i=1;i<u.length;i+=3)u[i]=1;b.setAttribute('normal',new T.BufferAttribute(u,3));const x=new T.Mesh(b,m);x.receiveShadow=true;x.userData.kerb=m!==roadMat;g.add(x)};
  const road=[],ka=[],kb=[],ink=[],pale=[];strip(0,-5.6,5.6,.3,road,n);for(let i=0;i<n;i+=2)for(const s of[-1,1])strip(i,s<0?-5.6:6.6,s<0?-6.6:5.6,.34,i%4?ka:kb,2);
  // chevrons that point the way, and the start line
  const pt=(i,o,f)=>{const m=nor[i],d=[m[1],-m[0]],x=P[i][0]+m[0]*o+d[0]*f,z=P[i][1]+m[1]*o+d[1]*f;return[x,height(x,z)+.38,z]};for(let i=12;i<n-6;i+=20)for(const s of[-1,1]){const a=pt(i,0,2.4),b=pt(i,s*2.4,-.6),c=pt(i,s*2.4,-2.2),d=pt(i,0,.8);pale.push(...(s<0?[...a,...b,...c,...a,...c,...d]:[...a,...c,...b,...a,...d,...c]))}
  for(let r=0;r<2;r++)for(let k=0;k<8;k++){const a=-5.6+k*1.4,q=(k+r)%2?pale:ink,b=(o,f)=>pt(0,o,f);q.push(...b(a,r*1.4),...b(a+1.4,r*1.4),...b(a,r*1.4+1.4),...b(a,r*1.4+1.4),...b(a+1.4,r*1.4),...b(a+1.4,r*1.4+1.4))}
  add(road,roadMat);add(ka,kerbA);add(kb,kerbB);add(pale,kerbB);add(ink,inkMat);return g}
const drop=g=>{g.traverse(m=>m.geometry?.dispose());scene.remove(g)};
// The two statues stand in the middle of crossings the race goes through
const statues=v=>{for(const m of S.picks)if(/(Gandhi|Patel) Statue/.test(m.userData.place))m.visible=v;S.R.shadowMap.needsUpdate=true};
const BOTS=['Peacock bot','Chai bot','Rotunda bot'];
function start(track){shut();stopRace();const P=track.pts,n=P.length,road=paint(track);scene.add(road);if(hdOn)hd.track(road,P);const h=Math.atan2(P[1][0]-P[0][0],P[1][1]-P[0][1]),grid=(k)=>{const i=(n-4-Math.floor(k/2)*4)%n,m=track.nor[i],o=k%2?2.6:-2.6;return[P[i][0]+m[0]*o,P[i][1]+m[1]*o,i]};
  const s=grid(3),r=race={track,road,x:s[0],z:s[1],h,v:0,turn:0,i:s[2]-n,t0:0,phase:'ready',go:performance.now()+(calm?1200:3400),cam:h,kart:make.kart(me.look),bots:[],trail:[],stuck:0,wrong:0};folk.add(r.kart.g);
  BOTS.forEach((name,k)=>{const q=grid(k),look=random(),b={name,k:make.kart(look),p:q[2]-n,o:k%2?2.6:-2.6,pace:[.965,.9,.83][k],v:0,x:q[0],z:q[1],h};folk.add(b.k.g);r.bots.push(b)});
  const g=store('ghost-'+track.id);if(g?.path?.length){r.ghost={k:make.kart(random(),true),...g};folk.add(r.ghost.k.g)}
  statues(false);mine.g.visible=false;document.body.classList.add('race');$('hud').hidden=$('quit').hidden=$('pedals').hidden=false;letGo();if(matchMedia('(pointer:coarse)').matches&&!store('drove')){store('drove',1);say('Hold Go to drive. Steer with the pad on the left.')}$('keys').textContent='Up to drive, left and right to steer, down to brake';drawMap();$('quit').focus({preventScroll:true});$('quit').blur()}
function stopRace(){if(!race)return;if(hdOn)hd.untrack(race.road);drop(race.road);for(const k of[race.kart,...race.bots.map(b=>b.k),race.ghost?.k])if(k){k.free();folk.remove(k.g)}race=null;statues(true);mine.g.visible=true;document.body.classList.remove('race');$('hud').hidden=$('quit').hidden=$('pedals').hidden=true;letGo();big('');$('keys').textContent=hdOn?'Arrow keys to walk, drag to look':'Walk with the arrow keys';drawMap()}
$('quit').onclick=()=>{const r=race;stopRace();if(r&&!blocked(r.x,r.z,.7)){me.x=r.x;me.z=r.z}};
let bigNow='';const big=(t,word)=>{if(bigNow===t)return;bigNow=t;$('big').textContent=t;$('big').className=word?'word':''};
function drive(dt,now){const r=race,P=r.track.pts,n=P.length,total=n*r.track.laps;
  if(r.phase==='ready'){const left=r.go-now;if(left<=0){r.phase='on';r.t0=now;big('Go!');setTimeout(()=>{if(race===r&&r.phase==='on')big('')},900)}else big(left>3000?'':String(Math.ceil(left/1000)))}
  const on=r.phase==='on',L=Math.hypot(...stick);let gas=0,steer=0;
  if(on){gas=pedal.has('d')||down.has('d')?-1:pedal.has('u')||down.has('u')?1:0;if(L>.2&&hdOn)steer=clamp(-stick[0]*1.25,-1,1)*(r.v<-.5?-1:1);else if(L>.2){const[a,b]=toWorld(stick[0]/L,stick[1]/L),w=Math.atan2(a,b),d=Math.atan2(Math.sin(w-r.h),Math.cos(w-r.h));steer=clamp(d*2.2,-1,1)*(r.v<-.5?-1:1)}else{steer=(down.has('l')?1:0)-(down.has('r')?1:0)}}
  // Nearest point ahead on the track tells the lap, and whether you are on the road
  let bi=0,bd=1e9;const base=((r.i%n)+n)%n;for(let k=-12;k<=26;k++){const j=(base+k+n)%n,d=Math.hypot(P[j][0]-r.x,P[j][1]-r.z);if(d<bd){bd=d;bi=k}}
  const far=bd>40,off=bd>7;if(!far){r.i+=bi}r.wrong=on&&bi<0&&r.v>4?r.wrong+dt:0;
  const top=off?11:TOP;if(gas>0)r.v+=(r.v<top?13*gas*(1-r.v/(top+3))+2:-16)*dt;else if(gas<0)r.v-=(r.v>0?30:7)*dt;else r.v-=Math.sign(r.v)*Math.min(Math.abs(r.v),6*dt);if(r.v>top)r.v=Math.max(top,r.v-26*dt);r.v=clamp(r.v,-7,TOP);
  r.turn+=(steer-r.turn)*Math.min(1,dt*9);r.h+=r.turn*clamp(r.v/9,-1,1)*(2.35-Math.max(0,r.v)/TOP*.75)*dt;
  let dx=Math.sin(r.h)*r.v*dt,dz=Math.cos(r.h)*r.v*dt;const hit=blocked(r.x+dx,r.z+dz,1.5);if(!hit){r.x+=dx;r.z+=dz}else{let slid=false;if(!blocked(r.x+dx,r.z,1.5)){r.x+=dx;slid=true}else if(!blocked(r.x,r.z+dz,1.5)){r.z+=dz;slid=true}r.v*=slid?1-3*dt:-.3}
  // Help after getting stuck or lost: back onto the road, facing the right way
  r.stuck=on&&(far||off&&Math.abs(r.v)<1.5)?r.stuck+dt:0;if(r.stuck>2.2||far&&r.stuck>.5){const j=((r.i%n)+n)%n,q=P[(j+1)%n];r.x=P[j][0];r.z=P[j][1];r.h=Math.atan2(q[0]-r.x,q[1]-r.z);r.v=0;r.stuck=0}
  // Dust from the grass, smoke from the tyres, sparks from walls, and small puffs behind the other karts
  {const bx=r.x-Math.sin(r.h)*2,bz=r.z-Math.cos(r.h)*2,v=Math.abs(r.v),rate=dt*60;if(off&&v>3&&Math.random()<.9*rate)fx.add(bx,.3,bz,{c:Math.random()<.5?'#c9b98a':'#8fbc5c',vy:1.6,spread:3,size:.7,grow:1.3,life:.8,a:.55});
    if(!off&&v>7&&(gas<0||Math.abs(r.turn)>.75&&v>15)&&Math.random()<rate)for(const s of[-1,1])fx.add(bx+Math.cos(r.h)*s,.25,bz-Math.sin(r.h)*s,{c:'#e8eee6',vy:.7,spread:1,size:.5,grow:2.2,life:.7,a:.34});
    if(hit&&v>6)for(let i=0;i<16;i++)fx.add(r.x+Math.sin(r.h)*2,.9,r.z+Math.cos(r.h)*2,{c:i%2?'#ffc91f':'#f2a51c',vy:4,spread:11,size:.2,fall:14,life:.6,a:1});
    if(on&&gas>0&&v<12&&Math.random()<.5*rate)fx.add(bx,.9,bz,{c:'#b9c6cf',vy:.8,spread:.6,size:.3,grow:1.3,life:.6,a:.3});for(const b of r.bots)if(b.v>6&&Math.random()<.12*rate)fx.add(b.x-Math.sin(b.h)*2,.4,b.z-Math.cos(b.h)*2,{c:'#cfcfc9',vy:.6,spread:.8,size:.4,grow:1.2,life:.5,a:.25})}
  put(r.kart.g,r.x,r.z,r.h);r.kart.step(dt,r.v,r.turn);
  for(const b of r.bots){if(r.phase!=='ready'){const j=Math.floor(b.p),a=P[((j%n)+n)%n],c=P[(((j+6)%n)+n)%n],e=P[(((j+14)%n)+n)%n],bend=Math.abs(Math.atan2(Math.sin(Math.atan2(e[0]-c[0],e[1]-c[1])-Math.atan2(c[0]-a[0],c[1]-a[1])),Math.cos(Math.atan2(e[0]-c[0],e[1]-c[1])-Math.atan2(c[0]-a[0],c[1]-a[1]))));
      const pull=clamp((r.i-b.p)/60,-1,1)*.045,want=TOP*(b.pace+pull)*(1-Math.min(.4,bend*.34));b.v+=clamp(want-b.v,-22*dt,10*dt);b.p+=b.v*dt/2;if(b.p>=total&&!b.done)b.done=now-r.t0;if(b.done)b.v=Math.max(0,b.v)}
    const f=Math.floor(b.p),u=b.p-f,i=((f%n)+n)%n,j=(i+1)%n,m=r.track.nor[i];b.x=P[i][0]+(P[j][0]-P[i][0])*u+m[0]*b.o;b.z=P[i][1]+(P[j][1]-P[i][1])*u+m[1]*b.o;const w=P[(i+3)%n];const nh=Math.atan2(w[0]-P[i][0],w[1]-P[i][1]);const t=Math.atan2(Math.sin(nh-b.h),Math.cos(nh-b.h));b.h=turnTo(b.h,nh,dt*5);put(b.k.g,b.x,b.z,b.h);b.k.step(dt,b.v,clamp(t*3,-1,1));
    const d=Math.hypot(b.x-r.x,b.z-r.z);if(d<2.7&&d>.01&&on){const s=(2.7-d);const nx=r.x+(r.x-b.x)/d*s,nz=r.z+(r.z-b.z)/d*s;if(!blocked(nx,nz,1.5)){r.x=nx;r.z=nz}}}
  const t=on?now-r.t0:0;if(on){const k=Math.floor(t/100);if(k>=r.trail.length)r.trail.push([+r.x.toFixed(1),+r.z.toFixed(1),+r.h.toFixed(2)]);$('time').textContent=clock(t);const place=1+r.bots.filter(b=>b.p>r.i).length;$('pos').textContent=place+' of 4';
    if(r.track.laps>1){$('lapw').textContent='Lap';$('lap').textContent=clamp(Math.floor(r.i/n)+1,1,r.track.laps)+' of '+r.track.laps}else{$('lapw').textContent='Done';$('lap').textContent=clamp(Math.floor(r.i/total*100),0,100)+'%'}
    if(r.wrong>1)big('Turn around',true);else if(bigNow==='Turn around')big('');if(r.i>=total)finish(t,place)}
  if(r.ghost){const g=r.ghost.path,k=Math.min(g.length-1,t/100),a=g[Math.floor(k)],b=g[Math.min(g.length-1,Math.floor(k)+1)],u=k%1;put(r.ghost.k.g,a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]);r.ghost.k.g.visible=!on||k<g.length-1}}
async function finish(ms,place){const r=race,t=r.track;r.phase='done';if(!calm)for(let i=0;i<170;i++)fx.add(r.x+(Math.random()-.5)*9,5+Math.random()*3,r.z+(Math.random()-.5)*9,{c:['#ffc91f','#d95f4a','#3f8fc4','#66a052','#fff8e3'][i%5],vy:5,spread:7,size:.34,fall:5,life:2.6,a:1});ms=Math.round(ms);const old=store('best-'+t.id),best=!old||ms<old;if(best){store('best-'+t.id,ms);store('ghost-'+t.id,{path:r.trail})}big(['1st','2nd','3rd','4th'][place-1]+' place',true);
  let rank='';const send=call({op:'score',track:t.id,ms,look:me.look}).then(a=>{if(a.rank)rank=`You are number ${a.rank} on the leaderboard.`;else if(a.off)rank='Your time is saved on this device only, because the online leaderboard is not switched on yet.'}).catch(()=>rank='Your time is saved on this device. It could not reach the leaderboard.');
  await Promise.all([send,new Promise(d=>setTimeout(d,1700))]);if(race!==r)return;big('');result={t,ms,place,best,old,rank};show('result')}
let result=null;

/* ---------- group: chat, who is here, live location ---------- */
let group=store('group'),people=new Map(),chat=[],last=0,unread=0,off=false,hidden=new Set(store('hidden')||[]),myId='',syncT,busy=false,wait=0;
async function call(o){const r=await fetch('api/live',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key,name:me.name,...o})});const j=await r.json().catch(()=>({}));if(j.off)off=true;else if(r.ok)off=false;if(!r.ok&&!j.off)throw Error(j.error||'The game could not reach the server. Check your internet and try again.');return j}
const share={until:0,watch:null,at:null};
async function sync(){clearTimeout(syncT);if(!group||busy)return;if(document.hidden&&!share.until){syncT=setTimeout(sync,4000);return}busy=true;const g=group,p=race||me;
  try{const a=await call({op:'sync',group:g,look:me.look,x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10,h:Math.round(p.h*100)/100,m:race?1:0,loc:share.until?share.at:null});if(g===group&&!a.off){myId=a.id;take(a)}wait=0}
  catch(e){wait=Math.min(30000,(wait||2500)*2);if(/full/.test(e.message)){say(e.message);leave()}}
  busy=false;if(group)syncT=setTimeout(sync,wait||(document.hidden?10000:open==='group'?2200:people.size?2800:5000))}
function take(a){const now=new Set();for(const q of a.people){if(q.id===myId||hidden.has(q.id))continue;now.add(q.id);let p=people.get(q.id);const look=clean(q.look).join();if(!p||p.look!==look||p.m!==q.m){const x=p?.x??q.x,z=p?.z??q.z;if(p)gone(p,true);p={...q,x,z,look,body:q.m?make.kart(clean(q.look)):make.person(clean(q.look)),speed:0,talk:p?.talk,real:p?.real};folk.add(p.body.g);people.set(q.id,p)}p.name=q.name;p.to=[q.x,q.z,q.h];p.loc=q.loc;
    if(Array.isArray(q.loc)){const[x,z]=LL(...q.loc);if(!p.real){p.real={body:make.person(clean(q.look)),x,z};p.real.body.mark.visible=true;folk.add(p.real.body.g)}p.real.to=[x,z]}else if(p.real){p.real.body.free();folk.remove(p.real.body.g);p.real=null}}
  for(const[id,p]of people)if(!now.has(id)){gone(p);people.delete(id)}
  const first=!last;for(const m of a.chat)if(m.t>last&&!hidden.has(m.id)){chat.push(m);if(m.id!==myId&&!first){if(open!=='group')unread++;const p=people.get(m.id);if(p)p.talk=[m.text,performance.now()+7000]}}if(a.chat.length)last=Math.max(last,a.chat.at(-1).t);chat=chat.slice(-60);badge();if(open==='group')crowd()}
function gone(p,keep){p.body.free();folk.remove(p.body.g);if(!keep&&p.real){p.real.body.free();folk.remove(p.real.body.g)}}
const badge=()=>{const b=document.querySelector('nav i');b.hidden=!unread;b.textContent=unread};
function join(code){leave(true);group=code;store('group',code);last=0;sync();if(open==='group')show('group')}
function leave(quiet){if(group)call({op:'bye',group}).catch(()=>{});stopShare();for(const p of people.values())gone(p);people.clear();chat=[];unread=0;last=0;group=null;store('group',null);clearTimeout(syncT);badge();if(!quiet&&open==='group')show('group')}
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b%32]).join('');
function beginShare(min){if(!navigator.geolocation)return say('This device can\'t give its location.');share.until=Date.now()+min*60000;clearWatch();share.watch=navigator.geolocation.watchPosition(p=>{const{latitude:a,longitude:o}=p.coords,[x,z]=LL(a,o),was=share.at;share.at=onCampus(x,z)?[+a.toFixed(5),+o.toFixed(5)]:'off';if(!was)sync();if(open==='group')crowd()},e=>{if(e.code===1){stopShare();say('Location is blocked for this site. Allow it in your browser settings, then try again.')}else if(!share.at)say('Still looking for your location. It works best outdoors.')},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});pill();show('group')}
const clearWatch=()=>{if(share.watch!=null)navigator.geolocation.clearWatch(share.watch);share.watch=null};
function stopShare(){const was=share.until;share.until=0;share.at=null;clearWatch();pill();if(was){sync();if(open==='group')show('group')}}
function pill(){$('live').hidden=!share.until;if(share.until){const m=Math.max(1,Math.ceil((share.until-Date.now())/60000));$('live').firstElementChild.textContent=`Sharing location, ${m} min left`}}
setInterval(()=>{if(share.until&&Date.now()>share.until){stopShare();say('Location sharing has ended.')}pill()},5000);$('live').lastElementChild.onclick=()=>{stopShare();say('You stopped sharing your location.')};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});addEventListener('pagehide',()=>{if(group)navigator.sendBeacon?.('api/live',new Blob([JSON.stringify({key,op:'bye',group})],{type:'application/json'}))});

/* ---------- panels ---------- */
let open=null;const el=h=>{const t=document.createElement('template');t.innerHTML=h;return t.content};
function setCover(){cover=open&&!small()?[386,0]:[0,0];$('world').style.bottom=open&&small()?Math.floor($('panel').offsetHeight)-3+'px':'';view.size()}
function shut(){if(open==='avatar'&&!saveName())return;if(open==='result')stopRace();const was=open;open=null;$('panel').hidden=true;document.body.classList.remove('panel');for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-expanded','false');setCover();if(was&&was!=='result')document.querySelector(`nav [data-p=${was}]`)?.focus({preventScroll:true});document.activeElement?.blur()}
$('shut').onclick=shut;document.querySelector('nav').onclick=e=>{const p=e.target.closest('button')?.dataset.p;if(!p)return;if(open===p)shut();else{if(open==='avatar'&&!saveName())return;show(p)}};
const TITLES={avatar:'Your avatar',race:'Choose a race',group:'Your group',board:'Fastest times',result:'Race finished'};
function show(p){const same=open===p;open=p;$('panel').hidden=false;document.body.classList.add('panel');$('ptitle').textContent=TITLES[p];for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-expanded',String(b.dataset.p===p));const b=$('body');b.textContent='';b.scrollTop=0;PANEL[p](b);setCover();if(!same)$('ptitle').focus({preventScroll:true})}
const RUDE=/(f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a4]gg|r[a4]nd[i1]|ch[u]+t[i1]y|madarc|behenc|bh?osd|g[a4]+ndu|l[a4]ud[a4e]|porn|rape|slut|whore)/i;
function saveName(){const i=$('name');if(!i)return true;const v=i.value.replace(/\s+/g,' ').trim();if(v.length<2||RUDE.test(v)){say(v.length<2?'Give your avatar a name with at least 2 letters.':'Please choose a different name.');i.focus();return false}me.name=v;store('name',v);store('look',me.look);sync();return true}
const PANEL={
  avatar(b){b.append(el(`<div class="row"><label>Name<input type="text" id="name" maxlength="14" autocomplete="off" value="${esc(me.name)}" placeholder="A nickname"></label><button type="button" id="mix">Surprise me</button></div>${KEYS.map((k,i)=>{const q=LOOKS[k];return`<fieldset><legend>${q.label}</legend><div class="pick">${(q.c||q.o).map((c,j)=>q.c?`<button type="button" class="sw" data-k="${i}" data-v="${j}" style="background:${c}" aria-label="${q.label} ${j+1}" aria-pressed="${me.look[i]===j}"></button>`:`<button type="button" data-k="${i}" data-v="${j}" aria-pressed="${me.look[i]===j}">${c}</button>`).join('')}</div></fieldset>`}).join('')}<button type="button" class="go" id="enter">Save and walk around</button><p class="soft">Made by a student, not an official BITS Pilani site. Map data © OpenStreetMap contributors.</p>`));
    const mark=()=>b.querySelectorAll('[data-k]').forEach(x=>x.setAttribute('aria-pressed',String(me.look[x.dataset.k]==x.dataset.v)));b.onclick=e=>{const x=e.target.closest('button');if(!x)return;if(x.id==='enter')return shut();if(x.id==='mix')me.look=random();else if(x.dataset.k){me.look[x.dataset.k]=+x.dataset.v}else return;store('look',me.look);redress();mark()};$('name').onkeydown=e=>{if(e.key==='Enter')shut()}},
  race(b){b.append(el(TRACKS.map(t=>{const m=store('best-'+t.id);return`<div class="card"><b>${t.name}</b><span>${t.about}. About a minute.</span><span class="soft">${m?'Your best: '+clock(m):'You have not raced here yet.'}</span><button type="button" class="go" data-t="${t.id}">Start ${t.name}</button></div>`}).join('')+'<p class="soft">You race three bots and, once you have a time, a white kart that repeats your best run. The grass slows you down.</p>'));b.onclick=e=>{const t=TRACKS.find(t=>t.id===e.target.dataset?.t);if(t)start(t)}},
  result(b){const r=result;b.append(el(`<div class="card"><span>${esc(r.t.name)}, ${['1st','2nd','3rd','4th'][r.place-1]} place</span><b style="font-size:44px">${clock(r.ms)}</b><span>${r.best?r.old?`New best, ${((r.old-r.ms)/1000).toFixed(1)} seconds faster.`:'Your first time here.':`Your best is still ${clock(r.old)}.`}</span></div><p>${esc(r.rank)}</p><button type="button" class="go" id="again">Race again</button><button type="button" id="see">See the fastest times</button>`));b.onclick=null;$('again').onclick=()=>start(r.t);$('see').onclick=()=>{stopRace();tab=r.t.id;show('board')}},
  board(b){b.onclick=null;b.append(el(`<div class="pick" role="group" aria-label="Race">${TRACKS.map(t=>`<button type="button" data-t="${t.id}" aria-pressed="${t.id===tab}">${t.name}</button>`).join('')}</div><div id="rows"><p>Loading times</p></div>`));b.querySelector('.pick').onclick=e=>{const t=e.target.dataset?.t;if(t){tab=t;show('board')}};const id=tab;
    call({op:'board',track:id}).then(a=>{if(open!=='board'||tab!==id)return;const mineMs=store('best-'+id);if(a.off){$('rows').innerHTML=`<p>The online leaderboard is not switched on yet.</p>${mineMs?`<ol><li class="me"><b>1</b><span>${esc(me.name)}</span><b>${clock(mineMs)}</b></li></ol>`:''}`;return}
      $('rows').innerHTML=a.top.length?`<ol>${a.top.map((q,i)=>`<li${q.me?' class="me"':''}><b>${i+1}</b><span>${esc(q.name)}</span><b>${clock(q.ms)}</b></li>`).join('')}</ol>${a.rank>a.top.length?`<ol><li class="me"><b>${a.rank}</b><span>${esc(me.name)}</span><b>${clock(a.best)}</b></li></ol>`:''}`:'<p>No times yet. Finish this race to set the first one.</p>'}).catch(e=>{if(open==='board')$('rows').innerHTML=`<p>${esc(e.message)}</p>`})},
  group(b){unread=0;badge();b.onclick=null;
    if(off){b.append(el('<p>Groups, chat and live location are not switched on yet. Walking and racing work without them.</p>'));call({op:'board',track:'strip'}).then(a=>{if(!a.off&&open==='group')show('group')}).catch(()=>{});return}
    if(!group){b.append(el('<p>A group is private. Only people with its code can see you, chat with you, or see your location if you share it. Messages are deleted a day after the last one.</p><button type="button" class="go" id="new">Start a new group</button><form class="row" id="jf"><label>Have a code?<input type="text" id="code" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="8 letters and numbers"></label><button>Join</button></form>'));$('new').onclick=()=>join(newCode());$('jf').onsubmit=e=>{e.preventDefault();const c=$('code').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(!/^[2-9A-HJ-NP-Z]{8}$/.test(c))return say('A group code has 8 letters and numbers. Check it and try again.');join(c)};return}
    b.append(el(`<div class="row"><span style="flex:1">Group code<br><b style="font-size:27px;line-height:1.1">${group.slice(0,4)} ${group.slice(4)}</b></span><button type="button" id="inv" class="go">Invite</button></div><div id="chat" role="log" aria-label="Chat"></div><form class="row" id="cf"><label><span style="position:absolute;clip-path:inset(50%)">Message</span><input type="text" id="msg" maxlength="200" autocomplete="off" placeholder="Message your group"></label><button class="go">Send</button></form><h3>Who is here</h3><div id="who"></div><h3>Live location</h3>${share.until?'<p>Your group can see where you are on campus. Away from campus they only see "off campus".</p><button type="button" id="stop">Stop sharing</button>':'<p>Show your group where you really are on campus. It stops by itself, or when you close this page. Away from campus they only see "off campus".</p><div class="row"><button type="button" data-min="15">Share for 15 minutes</button><button type="button" data-min="60">1 hour</button></div>'}<button type="button" id="out">Leave group</button>`));
    $('inv').onclick=async()=>{const u=location.origin+location.pathname+'#group='+group;try{if(navigator.share&&matchMedia('(pointer:coarse)').matches)await navigator.share({title:'Rotunda Rush',text:'Join my group on Rotunda Rush',url:u});else{await navigator.clipboard.writeText(u);say('Invite link copied. Send it only to people you know.')}}catch(e){if(e.name!=='AbortError')say('Share this code instead: '+group)}};
    $('cf').onsubmit=async e=>{e.preventDefault();const i=$('msg'),text=i.value.trim();if(!text)return;i.value='';try{await call({op:'say',group,text});mineTalk=[text,performance.now()+7000];sync()}catch(x){i.value=text;say(x.message)}};
    if($('stop'))$('stop').onclick=stopShare;b.querySelectorAll('[data-min]').forEach(x=>x.onclick=()=>beginShare(+x.dataset.min));$('out').onclick=()=>leave();crowd()}};
let tab='strip',mineTalk=null,crowdKey='',chatKey='';
function crowd(){const c=$('chat'),w=$('who');if(!c)return;const ck=chat.length+':'+last;if(ck!==chatKey||!c.childElementCount){chatKey=ck;const end=c.scrollHeight-c.scrollTop-c.clientHeight<50||!c.childElementCount;c.innerHTML=chat.length?chat.map(m=>`<div><b>${esc(m.id===myId?'You':m.name)}</b>${esc(m.text)}</div>`).join(''):'<div class="soft">No messages yet.</div>';if(end)c.scrollTop=1e6}
  const list=[...people].map(([id,p])=>{const real=Array.isArray(p.loc)?'Really near '+nearest(...LL(...p.loc)).n:p.loc==='off'?'Off campus now':p.m?'Racing':'Walking near '+nearest(p.x,p.z).n;return[id,p.name,real,!!p.real]}),k=JSON.stringify(list);if(k===crowdKey&&w.childElementCount)return;crowdKey=k;
  w.innerHTML=list.length?list.map(([id,n,r,l])=>`<div class="who"><span><b>${esc(n)}</b><small>${esc(r)}</small></span><button type="button" data-see="${id}">Find</button><button type="button" data-hide="${id}">Hide</button></div>`).join(''):'<p class="soft">Only you so far. Invite someone to join.</p>';
  w.onclick=e=>{const d=e.target.dataset||{};if(d.see){const p=people.get(d.see);if(p){look=[d.see,performance.now()+6000];if(small())shut()}}if(d.hide){hidden.add(d.hide);store('hidden',[...hidden]);const p=people.get(d.hide);if(p){gone(p);people.delete(d.hide)}chat=chat.filter(m=>m.id!==d.hide);chatKey='';crowdKey='';crowd();say('Hidden. You won\'t see them or their messages again, but they can still see you while you are in this group.')}}}
let look=null;

/* ---------- small map ---------- */
const mc=$('mini'),mg=mc.getContext('2d'),base=document.createElement('canvas');const MW=104,MH=196,mx=x=>(x+300)/600*MW,mz=z=>(z+290)/1130*MH;
function drawMap(){for(const c of[mc,base]){c.width=MW*2;c.height=MH*2}const g=base.getContext('2d');g.scale(2,2);g.lineCap='round';for(const[a,b,m]of roads){g.strokeStyle=m?'#a9b0a4':'#5f7a68';g.lineWidth=m?2:1.2;g.beginPath();g.moveTo(mx(a[0]),mz(a[1]));g.lineTo(mx(b[0]),mz(b[1]));g.stroke()}
  if(race){g.strokeStyle='#ffc91f';g.lineWidth=3;g.beginPath();for(const p of race.track.pts)g.lineTo(mx(p[0]),mz(p[1]));g.closePath();g.stroke()}}
function dots(){mg.setTransform(1,0,0,1,0,0);mg.clearRect(0,0,mc.width,mc.height);mg.drawImage(base,0,0);mg.scale(2,2);const dot=(x,z,c,r=3)=>{mg.fillStyle='#17191c';mg.fillRect(mx(x)-r-1,mz(z)-r-1,r*2+2,r*2+2);mg.fillStyle=c;mg.fillRect(mx(x)-r,mz(z)-r,r*2,r*2)};if(race)for(const b of race.bots)dot(b.x,b.z,'#d95f4a',2);for(const p of people.values()){dot(p.x,p.z,'#fff',2);if(p.real)dot(p.real.x,p.real.z,'#74bfdc',3)}const p=race||me;dot(p.x,p.z,race?'#fff':'#ffc91f',3)}

/* ---------- two looks: Pixel, and HD with a camera behind you ---------- */
const fx=particles(T,scene),cam3=new T.PerspectiveCamera(60,1,.4,3200),aim=new T.Vector3(),pos3=new T.Vector3();let yaw=me.h,tilt=.36,first=true,drag=null;
const toView=(x,y)=>[-Math.cos(yaw)*x-Math.sin(yaw)*y,Math.sin(yaw)*x-Math.cos(yaw)*y];
{const w=$('world');w.addEventListener('pointerdown',e=>{if(hdOn&&!race)drag=[e.clientX,e.clientY,e.pointerId]});addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag[2])return;yaw-=(e.clientX-drag[0])*.006;tilt=clamp(tilt+(e.clientY-drag[1])*.004,.1,1.1);drag[0]=e.clientX;drag[1]=e.clientY});for(const k of['pointerup','pointercancel'])addEventListener(k,e=>{if(drag&&e.pointerId===drag[2])drag=null})}
function chase(dt){const f=race||me,w=$('world').clientWidth,h=$('world').clientHeight,g=height(f.x,f.z);let d,up,look,fov;
  if(race){const k=race.v<-1?0:1;yaw=turnTo(yaw,race.h,dt*(1.2+Math.abs(Math.atan2(Math.sin(race.h-yaw),Math.cos(race.h-yaw)))*5)*k);d=8.2+Math.max(0,race.v)*.045;up=4.5;look=1.9;fov=60+Math.max(0,race.v)*.42}
  else if(open==='avatar'){d=small()?6.6:7.6;up=2.6;look=1.95;fov=40}
  else{if(me.speed>2&&!drag){const q=Math.atan2(Math.sin(me.h-yaw),Math.cos(me.h-yaw));if(Math.abs(q)<2.4)yaw+=q*dt*1.1}d=10.5;up=1.9+Math.sin(tilt)*d;look=2.4;fov=58;d*=Math.cos(tilt)}
  if(w<h&&open!=='avatar'){const t=Math.min(1.55,1+(1-w/h)*1.1);d*=t;up*=1+(t-1)*.7}
  // Stay out of buildings by moving closer
  let far=d;for(let s=2;s<=d;s+=.5)if(wall(f.x-Math.sin(yaw)*s,f.z-Math.cos(yaw)*s)){far=Math.max(2.4,s-1);break}
  if(far<d)up+=(d-far)*.35;const k=first||calm?1:1-Math.exp(-dt*9);pos3.set(f.x-Math.sin(yaw)*far,g+up,f.z-Math.cos(yaw)*far);aim.set(f.x+Math.sin(yaw)*(race?5:0),g+look,f.z+Math.cos(yaw)*(race?5:0));if(first||cam3.position.distanceTo(pos3)>60)cam3.position.copy(pos3);else{cam3.position.x=pos3.x;cam3.position.z=pos3.z;cam3.position.y+=(pos3.y-cam3.position.y)*k}
  cam3.fov+=(fov-cam3.fov)*k;cam3.aspect=w/h;const o=cover[0];o?cam3.setViewOffset(w,h,-o/2,0,w,h):cam3.clearViewOffset();cam3.updateProjectionMatrix();cam3.lookAt(aim);cam3.userData.fx=f.x+Math.sin(yaw)*42;cam3.userData.fz=f.z+Math.cos(yaw)*42;first=false;
  // Motes drifting through the light
  if(!calm&&Math.random()<dt*14)fx.add(f.x+Math.sin(yaw)*18+(Math.random()-.5)*36,1+Math.random()*7,f.z+Math.cos(yaw)*18+(Math.random()-.5)*36,{c:eve?'#ffd98a':'#fff6d8',vy:-.15,vx:.5,spread:.5,size:eve?.13:.1,life:5,a:eve?.9:.6})}
function remake(){mine.free();folk.remove(mine.g);mine=make.person(me.look);folk.add(mine.g);for(const p of people.values()){gone(p);p.body=p.m?make.kart(p.look.split(',')):make.person(p.look.split(','));folk.add(p.body.g);if(p.real){p.real.body=make.person(p.look.split(','));p.real.body.mark.visible=true;folk.add(p.real.body.g)}}}
let changing=false;async function looks(want){if(changing||race||want===hdOn)return;changing=true;const b=$('gfx');b.disabled=true;
  try{if(want){if(!hd){b.textContent='Loading';const m=await import('./hd.js');hd=await m.openHD({T,R:S.R,scene},{GW,GH,X0,Z0,grass,low});await new Promise(r=>setTimeout(r,30))}if(race){changing=false;b.disabled=false;gfxText();return}
      view.setLook('real');view.show(false);await hd.open(eve);hdOn=true;first=true;yaw=me.h+(open==='avatar'?Math.PI:0);make.look(hd.style)}
    else{hdOn=false;hd.close();view.setLook('pixel');view.setSky(eve);make.look(null)}
    remake();S.R.shadowMap.needsUpdate=true;store('hd',want?1:0);if(want){risk(true);setTimeout(()=>risk(false),12000)}else risk(false)}
  catch(e){console.error(e);if(want){hdOn=false;try{hd?.close()}catch{}view.setLook('pixel');make.look(null);remake()}say('HD graphics could not start here, so the game stays in Pixel.')}
  changing=false;b.disabled=false;gfxText();$('keys').textContent=hdOn?'Arrow keys to walk, drag to look':'Walk with the arrow keys'}
const gfxText=()=>{$('gfx').textContent=hdOn?'Pixel look':'HD look'};$('gfx').onclick=()=>looks(!hdOn);

/* ---------- every frame ---------- */
const eye=new T.Vector3(me.x,1,me.z);let dist=46,lastT=0,prevT=0,tick=0,wasNear='';
function frame(t){requestAnimationFrame(frame);const dt=Math.min(.05,(t-lastT)/1000||.016);lastT=t;race?drive(dt,t):walk(dt);
  for(const p of people.values()){const d=Math.hypot(p.to[0]-p.x,p.to[1]-p.z),jump=d>140;if(jump){p.x=p.to[0];p.z=p.to[1]}const v=jump?0:Math.min(d/2.2,p.m?40:16);if(d>.3&&!jump){p.x+=(p.to[0]-p.x)/d*v*dt;p.z+=(p.to[1]-p.z)/d*v*dt;p.h=turnTo(p.h,d>2?Math.atan2(p.to[0]-p.x,p.to[1]-p.z):p.to[2],dt*8)}p.speed=d>.3?v:0;put(p.body.g,p.x,p.z,p.h);p.body.step(dt,p.speed,0);if(p.real){const r=p.real,k=Math.min(1,dt*1.5);r.x+=(r.to[0]-r.x)*k;r.z+=(r.to[1]-r.z)*k;put(r.body.g,r.x,r.z,Math.PI/4);r.body.step(dt,0);r.body.wave(Math.floor(t/1000)%6===0)}}
  let f=race||me,want=race?58+race.v*.8:open==='avatar'?(small()?13.5:15):46,ax=0,az=0;if(race){ax=Math.sin(race.h)*race.v*.55;az=Math.cos(race.h)*race.v*.55}
  if(look){const p=people.get(look[0]);if(!p||t>look[1]||race)look=null;else f=p.real||p}
  const k=calm?1:1-Math.exp(-dt*(race?4.5:6));if(Math.hypot(f.x-eye.x,f.z-eye.z)>260){eye.x=f.x;eye.z=f.z}eye.x+=(f.x+ax-eye.x)*k;eye.z+=(f.z+az-eye.z)*k;dist+=(want-dist)*(calm?1:1-Math.exp(-dt*4));
  if(hdOn)chase(dt);{const cw=S.R.domElement.width;fx.step(dt,hdOn?hd.level()[2]/2/Math.tan(cam3.fov*Math.PI/360):S.R.domElement.height/Math.max(2,Math.round((innerWidth<700?2.5:3)*S.R.getPixelRatio()))/2/(dist*Math.tan(.3665)),!hdOn)}const y=height(f.x,f.z)+(open==='avatar'?1.9:1.2);eye.y+=(y-eye.y)*k;
  S.cam.position.set(eye.x+dist*.6,eye.y+dist*.53,eye.z+dist*.6);S.cam.lookAt(eye);S.cam.updateMatrixWorld();S.ctl.target.copy(eye);if(hdOn){if(hd.pace((t-prevT)/1000)&&!race)say('HD is heavy for this device. Pixel look will run smoother.');hd.draw(cam3,dt,race,calm)}else S.draw();prevT=t;
  if(!race){if(open!=='avatar')tag('me',me.name||'You','',me.x,height(me.x,me.z)+4.6,me.z)}else for(const b of race.bots)tag('b'+b.name,b.name,'',b.x,4.6,b.z);
  if(!race&&mineTalk&&t<mineTalk[1])tag('mt',mineTalk[0],'talk',me.x,height(me.x,me.z)+5.9,me.z);
  for(const[id,p]of people){tag(id,p.name,'',p.x,height(p.x,p.z)+4.6,p.z);if(p.talk&&t<p.talk[1])tag('t'+id,p.talk[0],'talk',p.x,height(p.x,p.z)+5.9,p.z);if(p.real)tag('r'+id,p.name+' is really here','real',p.real.x,height(p.real.x,p.real.z)+4.6,p.real.z)}
  if(open!=='avatar'&&!race)for(const s of S.names)if(Math.abs(s.c.x-eye.x)+Math.abs(s.c.z-eye.z)<(hdOn?150:120))tag('s'+s.n,s.s.textContent,'spot',s.c.x,s.c.y+1,s.c.z);
  for(const[id,q]of tags)if(q.seen)q.seen=false;else{q.el.remove();tags.delete(id)}
  if(++tick%6===0)dots();if(tick%20===0){const n=race?race.track.name:'Near '+nearest(me.x,me.z).n;if(n!==wasNear)$('near').textContent=wasNear=n}}
addEventListener('resize',()=>{setCover()});S.R.shadowMap.needsUpdate=true;
view.size();drawMap();requestAnimationFrame(frame);requestAnimationFrame(()=>requestAnimationFrame(()=>$('load').hidden=true));wave=performance.now()+2500;
const asked=/^#group=([2-9A-HJ-NP-Z]{8})$/.exec(location.hash)?.[1];if(asked)history.replaceState(null,'',location.pathname);
if(!me.name)show('avatar');if(asked&&asked!==group)join(asked);else if(group)sync();if(asked)say('You joined the group '+asked.slice(0,4)+' '+asked.slice(4)+'.');
// Opens in HD if that was the last choice, unless HD stopped the page last time
const risk=v=>{try{return v===undefined?sessionStorage.getItem('pp-risk'):v?sessionStorage.setItem('pp-risk','1'):sessionStorage.removeItem('pp-risk')}catch{return null}};
if(store('hd')){if(risk()){store('hd',0);risk(false);say('HD stopped working last time, so the game is in Pixel.')}else looks(true)}
// For automatic tests on this computer only
if(/^(localhost|127\.)/.test(location.hostname))window.game={get hd(){return hd},get hdOn(){return hdOn},get yaw(){return yaw},set yaw(v){yaw=v},looks,fx,cam3,grass,H:height,me,start,TRACKS,people,wall,blocked,down,stick,share,get race(){return race},S,view};
