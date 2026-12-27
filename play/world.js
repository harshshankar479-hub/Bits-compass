// Campus Compass 3D view. Buildings are drawn from scratch: outlines follow OpenStreetMap and the college's
// published room plan; colours, floor counts and shapes were matched by eye. Heights are estimates.
import * as T from 'three';
import {MapControls} from 'three/addons/controls/MapControls.js';

/* ---------- coordinates ----------
   Outlines below use map pixels (zoom 18) around 28.364 N, 75.587 E. One unit in the scene is one metre:
   x runs east, z runs south, y is up. */
const PX=.5252, V=(x,y)=>[(x-520)*PX,(y-535)*PX];
// Where the scene's middle is, and how many metres a degree of longitude is there
let O=[28.364,75.587],EW=97940,PLAIN=false;
const LL=(a,o)=>[(o-O[1])*EW,(O[0]-a)*111195];
const lerp=(a,b,t)=>a+(b-a)*t, mix=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t)];
// Institute building plan, FD-1 plan and NAB plan, each lined up with the map
const FIT={"fd": [[1.30135, -0.20941], [0.16348, 1.27934], [-640.63564, 39.07562]], "f1": [[1.30135, -0.20941], [0.16348, 1.27934], [-642.56249, 33.72329]], "nab": [[0.11596, 0.78542], [-0.85548, 0.12856], [1151.81803, 89.87663]]};
const aff=m=>(x,y)=>V(m[0][0]*x+m[1][0]*y+m[2][0],m[0][1]*x+m[1][1]*y+m[2][1]);
const FDp=aff(FIT.fd),F1=aff(FIT.f1),NAB=aff(FIT.nab);
const rect=(f,x0,y0,x1,y1)=>[f(x0,y0),f(x1,y0),f(x1,y1),f(x0,y1)];
// NAB's garden is sunk below the lawns: ground height along Snake Path
const iN=(()=>{const [a,b,c]=FIT.nab,d=a[0]*b[1]-a[1]*b[0];return(x,z)=>{const u=x/PX+520-c[0],v=z/PX+535-c[1];return[(u*b[1]-v*b[0])/d,(v*a[0]-u*a[1])/d]}})();
const VAL=[650,1415,783,823],STOP=[[650,0],[690,-3],[900,-4],[975,-7.6],[1255,-7.6],[1415,0]];
const depth=px=>{for(let i=1;i<STOP.length;i++)if(px<=STOP[i][0]){const [a,h]=STOP[i-1],[b,k]=STOP[i];return lerp(h,k,Math.max(0,(px-a)/(b-a)))}return 0};
const height=(x,z)=>{if(PLAIN)return 0;const [p,q]=iN(x,z);return p>VAL[0]&&p<VAL[1]&&q>VAL[2]&&q<VAL[3]?depth(p):0};

/* ---------- materials ---------- */
const C={cream:'#efe5cf',white:'#f3eee3',red:'#9b3a2b',roof:'#cfc6b5',stone:'#e9e6df',grass:'#7c9a4e',lawn:'#7d9a55',sand:'#c3a077',road:'#80827f',ground:'#a9ac78',dark:'#3b3f45'};
const mats={},mat=(c,o={})=>mats[c+JSON.stringify(o)]??=new T.MeshLambertMaterial({color:c,...o});
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const arch=(g,x,y,w,h,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(x,y+h);g.lineTo(x,y+w/2);g.arc(x+w/2,y+w/2,w/2,Math.PI,0);g.lineTo(x+w,y+h);g.fill()};
// Each style draws one 6 m bay for floor i (0 is the ground floor) in a 128 x 90 box at (0,y)
const S={
 institute:{wall:C.cream,trim:C.red,draw(g,y,i){if(i===0){for(const x of[12,76]){arch(g,x-5,y+16,50,74,'#fbf6ea');arch(g,x,y+22,40,68,'#4a4038')}}else for(const x of[14,50,86]){g.fillStyle='#6d3a31';g.fillRect(x,y+28,28,38);g.fillStyle='#35434f';g.fillRect(x+3,y+31,22,32)}}},
 hostel:{wall:C.white,trim:C.red,draw(g,y,i){if(i===0){for(const x of[14,78]){arch(g,x-4,y+22,44,52,'#d8b98f');arch(g,x,y+26,36,48,'#5b5048');g.strokeStyle='#cbb591';g.lineWidth=2;for(let k=8;k<34;k+=9){g.beginPath();g.moveTo(x+k,y+30);g.lineTo(x+k,y+74);g.stroke()}}}else{g.fillStyle='#6b6157';g.fillRect(0,y+16,128,52);g.fillStyle='#e5d0ab';for(const x of[4,46,88])g.fillRect(x,y+16,10,52);g.fillStyle='#a8adb0';for(const x of[22,64,106])g.fillRect(x,y+30,16,38)}}},
 library:{wall:'#d8a18b',trim:'#c9b18f',draw(g,y,i){if(i===0){g.fillStyle='#a94c36';g.fillRect(0,y,128,90);g.strokeStyle='#bd6650';for(let k=0;k<90;k+=15){g.beginPath();g.moveTo(0,y+k);g.lineTo(128,y+k);g.stroke()}g.fillStyle='#d9b994';g.fillRect(0,y,9,90)}g.fillStyle='#46525c';for(const x of[34,80])g.fillRect(x,y+26,26,40)}},
 library2:{wall:'#d8a18b',trim:'#c9b18f',draw(g,y){g.fillStyle='#46525c';for(const x of[34,80])g.fillRect(x,y+36,26,34)}},
 rkic:{wall:'#e3b878',trim:'#c2382c',draw(g,y){g.fillStyle='#f6efdf';g.fillRect(0,y,34,90);g.fillStyle='#3a4650';g.fillRect(56,y+22,46,46);g.fillStyle='#e9e2d4';g.fillRect(50,y+14,58,5)}},
 medical:{wall:'#f0e2bd',trim:'#d2694a',draw(g,y){g.fillStyle='#d2694a';g.fillRect(0,y,9,90);g.fillStyle='#4c565c';g.fillRect(34,y+26,22,44);g.fillRect(86,y+26,22,44)}},
 workshop:{wall:'#eceae4',trim:'#d59a5b',draw(g,y,i){if(i===0){g.fillStyle='#dba468';g.fillRect(0,y,128,90)}g.fillStyle='#55626c';g.fillRect(24,y+24,80,34)}},
 sac:{wall:'#e8e0c6',trim:'#7e97a3',draw(g,y){g.fillStyle='#8fa5af';g.fillRect(0,y+66,128,24);g.fillStyle='#4b4a48';g.fillRect(40,y+24,44,38);g.strokeStyle='#8fa5af';g.lineWidth=5;g.strokeRect(38,y+22,48,42)}},
 modern:{wall:'#e9e4d8',trim:'#c7bda9',draw(g,y){g.fillStyle='#5a6a76';g.fillRect(6,y+26,116,36);g.fillStyle='#e9e4d8';for(const x of[34,62,90])g.fillRect(x,y+26,6,36)}},
 flats:{wall:'#e8d9bf',trim:'#b9785a',draw(g,y){g.fillStyle='#4f5960';g.fillRect(14,y+26,28,38);g.fillStyle='#8d8579';g.fillRect(62,y+18,52,52);g.fillStyle='#e8d9bf';g.fillRect(60,y+48,56,8);g.fillStyle='#cdbb9b';g.fillRect(60,y+56,56,14)}},
 plain:{wall:'#e9e1cf',trim:'#b98a6a',draw(g,y){g.fillStyle='#59626a';g.fillRect(22,y+28,30,36);g.fillRect(78,y+28,30,36)}},
 nab:{wall:'#e6dcc2',trim:'#e6dcc2',draw(g,y){g.fillStyle='#46505a';g.fillRect(10,y+18,108,58);g.fillStyle='#e6dcc2';for(const x of[36,64,92])g.fillRect(x,y+18,7,58)}}
};
const skins={},skin=(s,n)=>skins[s+n]??=(()=>{const t=canvas(128,90*n,(g,w,h)=>{const k=S[s];g.fillStyle=k.wall;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){const y=h-90*(i+1);k.draw(g,y,i);g.fillStyle=k.trim;g.fillRect(0,y,w,5)}});t.wrapS=T.RepeatWrapping;return new T.MeshLambertMaterial({map:t})})();

/* ---------- pixel look ----------
   The same campus drawn small, reduced to a fixed set of colours, outlined, and enlarged into crisp squares. */
const GLASS=['35434f','4a4038','46525c','3a4650','4c565c','55626c','4b4a48','5a6a76','4f5960','59626a','46505a','5b5048','6b6157'].map(c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)));
const PAL={day:'1f2a3d 34405c 4f5f7d 7f8fa8 b9c6cf e8eee6 fff8e3 ffe9bd f5d08f e5ae6c c98553 a2613f 74422f 4a2c2a 234434 2f6142 45804a 66a052 8fbd5e bdd77a dfe9a4 c9b98a a5946b 7c6d53 8a8f97 a9adb0 cfcfc9 ffc91f f2a51c 3f8fc4 74bfdc b4e2ea d95f4a f0917a 17191c',
  eve:'150f2b 221742 33215c 4a2d74 6a3c88 8c4d94 b1619a d57b98 f09a91 ffbd8e ffdc9e fff1c4 1b2147 24305f 31467c 466495 6689ad 22334f 2a4a5c 35656a 3f766f 4d8478 74a487 a3c398 5b3350 7f4659 a65f62 cc8069 e9a678 ffc91f ff9d3b ff6f61 0d0a1c c9a3c4 e8cfe0'};
// Evening windows are marked in pure green, which the last step turns into lamplight
const lit={},litSkin=k=>lit[k]??=(()=>{const src=skins[k].map.image,t=canvas(src.width,src.height,(g,w,h)=>{g.drawImage(src,0,0);const d=g.getImageData(0,0,w,h),a=d.data;let n=7;for(let i=0;i<a.length;i+=4)if(GLASS.some(c=>Math.abs(a[i]-c[0])+Math.abs(a[i+1]-c[1])+Math.abs(a[i+2]-c[2])<9)){a[i]=0;a[i+1]=255;a[i+2]=20}g.putImageData(d,0,0)});t.wrapS=T.RepeatWrapping;return new T.MeshLambertMaterial({map:t})})();
function pixelParts(){let n=5;const rnd=()=>(n=(n*16807)%2147483647)/2147483647;
  const t=canvas(512,512,g=>{g.fillStyle='#86a94a';g.fillRect(0,0,512,512);for(let i=0;i<150;i++){const x=rnd()*512,y=rnd()*512,q=3+rnd()*rnd()*17;g.fillStyle=['#7a9f44','#93b455','#a3bd62'][i%3];for(const a of[-512,0,512])for(const b of[-512,0,512]){g.beginPath();g.ellipse(x+a,y+b,q,q*.7,i,0,7);g.fill()}}});t.wrapS=t.wrapT=T.RepeatWrapping;
  const round=d=>{const g=new T.IcosahedronGeometry(1,d);g.setAttribute('normal',g.attributes.position.clone());return g},top=round(1),low=round(0),bark=new T.CylinderGeometry(.22,.32,1,4,1,true),leaf=new T.MeshLambertMaterial(),M=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),c=new T.Color(),wood=new T.Group(),tiles={};
  for(const q of forest.filter(options.tree))(tiles[Math.floor(q[0]/260)+','+Math.floor(q[1]/260)]??=[]).push(q);
  for(const g of Object.values(tiles)){const a=new T.InstancedMesh(top,leaf,g.length),l=new T.InstancedMesh(low,leaf,g.length*2),b=new T.InstancedMesh(bark,mat('#7a634a'),g.length);
    g.forEach(([x,z,k],i)=>{const q=((1.9+rnd()*1.1)*k+.3)*1.45,h=2.6+rnd()*1.5,w=rnd()*6,hue=.25+rnd()*.07,li=.27+rnd()*.07;
      for(let j=0;j<3;j++){const v=w+j*2.1,f=q*(j===1?1.05:.82+rnd()*.2)*(j===2?1:1.1);M.compose(new T.Vector3(x+Math.cos(v)*q*.62,h+q*(.55+j*.33),z+Math.sin(v)*q*.62),Q.setFromAxisAngle(up,v),new T.Vector3(f,f*.82,f));const e=j===2?a:l,m=j===2?i:i*2+j;e.setMatrixAt(m,M);e.setColorAt(m,c.setHSL(hue,.42,li+j*.05))}
      M.compose(new T.Vector3(x,h/2,z),Q,new T.Vector3(1,h+1,1));b.setMatrixAt(i,M)});
    for(const e of[a,l]){e.castShadow=true;e.receiveShadow=true}wood.add(a,l,b)}
  return{wood,soil:new T.MeshLambertMaterial({map:t})}}
