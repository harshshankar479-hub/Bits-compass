// Downloads each campus in campuses/list.json from OpenStreetMap:
//   campuses/<id>.json     walkways and named places
//   campuses/<id>.3d.json  building outlines for the 3D view
// Usage: node tools/build-campuses.mjs [campus-id ...]   Naming campuses rebuilds them; otherwise only missing files are built.
// Stops after BUDGET minutes and prints what is left; the workflow saves and starts it again.
import {readFileSync,writeFileSync,existsSync,appendFileSync} from 'node:fs';
const page=readFileSync('index.html','utf8'),code=page.split('/*osm-start*/')[1].split('/*osm-end*/')[0];
const {osmQuery,osmCampus}=new Function(code+';return{osmQuery,osmCampus}')();
const LIST='campuses/list.json',list=JSON.parse(readFileSync(LIST,'utf8')),only=process.argv.slice(2).filter(Boolean),wait=s=>new Promise(r=>setTimeout(r,s*1000));
const HOSTS=(process.env.OVERPASS||'https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter').split(' ');
const FIRST=['bits-goa','bits-hyderabad','iit-bombay','iit-delhi'],stop=Date.now()+(+(process.env.BUDGET||70))*60000;
const file=(c,d3)=>`campuses/${c.id}${d3?'.3d':''}.json`,save=()=>writeFileSync(LIST,'[\n'+list.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');

/* ---------- buildings ---------- */
function query3d(box,ids){const b=box.join(','),w=ids.filter(i=>i[0]==='w').map(i=>i.slice(1)),r=ids.filter(i=>i[0]==='r').map(i=>i.slice(1));
  return`[out:json][timeout:90];`+(ids.length?`(${w.length?`way(id:${w});`:''}${r.length?`rel(id:${r});`:''});out geom;`:'')+
  `way["building"](${b});out tags geom;rel["building"]["type"="multipolygon"](${b});out geom;(way["leisure"~"^(pitch|park|garden|track|swimming_pool|stadium)$"](${b});way["natural"="water"](${b}););out tags geom;`}
function campus3d(els,box,ids){
  const la=(box[0]+box[2])/2,lo=(box[1]+box[3])/2,ky=111195,kx=ky*Math.cos(la*Math.PI/180);
  // metres east and south of the middle of the campus, stored in tenths
  const xy=p=>[Math.round((p.lon-lo)*kx*10),Math.round((la-p.lat)*ky*10)],segs=[],b=[],a=[],done=new Set();let known=0;
  for(const e of els)if(ids.includes(e.type[0]+e.id)){const L=e.geometry?[e.geometry]:(e.members||[]).filter(m=>m.geometry&&m.role!=='inner').map(m=>m.geometry);for(const l of L)for(let i=1;i<l.length;i++)if(l[i-1]&&l[i])segs.push([xy(l[i-1]),xy(l[i])])}
  const half=[(box[3]-box[1])/2*kx*10,(box[2]-box[0])/2*ky*10];
  const inside=(x,y)=>{if(Math.abs(x)>half[0]||Math.abs(y)>half[1])return false;if(!segs.length)return true;let c=false;for(const [p,q]of segs)if((p[1]>y)!==(q[1]>y)&&x<(q[0]-p[0])*(y-p[1])/(q[1]-p[1])+p[0])c=!c;return c};
  const ring=g=>{let r=g.filter(Boolean).map(xy);if(r.length>1&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1])r.pop();
    r=r.filter((p,i)=>{const u=r[(i+r.length-1)%r.length],v=r[(i+1)%r.length],l=Math.hypot(v[0]-u[0],v[1]-u[1]);return!l||Math.abs((v[0]-u[0])*(u[1]-p[1])-(u[0]-p[0])*(v[1]-u[1]))/l>2.5});return r.length>2?r:null};
  const size=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0))/200,mid=r=>[0,1].map(i=>r.reduce((s,p)=>s+p[i],0)/r.length);
  for(const e of els){const t=e.tags||{};if(ids.includes(e.type[0]+e.id)||done.has(e.type+e.id))continue;done.add(e.type+e.id);
    if(t.building&&t.building!=='no'){
      const outs=e.geometry?[ring(e.geometry)]:(e.members||[]).filter(m=>m.role==='outer'&&m.geometry).map(m=>ring(m.geometry)),holes=(e.members||[]).filter(m=>m.role==='inner'&&m.geometry).map(m=>ring(m.geometry)).filter(Boolean);
      for(const r of outs){if(!r)continue;const s=size(r);if(s<12||!inside(...mid(r)))continue;
        const n=(t['name:en']||t.name||'').trim(),k=t.building,home=/^(house|detached|bungalow|semidetached_house|terrace|residential)$/.test(k),hostel=/dormitory/.test(k)||/hostel|bhawan|bhavan|hall of residence/i.test(n);
        let l=parseFloat(t['building:levels'])||(parseFloat(t.height)||0)/3.6;if(l)known++;
        else l=/^(roof|shed|garage|garages|hut|service|greenhouse|carport|guardhouse)$/.test(k)||s<60?1:hostel?3:home?(s<260?1:2):k==='apartments'?4:/university|college|office|hospital|library/.test(k)?3:s<200?1:2;
        l=Math.max(1,Math.min(30,Math.round(l)));b.push([l,hostel?'h':home||k==='apartments'?'r':/^(roof|shed|garage|garages|hut|service|greenhouse|carport)$/.test(k)?'s':'a',n,r.flat(),...(outs.length===1?holes.map(h=>h.flat()):[])])}
    }else if(e.geometry){const r=ring(e.geometry);if(r&&size(r)>60&&inside(...mid(r)))a.push([t.natural==='water'||t.leisure==='swimming_pool'?'w':/pitch|track|stadium/.test(t.leisure)?'p':'g',r.flat()])}}
  return{v:1,o:[+la.toFixed(6),+lo.toFixed(6)],known,b,a}}

