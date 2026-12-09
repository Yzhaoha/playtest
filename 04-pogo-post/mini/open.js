window.__openDC=function(wx){
/* 微信开放数据域：好友排行榜。
 * 好友的分数只有这里读得到（主程序看不到），所以榜单在这里画到共享画布上，主程序再把共享画布贴到面板里。
 * 只排无尽模式最高分，云存储的键是 'eb'，值是 {"wxgame":{"score":N,"update_time":秒}}。
 * build_mini.py 把这个文件放到 dist/wechat/openDataContext/index.js；抖音版不带。 */
const cv=wx.getSharedCanvas(),c=cv.getContext('2d');
const FONT='"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif',INK='#2b2340',PER=6;
let W=300,H=400,list=null,err='',page=0,me=null,shown=false;
const imgs={};
function font(sz,w){return(w||900)+' '+sz+'px '+FONT}
function scoreOf(u){try{const kv=(u.KVDataList||[]).filter(k=>k.key==='eb')[0];return kv?(JSON.parse(kv.value).wxgame||{}).score||0:0}catch(e){return 0}}
function load(){list=null;err='';draw();
 wx.getFriendCloudStorage({keyList:['eb'],
  success(r){list=(r.data||[]).map(u=>({n:u.nickname||'好友',a:u.avatarUrl||'',s:scoreOf(u)})).filter(u=>u.s>0).sort((a,b)=>b.s-a.s);draw()},
  fail(){err='没拿到好友数据\n（可能还没允许查看好友信息）';draw()}});
 try{wx.getUserInfo({openIdList:['selfOpenId'],success(r){me=r.data&&r.data[0]||null;draw()}})}catch(e){}}
function avatar(url){if(!url)return null;if(!imgs[url]){const im=wx.createImage();im.onload=()=>{im.ok=true;draw()};im.src=url;imgs[url]=im}return imgs[url].ok?imgs[url]:null}
function rr(x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function text(s,x,y,sz,col,al,w){c.font=font(sz,w);c.fillStyle=col||INK;c.textAlign=al||'center';c.textBaseline='middle';c.fillText(s,x,y)}
function isMe(u){return !!me&&(u.a&&u.a===me.avatarUrl||!u.a&&u.n===me.nickName)}
function draw(){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);if(!shown)return;
 const k=cv.width/W;c.setTransform(k,0,0,k,0,0);
 if(err){err.split('\n').forEach((l,i)=>text(l,W/2,H/2-12+i*24,16,'rgba(43,35,64,0.7)',null,800));return}
 if(!list){text('正在读取好友分数…',W/2,H/2,16,'rgba(43,35,64,0.7)',null,800);return}
 if(!list.length){text('还没有好友玩过无尽模式',W/2,H/2-12,16,INK,null,800);text('分享给好友，一起比一比！',W/2,H/2+14,14,'rgba(43,35,64,0.7)',null,800);return}
 const pages=Math.ceil(list.length/PER);page=Math.max(0,Math.min(pages-1,page));
 const rh=(H-24)/PER;
 for(let i=0;i<PER;i++){const n=page*PER+i,u=list[n];if(!u)break;const y=i*rh,cy=y+rh/2,mine=isMe(u);
  c.fillStyle=mine?'#ffe08a':i%2?'#f6f1fb':'#ffffff';rr(0,y+3,W,rh-6,12);c.fill();
  const medal=['#ffc23d','#c9ccd6','#e0a36b'][n];
  if(medal){c.fillStyle=medal;c.beginPath();c.arc(22,cy,14,0,7);c.fill();c.lineWidth=2;c.strokeStyle=INK;c.stroke()}
  text(String(n+1),22,cy+1,n<9?17:14,INK);
  const ar=Math.min(18,rh/2-6),ax=48+ar,im=avatar(u.a);
  c.save();c.beginPath();c.arc(ax,cy,ar,0,7);c.closePath();c.clip();
  if(im)c.drawImage(im,ax-ar,cy-ar,ar*2,ar*2);else{c.fillStyle='#8b7bd8';c.fillRect(ax-ar,cy-ar,ar*2,ar*2);text(u.n.slice(0,1),ax,cy+1,ar,'#fff')}
  c.restore();
  let nm=u.n;c.font=font(16,800);const nw=W-(ax+ar+10)-80;while(nm.length>1&&c.measureText(nm).width>nw)nm=nm.slice(0,-1);if(nm!==u.n)nm=nm.slice(0,-1)+'…';
  text(nm+(mine?'（我）':''),ax+ar+10,cy,16,INK,'left',800);
  text(String(u.s),W-12,cy,20,'#ff6b4a','right')}
 if(pages>1)text((page+1)+' / '+pages,W/2,H-10,13,'rgba(43,35,64,0.6)',null,800)}
wx.onMessage(m=>{if(!m)return;
 if(m.cmd==='show'){W=m.w||W;H=m.h||H;page=0;shown=true;load()}
 else if(m.cmd==='page'){page+=m.d||0;draw()}
 else if(m.cmd==='hide'){shown=false;draw()}});

};