function pixelPaint(R){
  const rgb=c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255),lin=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
  const lab=c=>{const [a,b,d]=rgb(c).map(lin),l=Math.cbrt(.4122*a+.5363*b+.0515*d),m=Math.cbrt(.2119*a+.6807*b+.1074*d),z=Math.cbrt(.0883*a+.2817*b+.63*d);return new T.Vector3(.2105*l+.7936*m-.0041*z,1.978*l-2.4286*m+.4506*z,.0259*l+.7828*m-.8087*z)};
  const sets=Object.fromEntries(Object.entries(PAL).map(([k,v])=>[k,[v.split(' ').map(lab),v.split(' ').map(c=>new T.Vector3(...rgb(c)))]])),N=sets.day[0].length;
  const near={minFilter:T.NearestFilter,magFilter:T.NearestFilter},A=new T.WebGLRenderTarget(4,4,{...near,type:T.HalfFloatType}),B=new T.WebGLRenderTarget(4,4,near),P=new T.WebGLRenderTarget(4,4,near);A.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
  const eye=new T.OrthographicCamera(-1,1,1,-1,-4000,6000),facing=new T.MeshNormalMaterial(),vs='void main(){gl_Position=vec4(position.xy,0.,1.);}';
  const post=new T.ShaderMaterial({depthTest:false,vertexShader:vs,uniforms:{c:{value:A.texture},d:{value:A.depthTexture},n:{value:B.texture},s:{value:new T.Vector2()},up:{value:new T.Vector3()},edge:{value:7},eve:{value:0},pl:{value:sets.day[0]},pr:{value:sets.day[1]}},fragmentShader:`
precision highp sampler2D;uniform sampler2D c,d,n;uniform vec2 s;uniform vec3 up,pl[${N}],pr[${N}];uniform float edge,eve;
// Read exact squares rather than interpolated positions, which some phones round off
ivec2 at(vec2 o){return clamp(ivec2(gl_FragCoord.xy+o),ivec2(0),ivec2(s)-1);}
float D(vec2 o){return texelFetch(d,at(o),0).x*10000.;}
vec3 F(vec2 o){return texelFetch(n,at(o),0).xyz*2.-1.;}
vec3 L(vec3 a){vec3 q=pow(max(vec3(dot(a,vec3(.4122,.5363,.0515)),dot(a,vec3(.2119,.6807,.1074)),dot(a,vec3(.0883,.2817,.63))),0.),vec3(1./3.));return vec3(dot(q,vec3(.2105,.7936,-.0041)),dot(q,vec3(1.978,-2.4286,.4506)),dot(q,vec3(.0259,.7828,-.8087)));}
float grid(vec2 p){p=mod(p,4.);vec2 a=mod(p,2.),b=floor(p/2.);float m=a.x*a.y+abs(a.x-a.y)*(3.-a.x),k=b.x*b.y+abs(b.x-b.y)*(3.-b.x);return(m*4.+k)/16.-.47;}
// No branches below: some phones give one answer to four neighbouring squares when they differ
void main(){vec3 a=texelFetch(c,at(vec2(0)),0).rgb;
  // The route and your position keep their own colours, day and evening
  float line=step(distance(a,vec3(1.,.584,.0137)),.03),ink=step(distance(a,vec3(.0086,.0097,.0116)),.0012),me=step(distance(a,vec3(.008,.168,.807)),.03);
  float d0=D(vec2(0)),far=0.,turn=0.,glow=0.;vec3 n0=F(vec2(0));vec2 e[4];e[0]=vec2(1,0);e[1]=vec2(-1,0);e[2]=vec2(0,1);e[3]=vec2(0,-1);
  for(int i=0;i<4;i++){float k=D(e[i])-d0;far=max(far,k);turn=max(turn,(1.-dot(n0,F(e[i])))*step(abs(k),edge));}
  float lamp=clamp((a.g-max(a.r,a.b))/max(a.g,.02),0.,1.),g=dot(a,vec3(.3,.5,.2));glow=eve*smoothstep(.28,.6,lamp)*step(abs(dot(n0,up)),.3);
  a=mix(a,mix(vec3(g),a,.8)*mix(vec3(.42,.42,.98),vec3(1.,.72,.78),smoothstep(.06,.55,g))+vec3(.006,.005,.03),eve);
  a=max(mix(vec3(dot(a,vec3(.3,.59,.11))),a,1.35),0.);vec3 q=L(a);
  float rim=step(edge,far);q.x=mix(q.x,min(1.,q.x*1.1+.02),(1.-rim)*step(.35,turn)*step(.2,n0.y));q.x*=mix(1.,.62,rim);
  q=mix(q,L(vec3(1.,.74,.22)),step(.5,glow));
  q.x+=grid(gl_FragCoord.xy)*.035;float m=9.;vec3 o=vec3(0);
  for(int i=0;i<${N};i++){vec3 t=(q-pl[i])*vec3(1.,1.7,1.7);float k=dot(t,t),b=step(k,m-1e-7);m=min(m,k);o=mix(o,pr[i],b);}
  o=mix(o,vec3(1.,.788,.122),line);o=mix(o,vec3(.09,.098,.11),ink);o=mix(o,vec3(.086,.447,.91),me);vec4 raw=texelFetch(c,at(vec2(0)),0);vec3 own=pow(max(mix(vec3(dot(raw.rgb,vec3(.3,.59,.11))),raw.rgb,1.35),0.),vec3(1./2.2));o=mix(o,own*vec3(.84,.82,.92),eve*step(abs(raw.a-.5),.1));gl_FragColor=vec4(o,1.);}`});
  const last=new T.ShaderMaterial({depthTest:false,vertexShader:vs,uniforms:{c:{value:P.texture},s:{value:post.uniforms.s.value},k:{value:3}},fragmentShader:'precision highp sampler2D;uniform sampler2D c;uniform vec2 s;uniform float k;void main(){gl_FragColor=vec4(texelFetch(c,min(ivec2(gl_FragCoord.xy/k),ivec2(s)-1),0).rgb,1.);}'});
  const sheet=m=>{const q=new T.Mesh(new T.PlaneGeometry(2,2),m),g=new T.Scene();q.frustumCulled=false;g.add(q);return g},S1=sheet(post),S2=sheet(last),x=new T.Vector3(),y=new T.Vector3();
  const box={w:1,h:1};
  return{eye,box,evening(e){[post.uniforms.pl.value,post.uniforms.pr.value]=sets[e?'eve':'day'];post.uniforms.eve.value=e?1:0},
    draw(cam,target,live,W,H,[ox,oy]){const dpr=R.getPixelRatio(),k=Math.max(2,Math.round((W<700?2.5:3)*dpr)),cw=R.domElement.width,ch=R.domElement.height,w=Math.ceil(cw/k),h=Math.ceil(ch/k);
      if(A.width!==w||A.height!==h){for(const t of[A,B,P])t.setSize(w,h);post.uniforms.s.value.set(w,h)}last.uniforms.k.value=k;box.w=w*k/dpr;box.h=h*k/dpr;
      const hh=cam.position.distanceTo(target)*Math.tan(.3665),cell=2*hh/H*k/dpr;
      x.set(1,0,0).applyQuaternion(cam.quaternion);y.set(0,1,0).applyQuaternion(cam.quaternion);
      // Move in whole squares, so nothing shimmers while the map is dragged
      const a=cam.position.dot(x),b=cam.position.dot(y);eye.position.copy(cam.position).addScaledVector(x,Math.round(a/cell)*cell-a).addScaledVector(y,Math.round(b/cell)*cell-b);eye.quaternion.copy(cam.quaternion);
      eye.top=hh;eye.bottom=-hh;eye.right=hh*W/H;eye.left=-eye.right;eye.setViewOffset(W,H,-ox/2,oy/2-(box.h-H),box.w,box.h);eye.updateProjectionMatrix();eye.updateMatrixWorld();
      post.uniforms.up.value.set(0,1,0).transformDirection(eye.matrixWorldInverse);post.uniforms.edge.value=5+cell*1.7*Math.sqrt(1-y.y*y.y)/Math.max(.2,y.y)*1.4+Math.min(4,cell*2);post.uniforms.edge.value=Math.max(7,post.uniforms.edge.value);
      R.setRenderTarget(A);R.render(scene,eye);
      const bg=scene.background;live.visible=false;scene.background=null;scene.overrideMaterial=facing;R.setRenderTarget(B);R.setClearColor('#8080ff',1);R.render(scene,eye);scene.overrideMaterial=null;scene.background=bg;live.visible=true;
      R.setRenderTarget(P);R.render(S1,eye);R.setRenderTarget(null);R.render(S2,eye)}}}

/* ---------- building blocks ---------- */
let scene,picks;
const cw=p=>p.reduce((a,q,i)=>{const n=p[(i+1)%p.length];return a+q[0]*n[1]-n[0]*q[1]},0)>0;
function walls(loops,y0,h){const pos=[],nor=[],uv=[];
  loops.forEach((l,k)=>{let p=l;if(cw(p)!==(k===0))p=[...p].reverse();
    p.forEach((a,i)=>{const b=p[(i+1)%p.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/d,0,-(b[0]-a[0])/d],u=Math.max(1,Math.round(d/6));
      const A=[a[0],y0,a[1]],B=[b[0],y0,b[1]],E=[b[0],y0+h,b[1]],F=[a[0],y0+h,a[1]];
      for(const [q,s,t]of[[A,0,0],[E,u,1],[B,u,0],[A,0,0],[F,0,1],[E,u,1]]){pos.push(...q);nor.push(...n);uv.push(s,t)}})});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g}
function flat(loops,y){const sh=new T.Shape(loops[0].map(p=>new T.Vector2(p[0],-p[1])));sh.holes=loops.slice(1).map(l=>new T.Path(l.map(p=>new T.Vector2(p[0],-p[1]))));const g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);g.translate(0,y,0);return g}
function mesh(g,m,o={}){const x=new T.Mesh(g,m);x.castShadow=o.cast??true;x.receiveShadow=true;if(o.place){x.userData.place=o.place;picks.push(x)}(o.into||scene).add(x);return x}
const FL=4.2;
// A building: outer outline first, then any courtyards
function build(place,loops,style,floors,o={}){const y=o.y||0,h=o.h||floors*FL,P={place};
  mesh(walls(loops,y,h),skin(style,floors),P);
  mesh(walls(loops,y+h,.55),mat(S[style].wall),P);mesh(walls(loops,y+h+.55,.4),mat(S[style].trim),P);
  mesh(flat(loops,y+h+.1),mat(o.roof||C.roof),{...P});
  return y+h}
