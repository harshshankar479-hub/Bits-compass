// Puts the website, every campus map and the map libraries inside the app. Run after "npm install" in the ios folder.
import '../ios/prepare.mjs';import fs from 'fs';import path from 'path';
const here=import.meta.dirname,out=path.join(here,'app/src/main/assets/www');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(path.join(here,'../ios/www'),out,{recursive:true});
const f=out+'/index.html',h=fs.readFileSync(f,'utf8'),k='<meta charset="utf-8">';if(!h.includes(k))throw Error('no place for the bridge');
fs.writeFileSync(f,h.replace(k,k+'\n<script>'+fs.readFileSync(here+'/bridge.js','utf8')+'</script>'));
console.log(fs.readdirSync(out+'/campuses').length+' map files inside the app');
