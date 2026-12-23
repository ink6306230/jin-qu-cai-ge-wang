'use strict';
/* 用 Apple iTunes Search 公開 API 擴充歌庫。
   用法：node scripts/populate.js [--lang yue] [--limit 10000]
   每語言上限 10000 首。分級：歌手熱門歌排名頭5=tier1輕度，6-10=tier2中度，
   11-15=tier3重度，其餘=tier4印度。公開平台冇下載/收聽數，唔扮有。 */
const fs=require('fs'),path=require('path');
const FILE=path.join(__dirname,'..','data','songs.json');
const ARTISTS={
 yue:['Beyond','張學友','張國榮','梅艷芳','譚詠麟','王菲','陳奕迅','謝安琪','張敬軒','陳柏宇','林奕匡','容祖兒','楊千嬅','古巨基','李克勤','許志安','鄭秀文','陳慧琳','梁詠琪','周柏豪'],
 zh:['周杰倫','林俊傑','陳奕迅','張惠妹','梁靜茹','田馥甄','鄧紫棋','薛之謙','五月天','蔡依林','孫燕姿','王力宏','陶喆','蕭敬騰','林宥嘉','徐佳瑩','吳青峰','周興哲','李榮浩','毛不易'],
 en:['Ed Sheeran','Adele','Taylor Swift','Beyoncé','Michael Jackson','Queen','The Beatles','Dua Lipa','Harry Styles','The Weeknd','Imagine Dragons','OneRepublic','Bruno Mars','Coldplay','Maroon 5','Billie Eilish','Ariana Grande','Justin Bieber','Shawn Mendes','Charlie Puth'],
 ja:['米津玄師','YOASOBI','LiSA','RADWIMPS','Official髭男dism','あいみょん','星野源','宇多田ヒカル','スピッツ','サザンオールスターズ','GReeeeN','ZARD','優里','back number','King Gnu','Mrs. GREEN APPLE','藤井風','Ado','Vaundy','Saucy Dog'],
 ko:['방탄소년단','블랙핑크','아이유','트와이스','뉴진스','빅뱅','소녀시대','싸이','폴킴','윤하','에일리','다비치','크러쉬','세븐틴','엑소','레드벨벳','있지','스트레이 키즈','아이브','르세라핌']};
const COLLECTION={yue:'港產金曲',zh:'華語金曲',en:'Pop Hits',ja:'J-POP Hits',ko:'K-POP Hits'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){const args=process.argv.slice(2);
 const only=args.includes('--lang')?args[args.indexOf('--lang')+1]:null;
 const limit=args.includes('--limit')?+args[args.indexOf('--limit')+1]:10000;
 let songs=[];try{songs=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{}
 const seen=new Set(songs.map(s=>s.language+'|'+s.title+'|'+s.artist));
 let nextId=Math.max(0,...songs.map(s=>s.id))+1;
 for(const[lang,artists]of Object.entries(ARTISTS)){
  if(only&&only!==lang)continue;
  for(const artist of artists){
   if(songs.filter(s=>s.language===lang).length>=limit)break;
   const url=`https://itunes.apple.com/search?term=${encodeURIComponent(artist)}&media=music&entity=song&limit=25`;
   try{let r=null;for(let attempt=0;attempt<3;attempt++){
     r=await fetch(url);
     if(r.ok)break;
     if(r.status===429||r.status===403){console.warn('rate-limit',artist,r.status,'retry',attempt+1);await sleep(4000*(attempt+1));}
     else break;}
    if(!r||!r.ok){console.warn('skip',artist,r&&r.status);await sleep(1500);continue;}
    const j=await r.json();
    (j.results||[]).forEach((x,i)=>{const year=+(x.releaseDate||'').slice(0,4);
     if(!x.trackName||year<1990||year>2026)return;
     const key=lang+'|'+x.trackName+'|'+x.artistName;if(seen.has(key))return;seen.add(key);
     songs.push({id:nextId++,title:x.trackName,artist:x.artistName,year,language:lang,
      tier:i<5?1:i<10?2:i<15?3:4,genre:'pop',collection:COLLECTION[lang],
      search:`${x.artistName} ${x.trackName}`});});
    console.log(lang,artist,'total',songs.length);
   }catch(e){console.warn('skip',artist,e.message)}
   await sleep(1500);}}
 fs.writeFileSync(FILE,JSON.stringify(songs,null,1));
 console.log('done',songs.length);}
main();