const box=(p,x,y,z,w,h,d,m,r=0,o={})=>{const g=new T.BoxGeometry(w,h,d);const b=mesh(g,m,{place:p,...o});b.position.set(x,y+h/2,z);b.rotation.y=r;return b};
const TILT=-.1457; // the campus grid leans about 8 degrees from north
const bil=(q,u,v)=>mix(mix(q[0],q[1],u),mix(q[3],q[2],u),v), sub=(q,a,b,c,d)=>[bil(q,a,b),bil(q,c,b),bil(q,c,d),bil(q,a,d)];
const solar=(q,list)=>{for(const [a,b,c,d]of list)mesh(flat([sub(q,a,b,c,d)],2*FL+.6),mat('#34466f'),{cast:false})};
function hostel(name,...p){const q=p.map(a=>V(...a));
  build(name,[q,sub(q,.17,.09,.83,.44),sub(q,.17,.56,.83,.91)],'hostel',2);
  mesh(flat([sub(q,.17,.09,.83,.44)],.08),mat(C.lawn),{cast:false});mesh(flat([sub(q,.17,.56,.83,.91)],.08),mat(C.lawn),{cast:false});
  solar(q,[[.86,.12,.93,.4],[.86,.6,.93,.88],[.3,.46,.7,.5]])}
const dome=(x,y,z,r,m,p,k=1)=>{const g=new T.SphereGeometry(r,20,10,0,Math.PI*2,0,Math.PI/2);g.scale(1,k,1);const d=mesh(g,m,{place:p});d.position.set(x,y,z);return d};
const cyl=(x,y,z,a,b,h,m,p,n=16)=>{const c=mesh(new T.CylinderGeometry(a,b,h,n),m,{place:p});c.position.set(x,y+h/2,z);return c};
function chhatri(x,y,z,s,m,p){for(const [i,j]of[[1,1],[1,-1],[-1,1],[-1,-1]])cyl(x+i*s,y,z+j*s,.18*s,.2*s,2*s,m,p,8);box(p,x,y+2*s,z,2.9*s,.3*s,2.9*s,m,TILT);const c=mesh(new T.ConeGeometry(1.7*s,1.9*s,4),m,{place:p});c.position.set(x,y+3.25*s,z);c.rotation.y=Math.PI/4+TILT}

function institute(){const f=FDp,A='Auditorium';
  build('FD-2',[rect(f,904,440,1042,585),rect(f,923,460,1023,563)],'institute',2);
  build('FD-3',[rect(f,601,440,738,585),rect(f,633,474,707,497),rect(f,633,524,707,547)],'institute',2);
  build('FD-2',[rect(f,1040,487,1054,528)],'institute',2);
  for(const r of[[923,460,1023,563],[633,474,707,497],[633,524,707,547]])mesh(flat([rect(f,...r)],.08),mat(C.lawn),{cast:false});
  build(A,[rect(f,738,490,790,512)],'institute',2);build(A,[rect(f,852,490,904,512)],'institute',2);
  build(A,[rect(f,796,383,846,488)],'institute',2,{h:12.5});build(A,[rect(f,789,488,853,527)],'institute',2);build(A,[rect(f,800,494,842,532)],'institute',3);
  for(const [a,b]of[[640,776],[866,1000]])mesh(flat([rect(f,a>800?868:745,520,b>900?898:776,575)],.08),mat(C.lawn),{cast:false});
  // rooftop pavilion seen beside FD-2
  {const [x,z]=f(916,574);chhatri(x,2*FL+.8,z,1.5,mat(C.cream),'FD-2')}
  // Clock Tower
  const [x,z]=f(821,528),g=new T.Group(),m=mat(C.cream),red=mat('#7c2c22');g.position.set(x,0,z);g.rotation.y=TILT;g.scale.set(.86,1.12,.86);scene.add(g);
  const add=(geo,ma,px,y,pz)=>{const q=mesh(geo,ma,{into:g,place:A});q.position.set(px,y,pz);return q};
  const taper=(a,b,h)=>{const c=new T.CylinderGeometry(a/Math.SQRT2,b/Math.SQRT2,h,4);c.rotateY(Math.PI/4);return c};
  add(taper(8.6,9.8,23),mat(C.cream,{flatShading:true}),0,11.5,0);add(new T.BoxGeometry(9.4,.5,9.4),mat(C.red),0,18.6,0);
  add(new T.BoxGeometry(8.2,.7,8.2),m,0,23.3,0);add(new T.BoxGeometry(6.6,1.4,6.6),m,0,24.2,0);
  const face=canvas(256,256,(c)=>{c.fillStyle='#efe5cf';c.fillRect(0,0,256,256);const O=(r,k)=>{c.fillStyle=k;c.beginPath();c.arc(128,128,r,0,7);c.fill()};O(126,'#7c2c22');O(108,'#f3ead6');O(100,'#7c2c22');O(62,'#e9d9bd');
    c.fillStyle='#f3ead6';for(let i=0;i<12;i++){c.save();c.translate(128,128);c.rotate(i*Math.PI/6);c.fillRect(-4,-96,8,28);c.restore()}c.strokeStyle='#2d2320';c.lineCap='round';for(const [a,l,w]of[[-.9,52,9],[.95,82,6]]){c.lineWidth=w;c.beginPath();c.moveTo(128,128);c.lineTo(128+Math.sin(a)*l,128-Math.cos(a)*l);c.stroke()}});
  const strip=canvas(64,256,(c)=>{c.fillStyle='#7c2c22';c.fillRect(0,0,64,256);c.fillStyle='#e9d9bd';for(let y=0;y<256;y+=32)c.fillRect(0,y,64,5);c.fillRect(20,0,3,256);c.fillRect(41,0,3,256);c.fillStyle='#46302a';for(let y=8;y<256;y+=32)for(const q of[3,25,46])c.fillRect(q,y,15,20)});
  for(let i=0;i<4;i++){const h=new T.Group();h.rotation.y=i*Math.PI/2;g.add(h);
    const d=new T.Mesh(new T.CircleGeometry(2.25,40),new T.MeshLambertMaterial({map:face}));d.position.set(0,20.6,4.42);h.add(d);
    const w=new T.Mesh(new T.PlaneGeometry(2.5,9.5),new T.MeshLambertMaterial({map:strip}));w.position.set(0,12.6,4.66);w.rotation.x=-.026;h.add(w)}
  for(let i=0;i<8;i++){const a=i*Math.PI/4+.39;add(new T.CylinderGeometry(.34,.34,3.2,8),m,2.2*Math.cos(a),26.5,2.2*Math.sin(a))}
  add(new T.CylinderGeometry(1.4,1.4,3.2,12),mat(C.dark),0,26.5,0);add(new T.CylinderGeometry(3,2.8,.5,24),m,0,28.3,0);
  {const d=new T.SphereGeometry(2.5,24,12,0,Math.PI*2,0,Math.PI/2);d.scale(1,.95,1);add(d,mat('#d8cdb4'),0,28.5,0)}add(new T.ConeGeometry(.28,2.8,8),red,0,32.2,0);
  // porch over the entrance road
  const [a,b]=f(821,543);box(A,a,3.9,b,13,1,9,m,TILT);for(const [i,j]of[[-5.6,-3.6],[5.6,-3.6],[-5.6,3.6],[5.6,3.6]]){const c=Math.cos(TILT),s=Math.sin(TILT);box(A,a+i*c+j*s,0,b-i*s+j*c,1.3,3.9,1.3,m,TILT)}
}
function rotunda(){const [x,z]=V(527,645),R=27,N='Rotunda';
  const t=canvas(1024,1024,(g)=>{const c=512,P=(a,r)=>[c+Math.cos(a)*r,c+Math.sin(a)*r];g.fillStyle='#d8cbb4';g.fillRect(0,0,1024,1024);
    const n=16,s=Math.PI*2/n;const kite=(r0,r1,r2,off,cols)=>{for(let i=0;i<n;i++){const a=(i+off)*s;g.fillStyle=cols[i%cols.length];g.beginPath();for(const [u,v]of[P(a,r0),P(a+s/2,r1),P(a,r2),P(a-s/2,r1)])g.lineTo(u,v);g.closePath();g.fill();g.strokeStyle='#5d6e80';g.lineWidth=9;g.stroke()}};
    g.fillStyle='#5d6e80';g.beginPath();g.arc(c,c,505,0,7);g.fill();g.fillStyle='#c98f7e';g.beginPath();g.arc(c,c,480,0,7);g.fill();
    kite(300,390,470,0,['#d8cbb4']);kite(190,300,395,.5,['#c98f7e','#d2a08d']);kite(90,190,300,0,['#d8cbb4','#cdbda2']);kite(20,95,190,.5,['#c98f7e','#4f6072'])});
  const d=mesh(new T.CircleGeometry(R,72),new T.MeshLambertMaterial({map:t}),{place:N,cast:false});d.rotation.x=-Math.PI/2;d.rotation.z=TILT;d.position.set(x,.14,z);
  // yellow niche wall on the Clock Tower side
  const wall=canvas(256,96,(g)=>{g.fillStyle='#e6c98a';g.fillRect(0,0,256,96);g.fillStyle='#d9b877';g.fillRect(0,46,256,3);g.fillStyle='#f6f1e4';g.fillRect(0,0,256,8);for(const q of[36,164]){g.fillRect(q,26,56,70);arch(g,q+12,38,32,58,'#8f7f66')}});wall.wrapS=T.RepeatWrapping;wall.repeat.set(13,1);
  const w=mesh(new T.CylinderGeometry(R+1,R+1,3.1,64,1,true,Math.PI*.56,Math.PI*.88),new T.MeshLambertMaterial({map:wall,side:T.DoubleSide}),{place:N});w.position.set(x,1.55,z);w.rotation.y=TILT;
  const e=mesh(new T.TorusGeometry(R+1,.35,6,64,Math.PI*.88),mat('#f6f1e4'),{place:N});e.rotation.set(-Math.PI/2,0,Math.PI*.06+TILT);e.position.set(x,3.15,z)}
