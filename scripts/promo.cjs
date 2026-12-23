// Build the creator's 3:4 gallery from the same pixels used to encode CUR and ANI.
const {fs,path,sharp}=require('./runtime.cjs');
const W=1200,H=1600;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const svg=(s,w=W,h=H)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+s+'</svg>');
const rgb=h=>h.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16));
const mix=(a,b,f)=>'#'+rgb(a).map((x,i)=>Math.round(x*(1-f)+rgb(b)[i]*f).toString(16).padStart(2,'0')).join('');
const paper='#fffcf5';
const pad=i=>String(i).padStart(2,'0');
const units=s=>Array.from(String(s)).reduce((n,c)=>n+(/[\x00-\x7f]/.test(c)?.67:1),0);
const rect=(x,y,w,h,r,color,stroke='none',line=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+line+'"/>';
const text=(s,x,y,size,color,w=1060,weight=700,anchor='middle')=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" text-anchor="'+anchor+'" font-family="Microsoft YaHei, Noto Sans CJK SC, sans-serif" font-weight="'+weight+'" font-size="'+Math.min(size,w/units(s))+'">'+esc(s)+'</text>';
const shine=(x,y,r,color)=>'<path transform="translate('+x+' '+y+') scale('+r/32+')" d="M0 -40 Q4 -4 32 0 Q4 4 0 40 Q-4 4 -32 0 Q-4 -4 0 -40Z" fill="'+color+'"/>';
async function accentFrom(file) {
 const pixels=await sharp(file).resize(90,90).ensureAlpha().raw().toBuffer();
 const sum=[0,0,0];let total=0;
 for(let i=0;i<pixels.length;i+=4){
  if(pixels[i+3]<180)continue;
  const col=[pixels[i],pixels[i+1],pixels[i+2]],hi=Math.max(...col),lo=Math.min(...col);
  if(hi<75||hi-lo<20)continue;
  const weight=(hi-lo)**1.3;
  total+=weight;
  col.forEach((v,c)=>sum[c]+=v*weight);
 }
 return total?'#'+sum.map(v=>Math.round(v/total).toString(16).padStart(2,'0')).join(''):'#8095ca';
}
async function gallery(set,job,dir,output,k){
 const all=set.data,ani=all.map((x,i)=>x.rate?i:-1).filter(i=>i>=0);
 if(all.length!==15||ani.length!==4||ani.some(i=>all[i].frames.length!==12))throw Error('宣传图与套装数量不符');
 fs.mkdirSync(output,{recursive:true});
 const art=all.map(x=>path.join(dir,'透明图片',path.parse(x.file).name+'.png'));
 const accent=job.accent||await accentFrom(art[0]), ink=mix(job.ink||mix(accent,'#14142c',.69),'#181728',.33), deep=mix(accent,ink,.48),
 tint=mix(paper,accent,.14),soft=mix(paper,accent,.30),gold=job.gold||mix(accent,'#ffffff',.48);
 const style=set.name.replace(/^\d+[- ]*/,'');
 const kernel=(k===4||k===10)?'nearest':'lanczos3';
 let s,images;
 function start(n,tag){
  images=[];
  s='<defs><pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#fff" stroke-width="3" opacity=".48"/></pattern><linearGradient id="bg" x2=".28" y2="1"><stop stop-color="'+paper+'"/><stop offset="1" stop-color="'+tint+'"/></linearGradient></defs>'+rect(0,0,W,H,0,'url(#bg)')+rect(0,0,W,H,0,'url(#grid)');
  s+=rect(66,61,72,52,26,deep)+text(pad(n),102,99,32,paper)+text(tag,163,101,36,deep,620,700,'start')+text('WINDOWS  /  CURSOR',1130,98,27,deep,367,700,'end');
  s+='<path d="M68 142H1132" stroke="'+deep+'" stroke-width="3" stroke-dasharray="7 10" opacity=".36"/>';
 }
 async function put(file,x,y,size,angle=0){
  const {data,info}=await sharp(file).resize(size,size,{kernel,fit:'contain',background:'#0000'}).rotate(angle,{background:'#0000'}).png().toBuffer({resolveWithObject:true});
  const left=Math.round(x-info.width/2),top=Math.round(y-info.height/2);
  if(left<0||top<0||left+info.width>W||top+info.height>H)throw Error('图片越界');
  images.push({input:data,left,top});
 }
 async function save(name){
  const dest=path.join(output,name+'.png');
  await sharp(svg(s)).composite(images).removeAlpha().png().toFile(dest);
  const meta=await sharp(dest).metadata();
  if(meta.width!==W||meta.height!==H)throw Error('宣传图像素异常');
 }
 const title=job.character+'鼠标指针';
 const note=[job.skin,style].filter(x=>x&&x!=='默认造型').join('  ·  ');
 start(1,'桌面换装');
 s+=text(title,600,315,143,ink,1070)+rect(156,373,888,85,44,deep)+text(note,600,432,48,paper,815);
 s+='<ellipse cx="593" cy="870" rx="412" ry="377" fill="'+soft+'"/><ellipse cx="593" cy="862" rx="392" ry="361" fill="'+paper+'" stroke="'+deep+'" stroke-width="3" stroke-dasharray="10 14"/>';
 for(const [x,y,r] of [[96,493,22],[287,1165,30],[950,555,35],[1070,604,13],[1045,953,21],[130,837,16]])s+=shine(x,y,r,gold);
 await put(art[0],606,870,693);
 for(const [i,x,y,a] of [[3,183,646,-10],[14,981,1100,9]]){
 s+='<circle cx="'+x+'" cy="'+(y+10)+'" r="147" fill="'+soft+'"/><circle cx="'+x+'" cy="'+y+'" r="145" fill="#fff" stroke="'+deep+'" stroke-width="3"/>';
 await put(art[i],x,y,222,a)}
 s+=rect(68,1312,1064,218,55,ink);
 for(const [i,v] of [[0,[all.length+' 枚','全套指针']],[1,[ani.length+' 组','动态效果']],[2,[all[0].hots.length+' 档','指针尺寸']]]){
 const x=248+i*352;
 if(i)s+=rect(x-176,1360,2,120,1,'#ffffff55');
 s+=text(v[0],x,1419,74,paper)+text(v[1],x,1489,39,mix(paper,accent,.22),300)}
 await save('01-主题封面');
 start(2,job.character+'  /  '+style);
 s+=text('全套 '+all.length+' 枚指针',600,284,104,ink)+text('带小星标的 '+ani.length+' 枚会动哦',600,361,43,deep);
 for(let i=0;i<all.length;i++){
  const x=68+i%3*360,y=409+Math.floor(i/3)*226;
  s+=rect(x,y+8,344,208,34,soft)+rect(x,y,344,208,34,all[i].rate?'#fff7df':'#fff',mix(paper,deep,.29));
  s+=text(pad(i+1),x+45,y+48,27,deep);
  if(all[i].rate)s+=shine(x+303,y+42,22,gold);
  await put(art[i],x+172,y+81,142);
  s+=text(all[i].label,x+172,y+190,36,ink,302);
 }
 await save('02-全套图鉴');
 start(3,job.character+'  /  '+style);
 s+=text('鼠标一忙，TA 就动了',600,284,102,ink,1080)+text('4 组动态指针  ·  动画分帧展示',600,360,43,deep);
 for(const [row,id] of ani.entries()){
  const y=418+row*281;
  s+=rect(64,y+8,1072,252,53,soft)+rect(64,y,1072,252,53,'#ffffff')+rect(84,y+20,249,212,39,row%2?tint:'#fff2ce');
  s+=text('0'+(row+1),208,y+107,66,deep)+text(all[id].label,208,y+178,42,ink,218);
  for(const [j,f] of [0,4,8].entries()){
   const x=477+j*251;
   if(j)s+='<path d="M'+(x-132)+' '+(y+111)+'l13 15 -13 15" fill="none" stroke="'+deep+'" stroke-width="6" stroke-linecap="round"/>';
   await put(set.printFrames?.[id]?.[f]||Buffer.from(all[id].frames[f],'base64'),x,y+125,206);
  }
 }
 await save('03-动效分解');
}
module.exports=gallery;
module.exports.accentFrom=accentFrom;
