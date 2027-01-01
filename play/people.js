// Avatars and karts, built from coloured blocks. Every colour is one the pixel picture can show.
export const LOOKS={
  skin:{label:'Skin',c:['#ffe9bd','#f5d08f','#e5ae6c','#c98553','#a2613f','#74422f','#4a2c2a']},
  hair:{label:'Hair',o:['Short','Long','Bun','Curly','Spiky','None']},
  hairc:{label:'Hair colour',c:['#17191c','#4a2c2a','#74422f','#c98553','#ffc91f','#d95f4a','#3f8fc4','#e8eee6']},
  top:{label:'Top',o:['T-shirt','Hoodie','Kurta','Dress']},
  topc:{label:'Top colour',c:['#d95f4a','#ffc91f','#66a052','#3f8fc4','#74bfdc','#f0917a','#e8eee6','#34405c','#17191c']},
  leg:{label:'Bottom colour',c:['#34405c','#4f5f7d','#17191c','#7c6d53','#c9b98a','#74422f','#e8eee6']},
  head:{label:'Headwear',o:['None','Cap','Turban','Headscarf','Headphones','Crown']},
  headc:{label:'Headwear colour',c:['#ffc91f','#d95f4a','#3f8fc4','#66a052','#e8eee6','#34405c','#f0917a']},
  extra:{label:'Extras',o:['None','Glasses','Backpack','Both']},
  kart:{label:'Kart',c:['#d95f4a','#ffc91f','#3f8fc4','#66a052','#e8eee6','#34405c','#f2a51c']}};