function nab(){const N='New Academic Building (NAB)',wl=mat('#e6dcc2'),gr=mat(C.lawn);
  // sunken garden floor and the glazed walls beside it
  const pos=[],k=[[650,0],...STOP.slice(1)].map(s=>s[0]);for(let i=1;i<k.length;i++){const q=(x,y)=>{const [a,b]=NAB(x,y);return[a,depth(x)+.02,b]},a=q(k[i-1],VAL[2]),b=q(k[i],VAL[2]),c=q(k[i],VAL[3]),d=q(k[i-1],VAL[3]);pos.push(...a,...c,...b,...a,...d,...c)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();mesh(g,mat(C.lawn,{side:T.DoubleSide}),{cast:false,place:N});
  const side=skin('nab',2).clone();side.side=T.DoubleSide;const bank=mat('#64893f',{side:T.DoubleSide});
  for(const y of[VAL[2],VAL[3]])for(let i=1;i<k.length;i++){const a=NAB(k[i-1],y),b=NAB(k[i],y),n=Math.round((k[i]-k[i-1])*.42/6)||1,ha=depth(k[i-1]),hb=depth(k[i]),end=i===k.length-1;
    const w=new T.BufferGeometry();w.setAttribute('position',new T.Float32BufferAttribute([a[0],ha,a[1],b[0],hb,b[1],b[0],0,b[1],a[0],ha,a[1],b[0],0,b[1],a[0],0,a[1]],3));w.setAttribute('uv',new T.Float32BufferAttribute([0,1+ha/8,n,1+hb/8,n,1,0,1+ha/8,n,1,0,1],2));w.computeVertexNormals();mesh(w,end?bank:side,{place:N,cast:false})}
  // grass-roofed terraces and the four entrance portals
  for(const r of[[668,722,810,779],[822,722,955,779],[966,732,1118,779],[1134,735,1250,779],[668,827,810,890],[822,827,955,890],[966,827,1086,875],[1104,830,1250,890]]){const q=rect(NAB,...r);mesh(walls([q],0,1.1),wl,{place:N});mesh(flat([q],1.1),gr,{place:N,cast:false});mesh(flat([sub(q,.08,.3,.92,.62)],1.16),mat('#86a95a'),{cast:false})}
  for(const [a,b]of[[813,690],[813,915],[1092,905],[1124,697]]){const [x,z]=NAB(a,b);box(N,x,0,z,9,4,7,wl,TILT);box(N,x,4,z,10,.5,8,mat('#d5c8a8'),TILT)}
}
function temple(){const N='Saraswati Temple',m=mat('#f0ede6'),m2=mat('#dedad0'),q=[[680,1874],[762,1861],[776,1984],[694,1997]].map(p=>V(...p));
  mesh(walls([q],0,3),m2,{place:N});mesh(flat([q],3),new T.MeshLambertMaterial({map:(()=>{const t=canvas(64,64,g=>{g.fillStyle='#d9dadb';g.fillRect(0,0,64,64);g.fillStyle='#8d97a3';g.fillRect(20,20,24,24);g.strokeStyle='#f4f3ef';g.strokeRect(0,0,64,64)});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.25,.25);return t})()}),{place:N});
  for(const l of[[q[0],q[3]],[q[1],q[2]],[q[2],q[3]]])for(let i=0;i<=8;i++){const [x,z]=mix(l[0],l[1],i/8);cyl(x,3,z,.18,.25,1.3,m,N,6)}
  for(let i=0;i<8;i++){const [x,z]=bil(q,.5,-.015-i*.012);box(N,x,0,z,14,3-i*.37,1.1,m,TILT)}
  // ridged stone spires stepping up from the porch to the main tower
  const spire=(u,v,w,h,b)=>{const [x,z]=bil(q,u,v),pts=[];const n=22;for(let i=0;i<=n;i++){const t=i/n,r=w*Math.pow(1-t,.62)*(i%2?1:.93)+w*.13;pts.push(new T.Vector2(r*.72,t*h))}
    box(N,x,3,z,w*1.45,b,w*1.45,m,TILT);const s=mesh(new T.LatheGeometry(pts,8),mat('#eeebe3',{flatShading:true}),{place:N});s.position.set(x,3+b,z);s.rotation.y=Math.PI/8+TILT;const d=mesh(new T.SphereGeometry(w*.17,12,8),m2,{place:N});d.scale.y=.55;d.position.set(x,3+b+h,z);const c=mesh(new T.ConeGeometry(w*.05,w*.32,8),mat('#c9a34a'),{place:N});c.position.set(x,3+b+h+w*.22,z)};
  spire(.5,.7,9,21,6);for(const [u,v]of[[.36,.7],[.64,.7],[.5,.8]])spire(u,v,4.6,11,5);spire(.5,.56,7,12,5.4);spire(.5,.45,5.6,7.5,5);spire(.5,.36,4,4.5,4.4);
  for(const [u,v]of[[.08,.05],[.92,.05],[.08,.95],[.92,.95]]){const [x,z]=bil(q,u,v);chhatri(x,3,z,1.6,m,N)}
}
function shivGanga(){const N='Shiv Ganga',[x,z]=V(772,2218),w=mat('#f1efe9'),ring=(a,b,y,m,p)=>{const r=mesh(new T.RingGeometry(a,b,72),m,{cast:false,place:p});r.rotation.x=-Math.PI/2;r.position.set(x,y,z)};
  ring(52,64.5,.1,new T.MeshPhongMaterial({color:'#5e7f86',shininess:90}),N);ring(0,52,.12,mat(C.lawn),N);ring(64.5,72,.1,mat('#b98468'),N);
  for(const r of[52,64.5]){const c=mesh(new T.TorusGeometry(r,.45,6,96),w,{place:N});c.rotation.x=Math.PI/2;c.position.set(x,.6,z)}
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;const p=mesh(new T.PlaneGeometry(50,3),mat('#bd8266'),{cast:false});p.rotation.set(-Math.PI/2,0,a);p.position.set(x+Math.cos(a)*26,.16,z-Math.sin(a)*26)}
  for(const a of[.2,2.3,4.4]){const b=mesh(new T.CylinderGeometry(16,16,3.4,24,1,true,Math.PI-.46,.92),mat('#f1efe9',{side:T.DoubleSide}),{place:N});b.rotation.set(Math.PI/2,0,0);const g=new T.Group();g.add(b);b.position.y=-13.6;g.position.set(x+Math.cos(a)*58.2,0,z+Math.sin(a)*58.2);g.rotation.y=-a+Math.PI;b.rotation.set(Math.PI/2,Math.PI/2,0);b.visible=false;scene.add(g);
    const d=mesh(new T.BoxGeometry(15,.6,3.4),w,{place:N});d.position.set(x+Math.cos(a)*58.2,1.6,z+Math.sin(a)*58.2);d.rotation.y=-a}
  for(const a of[1.1,1.35]){chhatri(x+Math.cos(a)*68,.1,z-Math.sin(a)*68,1.5,w,N)}
  for(let i=0;i<4;i++)cyl(x,i*.5,z+22,9-i*1.8,9-i*1.8,.5,w,N,8);cyl(x,2,z+22,.9,1.8,2.6,w,N,10);dome(x,4.6,z+22,.8,w,N);
  box(N,x,0,z-8,24,4.4,12,w,TILT);const r=mesh(new T.ConeGeometry(12,4.6,4),mat('#5fa39a'),{place:N});r.scale.set(1.55,1,.86);r.rotation.y=0;r.geometry.rotateY(Math.PI/4);r.position.set(x,6.7,z-8);r.rotation.y=TILT}
function statue(name,gx,gy){const [x,z]=V(gx,gy),m=mat(C.stone);const c=mesh(new T.CircleGeometry(9.5,40),mat(C.lawn),{cast:false,place:name});c.rotation.x=-Math.PI/2;c.position.set(x,.16,z);
  box(name,x,.1,z,9,.5,9,m,TILT);box(name,x,.6,z,5.5,.5,5.5,m,TILT);box(name,x,1.1,z,2.6,3.2,2.6,m,TILT);const b=mat('#4d4a40');cyl(x,4.3,z,.55,.75,2.4,b,name,10);const h=mesh(new T.SphereGeometry(.4,12,10),b,{place:name});h.position.set(x,7.05,z)}
function library(){const N='BITS Library',c=V(934,218),o=(r,k=0)=>Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4+TILT*-1+k;return[c[0]+Math.cos(a)*r*1.06,c[1]+Math.sin(a)*r]});
  build(N,[o(38)],'library',2);build(N,[o(29)],'library2',1,{y:2*FL,h:FL});
  for(let i=0;i<4;i++){const [x,z]=V(866-i*7,232+i*1.2);for(const s of[-1,1])box(N,x,0,z+s*(9.5+i*2.6),5.2,8.2-i*1.7,5,mat('#b0523b'),TILT)}
  {const [x,z]=V(858,233);box(N,x,6.2,z,9,1.6,17,mat('#c98a70'),TILT)}
  // round windows high on the upper walls
  for(let i=0;i<8;i++){const a=(i+1)*Math.PI/4-TILT,d=mesh(new T.CylinderGeometry(1,1,.3,20),mat('#4a6c96'),{place:N});d.rotation.set(Math.PI/2,0,0);const g=new T.Group();g.add(d);g.position.set(c[0]+Math.cos(a)*28.5,2*FL+2.9,c[1]+Math.sin(a)*26.9);g.rotation.y=Math.PI/2-a;scene.add(g)}}
function sac(){const N='Student Activity Centre (SAC)',q=[[146,1186],[266,1166],[290,1318],[170,1338]].map(p=>V(...p));
  build(N,[q,sub(q,.34,.42,.72,.8)],'sac',1,{h:5,roof:'#c9b69a'});mesh(flat([sub(q,.34,.42,.72,.8)],.08),mat(C.lawn),{cast:false});
  const h=sub(q,.08,.06,.92,.3);mesh(walls([h],5,4),mat('#dfe3e4'),{place:N});mesh(flat([h],9),mat('#5f86a8'),{place:N});for(let i=0;i<6;i++)mesh(flat([sub(h,.06+i*.15,.15,.17+i*.15,.85)],9.15),mat('#34466f'),{cast:false});
  // flared blue-grey gateway
  const [x,z]=bil(q,1.03,.6),g=new T.Group();g.position.set(x,0,z);g.rotation.y=TILT+Math.PI/2;scene.add(g);
  const sh=new T.Shape([[-7,0],[-3.6,0],[-3.6,5.4],[3.6,5.4],[3.6,0],[7,0],[8.6,9.4],[-8.6,9.4]].map(p=>new T.Vector2(...p)));mesh(new T.ExtrudeGeometry(sh,{depth:5,bevelEnabled:false}),mat('#8fa9b3'),{into:g,place:N});
  const t=mesh(new T.BoxGeometry(17.6,1.1,5.6),mat('#c99c8e'),{into:g,place:N});t.position.set(0,9.4,2.5);const s=mesh(new T.BoxGeometry(1.2,1.2,.2),mat('#a8402f'),{into:g,place:N});s.position.set(0,7.3,5.1)}
