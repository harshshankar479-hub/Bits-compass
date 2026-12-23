// Downloads each campus in campuses/list.json from OpenStreetMap and saves it as campuses/<id>.json.
// Usage: node tools/build-campuses.mjs [campus-id ...]   Naming campuses rebuilds them; otherwise only missing ones are built.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const page=readFileSync('index.html','utf8'),code=page.split('/*osm-start*/')[1].split('/*osm-end*/')[0];
const {osmQuery,osmCampus}=new Function(code+';return{osmQuery,osmCampus}')();
const LIST='campuses/list.json',list=JSON.parse(readFileSync(LIST,'utf8')),only=process.argv.slice(2).filter(Boolean),wait=s=>new Promise(r=>setTimeout(r,s*1000));
const HOSTS=(process.env.OVERPASS||'https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter').split(' ');
let failed=[];const stop=Date.now()+70*60*1000; // leave time to save what is finished
for(const c of list){
  const file=`campuses/${c.id}.json`;if(c.id==='bits-pilani')continue;
  if(only.length?!only.includes(c.id):existsSync(file))continue;
  if(Date.now()>stop){failed.push(c.id);continue}
  if(existsSync(file)&&JSON.parse(readFileSync(file,'utf8')).edited){console.log(c.id,'was edited by hand, kept');continue}
  let done=false;
  for(let t=0;t<6&&!done&&Date.now()<stop;t++){try{
      const r=await fetch(HOSTS[t%HOSTS.length],{method:'POST',headers:{'User-Agent':'CampusCompass/1.0 (https://github.com/'+(process.env.GITHUB_REPOSITORY||'campus-compass')+')'},body:new URLSearchParams({data:osmQuery(c.box,c.osm)}),signal:AbortSignal.timeout(120000)});
      if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();if(!j.elements?.length)throw Error(j.remark||'empty answer');
      const d=osmCampus(j.elements,c.box,c.osm);if(!d.edges.length)throw Error('no walkways');
      writeFileSync(file,JSON.stringify(d));c.places=d.places.length;c.paths=d.edges.length;console.log(c.id,c.places,'places',c.paths,'path pieces');done=true;
    }catch(e){console.log(c.id,'try',t+1,String(e.message||e));await wait(+(process.env.PAUSE||15)*(t+1))}}
  if(!done)failed.push(c.id);
  writeFileSync(LIST,'[\n'+list.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');await wait(+(process.env.PAUSE||5));
}
if(failed.length)console.log('Not built:',failed.join(', '));