/* ---------- run ---------- */
async function get(c,q,make){for(let t=0;t<4&&Date.now()<stop;t++){try{
    const r=await fetch(HOSTS[t%HOSTS.length],{method:'POST',headers:{'User-Agent':'CampusCompass/1.0 (https://github.com/'+(process.env.GITHUB_REPOSITORY||'campus-compass')+')'},body:new URLSearchParams({data:q}),signal:AbortSignal.timeout(120000)});
    if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.elements?.length||j.remark)throw Error(j.remark||'empty answer');return make(j.elements)}
  catch(e){console.log(c.id,'try',t+1,String(e.message||e).slice(0,120));await wait(+(process.env.PAUSE||12)*(t+1))}}return null}
const rank=c=>{const i=FIRST.indexOf(c.id);return i<0?9:i},order=[...list].filter(c=>c.id!=='bits-pilani').sort((x,y)=>rank(x)-rank(y));
const need=(c,d3)=>only.length?only.includes(c.id):!existsSync(file(c,d3)),left=[];
for(const d3 of[true,false])for(const c of order){
  if(!need(c,d3))continue;if(Date.now()>stop){left.push(c.id);continue}
  if(existsSync(file(c,d3))&&JSON.parse(readFileSync(file(c,d3),'utf8')).edited){console.log(c.id,'was edited by hand, kept');continue}
  const d=d3?await get(c,query3d(c.box,c.osm),e=>campus3d(e,c.box,c.osm)):await get(c,osmQuery(c.box,c.osm),e=>{const d=osmCampus(e,c.box,c.osm);if(!d.edges.length)throw Error('no walkways');return d});
  if(!d){left.push(c.id);continue}
  writeFileSync(file(c,d3),JSON.stringify(d));if(d3)c.b=d.b.length;else{c.places=d.places.length;c.paths=d.edges.length}save();
  console.log(c.id,d3?`${d.b.length} buildings, ${d.known} with a known height, ${d.a.length} areas`:`${c.places} places, ${c.paths} path pieces`);await wait(+(process.env.PAUSE||5))}
if(left.length)console.log('Still to do:',[...new Set(left)].join(', '));
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`left=${left.length}\n`);
if(process.env.LEFT_FILE)writeFileSync(process.env.LEFT_FILE,String(left.length));