function others(){const v=(...p)=>p.map(a=>V(...a));
  {const f=F1;build('FD-1',[rect(f,1104,435,1242,586),rect(f,1122,455,1225,496),rect(f,1122,514,1225,553)],'institute',2);build('FD-1',[rect(f,1242,490,1256,531)],'institute',2);build('FD-1',[rect(f,1096,501,1104,520)],'institute',2);
   for(const r of[[1122,455,1225,496],[1122,514,1225,553]])mesh(flat([rect(f,...r)],.08),mat(C.lawn),{cast:false});
   build('Lecture Theatre Complex (LTC)',[rect(f,1275,356,1343,466),rect(f,1296,382,1322,440)],'institute',2);build('Lecture Theatre Complex (LTC)',[rect(f,1292,343,1326,356)],'institute',2);build('Lecture Theatre Complex (LTC)',[rect(f,1292,466,1326,478)],'institute',2)}
  {const N='Rakesh Kapoor Innovation Centre',q=v([582,66],[645,56],[658,134],[594,145]);build(N,[q],'rkic',3);const p=sub(q,.25,.98,.7,1.22);mesh(walls([p],4.2,1.7),mat('#f4eee0'),{place:N});mesh(flat([p],6.2),mat('#f4eee0'),{place:N});mesh(walls([p],5.9,.35),mat('#c2382c'),{place:N});for(const [a,b]of[[.04,.9],[.96,.9],[.04,.1],[.96,.1]]){const [x,z]=bil(p,a,b);box(N,x,0,z,1.4,4.2,1.4,mat('#f4eee0'),TILT)}}
  const W='New BITS Workshop';build(W,[v([598,284],[713,266],[724,344],[610,362]),sub(v([598,284],[713,266],[724,344],[610,362]),.3,.35,.72,.65)],'workshop',2);build(W,[v([579,211],[697,193],[713,250],[588,271])],'workshop',2,{h:7});
  build('BITS Workshop',[v([900,571],[1040,548],[1054,630],[914,657])],'workshop',1,{h:6.5,roof:'#a9b3ba'});
  for(const p of[[[205,122],[538,62],[544,92],[210,152]],[[214,182],[538,122],[546,164],[222,226]],[[330,222],[470,200],[476,226],[336,250]]])build('Srinivas Ramanujan Hostel',[v(...p)],'hostel',3);
  build('Birla Museum',[v([62,722],[182,702],[192,770],[74,787])],'plain',2,{roof:'#4f7fae'});build('Birla Museum',[v([22,702],[52,697],[64,778],[34,784])],'plain',2);
  build('KG Mess',[v([798,949],[866,945],[874,994],[806,1016])],'plain',1,{h:5});build('Da Cloud Cafe',[v([868,952],[888,949],[892,972],[872,976])],'plain',1);
  build('Shankar Vyas Mess',[v([886,1531],[956,1520],[966,1584],[898,1597])],'plain',1,{h:5});build('All Night Canteen',[v([948,1303],[1034,1288],[1039,1324],[954,1338])],'plain',1);
  const M='Medical Centre',q=v([1072,1846],[1136,1836],[1144,1884],[1080,1894]);build(M,[q],'medical',2);{const [x,z]=bil(q,.5,-.06);box(M,x,3.2,z,9,.9,4,mat('#e9e6df'),TILT);for(const s of[-3.8,3.8])box(M,x+s,0,z,.8,3.2,3,mat('#d9d6cf'),TILT)}
  for(const [n,p]of[['Food Ministry',[735,386]],['Paradise Cafe',[523,222]],['Sky Lab',[176,628]],['Amul Parlour',[985,1384]]]){const [x,z]=V(...p);box(n,x,0,z,9,3.4,6,mat('#e4d3b0'),TILT);box(n,x,3.4,z,10.5,.35,7.5,mat('#b4573a'),TILT)}
  // sports ground south-east of Gandhi Marg
  const G=v([972,1352],[1356,1290],[1412,1740],[1040,1800]);mesh(flat([G],.06),mat('#7fa651'),{cast:false});const [x,z]=bil(G,.42,.62);for(const [a,b,c,y]of[[34,26,'#b98a63',.1],[29,21,'#7fa651',.14]]){const t=mesh(new T.CircleGeometry(1,64),mat(c),{cast:false});t.scale.set(a*1.25,b*2.6,1);t.rotation.set(-Math.PI/2,0,TILT);t.position.set(x,y,z)}
  for(const [a,b]of[[.1,.06],[.32,.06],[.54,.06]])mesh(flat([sub(G,a,b,a+.19,b+.13)],.12),mat('#3f86b4'),{cast:false})}
function hostels(){hostel('Ram Bhawan',[270,815],[386,798],[413,975],[298,994]);hostel('Krishna Bhawan',[713,743],[828,724],[855,900],[742,920]);hostel('Vishwakarma Bhawan',[921,710],[1036,692],[1064,866],[948,884]);
  hostel('Gandhi Bhawan',[764,1065],[883,1047],[913,1228],[793,1245]);hostel('Budh Bhawan',[317,1136],[435,1117],[463,1297],[345,1316]);hostel('Shankar Bhawan',[808,1324],[920,1307],[950,1484],[837,1502]);
  hostel('Bhagirath Bhawan',[968,1033],[1085,1015],[1112,1194],[995,1212]);hostel('Vyas Bhawan',[856,1651],[968,1634],[998,1812],[884,1830])}

/* ---------- ground, roads and trees ---------- */
function ground(){const b=2900,hole=rect(NAB,VAL[0],VAL[2],VAL[1],VAL[3]);
  mesh(flat([[[-b,-b],[b,-b],[b,b],[-b,b]],hole],0),new T.MeshLambertMaterial({map:(()=>{let s=3;const k=()=>(s=(s*16807)%2147483647)/2147483647,t=canvas(512,512,g=>{g.fillStyle='#a3a474';g.fillRect(0,0,512,512);for(let i=0;i<420;i++){const x=k()*512,y=k()*512,r=14+k()*46;g.fillStyle=['rgba(120,140,78,.10)','rgba(190,168,124,.10)','rgba(142,150,92,.10)'][i%3];for(const a of[-512,0,512])for(const b of[-512,0,512]){g.beginPath();g.ellipse(x+a,y+b,r,r*.7,i,0,7);g.fill()}}});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(1/260,1/260);return t})()}),{cast:false});
  const g=(p,c,y=.05)=>mesh(flat([p.map(a=>V(...a))],y),mat(c),{cast:false});
  g([[418,690],[655,655],[688,820],[446,858]],C.lawn,.03);mesh(flat([rect(NAB,640,660,1425,778)],.04),mat(C.lawn),{cast:false});mesh(flat([rect(NAB,640,828,1425,945)],.04),mat(C.lawn),{cast:false});
  g([[684,628],[838,606],[844,664],[690,690]],C.lawn);g([[250,690],[392,668],[398,742],[256,776]],C.lawn);
  g([[548,1366],[742,1336],[786,1640],[592,1672]],C.sand);g([[594,1682],[790,1652],[804,1738],[610,1768]],'#8fae58')}
const RO=V(527,645);
function roads(D){const by={};for(const e of D.edges){const a=D.nodes[e[0]],b=D.nodes[e[1]];if(!a||!b)continue;const marg=/marg/i.test(e[2]),k=e[3]?'s':/snake/i.test(e[2])?'p':marg?'m':'o';(by[k]??=[]).push([LL(...a),LL(...b)])}
  for(const [k,w,c,y]of[['o',4.6,'#8d8e88',.16],['m',8,C.road,.2],['p',2.6,'#cfd0ca',.12],['s',3,'#d9cfb8',.22]]){const P=[];for(const [a,b]of by[k]||[]){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!L)continue;const n=Math.ceil(L/3);for(let i=0;i<n;i++){const p=mix(a,b,i/n),q=mix(a,b,(i+1)/n);if(!PLAIN&&Math.hypot(p[0]-RO[0],p[1]-RO[1])<28.5)continue;const x=(q[0]-p[0]),z=q[1]-p[1],l=Math.hypot(x,z),o=[-z/l*w/2,x/l*w/2],e=[x/l*w*.12,z/l*w*.12],h=height(...p)+y,j=height(...q)+y;
      const A=[p[0]-e[0]+o[0],h,p[1]-e[1]+o[1]],B=[p[0]-e[0]-o[0],h,p[1]-e[1]-o[1]],E=[q[0]+e[0]-o[0],j,q[1]+e[1]-o[1]],F=[q[0]+e[0]+o[0],j,q[1]+e[1]+o[1]];P.push(...A,...E,...B,...A,...F,...E)}}
    if(!P.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));const N=new Float32Array(P.length);for(let i=1;i<N.length;i+=3)N[i]=1;g.setAttribute('normal',new T.BufferAttribute(N,3));mesh(g,mat(c,{side:T.DoubleSide}),{cast:false})}}
function trees(D){let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,pts=[];const boxes=picks.map(m=>{m.geometry.computeBoundingBox();m.updateWorldMatrix(true,false);return new T.Box3().copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)}).filter(b=>b.max.y>1.5);
  const segs=D.edges.map(e=>[D.nodes[e[0]],D.nodes[e[1]],e]).filter(e=>e[0]&&e[1]).map(([a,b,e])=>[LL(...a),LL(...b),/marg/i.test(e[2])]);
  const near=(x,z)=>segs.some(([a,b,m])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<(m?6.2:4.6)});
  const ok=(x,z,r=3)=>!near(x,z)&&!boxes.some(b=>x>b.min.x-r&&x<b.max.x+r&&z>b.min.z-r&&z<b.max.z+r)&&(()=>{const [p,q]=iN(x,z);return!(p>505&&p<1420&&q>712&&q<895)})();
  const tp=V(720,1845);const put=(x,z,k)=>{if(Math.hypot(x-tp[0],z-tp[1])<17)return;if(pts.length<1200&&ok(x,z))pts.push([x,z,k])};
  for(const [a,b,m]of segs)if(m&&segs.length<600){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/L,(b[0]-a[0])/L];for(let d=5;d<L;d+=11)for(const o of[-9,9,-17,17]){const p=mix(a,b,d/L);if(rnd()<(Math.abs(o)<10?.85:.45))put(p[0]+n[0]*o+rnd()*3,p[1]+n[1]*o+rnd()*3,1)}}
  const [x0,z0]=V(20,40),[x1,z1]=V(1420,2420);for(let i=0;i<2600;i++){const x=lerp(x0,x1,rnd()),z=lerp(z0,z1,rnd()),u=(x/PX+520),v=(z/PX+535);if(u>555&&u<790&&v>1340&&v<1660&&rnd()<.93)continue;if(u>1000&&v>1290&&v<1800)continue;if(Math.hypot(x-V(772,2218)[0],z-V(772,2218)[1])<76)continue;put(x,z,.8)}
  plant(pts,rnd)}
let forest=[];
function plant(pts,rnd){forest=pts;if(!pts.length)return;
  // Only the top of each tree is finely shaped, and trees are kept in tiles so those out of view are not drawn
  const top=new T.IcosahedronGeometry(1,1),low=new T.IcosahedronGeometry(1.07,0),tr=new T.CylinderGeometry(.22,.32,1,4,1,true),leaf=new T.MeshLambertMaterial({flatShading:true}),bark=mat('#7a634a'),up=new T.Vector3(0,1,0),M=new T.Matrix4(),Q=new T.Quaternion(),c=new T.Color();
  const tiles={};for(const q of pts)(tiles[Math.floor(q[0]/260)+','+Math.floor(q[1]/260)]??=[]).push(q);
  for(const g of Object.values(tiles)){const a=new T.InstancedMesh(top,leaf,g.length),l=new T.InstancedMesh(low,leaf,g.length*2),b=new T.InstancedMesh(tr,bark,g.length);
  g.forEach(([x,z,k],i)=>{const r=(1.9+rnd()*1.1)*k+.3,h=2.6+rnd()*1.5,w=rnd()*6,hue=.225+rnd()*.055,li=.29+rnd()*.08;
    for(let j=0;j<3;j++){const q=w+j*2.1,o=r*.62,f=r*(j===1?1.05:.82+rnd()*.2);M.compose(new T.Vector3(x+Math.cos(q)*o,h+r*(.55+j*.33),z+Math.sin(q)*o),Q.setFromAxisAngle(up,q),new T.Vector3(f,f*.82,f));const e=j===2?a:l,n=j===2?i:i*2+j;e.setMatrixAt(n,M);e.setColorAt(n,c.setHSL(hue,.33,li+j*.022))}
    M.compose(new T.Vector3(x,h/2,z),Q,new T.Vector3(1,h+1,1));b.setMatrixAt(i,M)});
  for(const e of[a,l]){e.castShadow=true;e.receiveShadow=true}scene.add(a,l,b)}}

