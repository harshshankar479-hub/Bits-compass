/* Gives the map the phone's own location, compass, vibration, voice and share menu. */
(()=>{const A=window.AndroidApp;if(!A)return;const watch=new Map();let id=0;
const add=(ok,no,once)=>{watch.set(++id,{ok,no,once});A.track();return id};
const drop=n=>{watch.delete(n);if(!watch.size)A.rest()};
Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:(ok,no)=>add(ok,no,false),getCurrentPosition:(ok,no)=>{add(ok,no,true)},clearWatch:drop}});
window.nativeApp={share:u=>A.share(u),buzz:()=>A.buzz(),
 at:(latitude,longitude,accuracy)=>{for(const[n,w]of[...watch]){if(w.once)drop(n);w.ok({coords:{latitude,longitude,accuracy},timestamp:Date.now()})}},
 fail:code=>{for(const[n,w]of[...watch]){if(w.once)drop(n);w.no?.({code,message:''})}},
 turn:h=>dispatchEvent(Object.assign(new Event('deviceorientation'),{webkitCompassHeading:h})),
 back:()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return true}if(document.body.classList.contains('walking')){document.getElementById('stop').click();return true}return false}};
const voice={speak:u=>A.speak(u.text),cancel:()=>A.hush()};
Object.defineProperty(window,'speechSynthesis',{configurable:true,value:voice});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}}})();
