// Copies the website into the app, with its two map libraries, so everything works without internet from the first launch.
import fs from 'fs';import path from 'path';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(import.meta.dirname,'www'),nm=path.join(import.meta.dirname,'node_modules');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out+'/lib',{recursive:true});
for(const f of['campus3d.js','privacy.html','campuses','fonts','icons'])fs.cpSync(path.join(root,f),path.join(out,f),{recursive:true});
fs.cpSync(nm+'/leaflet/dist',out+'/lib/leaflet',{recursive:true});fs.cpSync(nm+'/three/build/three.module.min.js',out+'/lib/three.module.min.js');
fs.cpSync(nm+'/three/examples/jsm/controls',out+'/lib/jsm/controls',{recursive:true});fs.cpSync(nm+'/three/examples/jsm/utils',out+'/lib/jsm/utils',{recursive:true});
for(const f of fs.readdirSync(out+'/lib/leaflet'))if(/\.map$|src\./.test(f))fs.rmSync(out+'/lib/leaflet/'+f);
let h=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const[a,b]of[['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css','lib/leaflet/leaflet.css'],['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js','lib/leaflet/leaflet.js'],['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js','./lib/three.module.min.js'],['https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/','./lib/jsm/'],['<link rel="manifest" href="manifest.webmanifest">\n','']]){if(!h.includes(a))throw Error('not found: '+a);h=h.replace(a,b)}
fs.writeFileSync(out+'/index.html',h);console.log('Prepared',out);