/* ---------- any other campus: outlines from OpenStreetMap raised to their number of floors ----------
   Buildings with a name can be picked. The rest are joined into a few meshes so large campuses stay quick. */
const join=gs=>{const g=new T.BufferGeometry();for(const [k,n]of[['position',3],['normal',3],['uv',2]]){const a=new Float32Array(gs.reduce((s,q)=>s+q.attributes[k].count*n,0));let o=0;for(const q of gs){a.set(q.attributes[k].array,o);o+=q.attributes[k].array.length}g.setAttribute(k,new T.BufferAttribute(a,n))}return g};
const within=(p,l)=>{let c=false;l.forEach((a,i)=>{const b=l[(i+1)%l.length];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c});return c};
function outlines(C,D){const pair=f=>{const r=[];for(let i=0;i<f.length;i+=2)r.push([f[i]/10,f[i+1]/10]);return r},ROOF={modern:'#cfc8ba',flats:'#cdb99c',plain:'#d2c4a8'};
  const x=C.b.flatMap(b=>[b[3]]).flatMap(pair),ex=[Math.min(...x.map(p=>p[0])),Math.max(...x.map(p=>p[0])),Math.min(...x.map(p=>p[1])),Math.max(...x.map(p=>p[1]))],pad=1800;
  mesh(flat([[[ex[0]-pad,ex[2]-pad],[ex[1]+pad,ex[2]-pad],[ex[1]+pad,ex[3]+pad],[ex[0]-pad,ex[3]+pad]]],0),mat(C.dry?'#b5a77c':'#a5a978'),{cast:false});
  for(const [k,f]of C.a)mesh(flat([pair(f)],k==='w'?.1:.07),k==='w'?mat('#5e8794'):mat(k==='p'?'#86a957':'#86a062'),{cast:false}).userData.water=k==='w';
  const at=D.places.map(p=>[p,LL(p.lat,p.lon)]),used=new Set(),many={},tall={};
  C.b.forEach(([n,k,name,...f])=>{const L=f.map(pair),same=name&&at.find(([p])=>p.n===name),pt=same||at.find(([p,c])=>!used.has(p.n)&&within(c,L[0]));
    const st=k==='h'?'flats':k==='a'?'modern':'plain',h=k==='s'?3:n*3.6,w=walls(L,0,h),t=flat(L,h);
    if(pt){const p=pt[0].n;used.add(p);mesh(w,skin(st,n),{place:p});mesh(t,mat(ROOF[st]),{place:p});return}
    (many[st+'|'+n]??=[]).push(w);(tall[st]??=[]).push(t.toNonIndexed())});
  for(const k in many){const [st,n]=k.split('|');mesh(join(many[k]),skin(st,+n))}for(const st in tall)mesh(join(tall[st]),mat(ROOF[st]));
  return ex}
// Greenery is decoration: it fills open ground and avoids roads, buildings and water.
function scatter(C,D,ex){const S=24,busy=new Set(),close=new Set(),key=(x,z)=>Math.round(x/S*4)+','+Math.round(z/S*4),mark=(x,z,r)=>{for(let i=-r;i<=r;i+=S/4)for(let j=-r;j<=r;j+=S/4)busy.add(key(x+i,z+j))};
  for(const [a,b]of D.edges){const p=LL(...D.nodes[a]),q=LL(...D.nodes[b]),n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/5);for(let i=0;i<=n;i++){const c=mix(p,q,i/n);mark(...c,6);const X=Math.round(c[0]/30),Z=Math.round(c[1]/30);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)close.add(X+u+','+(Z+v))}}
  const poly=[...C.b.map(b=>b[3]),...C.a.filter(a=>a[0]!=='g').map(a=>a[1])];for(const f of poly){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<f.length;i+=2){a=Math.min(a,f[i]);b=Math.max(b,f[i]);c=Math.min(c,f[i+1]);d=Math.max(d,f[i+1])}for(let x=a/10-4;x<=b/10+4;x+=5)for(let z=c/10-4;z<=d/10+4;z+=5)busy.add(key(x,z))}
  let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,area=(ex[1]-ex[0])*(ex[3]-ex[2]),n=Math.min(1100,Math.round(area/900)),pts=[];
  for(let i=0;i<n*9&&pts.length<n;i++){const x=lerp(ex[0]-30,ex[1]+30,rnd()),z=lerp(ex[2]-30,ex[3]+30,rnd());if(!busy.has(key(x,z))&&close.has(Math.round(x/30)+','+Math.round(z/30)))pts.push([x,z,.95])}
  plant(pts,rnd)}

