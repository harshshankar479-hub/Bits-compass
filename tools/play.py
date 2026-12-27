# Takes the pixel campus and its roads from Campus Compass, and adds the few hooks a game needs
import re,json
import os;S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../');O=S+'play/'
s=open(S+'campus3d.js').read()
a="  return{close,arrive,skip()";assert s.count(a)==1
s=s.replace(a,"  return{stage:{T,R,solids:[...scene.children].filter(m=>m.isMesh&&!m.isInstancedMesh&&m.renderOrder!==-1&&m.visible&&m.geometry.attributes.position),scene,cam,ctl,LL,height,picks,live,names,pix:()=>pix,draw},close,arrive,skip()")
a="for(const q of forest)(tiles";assert s.count(a)==1
s=s.replace(a,"for(const q of forest.filter(options.tree))(tiles")
# Characters are drawn at half opacity as a mark, and keep their own colours when the evening palette is on
a="gl_FragColor=vec4(o,1.);}`";assert s.count(a)==1
s=s.replace(a,"vec4 raw=texelFetch(c,at(vec2(0)),0);vec3 own=pow(max(mix(vec3(dot(raw.rgb,vec3(.3,.59,.11))),raw.rgb,1.35),0.),vec3(1./2.2));o=mix(o,own*vec3(.84,.82,.92),eve*step(abs(raw.a-.5),.1));"+a)
a="export function open3d(";assert s.count(a)==1
s=s.replace(a,"export const options={tree:()=>true};\n"+a)
open(O+'world.js','w').write(s)
h=open(S+'index.html').read();d=json.loads(re.search(r'<script id="campus-data" type="application/json">([^<]*)',h)[1])
json.dump(dict(nodes=d['nodes'],edges=d['edges'],places=[dict(n=p['n'],c=p['c'],lat=p['lat'],lon=p['lon']) for p in d['places']]),open(O+'data.json','w'),separators=(',',':'))
