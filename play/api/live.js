// Groups, chat, live location and the leaderboard. Needs a Redis database connected to this project in Vercel.
import {createHash} from 'node:crypto';
const URL_=process.env.KV_REST_API_URL||process.env.UPSTASH_REDIS_REST_URL,TOKEN=process.env.KV_REST_API_TOKEN||process.env.UPSTASH_REDIS_REST_TOKEN;
async function run(script,keys,args){const r=await fetch(URL_,{method:'POST',headers:{authorization:'Bearer '+TOKEN,'content-type':'application/json'},body:JSON.stringify(['EVAL',script,String(keys.length),...keys,...args.map(String)])}),j=await r.json();if(j.error)throw Error(j.error);return j.result}
// One round trip each. People vanish 20 seconds after their last message, and nothing about where they were is kept.
const SYNC=`local now=tonumber(ARGV[3])
redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]) redis.call('PEXPIRE',KEYS[1],30000)
local a=redis.call('HGETALL',KEYS[1]) local out={} for i=1,#a,2 do local p=cjson.decode(a[i+1]) if now-p.t>20000 then redis.call('HDEL',KEYS[1],a[i]) else out[#out+1]=a[i+1] end end
if #out>24 then redis.call('HDEL',KEYS[1],ARGV[1]) return {'full'} end
return {out,redis.call('LRANGE',KEYS[2],0,-1)}`;
const SAY=`if not redis.call('SET',KEYS[2],1,'NX','PX',1000) then return 0 end redis.call('RPUSH',KEYS[1],ARGV[1]) redis.call('LTRIM',KEYS[1],-50,-1) redis.call('EXPIRE',KEYS[1],86400) return 1`;
const SCORE=`if not redis.call('SET',KEYS[3],1,'NX','PX',20000) then return {-1} end local o=redis.call('ZSCORE',KEYS[1],ARGV[1]) if not o or tonumber(ARGV[2])<tonumber(o) then redis.call('ZADD',KEYS[1],ARGV[2],ARGV[1]) end
redis.call('HSET',KEYS[2],ARGV[1],ARGV[3]) local x=redis.call('ZRANGE',KEYS[1],1000,-1) for i,v in ipairs(x) do redis.call('ZREM',KEYS[1],v) redis.call('HDEL',KEYS[2],v) end
return {redis.call('ZRANK',KEYS[1],ARGV[1]) or -1}`;
const BOARD=`local t=redis.call('ZRANGE',KEYS[1],0,19,'WITHSCORES') local out={} for i=1,#t,2 do out[#out+1]={t[i],redis.call('HGET',KEYS[2],t[i]) or '',t[i+1]} end return {out,redis.call('ZRANK',KEYS[1],ARGV[1]) or -1,redis.call('ZSCORE',KEYS[1],ARGV[1]) or ''}`;
const RUDE=/(f+u+c+k|sh[i1]t|b[i1]tch|c+u+n+t|n[i1]gg|f[a4]gg|r[a4]nd[i1]|ch[u]+t[i1]y|madarc|behenc|bh?osd|g[a4]+ndu|l[a4]ud[a4e]|porn|rape|slut|whore)/i;
const text=(s,n)=>[...String(s??'').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,' ').replace(/\s+/g,' ').trim()].slice(0,n).join('');
const num=(v,a,b)=>{v=Number(v);return Number.isFinite(v)?Math.max(a,Math.min(b,v)):0};
// Track: shortest time a kart could possibly take
const MIN={strip:45000,hostel:47000};
export default async function handler(q,s){s.setHeader('cache-control','no-store');const bad=(c,error)=>s.status(c).json({error});
  if(q.method!=='POST')return bad(405,'Use POST.');if(!URL_||!TOKEN)return s.status(503).json({off:true});
  try{const b=typeof q.body==='string'?JSON.parse(q.body):q.body||{};if(!/^[0-9a-f]{48}$/.test(b.key||''))return bad(400,'Reload the page and try again.');
    // The key never leaves this function: others only see an id made from it, so nobody can pose as somebody else
    const id=createHash('sha256').update('rotunda-rush:'+b.key).digest('hex').slice(0,16);let name=text(b.name,14);if(name.length<2||RUDE.test(name))name='Someone';
    const look=Array.isArray(b.look)?b.look.slice(0,11).map(v=>Math.floor(num(v,0,20))):[];
    if(b.op==='score'||b.op==='board'){if(!Object.hasOwn(MIN,b.track))return bad(400,'That race does not exist.');const K=['lb:'+b.track,'lbn:'+b.track];
      if(b.op==='score'){const ms=Math.round(num(b.ms,0,3600000));if(ms<MIN[b.track])return bad(400,'That time is faster than a kart can go.');const[r]=await run(SCORE,[...K,'r:s:'+id],[id,ms,name]);return s.json({rank:r<0?0:r+1})}
      const[top,r,best]=await run(BOARD,K,[id]);return s.json({top:top.map(([i,n,ms])=>({name:n||'Someone',ms:+ms,me:i===id})),rank:r<0?0:r+1,best:+best||0})}
    if(!/^[2-9A-HJ-NP-Z]{8}$/.test(b.group||''))return bad(400,'That group code is not right.');const g='g:'+createHash('sha256').update(b.group).digest('hex').slice(0,24),now=Date.now();
    if(b.op==='bye'){await run("return redis.call('HDEL',KEYS[1],ARGV[1])",[g],[id]);return s.json({})}
    if(b.op==='say'){const t=text(b.text,200);if(!t)return bad(400,'Write a message first.');if(RUDE.test(t))return bad(400,'That message has a word this chat does not allow.');if(!await run(SAY,[g+':c','r:c:'+id],[JSON.stringify({id,name,t:now,text:t})]))return bad(429,'You are sending messages too fast. Wait a second.');return s.json({})}
    if(b.op==='sync'){let loc=null;if(b.loc==='off')loc='off';else if(Array.isArray(b.loc)){const[a,o]=b.loc.map(Number);loc=a>28.356&&a<28.367&&o>75.583&&o<75.591?[+a.toFixed(5),+o.toFixed(5)]:'off'}
      const[people,chat]=await run(SYNC,[g,g+':c'],[id,JSON.stringify({id,name,look,x:num(b.x,-400,400),z:num(b.z,-400,1000),h:num(b.h,-1e4,1e4),m:b.m?1:0,loc,t:now}),now]);if(people==='full')return bad(409,'That group is full. A group can have 24 people.');
      return s.json({id,people:people.map(p=>{const{t,...r}=JSON.parse(p);return r}),chat:chat.map(m=>JSON.parse(m))})}
    return bad(400,'Unknown request.')}
  catch(e){console.error(e.message);return bad(500,'The game server had a problem. Try again in a moment.')}}