/* ---------- the view ---------- */
export const options={tree:()=>true};
export function open3d(el,api){
  const sharp=Math.min(devicePixelRatio,2),R=new T.WebGLRenderer({antialias:sharp<2,powerPreference:'high-performance'});R.setPixelRatio(sharp);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;el.prepend(R.domElement);R.domElement.setAttribute('aria-hidden','true');
  scene=new T.Scene();picks=[];scene.background=new T.Color('#d3e2ea');const haze=scene.fog=new T.Fog('#d3e2ea',520,1900);let sky;
  {const air=canvas(8,512,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#3f86c4');q.addColorStop(.34,'#83b6dc');q.addColorStop(.49,'#d3e2ea');q.addColorStop(1,'#d3e2ea');g.fillStyle=q;g.fillRect(0,0,w,h)});const d=new T.Mesh(new T.SphereGeometry(api.campus?7000:3000,24,24),new T.MeshBasicMaterial({map:air,side:T.BackSide,fog:false}));d.renderOrder=-1;scene.add(d);sky=d}
  scene.add(new T.HemisphereLight('#dfeefa','#a08f6a',1.75));const sun=new T.DirectionalLight('#fff0d2',2.5);sun.position.set(-330,430,520);sun.target.position.set(60,0,330);sun.castShadow=true;{const n=matchMedia('(pointer:coarse)').matches?2048:4096;sun.shadow.mapSize.set(n,n)};Object.assign(sun.shadow.camera,{left:-560,right:560,top:560,bottom:-560,near:50,far:1500});sun.shadow.bias=-.0006;sun.shadow.normalBias=.5;scene.add(sun,sun.target);
  // api.campus holds the outlines for campuses other than BITS Pilani
  const C=api.campus;PLAIN=!!C;if(C){O=C.o;EW=111195*Math.cos(C.o[0]*Math.PI/180)}else{O=[28.364,75.587];EW=97940}
  const g0=scene.children.length;let ex=null;
  if(C)ex=outlines(C,api.data());else{ground();institute();rotunda();nab();library();sac();others();hostels();temple();shivGanga();statue('Gandhi Statue',503,1331);statue('Patel Statue',766,1294)}
  const soil=scene.children[g0],r0=scene.children.length;roads(api.data());const t0=scene.children.length;if(C)scatter(C,api.data(),ex);else trees(api.data());
  // size of the campus, for the light, the haze and the opening view
  const wide=C?ex[1]-ex[0]:0,deep=C?ex[3]-ex[2]:0,mid=C?[(ex[0]+ex[1])/2,(ex[2]+ex[3])/2]:null;
  if(C){const h=Math.max(wide,deep)*.62+60;sun.position.set(mid[0]-h*.8,h*1.1,mid[1]+h*.75);sun.target.position.set(mid[0],0,mid[1]);Object.assign(sun.shadow.camera,{left:-h,right:h,top:h,bottom:-h,near:20,far:h*4});sun.shadow.normalBias=Math.max(.5,h/900);haze.near=Math.max(520,h*1.4);haze.far=Math.max(1900,h*4.2)}
  const paved=new Set(scene.children.slice(r0,t0)),leafy=new Set(scene.children.slice(t0));
  scene.updateMatrixWorld(true);
  const cam=new T.PerspectiveCamera(42,1,2,9000),ctl=new MapControls(cam,R.domElement);Object.assign(ctl,{enableDamping:true,dampingFactor:.09,maxPolarAngle:1.42,minDistance:25,maxDistance:C?Math.max(1300,Math.max(wide,deep)*1.9):1300,zoomToCursor:true});
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  /* names float above their buildings */
  const lab=document.createElement('div');lab.className='l3';el.append(lab);
  const tops={};for(const m of picks){const b=new T.Box3().setFromObject(m),n=m.userData.place;(tops[n]??=new T.Box3()).union(b)}
  const names=Object.entries(tops).map(([n,b])=>{const s=document.createElement('button');s.textContent=n.replace(/ \(.*\)/,'').replace('New Academic Building','NAB').replace('Auditorium','Clock Tower');s.tabIndex=-1;lab.append(s);const c=b.getCenter(new T.Vector3());c.y=b.max.y+3;s.onclick=()=>api.pick(n);
    return{n,s,c,big:/Clock|Auditorium|Rotunda|FD-|NAB|New Academic|Library|Temple|Shiv|Bhawan|Workshop/.test(n)||C&&/main|academic|administ|auditorium|gate|hall|hostel|department/i.test(n)}});
  /* The map look: the same buildings as plain peach blocks on a near-black ground, seen from above.
     Each mesh keeps its real material so the two looks can be swapped. */
  let look='real';const MAP={ground:'#1a232d',park:'#22303c',road:'#2f3d4a',line:'#a9b6c2',block:'#ffc09c',water:'#24465c'},parts=[];
  scene.traverse(m=>{if(!m.isMesh||m.renderOrder===-1)return;const b=new T.Box3().setFromObject(m),p=m.userData.place;
    const k=leafy.has(m)?null:m===soil?'ground':paved.has(m)?'road':m.userData.water?'water':p==='Rotunda'&&m.material.map?'keep':m.castShadow||(p&&b.max.y>.9)?'block':b.max.y>.9?null:'park';
    parts.push({m,real:m.material,vis:m.visible,k,flat:k&&k!=='keep'?mat(MAP[k],{side:m.material.side}):m.material})});
  // thin pale lines along every road and path
  const thin=[];for(const e of api.data().edges){const a=api.data().nodes[e[0]],b=api.data().nodes[e[1]];if(!a||!b)continue;const p=LL(...a),q=LL(...b);thin.push(p[0],height(...p)+.5,p[1],q[0],height(...q)+.5,q[1])}
  const lines=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(thin,3)),new T.LineBasicMaterial({color:MAP.line}));lines.visible=false;scene.add(lines);
  const pinBox=document.createElement('div');pinBox.className='pins';el.append(pinBox);let pins=[];
  function makePins(){pinBox.textContent='';pins=api.data().places.map(q=>{const s=document.createElement('button'),i=document.createElement('i'),t=document.createElement('span'),[c,icon]=api.icon(q);
    i.innerHTML=icon;t.textContent=q.n.replace('New Academic Building (NAB)','NAB').replace(/ \(.*\)/,'');s.title=q.n;s.tabIndex=-1;s.style.setProperty('--c',c);s.append(i,t);s.onclick=()=>api.pick(q.n);pinBox.append(s);
    const [x,z]=LL(q.lat,q.lon);return{n:q.n,s,t,c:new T.Vector3(x,(tops[q.n]?.max.y||0)+1,z),rank:q.rooms?1:q.c==='Academic'&&C?1:q.c==='Landmark'?2:q.c==='Hostel'?3:C&&/atm|bank|shop|store/i.test(q.n)?6:4,w:0}});measure()}
  function measure(){for(const q of pins)q.w=q.t.offsetWidth;for(const q of names)q.w=q.s.offsetWidth}
  document.fonts?.ready.then(()=>{measure();wake()});
  let pix=null,eve=false;const skinOf=new Map(Object.entries(skins).map(([k,m])=>[m,k]));
  function setLook(l){for(const [m,o]of tint)m.material=o;tint=[];look=l;const flatLook=l==='map',pixel=l==='pixel';el.classList.toggle('maplook',flatLook);el.classList.toggle('pixlook',pixel);
    if(pixel&&!pix){pix={...pixelParts(),...pixelPaint(R)};scene.add(pix.wood)}
    if(pix){pix.wood.visible=pixel;pix.evening(eve)}
    for(const p of parts){p.m.material=flatLook?p.flat:p.real;p.m.visible=flatLook?!!p.k&&p.vis:p.vis}
    scene.background=new T.Color(flatLook?MAP.ground:'#d3e2ea');scene.fog=flatLook?null:haze;sky.visible=!flatLook;lines.visible=flatLook;
    if(pixel){for(const p of parts){if(leafy.has(p.m))p.m.visible=false;else if(p.m===soil)p.m.material=pix.soil;else if(eve&&skinOf.has(p.real))p.m.material=litSkin(skinOf.get(p.real))}
      scene.background=new T.Color('#8fae52');scene.fog=null;sky.visible=false;setRes(sharp)}
    ctl.maxPolarAngle=flatLook?.8:pixel?1.2:1.42;R.shadowMap.needsUpdate=true;if(flatLook)makePins();else measure()}
  let dirty=true,raf=0,on=true;const wake=()=>{dirty=true;if(!raf&&on)raf=requestAnimationFrame(loop)};
  const p=new T.Vector3();
  /* Working out which names fit is the slow part, so it runs a few times a second while the view moves
     and once more when it stops. In between, the visible names just follow their buildings. */
  const see=(q,v)=>{if(q.v!==v){q.v=v;q.s.style.visibility=v?'visible':'hidden'}},cls=(q,c,v)=>{if(q[c]!==v){q[c]=v;q.s.classList.toggle(c,v)}},px=(q,x,y)=>{q.s.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`+(look==='map'?'':' translate(-50%,-100%)')};
  let W=1,H=1,placed=-1e9,busy=[];const under=r=>busy.some(k=>r[0]<k[2]&&r[2]>k[0]&&r[1]<k[3]&&r[3]>k[1]);
  const spot=q=>{p.copy(q.c);if(look!=='map'&&(q.n===api.dest()||q.n===api.start()))p.y+=17;if(look==='pixel'){p.project(pix.eye);q.x=(p.x+1)*pix.box.w/2;q.y=H-(p.y+1)*pix.box.h/2}else{p.project(cam);q.x=(p.x+1)*W/2;q.y=(1-p.y)*H/2}q.off=p.z>1};
  // Every place keeps its pin. A name shows only where it doesn't cover a pin or another name.
  function placePins(){const w=W,h=H,d=api.dest(),a=api.start(),kept=[];let seen=[];const [cx]=api.cover();
    for(const q of pins){spot(q);q.key=q.n===d||q.n===a;cls(q,'on',q.n===d);cls(q,'at',q.n===a&&q.n!==d);if(q.off||q.x<-20||q.x>w+20||q.y<-20||q.y>h+40)see(q,false);else seen.push(q)}
    seen.sort((m,n)=>n.key-m.key||m.rank-n.rank);
    if(C&&seen.length>25){const G=new Map(),k=(x,y)=>x*4096+y;seen=seen.filter(q=>{const X=Math.floor(q.x/28)+8,Y=Math.floor(q.y/28)+8;if(!q.key)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const o of G.get(k(X+i,Y+j))||[])if(Math.abs(o.x-q.x)<24&&Math.abs(o.y-q.y)<28){see(q,false);return false}
      const c=G.get(k(X,Y));c?c.push(q):G.set(k(X,Y),[q]);return true})}
    for(const q of seen){see(q,true);px(q,q.x,q.y);const r=[q.x+15,q.y-32,q.x+q.w+22,q.y-8],hit=k=>r[0]<k[2]&&r[2]>k[0]&&r[1]<k[3]&&r[3]>k[1];
      const no=under(r)||r[2]>w-4||r[0]<cx+4||!q.key&&(kept.some(hit)||seen.some(o=>o!==q&&hit([o.x-13,o.y-32,o.x+13,o.y])));if(q.tv!==!no){q.tv=!no;q.t.style.visibility=no?'hidden':'inherit'}if(!no)kept.push(r)}}
  function placeNames(){const w=W,h=H,[cx,cy]=api.cover(),kept=[],d=api.dest();for(const q of names)q.far=q.c.distanceTo(cam.position);
    for(const q of [...names].sort((a,b)=>(b.n===d)-(a.n===d)||b.big-a.big||a.far-b.far)){spot(q);const {x,y,far}=q,m=q.w/2+4;
      const r=[x-m,y-30,x+m,y];const no=q.off||r[0]<cx+6||r[2]>w-6||under(r)||y<34||y>h-cy-6||(!q.big&&far>(look==='pixel'&&C?1000:420))||look!=='pixel'&&far>(C?Math.max(1050,Math.max(wide,deep)*1.6):1050)||kept.some(k=>r[0]<k[2]&&r[2]>k[0]&&r[1]<k[3]&&r[3]>k[1]);
      see(q,!no);cls(q,'on',q.n===d);if(!no){kept.push(r);px(q,x,y)}}}
  function place(now){const t=performance.now();if(now||t-placed>140){placed=t;look==='map'?placePins():placeNames()}else for(const q of look==='map'?pins:names)if(q.v){spot(q);px(q,q.x,q.y)}}
  /* If the device can't keep up, the picture is drawn a little softer while it moves and sharp again when it stops. */
  const low=Math.max(.6,sharp*.45);let res=sharp,gaps=[],lastT=0,skip=0,was=0,fixed=false,rest=0;
  const setRes=v=>{if(Math.abs(R.getPixelRatio()-v)>.01)R.setPixelRatio(v)};
  function pace(t){const g=t-lastT;lastT=t;if(g>700){skip=2;gaps=[];return}if(skip-->0||fixed)return;gaps.push(g);if(gaps.length<7)return;
    const mid=gaps.sort((a,b)=>a-b)[3];gaps=[];if(was&&mid>was*.93){res=Math.min(sharp,res/.78);fixed=true;return}was=0;
    if(mid>23&&res>low){was=mid;res=Math.max(low,res*.78);skip=2}}
  const settle=()=>{rest=0;if(!on||closed)return;setRes(sharp);draw();if(!seenOk[look]&&!R.getContext().isContextLost()){if(blank())return fail();seenOk[look]=true}place(true)};
  /* Phones may take the graphics away, for instance while another app is open. Draw again when they come back,
     and tell the page if they never do or if nothing can be drawn at all. */
  let closed=false,lost=0;const seenOk={pixel:true},fail=()=>{if(!closed)api.fail?.()};
  function blank(){const g=R.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight,b=new Uint8Array(w*4),seen=new Set();for(let i=1;i<8;i++){g.readPixels(0,Math.floor(h*i/8),w,1,g.RGBA,g.UNSIGNED_BYTE,b);for(let k=0;k<b.length;k+=4)seen.add(b[k]<<16|b[k+1]<<8|b[k+2]);if(seen.size>3)return false}return true}
  const gone=()=>{lost=0;if(closed||!R.getContext().isContextLost())return;if(document.hidden)lost=setTimeout(gone,1500);else fail()};
  R.domElement.addEventListener('webglcontextlost',()=>{clearTimeout(lost);lost=setTimeout(gone,2500)});
  R.domElement.addEventListener('webglcontextrestored',()=>{clearTimeout(lost);lost=0;R.shadowMap.needsUpdate=true;clearTimeout(rest);rest=setTimeout(settle,300);wake()});
  // Coming back to the page always draws a fresh picture
  const back=()=>{if(!document.hidden){R.shadowMap.needsUpdate=true;cancelAnimationFrame(raf);raf=0;wake()}};document.addEventListener('visibilitychange',back);
  function close(){arriving?.();closed=true;on=false;clearTimeout(lost);clearTimeout(rest);document.removeEventListener('visibilitychange',back);removeEventListener('resize',size);ctl.dispose();for(const n of[R.domElement,lab,pinBox])n.remove();el.querySelectorAll('.fading').forEach(n=>n.remove());R.dispose();R.forceContextLoss()}
  const draw=()=>look==='pixel'?pix.draw(cam,ctl.target,live,W,H,api.cover()):R.render(scene,cam);
  let fly=null,arriving=null;
  // Moving the camera inside loop() already asks for the next frame, so ||= keeps it to one loop instead of a growing pile
  function loop(t){raf=0;if(!on||arriving)return;if(fly){const k=still?1:Math.min(1,(t-fly.t0)/1100),e=1-Math.pow(1-k,3);cam.position.lerpVectors(fly.a,fly.b,e);ctl.target.lerpVectors(fly.c,fly.d,e);if(k===1)fly=null;dirty=true}
    const m=ctl.update();if(C){const d=cam.position.distanceTo(ctl.target);haze.near=Math.max(520,d*1.35);haze.far=Math.max(1900,d*4.5)}if(dirty||m){dirty=false;const go=m||!!fly;if(go&&look!=='pixel'){pace(t);setRes(res)}draw();place(!go);clearTimeout(rest);rest=setTimeout(settle,170);raf||=requestAnimationFrame(loop)}else if(fly)raf||=requestAnimationFrame(loop)}
  ctl.addEventListener('change',wake);ctl.addEventListener('start',()=>{fly=null});
  const go=(b,d)=>{fly={a:cam.position.clone(),b,c:ctl.target.clone(),d,t0:performance.now()};wake()};
  function size(){const w=W=el.clientWidth,h=H=el.clientHeight,[x,y]=api.cover();if(!w||!h)return;busy=api.clear();R.setSize(w,h);cam.aspect=w/h;cam.setViewOffset(w,h,-x/2,y/2,w,h);cam.updateProjectionMatrix();wake()}
  // The pixel look is seen from one corner, like a city-building game: 45 degrees round and 32 degrees up
  const corner=(x,z,d)=>[new T.Vector3(x+d*.6,d*.53,z+d*.6),new T.Vector3(x,0,z)],fitCorner=(x,z)=>{const [cx,cy]=api.cover(),s=(x+z)*.707;return Math.max((s+40)/(.768*(W-cx-20)/H),(s*.53+50)/(.768*(H-cy-60)/H))};
  const home=()=>{if(look==='pixel'){if(C){// open among the main buildings, near enough to read them, rather than on the whole outline
      const at=names.filter(q=>q.big).length>4?names.filter(q=>q.big):names,mid1=k=>at.map(q=>q.c[k]).sort((a,b)=>a-b)[at.length>>1]??mid[k==='x'?0:1];return corner(mid1('x'),mid1('z'),Math.min(W<700?800:950,fitCorner(wide,deep)))}const c=V(609,1000),n=W<700;return corner(c[0]+(n?0:20),c[1]-(n?110:20),n?fitCorner(190,190):fitCorner(300,400))}if(C){const w=el.clientWidth-api.cover()[0],h=el.clientHeight-api.cover()[1],k=Math.max((deep+90)*el.clientHeight/h,(wide+60)*el.clientHeight/Math.max(200,w-130))/.768,c=mid;return look==='map'?[new T.Vector3(c[0],k*.96,c[1]+k*.28),new T.Vector3(c[0],0,c[1])]:[new T.Vector3(c[0]+k*.05,k*.36*(w<600?1.3:1),c[1]+k*.52*(w<600?1.3:1)),new T.Vector3(c[0],0,c[1]+deep*.06)]}
    if(look==='map'){const w=el.clientWidth-api.cover()[0],h=el.clientHeight-api.cover()[1],k=Math.max(850*el.clientHeight/h,620*el.clientHeight/w)/.768,c=V(610,850);return[new T.Vector3(c[0],k*.96,c[1]+k*.28),new T.Vector3(c[0],0,c[1])]}
    const w=el.clientWidth-api.cover()[0],k=Math.max(1,1.25/(w/el.clientHeight));return[new T.Vector3(...[V(660,1840)[0],215*k,V(660,1840)[1]+60*(k-1)]),new T.Vector3(V(566,860)[0],0,V(566,860)[1])]};
  /* route, destination and your position */
  const live=new T.Group();scene.add(live);let me=null,tint=[];
  const flatM=(c,o)=>new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true,opacity:o,side:T.DoubleSide,fog:false});
  function ribbon(P,w,m,y,ro){const q=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const n=Math.ceil(L/6);for(let j=0;j<n;j++){const s=mix(a,b,j/n),e=mix(a,b,(j+1)/n),o=[-(b[1]-a[1])/L*w/2,(b[0]-a[0])/L*w/2],h=height(...s)+y,k=height(...e)+y;q.push(s[0]+o[0],h,s[1]+o[1],e[0]-o[0],k,e[1]-o[1],s[0]-o[0],h,s[1]-o[1],s[0]+o[0],h,s[1]+o[1],e[0]+o[0],k,e[1]+o[1],e[0]-o[0],k,e[1]-o[1])}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q,3));const x=new T.Mesh(g,m);x.renderOrder=ro;live.add(x);for(const c of P){const d=new T.Mesh(new T.CircleGeometry(w/2,14),m);d.rotation.x=-Math.PI/2;d.position.set(c[0],height(...c)+y,c[1]);d.renderOrder=ro;live.add(d)}}
  function pin(x,z,y,c){const g=new T.Group(),m=new T.MeshLambertMaterial({color:c,depthTest:false,transparent:true});const a=new T.Mesh(new T.SphereGeometry(4,24,16),m),b=new T.Mesh(new T.ConeGeometry(3.3,8,24),m);a.position.y=11;b.position.y=5;b.rotation.x=Math.PI;const d=new T.Mesh(new T.SphereGeometry(1.7,16,12),new T.MeshBasicMaterial({color:'#17191c',depthTest:false,transparent:true}));d.position.set(0,11,3.4);d.renderOrder=22;a.renderOrder=b.renderOrder=21;g.add(a,b,d);g.position.set(x,y,z);live.add(g)}
  function refresh(fit){live.clear();me=null;for(const [m,o]of tint)m.material=o;tint=[];const s=api.state(),all=[];
    if(s.to){const t=s.to.base||s.to;for(const m of picks)if(m.userData.place===t.n){tint.push([m,m.material]);const n=m.material.clone();n.emissive=new T.Color('#ffb400');n.emissiveIntensity=s.to.shapes?.length?.15:.42;if(look==='map')n.color=new T.Color('#ffc91f');m.material=n}
      for(const q of s.to.shapes||[]){const nb=t.k==='nab',y=nb?(q.l?-3.6:-7.4):q.l*FL+.3,g=[q.q.map(a=>LL(...a))],o=flatM('#e6a800',.8);const w=new T.Mesh(walls(g,y,3.3),o),r=new T.Mesh(flat(g,y+3.3),flatM(look==='map'?'#ffc91f':'#ffd34d',look==='map'?1:.8));w.renderOrder=15;r.renderOrder=16;live.add(w,r)}}
    if(s.route){const P=s.route.map(a=>LL(...a));ribbon(P,7,flatM('#17191c',1),.5,10);ribbon(P,4,flatM('#ffc91f',1),.55,11);all.push(...P)}
    if(s.from&&!s.from.me){const c=LL(s.from.lat,s.from.lon);pin(c[0],c[1],0,'#ffffff');all.push(c)}
    if(s.to){const c=s.to.at?LL(...s.to.at):LL(s.to.lat,s.to.lon);pin(c[0],c[1],s.to.shapes?.[0]&&s.to.base.k!=='nab'?s.to.shapes[0].l*FL+3:0,'#ffc91f');all.push(c)}
    if(s.fix){const c=LL(...s.fix);const m=new T.Mesh(new T.SphereGeometry(2.6,20,14),new T.MeshBasicMaterial({color:'#1672e8',depthTest:false,transparent:true})),h=new T.Mesh(new T.CircleGeometry(8,32),flatM('#1672e8',.28));h.rotation.x=-Math.PI/2;m.position.set(c[0],height(...c)+2,c[1]);h.position.set(c[0],height(...c)+.7,c[1]);m.renderOrder=24;h.renderOrder=12;live.add(m,h)}
    if(fit&&all.length){const b=new T.Box3().setFromPoints(all.map(c=>new T.Vector3(c[0],0,c[1]))),c=b.getCenter(new T.Vector3()),z=b.getSize(new T.Vector3()),[cx,cy]=api.cover(),w=el.clientWidth-cx-70,h=el.clientHeight-cy,k=Math.max(110,(z.x+50)/Math.min(1,w/h)*1.35*(el.clientHeight/h),(z.z+60)*1.2*(el.clientHeight/h));if(look==='pixel')go(...corner(c.x,c.z,Math.max(190,fitCorner(z.x+30,z.z+30))));else go(look==='map'?new T.Vector3(c.x,k*1.05,c.z+k*.32):new T.Vector3(c.x+k*.1,k*.72,c.z+k*.72),c)}
    wake()}
  /* tap a building to choose it */
  const ray=new T.Raycaster();let d0;R.domElement.addEventListener('pointerdown',e=>d0=[e.clientX,e.clientY]);
  R.domElement.addEventListener('pointerup',e=>{if(!d0||Math.hypot(e.clientX-d0[0],e.clientY-d0[1])>6)return;const r=R.domElement.getBoundingClientRect();if(look==='pixel')ray.setFromCamera(new T.Vector2((e.clientX-r.left)/pix.box.w*2-1,(r.bottom-e.clientY)/pix.box.h*2-1),pix.eye);else ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=ray.intersectObjects(picks,false)[0];if(h)api.pick(h.object.userData.place)});
  R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;
  const [a,b]=home();cam.position.copy(a);ctl.target.copy(b);size();addEventListener('resize',size);
  const zoom=k=>go(ctl.target.clone().add(cam.position.clone().sub(ctl.target).multiplyScalar(k)),ctl.target.clone());
  const spin=a=>{const v=cam.position.clone().sub(ctl.target).applyAxisAngle(new T.Vector3(0,1,0),a);go(ctl.target.clone().add(v),ctl.target.clone())};
  // Keeps your position in view while you walk
  const follow=f=>{const [x,z]=LL(...f);if(look==='pixel')go(...corner(x,z,170));else go(look==='map'?new T.Vector3(x,175,z+52):new T.Vector3(x+12,110,z+110),new T.Vector3(x,0,z))};
  /* The arrival: swing low past the campus in 3D, climb until it is seen from straight above, and let it turn into the flat map */
  const homeOf=l=>{const o=look;look=l;const h=home();look=o;return h},ball=(p,t)=>{const v=p.clone().sub(t),d=v.length();return[d,Math.acos(v.y/d),Math.atan2(v.x,v.z)]};
  function arrive(ms){if(arriving||still)return Promise.resolve();return new Promise(done=>{
    fly=null;clearTimeout(rest);setLook('real');size();const far=ctl.maxDistance,near=(p,t)=>{const d=p.distanceTo(t);return[d>far?p.clone().sub(t).multiplyScalar(far/d).add(t):p,t]},A=near(...homeOf('real')),B=near(...homeOf('map')),b=ball(...A),c=ball(...B);
    // Other campuses open low over the middle of their main buildings, however far the grounds stretch
    const big=names.filter(q=>q.big).length>4?names.filter(q=>q.big):names,mid1=k=>big.map(q=>q.c[k]).sort((x,y)=>x-y)[big.length>>1],S=C&&big.length?new T.Vector3(mid1('x'),0,mid1('z')):A[1],a=[C?Math.min(b[0]*.5,W<700?430:360):b[0]*.62,Math.min(1.34,b[1]+.24),b[2]-1.15],[ox,oy]=api.cover(),fog=[haze.near,haze.far];
    const at=(x,y,z,k)=>(1-k)*(1-k)*x+2*k*(1-k)*y+k*k*z,p=new T.Vector3();let t0=0,over=false,late;
    const end=()=>{if(over)return;over=true;clearTimeout(late);removeEventListener('pointerdown',end,true);
      // Keep the last 3D picture on top and fade it out over the map
      R.render(scene,cam);const old=document.createElement('canvas');old.width=R.domElement.width;old.height=R.domElement.height;old.getContext('2d').drawImage(R.domElement,0,0);old.className='fading';R.domElement.after(old);old.addEventListener('animationend',()=>old.remove());setTimeout(()=>old.remove(),1500);
      [haze.near,haze.far]=fog;arriving=null;setRes(sharp);setLook('map');cam.position.copy(B[0]);ctl.target.copy(B[1]);size();done()};
    const step=t=>{if(over)return;t0||=t;const u=Math.min(1,(t-t0)/ms),k=u*u*u*(u*(u*6-15)+10)*.55+(1-Math.pow(1-u,2))*.45,q=[0,1,2].map(i=>at(a[i],b[i],c[i],k)),w=Math.max(0,(k-.45)/.55),e=w*w*(3-2*w);
      p.set(at(S.x,(S.x+A[1].x)/2,B[1].x,k),0,at(S.z,(S.z+A[1].z)/2,B[1].z,k));cam.position.set(p.x+q[0]*Math.sin(q[1])*Math.sin(q[2]),q[0]*Math.cos(q[1]),p.z+q[0]*Math.sin(q[1])*Math.cos(q[2]));cam.lookAt(p);
      cam.setViewOffset(W,H,-ox*e/2,oy*e/2,W,H);haze.near=Math.max(520,q[0]*1.35);haze.far=Math.max(1900,q[0]*4.5);pace(t);setRes(res);R.render(scene,cam);if(u===1)end();else requestAnimationFrame(step)};
    arriving=end;late=setTimeout(end,ms+4000);addEventListener('pointerdown',end,true);requestAnimationFrame(step)})}
  return{stage:{T,R,solids:[...scene.children].filter(m=>m.isMesh&&!m.isInstancedMesh&&m.renderOrder!==-1&&m.visible&&m.geometry.attributes.position),scene,cam,ctl,LL,height,picks,live,names,pix:()=>pix,draw},close,arrive,skip(){arriving?.()},setSky(e){if(e===eve)return;eve=e;if(look==='pixel'){setLook(look);refresh(false)}},refresh,size,zoom,spin,follow,setLook(l){if(l===look)return;setLook(l);const [a,b]=home();fly=null;cam.position.copy(a);ctl.target.copy(b);wake()},home:()=>go(...home()),quality:()=>[res,sharp,R.info.render.calls,R.info.render.triangles],show(v){on=v;if(v){size();wake()}},shot:(p,t)=>{fly=null;cam.position.set(...p);ctl.target.set(...t);wake()},V}
}
