'use strict';
/* Smoke test：起 server，驗證首頁、開房、入房、開始、答題、結算。
   用法：node scripts/smoke-test.js */
process.env.PORT='0';
const fs=require('fs'),path=require('path');
const lbPath=path.join(__dirname,'..','data','leaderboard.json');
const origLB=fs.existsSync(lbPath)?fs.readFileSync(lbPath,'utf8'):null;
const{server,rooms}=require('../server');
async function main(){await new Promise(r=>server.listen(0,r));
 const base=`http://127.0.0.1:${server.address().port}`;
 const ok=(name,cond)=>{console.log(cond?'PASS':'FAIL',name);if(!cond)process.exitCode=1;};
 const post=async(p,b)=>{const r=await fetch(base+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});
  return{status:r.status,j:await r.json()};};
 try{
  const home=await(await fetch(base+'/')).text();
  ok('首頁',home.includes('無敵估歌仔'));
  const stats=await(await fetch(base+'/api/stats')).json();
  ok('歌庫 stats total>0',stats.total>0);console.log('seed songs',stats.total,stats.byLanguage);
  const settings={language:'yue',tier:4,questions:5,options:4,segment:'intro',clipSeconds:5};
  const c=await post('/api/rooms',{name:'房主',settings});
  ok('開房',c.status===200&&!!c.j.code);
  const code=c.j.code,host=c.j.playerId;
  const j2=await post(`/api/rooms/${code}/join`,{name:'玩家二'});
  ok('入房',j2.status===200&&j2.j.room.players.length===2);
  const bad=await post(`/api/rooms/${code}/start`,{playerId:j2.j.playerId});
  ok('非房主唔可以開始',bad.status===403);
  const st=await post(`/api/rooms/${code}/start`,{playerId:host});
  ok('開始',st.status===200&&st.j.room.round.options.length===4);
  const early=await post(`/api/rooms/${code}/answer`,{playerId:host,choice:0});
  ok('未播唔可以作答',early.status===400);
  const testRoom=rooms.get(code);
  const testR=testRoom.rounds[testRoom.current];
  testR.preview='mock.mp3';
  testR.countdownUntil=0;
  await post(`/api/rooms/${code}/begin`,{playerId:host});
  const a1=await post(`/api/rooms/${code}/answer`,{playerId:host,choice:0});
  ok('答題',a1.status===200);
  const a2=await post(`/api/rooms/${code}/answer`,{playerId:j2.j.playerId,choice:1});
  ok('全員答完即時結算',a2.status===200&&a2.j.room.round.phase==='reveal'&&!!a2.j.room.round.settlement);
  testR.revealUntil=0;
  const adv=await post(`/api/rooms/${code}/advance`,{playerId:host});
  ok('下一題',adv.status===200&&adv.j.room.current===1);
  const quit=await post(`/api/rooms/${code}/quit`,{playerId:host,record:true});
  ok('結束結算',quit.status===200&&quit.j.room.phase==='finished');
  const lb=await(await fetch(base+'/api/leaderboard')).json();
  ok('排行榜',Array.isArray(lb.entries));
 }finally{server.close();if(origLB!==null)fs.writeFileSync(lbPath,origLB);}
 console.log(process.exitCode?'SMOKE FAIL':'SMOKE OK');}
main();
