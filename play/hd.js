/* HD look. One pipeline draws: an HDR sky, a mirror picture for puddles, the campus with displacement, roughness and
   clearcoat materials, then ambient occlusion, volumetric fog, motion blur and colour grading. */
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export async function openHD({T,R,scene},G){
  const load=f=>new Promise((ok,no)=>new RGBELoader().load(f,t=>{t.mapping=T.EquirectangularReflectionMapping;ok(t)},undefined,no));
  const sunny=await load('sky/day.hdr');let dusk=null;const pm=new T.PMREMGenerator(R),env={day:pm.fromEquirectangular(sunny).texture};
  const sun=scene.children.find(o=>o.isDirectionalLight),hemi=scene.children.find(o=>o.isHemisphereLight),dome=scene.children.find(o=>o.geometry?.type==='SphereGeometry'&&o.geometry.parameters.radius>2000);
  const LD=sun.position.clone().sub(sun.target.position).normalize(),was={sun:[sun.color.clone(),sun.intensity],hemi:[hemi.color.clone(),hemi.groundColor.clone(),hemi.intensity]};
  // head lamp of your own kart, for the evening
  const lamp=new T.SpotLight('#ffe3b0',0,70,.5,.6,1.1);scene.add(lamp,lamp.target);

  /* ---------- textures made here ---------- */
  const rnd=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,2147483647);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967295},sm=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
  const noise=(u,v,f,s)=>{const x=u*f,y=v*f,i=Math.floor(x),j=Math.floor(y),a=sm(0,1,x-i),b=sm(0,1,y-j),q=(p,r)=>rnd((p%f+f)%f,(r%f+f)%f,s);return(q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b},fbm=(u,v,f,o,s)=>{let r=0,a=.5;for(let i=0;i<o;i++,f*=2,a/=2)r+=a*noise(u,v,f,s+i);return r/(1-Math.pow(.5,o))};
  const tile=(n,f,srgb)=>{const a=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const c=f(x/n,y/n);for(let k=0;k<3;k++)a[(y*n+x)*4+k]=Math.max(0,Math.min(255,c[k]*255));a[(y*n+x)*4+3]=255}const t=new T.DataTexture(a,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
  // Asphalt: colour, and a roughness map whose smooth parts are the puddles
  const asphalt=tile(512,(u,v)=>{const g=.42+.16*fbm(u,v,128,2,3)+.14*(fbm(u,v,5,4,9)-.5),s=rnd(Math.floor(u*512),Math.floor(v*512),4)>.965?.14:0;return[g+s,g+s,g*1.02+s]},true);
  const wet=tile(512,(u,v)=>{const p=sm(.56,.64,fbm(u,v,5,4,21)),d=.78+.2*fbm(u,v,64,2,5);return[1-p,d*(1-p)+.03*p,0]});
  const blades=tile(512,(u,v)=>{const g=.66+.75*(fbm(u,v,40,4,31)-.5)+.6*(noise(u,v*.3,128,8)-.5);return[g*1.02,g,g*.84]},true);

  /* ---------- displaced grass that follows the camera ---------- */
  const{GW,GH,X0,Z0,grass,low}=G,hm=new Uint8Array(GW*GH*4),SZ=150,SEG=188;
  const bumps=new T.DataTexture(hm,GW,GH);bumps.magFilter=bumps.minFilter=T.LinearFilter;
  function mow(track){for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const k=j*GW+i,g=grass[k];let on=g>0;if(on)for(const d of[1,-1,GW,-GW,GW+1,GW-1,-GW+1,-GW-1])if(!grass[k+d]){on=false;break}const b=on?fbm(i/GW,j/GH,300,3,2):0;hm[k*4]=on?Math.min(255,(Math.max(0,low[k])+.1+.24*b+.16)/2.06*255):0;hm[k*4+2]=b*255;hm[k*4+1]=g===2?255:0;hm[k*4+3]=255}
    if(track)for(const[x,z]of track)for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++)if(i*i+j*j<72){const a=Math.floor(x-X0)+i,b=Math.floor(z-Z0)+j;if(a>=0&&b>=0&&a<GW&&b<GH)hm[(b*GW+a)*4]=0}bumps.needsUpdate=true}
  mow();
  const pg=new T.PlaneGeometry(SZ,SZ,SEG,SEG).rotateX(-Math.PI/2);{const p=pg.attributes.position,u=pg.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/SZ+.5,p.getZ(i)/SZ+.5)}
  const gm=new T.MeshStandardMaterial({map:blades,roughness:.95,displacementMap:bumps,displacementScale:2.06,displacementBias:-.16,bumpMap:bumps,bumpScale:18,envMapIntensity:.7});
  bumps.repeat.set(SZ/GW,SZ/GH);blades.repeat.set(SZ/4,SZ/4);
  gm.onBeforeCompile=s=>{s.uniforms.hm={value:bumps};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vH;').replace('#include <uv_vertex>','#include <uv_vertex>\nvH=vDisplaceUv;').replace('vDisplaceUv','(displacementMapTransform*vec3(uv,1.)).xy');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vH;uniform sampler2D hm;').replace('#include <map_fragment>','#include <map_fragment>\nvec4 hq=texture2D(hm,vH);diffuseColor.rgb*=mix(vec3(.56,.52,.26),vec3(.30,.52,.15),hq.g)*(.55+hq.b*.9);')};
  const lawn=new T.Mesh(pg,gm);lawn.receiveShadow=true;lawn.frustumCulled=false;lawn.visible=false;scene.add(lawn);

  /* ---------- mirror for puddles and water ---------- */
  const mirror=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}),mu={mi:{value:mirror.texture},mv:{value:new T.Matrix4()},on:{value:1}},LEVEL=.3;
  const glassy=(m,ripple)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,mu);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>','#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wP;uniform sampler2D mi;uniform mat4 mv;uniform float on;').replace('#include <opaque_fragment>',`{float wet=smoothstep(.42,.08,roughnessFactor)*on;if(wet>.01){vec4 q=mv*vec4(wP.x,${LEVEL.toFixed(2)},wP.z,1.);vec2 u=q.xy/q.w*.5+.5;u+=(vec2(sin(wP.x*3.1+wP.z*1.7),sin(wP.z*2.9-wP.x*1.3)))*${ripple};float f=.10+.90*pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.2);outgoingLight=mix(outgoingLight,outgoingLight*.35+texture2D(mi,clamp(u,.002,.998)).rgb*f,wet);}}\n#include <opaque_fragment>`)};return m};
  const road=glassy(new T.MeshStandardMaterial({map:asphalt,roughnessMap:wet,roughness:1,side:T.DoubleSide,bumpMap:asphalt,bumpScale:.6}),'.002'),water=glassy(new T.MeshStandardMaterial({color:'#24505a',roughness:.05,side:T.DoubleSide}),'.008');
  const flatUV=g=>{if(g.attributes.uv)return;const p=g.attributes.position,a=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){a[i*2]=p.getX(i)/34;a[i*2+1]=p.getZ(i)/34}g.setAttribute('uv',new T.BufferAttribute(a,2))};
  const mir=new T.PerspectiveCamera(),pl=new T.Plane(),pv=new T.Vector4(),qv=new T.Vector4(),nv=new T.Vector3(),tv=new T.Vector3();
  function reflect(cam){mir.fov=cam.fov;mir.near=cam.near;mir.far=cam.far;mir.aspect=cam.aspect;cam.getWorldDirection(tv).add(cam.position);mir.position.copy(cam.position);mir.position.y=2*LEVEL-mir.position.y;tv.y=2*LEVEL-tv.y;mir.up.set(0,-1,0).applyQuaternion(cam.quaternion);mir.up.set(0,1,0).applyQuaternion(cam.quaternion);mir.up.y*=-1;mir.lookAt(tv);mir.updateMatrixWorld();mir.projectionMatrix.copy(cam.projectionMatrix);mir.matrixWorldInverse.copy(mir.matrixWorld).invert();
    // a mirror picture is flipped left to right, so undo the panel offset the other way round
    if(cam.view?.enabled)mir.projectionMatrix.elements[8]*=-1;mu.mv.value.multiplyMatrices(mir.projectionMatrix,mir.matrixWorldInverse);
    // cut off everything below the water line
    pl.setFromNormalAndCoplanarPoint(nv.set(0,1,0),tv.set(0,LEVEL+.04,0)).applyMatrix4(mir.matrixWorldInverse);pv.set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);const e=mir.projectionMatrix.elements;qv.set((Math.sign(pv.x)+e[8])/e[0],(Math.sign(pv.y)+e[9])/e[5],-1,(1+e[10])/e[14]);pv.multiplyScalar(2/pv.dot(qv));e[2]=pv.x;e[6]=pv.y;e[10]=pv.z+1;e[14]=pv.w;mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert();
    lawn.visible=false;mu.on.value=0;mu.mi.value=blades;R.setRenderTarget(mirror);R.clear();R.render(scene,mir);lawn.visible=true;mu.on.value=1;mu.mi.value=mirror.texture}

  /* ---------- the campus in better materials ---------- */
  const made=new Map(),speck=m=>{m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nwP=(modelMatrix*wq).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wP;float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <color_fragment>','#include <color_fragment>\nif(distance(cameraPosition,wP)<9.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(4.,9.,distance(cameraPosition,wP)))discard;float lf=n3(wP*3.1)*.55+n3(wP*7.3)*.45;diffuseColor.rgb*=vec3(.95,1.15,.7)*(.35+lf*1.5);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(vec3(n3(wP*5.),n3(wP*5.+9.),n3(wP*5.+19.))-.5)*1.1);')};return m};
  function better(o){let m=made.get(o);if(m)return m;const col=o.color?.getHexString(),leafy=o.flatShading&&col==='ffffff'&&!o.map;
    if(col==='80827f'||col==='8d8e88'||col==='8a8f97')m=road;else if(o.isMeshPhongMaterial)m=water;
    else{m=new T.MeshStandardMaterial({color:o.color,map:o.map,side:o.side,flatShading:!!o.flatShading&&!leafy,vertexColors:!!o.vertexColors,roughness:.88,envMapIntensity:leafy?.6:.9});if(leafy)speck(m);
      // Window panes in the wall pictures become smooth glass, and some are lit in the evening
      const im=o.map?.image;if(im?.getContext&&im.width===128&&im.height%90===0){const a=im.getContext('2d').getImageData(0,0,im.width,im.height).data,r=document.createElement('canvas'),l=document.createElement('canvas');for(const c of[r,l]){c.width=im.width;c.height=im.height}const rg=r.getContext('2d'),lg=l.getContext('2d'),rd=rg.createImageData(im.width,im.height),ld=lg.createImageData(im.width,im.height);
        for(let i=0;i<a.length;i+=4){const y=.3*a[i]+.59*a[i+1]+.11*a[i+2],g=y<118&&a[i+2]>=a[i]-4,x=i/4%im.width,f=Math.floor(i/4/im.width/90),lit=g&&rnd(Math.floor(x/43),f,im.height)>.35;rd.data[i]=rd.data[i+2]=0;rd.data[i+1]=g?30:225;ld.data[i]=lit?255:0;ld.data[i+1]=lit?176:0;ld.data[i+2]=lit?84:0;rd.data[i+3]=ld.data[i+3]=255}
        rg.putImageData(rd,0,0);lg.putImageData(ld,0,0);const tx=(c,s)=>{const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.copy(o.map.repeat);t.anisotropy=4;if(s)t.colorSpace=T.SRGBColorSpace;return t};m.roughnessMap=tx(r);m.roughness=1;m.emissiveMap=tx(l,true);m.emissive.set('#ffffff');m.emissiveIntensity=0;m.userData.win=true}}
    made.set(o,m);return m}
  let swapped=[];
  const dress=root=>root.traverse(o=>{if(!o.isMesh||o===lawn||o.userData.own||!(o.material.isMeshLambertMaterial||o.material.isMeshPhongMaterial||o.userData.kerb))return;swapped.push([o,o.material]);o.material=better(o.material);if(o.material===road||o.material===water)flatUV(o.geometry)});

  /* ---------- characters and karts ---------- */
  const skin=o=>new T.MeshStandardMaterial({vertexColors:true,roughness:.72,transparent:true,opacity:.5,blending:T.NoBlending,...o}),paint=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.42,metalness:.25,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.25,transparent:true,opacity:.5,blending:T.NoBlending});
  const blob=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,4,32,32,32);q.addColorStop(0,'rgba(0,0,0,.62)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false})})();
  const style={Box:(w,h,d)=>new RoundedBoxGeometry(w,h,d,2,Math.min(.16,Math.min(w,h,d)*.32)),cloth:skin(),paint,rubber:skin({roughness:.9}),blob};

  /* ---------- picture passes ---------- */
  const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',quad=new T.Mesh(new T.PlaneGeometry(2,2)),qs=new T.Scene(),qc=new T.Camera();quad.frustumCulled=false;qs.add(quad);const run=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(qs,qc)};
  let main=null;const half=()=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false}),aoT=half(),fogT=half(),U={d:{value:null},ip:{value:new T.Matrix4()},iv:{value:new T.Matrix4()},near:{value:.4},far:{value:3200},t:{value:0}};
  const COMMON='precision highp float;varying vec2 v;uniform sampler2D d;uniform mat4 ip,iv;uniform float near,far,t;float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}vec3 eyeAt(vec2 u,float z){vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}';
  const ao=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...U,s:{value:new T.Vector2()}},vertexShader:vs,fragmentShader:COMMON+`uniform vec2 s;void main(){float z=texture2D(d,v).r;vec3 p=eyeAt(v,z);gl_FragColor=vec4(1.,-p.z,0.,1.);if(z>=.9999||-p.z>220.)return;
    vec2 e=1./s;vec3 a=eyeAt(v+vec2(e.x,0),texture2D(d,v+vec2(e.x,0)).r)-p,b=p-eyeAt(v-vec2(e.x,0),texture2D(d,v-vec2(e.x,0)).r),c=eyeAt(v+vec2(0,e.y),texture2D(d,v+vec2(0,e.y)).r)-p,f=p-eyeAt(v-vec2(0,e.y),texture2D(d,v-vec2(0,e.y)).r);vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));
    float R=1.3-p.z*.012,sz=clamp(R*s.y*.8/-p.z,3.,s.y*.12),o=0.,r=ign(gl_FragCoord.xy)*6.283;for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,g=r+float(i)*2.4;vec2 u=v+vec2(cos(g),sin(g))*sqrt(k)*sz*e;vec3 q=eyeAt(u,texture2D(d,u).r)-p;float l=length(q);o+=max(0.,dot(q,n)/max(l,.001)-.12)*smoothstep(R*1.6,R*.3,l);}
    gl_FragColor.r=clamp(1.-o/12.*2.3,0.,1.);}`});
  const fog=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...U,sh:{value:null},sm:{value:new T.Matrix4()},cp:{value:new T.Vector3()},ld:{value:LD},lc:{value:new T.Color()},ac:{value:new T.Color()},den:{value:.004},kp:{value:new T.Vector3()},kd:{value:new T.Vector3(0,0,1)},kl:{value:0}},vertexShader:vs,fragmentShader:'#include <packing>\n'+COMMON+`uniform sampler2D sh;uniform mat4 sm;uniform vec3 cp,ld,lc,ac,kp,kd;uniform float den,kl;
    void main(){float z=texture2D(d,v).r;vec3 q=(iv*vec4(eyeAt(v,z),1.)).xyz-cp;float L=length(q);q/=L;L=min(L,190.);float j=ign(gl_FragCoord.xy+t),T=1.,mu=dot(q,ld),ph=.28+1.5*pow(max(mu,0.),6.);vec3 C=vec3(0);const int N=18;float pr=0.;
    for(int i=0;i<N;i++){float a=(float(i)+1.)/float(N);a=L*a*a;float st=a-pr,m=pr+st*j;pr=a;vec3 p=cp+q*m;float D=den*exp(-max(p.y,0.)/13.)*(.75+.5*sin(p.x*.05+t*.01)*sin(p.z*.043));vec4 s=sm*vec4(p,1.);s.xyz/=s.w;float lit=1.;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.)lit=step(s.z-.0012,unpackRGBAToDepth(texture2D(sh,s.xy)));
      vec3 w=p-kp;float wl=length(w),cone=smoothstep(.86,.97,dot(w/wl,kd))*kl/(1.+wl*wl*.02);vec3 I=lc*lit*ph+ac+vec3(1.,.78,.5)*cone;float k=exp(-D*st);C+=T*(1.-k)*I;T*=k;}gl_FragColor=vec4(C,T);}`});
  const last=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...U,c:{value:null},a:{value:aoT.texture},f:{value:fogT.texture},hs:{value:new T.Vector2()},pvp:{value:new T.Matrix4()},amt:{value:1},exp:{value:1},hz:{value:new T.Color()},lift:{value:new T.Vector3()},gam:{value:new T.Vector3(1,1,1)},gain:{value:new T.Vector3(1,1,1)},sat:{value:1},shd:{value:new T.Vector3()},hi:{value:new T.Vector3()},show:{value:0}},vertexShader:vs,fragmentShader:COMMON+`uniform sampler2D c,a,f;uniform vec2 hs;uniform mat4 pvp;uniform float amt,exp,sat,show;uniform vec3 hz,lift,gam,gain,shd,hi;
    vec3 aces(vec3 x){x*=.62;return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){float z=texture2D(d,v).r;vec3 e=eyeAt(v,z);vec4 m=texture2D(c,v);vec3 o=m.rgb;
      // motion blur: where was this spot on the last picture? You and the other karts stay sharp
      float own=step(abs(m.a-.5),.08);if(amt>0.&&own<.5){vec4 q=pvp*iv*vec4(e,1.);vec2 w=(v-(q.xy/q.w*.5+.5))*amt;float l=length(w);w*=min(1.,.045/max(l,1e-5));if(l>.0008){float s=1.,j=ign(gl_FragCoord.xy)-.5;for(int i=0;i<10;i++){vec2 u=v+w*((float(i)+.5+j)/10.-.5);vec4 k=texture2D(c,u);float g=1.-step(abs(k.a-.5),.08);o+=k.rgb*g;s+=g;}o/=s;}}
      // smooth the half-size shading without bleeding over edges
      float A=0.,W=0.;vec4 F=vec4(0);vec2 h=1./hs;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 u=v+(vec2(i,j)-.5)*h;vec2 k=texture2D(a,u).rg;float g=1./(.02+abs(k.g+e.z)/(1.-e.z*.06));A+=k.r*g;F+=texture2D(f,u)*g;W+=g;}A/=W;F/=W;
      if(z<.9999){o*=mix(vec3(1.),vec3(A)*vec3(.98,1.,1.04)+(1.-A)*.06,.9);o=mix(hz,o,.05+.95*pow(2.718,e.z*.0011));}o=o*F.a+F.rgb;
      // colour grading: exposure, film curve, then lift, gamma, gain, split tones, saturation and a soft vignette
      vec2 q=v-.5;o*=exp*(1.-dot(q,q)*.55);o=aces(o);o=pow(max(o*gain+lift*(1.-o),0.),1./gam);float l=dot(o,vec3(.2126,.7152,.0722));o=mix(vec3(l),o,sat);o+=shd*pow(1.-l,3.)+hi*l*l;o=mix(o*12.92,1.055*pow(max(o,.0031),vec3(.41667))-.055,step(.0031,o));
      if(show>.5)o=show<1.5?vec3(A):show<2.5?F.rgb*3.:vec3(own);gl_FragColor=vec4(o+(ign(gl_FragCoord.xy)-.5)/255.,1.);}`});

  /* ---------- day and evening ---------- */
  let on=false,evening=false;async function mood(e){evening=e;if(e&&!env.eve){dusk=await load('sky/evening.hdr');env.eve=pm.fromEquirectangular(dusk).texture}if(!on||evening!==e)return;const S=(u,a)=>u.value.set(...a),L=last.uniforms,F=fog.uniforms;
    scene.background=e?dusk:sunny;scene.environment=e?env.eve:env.day;hemi.intensity=e?.25:.35;if(e){hemi.color.set('#8796b8');hemi.groundColor.set('#4a4236');sun.color.set('#b9c8ff');sun.intensity=.95}else{hemi.color.set('#cfe2ff');hemi.groundColor.set('#8b8560');sun.color.set('#ffe9c6');sun.intensity=3.4}
    lamp.intensity=0;for(const m of made.values())if(m.userData.win)m.emissiveIntensity=e?1.5:0;
    F.lc.value.set(e?'#7f8cff':'#ffe2b0').multiplyScalar(e?.16:1.15);F.ac.value.set(e?'#6d5f86':'#b9cfe6').multiplyScalar(e?.12:.5);F.den.value=e?.0075:.0042;L.hz.value.set(e?'#8b5a78':'#c4d6e6').multiplyScalar(e?.5:.95);L.exp.value=e?1.75:1.02;
    if(e){S(L.lift,[.0,.002,.008]);S(L.gam,[1.06,1.07,1.04]);S(L.gain,[1.08,1.02,.9]);L.sat.value=.98;S(L.shd,[-.006,.002,.01]);S(L.hi,[.04,.015,-.03])}else{S(L.lift,[0,.002,.006]);S(L.gam,[1.02,1.0,.98]);S(L.gain,[1.04,1.0,.96]);L.sat.value=1.14;S(L.shd,[-.006,.002,.012]);S(L.hi,[.02,.01,-.015])}}

  /* ---------- size and speed ---------- */
  const phone=matchMedia('(pointer:coarse)').matches,STEPS=[1,.8,.64,.5];let step=phone?2:1,slow=0,good=0,ms=16,frame=0,warned=false;const prev=new T.Matrix4(),vp=new T.Matrix4();
  function size(){const k=STEPS[step]*Math.min(1,1.5/R.getPixelRatio()),w=Math.max(2,Math.round(R.domElement.width*k)),h=Math.max(2,Math.round(R.domElement.height*k));const smp=step<2?4:0;if(main&&main.width===w&&main.height===h&&main.samples===smp)return;if(!main||main.samples!==smp){main?.depthTexture.dispose();main?.dispose();main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:smp,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})}else main.setSize(w,h);
    U.d.value=main.depthTexture;last.uniforms.c.value=main.texture;const a=Math.ceil(w/2),b=Math.ceil(h/2);aoT.setSize(a,b);fogT.setSize(a,b);ao.uniforms.s.value.set(a,b);last.uniforms.hs.value.set(a,b);mirror.setSize(Math.ceil(w*(step<2?.5:.35)),Math.ceil(h*(step<2?.5:.35)))}
  // Lowers the detail when pictures take too long, and raises it again when there is time to spare
  function pace(dt){ms+=(dt*1000-ms)*.05;if(ms>30){good=0;if(++slow>50){slow=0;ms=22;if(step<3)step++;else if(!warned){warned=true;return true}}}else{slow=0;if(ms<17.5&&++good>420&&step>(phone?1:0)){good=0;step--}}}
  const at=new T.Vector3(),kd=new T.Vector3();
  return{style,mow,pace,lawn,paint,road,gm,passes:{last,fog,ao,mirror},get step(){return step},set step(v){step=v},level:()=>[STEPS[step],main?.width,main?.height,Math.round(ms)],
    async open(e){on=true;swapped=[];dress(scene);if(dome)dome.visible=false;scene.fog=null;lawn.visible=true;prev.identity();frame=0;await mood(e)},
    close(){on=false;for(const[o,m]of swapped)o.material=m;swapped=[];lawn.visible=false;lamp.intensity=0;scene.environment=null;sun.color.copy(was.sun[0]);sun.intensity=was.sun[1];hemi.color.copy(was.hemi[0]);hemi.groundColor.copy(was.hemi[1]);hemi.intensity=was.hemi[2];R.setRenderTarget(null)},
    mood,track(g,pts){dress(g);mow(pts)},untrack(g){const s=new Set();g.traverse(o=>s.add(o));swapped=swapped.filter(x=>!s.has(x[0]));mow()},
    draw(cam,dt,kart,calm){size();
      const cs=SZ/SEG,cx=Math.round(cam.userData.fx/cs)*cs,cz=Math.round(cam.userData.fz/cs)*cs;lawn.position.set(cx,0,cz);bumps.offset.set((cx-SZ/2-X0)/GW,(cz-SZ/2-Z0)/GH);blades.offset.set(((cx-SZ/2)/4)%1,((cz-SZ/2)/4)%1);
      const lit=evening&&kart;lamp.intensity=lit?160:0;if(lit){kd.set(Math.sin(kart.h),-.06,Math.cos(kart.h));lamp.position.set(kart.x+kd.x*2.2,1.3,kart.z+kd.z*2.2);lamp.target.position.copy(lamp.position).addScaledVector(kd,20);fog.uniforms.kp.value.copy(lamp.position).addScaledVector(kd,-.5);fog.uniforms.kd.value.copy(kd).normalize()}fog.uniforms.kl.value=lit?2.4:0;
      cam.updateMatrixWorld();if(step<2||frame%2===0)reflect(cam);R.setRenderTarget(main);R.render(scene,cam);
      U.ip.value.copy(cam.projectionMatrixInverse);U.iv.value.copy(cam.matrixWorld);U.near.value=cam.near;U.far.value=cam.far;U.t.value=calm?0:frame%64;
      run(ao,aoT);fog.uniforms.sh.value=sun.shadow.map?.texture;fog.uniforms.sm.value.copy(sun.shadow.matrix);fog.uniforms.cp.value.copy(cam.position);run(fog,fogT);
      vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);last.uniforms.pvp.value.copy(frame?prev:vp);last.uniforms.amt.value=calm?0:Math.min(1.6,.0125/Math.max(.004,dt))*1.25;run(last,null);prev.copy(vp);frame++}}}
