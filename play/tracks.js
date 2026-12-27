// Two races on the real campus roads. Numbers are road corners in data.json.
export const TRACKS=[
  {id:'strip',name:'Strip Loop',laps:1,about:'Down Krishna Marg, up Ram Marg and round the Rotunda',min:45000,via:[11,12,13,14,15,16,31,26,25,24,23,22,21,20,19,18,37,38,39,40,41,42,9,10]},
  {id:'hostel',name:'Hostel Dash',laps:2,about:'Two laps between Krishna and Bhagirath Marg',min:47000,via:[11,12,13,14,6,5]}];
export function lay(track,D,LL){const P=track.via.map(i=>LL(...D.nodes['s'+i])),n=P.length,fine=[];
  // Rounds each corner, then spaces points two metres apart
  for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],la=Math.hypot(a[0]-b[0],a[1]-b[1]),lc=Math.hypot(c[0]-b[0],c[1]-b[1]),r=Math.min(24,la*.45,lc*.45),s=[b[0]+(a[0]-b[0])/la*r,b[1]+(a[1]-b[1])/la*r],e=[b[0]+(c[0]-b[0])/lc*r,b[1]+(c[1]-b[1])/lc*r];
    for(let k=0;k<=8;k++){const t=k/8;fine.push([0,1].map(j=>(1-t)*(1-t)*s[j]+2*t*(1-t)*b[j]+t*t*e[j]))}}
  const out=[];let left=0;for(let i=0;i<fine.length;i++){const a=fine[i],b=fine[(i+1)%fine.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let d=left;while(d<L){out.push([a[0]+(b[0]-a[0])*d/L,a[1]+(b[1]-a[1])*d/L]);d+=2}left=d-L}
  return out}
