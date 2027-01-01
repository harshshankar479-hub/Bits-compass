// Particles for both looks: dust, tyre smoke, sparks, confetti and drifting motes, all in one draw call
export function particles(T,scene,N=700){
  const pos=new Float32Array(N*3),col=new Float32Array(N*4),size=new Float32Array(N),vel=new Float32Array(N*3),life=new Float32Array(N),full=new Float32Array(N).fill(1),grow=new Float32Array(N),fall=new Float32Array(N),top=new Float32Array(N),c=new T.Color();let at=0,alive=0;
  const g=new T.BufferGeometry();for(const[k,a,n]of[['position',pos,3],['tint',col,4],['size',size,1]])g.setAttribute(k,new T.BufferAttribute(a,n).setUsage(T.DynamicDrawUsage));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:1},px:{value:1}},vertexShader:'attribute vec4 tint;attribute float size;varying vec4 v;uniform float k,px;void main(){v=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=tint.a<=0.?0.:max(1.,size*k/(px>.5?1.:-p.z));}',
    fragmentShader:'varying vec4 v;uniform float px;void main(){if(v.a<=0.)discard;float a=v.a;if(px>.5){if(a<.12)discard;a=1.;}else{float d=length(gl_PointCoord-.5)*2.;a*=smoothstep(1.,.25,d);}gl_FragColor=vec4(v.rgb,a);}'});
  const p=new T.Points(g,m);p.frustumCulled=false;p.renderOrder=5;scene.add(p);
  return{points:p,
    add(x,y,z,o={}){const i=at;at=(at+1)%N;c.set(o.c||'#cbb994');pos.set([x,y,z],i*3);const s=o.spread??1;vel.set([(o.vx||0)+(Math.random()-.5)*s,(o.vy??1)+Math.random()*s*.5,(o.vz||0)+(Math.random()-.5)*s],i*3);life[i]=full[i]=(o.life||.8)*(.7+Math.random()*.6);size[i]=o.size||.5;grow[i]=o.grow||0;fall[i]=o.fall||0;top[i]=o.a??.6;col.set([c.r,c.g,c.b,top[i]],i*4)},
    // "scale" is how many dots on the screen one metre covers, at one metre away in HD
    step(dt,scale,isPixel){m.uniforms.k.value=scale;m.uniforms.px.value=isPixel?1:0;alive=0;for(let i=0;i<N;i++){if(life[i]<=0){col[i*4+3]=0;continue}alive++;life[i]-=dt;vel[i*3+1]-=fall[i]*dt;for(let j=0;j<3;j++)pos[i*3+j]+=vel[i*3+j]*dt;if(pos[i*3+1]<.1&&fall[i]){pos[i*3+1]=.1;vel[i*3]*=.9;vel[i*3+2]*=.9}size[i]+=grow[i]*dt;const u=Math.max(0,life[i]/full[i]);col[i*4+3]=top[i]*Math.min(1,u*2.2)*Math.min(1,(1-u)*9+.15)}
      p.visible=alive>0;if(alive)for(const k of['position','tint','size'])g.attributes[k].needsUpdate=true},get alive(){return alive}}}