export const KEYS=Object.keys(LOOKS);
const n=k=>(LOOKS[k].c||LOOKS[k].o).length;
export const random=()=>KEYS.map(k=>Math.floor(Math.random()*n(k)));
// Anything that arrives from elsewhere is reduced to valid choices
export const clean=a=>KEYS.map((k,i)=>{const v=Math.floor(Number(a?.[i]));return v>=0&&v<n(k)?v:0});
export function maker(T){let hd=null;
  const flat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.5,blending:T.NoBlending}),ink=new T.MeshBasicMaterial({color:'#17191c',side:T.BackSide}),soft=new T.MeshBasicMaterial({color:'#234434'}),ring=new T.MeshBasicMaterial({color:'#1672e8',side:T.DoubleSide});
  const disc=new T.CircleGeometry(1,16).rotateX(-Math.PI/2),hoop=new T.RingGeometry(1.7,2.3,28).rotateX(-Math.PI/2);
  // blocks: [width, height, depth, x, y, z, colour], y is the middle
  function solid(blocks,kind){const line=.09;if(hd)return smooth(blocks,kind);const join=grow=>{const p=[],q=[],c=[],k=new T.Color();for(const b of blocks){const g=new T.BoxGeometry(b[0]+grow*2,b[1]+grow*2,b[2]+grow*2).toNonIndexed(),a=g.attributes.position.array;const nn=g.attributes.normal.array;k.set(b[6]);/* the picture strengthens colours by 1.35, so soften them first and they come out as chosen */const l=k.r*.3+k.g*.59+k.b*.11;for(const q of['r','g','b'])k[q]=l+(k[q]-l)/1.35;for(let i=0;i<a.length;i+=3){p.push(a[i]+b[3],a[i+1]+b[4],a[i+2]+b[5]);const f=nn[i+1]>.5?1.12:nn[i+1]<-.5?.5:nn[i+2]>.5?1:nn[i+2]<-.5?.72:.82;c.push(k.r*f,k.g*f,k.b*f)}q.push(...g.attributes.normal.array);g.dispose()}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q,3));if(!grow)g.setAttribute('color',new T.Float32BufferAttribute(c,3));return g};
    const g=new T.Group();g.add(new T.Mesh(join(0),flat),new T.Mesh(join(line),ink));return g}
  // HD look: the same blocks with rounded edges, no ink lines, and round wheels
  function smooth(blocks,kind){const p=[],q=[],c=[],k=new T.Color();for(const b of blocks){const g=kind==='rubber'?new T.CylinderGeometry(b[1]/2,b[1]/2,b[0],18).rotateZ(Math.PI/2).toNonIndexed():hd.Box(b[0],b[1],b[2]),a=g.attributes.position.array;k.set(b[6]);for(let i=0;i<a.length;i+=3){p.push(a[i]+b[3],a[i+1]+b[4],a[i+2]+b[5]);c.push(k.r,k.g,k.b)}for(const v of g.attributes.normal.array)q.push(v);g.dispose()}
    const g=new T.BufferGeometry();for(const[n,a]of[['position',p],['normal',q],['color',c]])g.setAttribute(n,new T.Float32BufferAttribute(a,3));const o=new T.Group(),m=new T.Mesh(g,hd[kind]||hd.cloth);m.userData.own=true;o.add(m);return o}
  const flatDisc=new T.PlaneGeometry(2.5,2.5).rotateX(-Math.PI/2),shadow=()=>new T.Mesh(hd?flatDisc:disc,hd?hd.blob:soft);
  const pivot=(blocks,x,y,z=0,kind)=>{const g=solid(blocks,kind);g.position.set(x,y,z);return g};
  const free=o=>o.traverse(m=>{if(m.geometry&&m.geometry!==disc&&m.geometry!==hoop&&m.geometry!==flatDisc)m.geometry.dispose()});
  function headBlocks(v,y){const {skin,hair,hairc,head,headc,extra}=v,b=[[1.3,1.15,1.15,0,y,0,skin],[.16,.3,.06,-.3,y-.02,.6,'#17191c'],[.16,.3,.06,.3,y-.02,.6,'#17191c']],t=y+.6;
    if(head!=='Headscarf'&&head!=='Turban'){
      if(hair!=='None')b.push([1.42,.34,1.3,0,t,-.04,hairc],[1.42,.75,.3,0,y+.2,-.55,hairc]);
      if(hair==='Short')b.push([.2,.45,.8,-.68,y+.32,-.2,hairc],[.2,.45,.8,.68,y+.32,-.2,hairc]);
      if(hair==='Long')b.push([1.5,1.5,.34,0,y-.25,-.6,hairc],[.24,1.2,.7,-.72,y-.1,-.22,hairc],[.24,1.2,.7,.72,y-.1,-.22,hairc]);
      if(hair==='Bun')b.push([.7,.6,.7,0,t+.4,-.25,hairc]);
      if(hair==='Curly')for(const[a,c]of[[-.5,.35],[.5,.35],[0,.1],[-.5,-.4],[.5,-.4]])b.push([.72,.6,.72,a,t+.12,c-.05,hairc]);
      if(hair==='Spiky')for(const[a,c]of[[-.45,.3],[0,.15],[.45,.3],[-.25,-.35],[.25,-.35]])b.push([.3,.75,.3,a,t+.3,c,hairc])}
    if(head==='Cap')b.push([1.46,.42,1.34,0,t+.12,0,headc],[1.2,.14,.6,0,t-.02,.85,headc]);
    if(head==='Turban')b.push([1.6,.5,1.45,0,t,0,headc],[1.35,.4,1.2,0,t+.4,-.05,headc],[.4,.3,.12,0,t+.02,.76,'#ffe9bd']);
    if(head==='Headscarf')b.push([1.52,.36,1.36,0,t+.02,-.02,headc],[1.52,1.45,.34,0,y-.1,-.55,headc],[.26,1.3,1.1,-.72,y-.05,-.05,headc],[.26,1.3,1.1,.72,y-.05,-.05,headc],[1.4,.4,1.25,0,y-.72,0,headc]);
    if(head==='Headphones')b.push([1.62,.2,.3,0,t+.28,0,headc],[.26,.6,.55,-.8,y,0,headc],[.26,.6,.55,.8,y,0,headc]);
    if(head==='Crown')b.push([1.3,.3,1.2,0,t+.22,0,'#ffc91f'],[.26,.35,.26,-.5,t+.5,.45,'#ffc91f'],[.26,.45,.26,0,t+.55,.45,'#ffc91f'],[.26,.35,.26,.5,t+.5,.45,'#ffc91f']);
    if(extra==='Glasses'||extra==='Both')b.push([.48,.42,.08,-.32,y,.64,'#17191c'],[.48,.42,.08,.32,y,.64,'#17191c'],[.26,.2,.1,-.32,y+.02,.67,'#b4e2ea'],[.26,.2,.1,.32,y+.02,.67,'#b4e2ea']);
    return b}
  const read=a=>Object.fromEntries(KEYS.map((k,i)=>[k,(LOOKS[k].c||LOOKS[k].o)[a[i]]]));
  function person(look){const v=read(clean(look)),g=new T.Group(),long=v.top==='Kurta'||v.top==='Dress',bag=v.extra==='Backpack'||v.extra==='Both';
    const body=[[1.15,1.15,.75,0,1.55,0,v.topc],...headBlocks(v,2.75)];
    if(long)body.push([v.top==='Dress'?1.55:1.25,.65,v.top==='Dress'?1.15:.85,0,.85,0,v.topc]);
    if(v.top==='Kurta')body.push([.14,.8,.06,0,1.65,.38,'#ffe9bd']);
    if(v.top==='Hoodie')body.push([1.1,.4,.5,0,2.1,-.35,v.topc],[.7,.3,.08,0,1.3,.4,'#17191c']);
    if(bag)body.push([.95,1.05,.5,0,1.6,-.6,'#a2613f'],[.6,.4,.16,0,1.4,-.9,'#c98553']);
    const legs=[-1,1].map(s=>pivot([[.42,.85,.5,0,-.4,0,v.top==='Dress'?v.skin:v.leg],[.46,.22,.65,0,-.9,.08,'#17191c']],s*.29,1.02)),arms=[-1,1].map(s=>pivot([[.32,.7,.42,0,-.3,0,v.topc],[.3,.35,.38,0,-.78,0,v.skin]],s*.76,2.05));
    const torso=solid(body),shade=shadow();shade.scale.setScalar(.95);shade.position.y=.09;const mark=new T.Mesh(hoop,ring);mark.position.y=.14;mark.visible=false;g.add(torso,...legs,...arms,shade,mark);let w=0;
    return{g,mark,step(dt,speed){w+=dt*Math.min(speed,14)*1.15;const a=speed>.4?Math.sin(w)*.85:0;legs[0].rotation.x=a;legs[1].rotation.x=-a;arms[0].rotation.x=-a;arms[1].rotation.x=a;torso.position.y=speed>.4?Math.abs(Math.cos(w))*.12:Math.sin(performance.now()/500)*.03},
      wave(on){arms[1].rotation.z=on?2.5+Math.sin(performance.now()/90)*.4:0},free:()=>free(g)}}
  function kart(look,ghost){const v=read(clean(look)),c=ghost?'#cfcfc9':v.kart,g=new T.Group(),dark='#17191c';if(ghost)for(const k of['skin','hairc','topc','headc'])v[k]='#e8eee6';
    const shell=solid([[2,.5,4.2,0,.75,0,c],[1.5,.4,1.1,0,1.05,1.6,c],[2.3,.18,.5,0,.65,2.3,dark],[1.6,1,.3,0,1.45,-1.25,dark],[2.4,.16,.6,0,1.75,-2,c],[.18,.6,.3,-.8,1.4,-2,dark],[.18,.6,.3,.8,1.4,-2,dark]],'paint'),body=new T.Group(),driver=solid([[1.1,1,.7,0,1.6,-.7,v.topc],[.28,.3,1,-.62,1.7,-.05,v.topc],[.28,.3,1,.62,1.7,-.05,v.topc],[.9,.16,.16,0,1.65,.5,dark],...headBlocks(v,2.75).map(b=>[b[0],b[1],b[2],b[3],b[4],b[5]-.7,b[6]])]);
    body.add(shell,driver);const wheels=[[-1.15,1.35],[1.15,1.35],[-1.15,-1.35],[1.15,-1.35]].map(([x,z])=>pivot([[.5,.95,.95,0,0,0,'#34405c'],[.56,.4,.4,0,0,0,'#b9c6cf']],x,.5,z,'rubber')),shade=shadow();shade.scale.set(1.7,1,2.6);shade.position.y=.09;g.add(body,...wheels,shade);
    return{g,step(dt,speed,turn){for(const w of wheels)w.rotation.x+=speed*dt/1.2;wheels[0].rotation.y=wheels[1].rotation.y=turn*.4;body.rotation.z=turn*Math.min(1,speed/25)*.09;body.position.y=speed>1?Math.sin(performance.now()/40)*.02:0},free:()=>free(g)}}
  return{person,kart,look:s=>{hd=s}}}
