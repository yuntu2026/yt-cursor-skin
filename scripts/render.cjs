const {
  sharp,
  fs,
  path,
  names
} = require('./runtime.cjs');
const labels = '正常选择 帮助选择 后台运行 忙碌 精确选择 文本选择 手写输入 不可用 垂直调整 水平调整 对角调整一 对角调整二 移动 候选选择 链接选择'.split(' ');
const keys =
  'Arrow Help AppStarting Wait Crosshair IBeam Pen No SizeNS SizeWE SizeNWSE SizeNESW SizeAll UpArrow Hand'
  .split(' ');
const pads = i => String(i + 1).padStart(2, '0');
const sizes = [32, 48, 64, 96],
  tau = Math.PI * 2;
const u32 = (...a) => {
  const b = Buffer.alloc(a.length * 4);
  a.forEach((v, i) => b.writeUInt32LE(v, i * 4));
  return b
};
const chunk = (id, ...bs) => {
  const b = Buffer.concat(bs);
  return Buffer.concat([Buffer.from(id), u32(b.length), b, Buffer.alloc(b.length % 2)])
};

function ani(frames, rate) {
  const n = frames.length;
  return chunk('RIFF', Buffer.from('ACON'), chunk('anih', u32(36, n, n, 0, 0, 0, 0, rate, 1)), chunk('LIST',
    Buffer.from('fram'), ...frames.map(b => chunk('icon', b))));
}
const blank = '#00000000';
const scale = (s, n) => sharp(s).resize(n, n, {
  fit: 'contain',
  background: blank
}).toColourspace('srgb').ensureAlpha();
async function cur(s, hots) {
  const h = Buffer.alloc(6 + 16 * sizes.length);
  h[2] = 2;
  h[4] = sizes.length;
  const parts = [h];
  let offset = h.length;
  for (const [i, n] of sizes.entries()) {
    const pix = await scale(s, n).raw().toBuffer(),
      stride = Math.ceil(n / 32) * 4;
    const data = Buffer.alloc(n * (4 * n + stride));
    for (let j = 0; j < n * n; j++) {
      const col = j % n,
        row = n - 1 - Math.floor(j / n),
        q = 4 * (row * n + col);
      data[q] = pix[j * 4 + 2];
      data[q + 1] = pix[j * 4 + 1];
      data[q + 2] = pix[j * 4];
      data[q + 3] = pix[j * 4 + 3];
      if (!data[q + 3]) data[4 * n * n + row * stride + (col >> 3)] |= 128 >> (col % 8);
    }
    const dib = Buffer.concat([u32(40, n, 2 * n, 0x200001, 0, data.length, 0, 0, 0, 0), data]);
    const j = 6 + i * 16;
    h[j] = h[j + 1] = n;
    h[j + 4] = hots[i][0];
    h[j + 6] = hots[i][1];
    h.writeUInt32LE(dib.length, j + 8);
    h.writeUInt32LE(offset, j + 12);
    offset += dib.length;
    parts.push(dib);
  }
  return Buffer.concat(parts);
}
const svg = (s, n = 384) => Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + n +
  '" height="' + n + '" viewBox="0 0 128 128"><g stroke-linejoin="round" stroke-linecap="round">' + s +
  '</g></svg>');
const group = (t, s) => '<g transform="' + t + '">' + s + '</g>';
const at = (x, y, s, a = 0, k = 1) => group('translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + k +
  ')', s);
const embed = (src, x, y, k) => '<image x="' + x + '" y="' + y + '" width="' + k + '" height="' + k +
  '" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/png;base64,' + src + '"/>';
// Find the largest light-coloured shaft. Work in its own coordinate system to keep
// hands, hair and hats from pulling a diagonal hotspot away from the centreline.
function axisProbe(pixels,n,sign){
 let mask=new Uint8Array(n*n),q=new Int32Array(n*n),best=[];
 for(let i=0;i<n*n;i++){
  const j=i*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2];
  if(pixels[j+3]>145&&Math.min(r,g,b)>167&&Math.max(r,g,b)-Math.min(r,g,b)<64)mask[i]=1;
 }
 for(let i=0;i<mask.length;i++)if(mask[i]){
  let head=0,tail=1;q[0]=i;mask[i]=0;
  while(head<tail){const p=q[head++];for(let j of [p-1,p+1,p-n,p+n])if(mask[j]&&Math.abs(p%n-j%n)<2){q[tail++]=j;mask[j]=0}}
  if(tail>best.length)best=q.slice(0,tail);
 }
 if(best.length<n*n*.024)return {reason:'未找到清晰的浅色双向箭杆'};
 const N=best.length;let x=0,y=0,xx=0,xy=0,yy=0;
 for(let i of best){const a=i%n,b=Math.floor(i/n);x+=a;y+=b;xx+=a*a;yy+=b*b;xy+=a*b}
 x/=N;y/=N;
 let angle=Math.atan2(2*(xy/N-x*y),xx/N-x*x-yy/N+y*y)/2;
 if(Math.abs(angle-sign*Math.PI/4)>.38)return {reason:'斜向可能错误或主体被遮挡'};
 const c=Math.cos(angle),s=Math.sin(angle);
 let u=[],v=[];for(let i of best){let a=i%n-x,b=Math.floor(i/n)-y;u.push(a*c+b*s);v.push(-a*s+b*c)}
 let lo=Infinity,hi=-Infinity;for(let a of u){lo=Math.min(lo,a);hi=Math.max(hi,a)}
 const len=hi-lo,widths=Array(40).fill(0),center=[];
 for(let j=0;j<N;j++){
  let t=(u[j]-lo)/len;widths[Math.min(39,Math.floor(t*40))]++;
  if(t>.4&&t<.6)center.push(v[j]);
 }
 if(!center.length||len<n*.65)return {reason:'箭杆被遮断或过短'};
 center.sort((a,b)=>a-b);let m=center[center.length>>1],mid=(lo+hi)/2;
 const pt=[x+c*mid-m*s,y+s*mid+m*c],avg=widths.slice(16,24).reduce((a,b)=>a+b)/8;
 const strength=[Math.max(...widths.slice(0,14)),Math.max(...widths.slice(26))].map(x=>x/avg);
 const reason=strength[0]<1.30?'左端疑似缺少三角箭尖':strength[1]<1.30?'右端疑似缺少三角箭尖':'';
 return {pt,reason,strength};
}

async function targets(img, i, job={}, warnings=[]) {
  const n = 384,
    pixels = await scale(img, n).raw().toBuffer();
  const a = [];
  for (let k = 0; k < n * n; k++)
    if (pixels[4 * k + 3] > 160) a.push([k % n, Math.floor(k / n)]);
  const pick = (f, filter = () => true, margin = 1) => {
    let s = Infinity,
      xy = [];
    for (let [x, y] of a)
      if (filter(x, y)) s = Math.min(s, f(x, y));
    for (let [x, y] of a)
      if (filter(x, y) && f(x, y) < s + margin) xy.push([x, y]);
    return [0, 1].map(j => xy.reduce((q, p) => q + p[j], 0) / xy.length);
  };
  const avg = (a, b) => a.map((v, j) => (v + b[j]) / 2);
  const west = () => pick((x, y) => x, (x, y) => y > 150, 3);
  const east = () => pick((x, y) => -x, (x, y) => y > 180, 3);
  const north = () => pick((x, y) => y, (x, y) => x < 184, 3);
  const south = () => pick((x, y) => -y, (x, y) => x < 214, 3);
  let pos;
  if (i <= 2) pos = pick((x, y) => x * .74 + y, (x, y) => x < 98, 4);
  if (i === 5) {
    const cols = Array(186).fill(0);
    for (let [x, y] of a)
      if (x < 186) cols[x]++;
    const best = Math.max(...cols),
      xs = cols.map((c, x) => c >= best - 6 ? x : -1).filter(x => x >= 0);
    pos = [(xs[0] + xs.at(-1)) / 2, 192];
  }
  if (i === 6) pos = pick((x, y) => x - y, () => true, 7);
  if (i === 7) pos = [132, 253];
  if (i === 8) pos = avg(north(), south());
  if (i === 9) pos = avg(west(), east());
  if (i === 10) pos = avg(pick((x, y) => x + y), pick((x, y) => -x - y));
  if (i === 11) pos = avg(pick((x, y) => x - y), pick((x, y) => -x + y));
  if (i === 10 || i === 11) {
    const key=i===10?'B2':'B3',axis=axisProbe(pixels,n,i===10?1:-1);
    if(axis.pt)pos=axis.pt;
    if(axis.reason){
      const msg=key+' '+axis.reason+'。请检查 '+(i===10?'↖↘':'↙↗')+' 两端，需补画时只重做 fix/'+key+'.png';
      if((axis.strength||axis.reason.includes('斜向'))&&!job.reviewedDiagonals?.includes(key))throw Error(msg);
      warnings.push(msg);
    }
  }
  if (i === 12) pos = [south()[0], west()[1]];
  if (i === 13) pos = north();
  if (i === 14) pos = pick((x, y) => y, (x, y) => x < 112, 6);
  return pos.map(v => (v + .5) / 3)
}
async function states(k, faces, dir, job, warnings) {
  const [base, shade0, ice0, w, ivory] = [
    ['#554464', '#f2c7b0', '#7cb0ba', 3.8, '#fffaf2'],
    ['#372839', '#edbd84', '#338a8c', 4.8, '#fff9ef'],
    ['#282327', '#cb9944', '#507c88', 4.5, '#fff4d7'],
    ['#362548', '#ff9268', '#298e99', 4.6, '#fff9ea'],
    ['#432c40', '#eac881', '#459985', 5.2, '#fff8e8'],
    ['#1c122d', '#80ffb7', '#fc59b9', 5.6, '#f5ffff'],
    ['#53312c', '#f7c18d', '#cb685e', 4.5, '#fff8dd'],
    ['#221f35', '#fbd154', '#5d85de', 5.9, '#f8fcff'],
    ['#51494d', '#d9c6a8', '#89b4ae', 3.8, '#fffaf1'],
    ['#253451', '#e8d589', '#53b8ad', 4.1, '#f5fffe'],
    ['#7167ac', '#d6daff', '#98b8fa', 3.6, '#fffdf9'],
    ['#212056', '#bed3ff', '#5186de', 4.3, '#fffefd'],
    ['#746684', '#f0dcc6', '#9aabc8', 4, '#fff4de'],
    ['#131331', '#b3d8ff', '#449cf5', 5.8, '#fffdfa'],
    ['#191e4d', '#b1c9fa', '#4d8bff', 5.1, '#fffaf6'],
    ['#4a487a', '#d5dcf8', '#84a4cf', 5, '#fff8ee']
  ][k];
  const ink = job.ink || base,
    gold = job.gold || '#ffce6d',
    rose = job.accent || (k === 13 ? '#ff8192' : '#ffafbf'),
    wine = job.ink || ink;
  const shade=job.gold||shade0, ice=job.accent||ice0;
  const blush=job.accent?'#'+job.accent.slice(1).match(/../g).map(v=>Math.round(199+parseInt(v,16)*.22).toString(16).padStart(2,'0')).join(''):'#ffdce9';
  const p = (d, f = ivory, b = w, c = ink) => '<path d="' + d + '" fill="' + f + '" stroke="' + c +
    '" stroke-width="' + b + '"/>';
  const line = (d, b = w, c = ink) => p(d, 'none', b, c);
  const dot = (x, y, r, f, b = 0, c = ink) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' +
    f + '" stroke="' + c + '" stroke-width="' + b + '"/>';
  const flower = (x, y, s, r = 0) => at(x, y, Array.from({
    length: 5
  }, (_, j) => at(0, 0, p('M0 1Q-11 -5 -6 -12Q-2 -16 0 -12Q4 -16 7 -11Q10 -5 0 1', rose, w * .47,
    wine), 72 * j)).join('') + dot(0, 0, 4.5, gold, 1.5, wine), r, s);
  const star = (x, y, s) => at(x, y, p(k === 15 ? 'M0 -11L9 0 0 11 -9 0Z' :
    'M0 -12Q1 -2 10 0Q1 2 0 12Q-1 2 -10 0Q-1 -2 0 -12', gold, 2.4), 0, s);
  const head = (i, x, y, s) => embed(faces[i], x - s / 2, y - s / 2, s);
  const states = Array(15);
  states[0] = [null, null];
  const bubble = k === 15 || k === 13 || k === 7 ? dot(0, 0, 20, k === 13 || k === 7 ? gold : blush, w) : p(
    'M-15 -15C-6 -26 11 -25 19 -13C28 1 19 20 3 21Q-9 22 -16 14L-25 15L-20 5Q-24 -5 -15 -15Z', blush,
    w);
  const q = bubble + line('M-8 -6C-7 -16 9 -15 8 -6Q8 -2 2 1Q0 2 0 4', k === 13 ? 6 : 5) + dot(0, 12, 3,
  ink);
  const mail = p('M-22 -15H22V15H-22Z', ivory, w) + line('M-21 14L-5 -2M21 14L5 -2', 2.6, ice) + p(
    'M-21 -14L0 3 21 -14Z', shade, 2.6) + flower(0, 3, .55);
  const busyCircle = line('M-50 0A50 50 0 0 0 0 50M50 0A50 50 0 0 0 0 -50', w + 3.2, ink) + line(
    'M-50 0A50 50 0 0 0 0 50M50 0A50 50 0 0 0 0 -50', 3.5, shade);
  const token = (x, y, s) => {
    if (job.motif === 'wave') return at(x,y,line('M-11 -3Q-6 -9 0 -3T11 -3M-11 4Q-6 -2 0 4T11 4',6,ink)+line('M-11 -3Q-6 -9 0 -3T11 -3M-11 4Q-6 -2 0 4T11 4',3,gold),0,s);
    if (job.motif === 'ring') return at(x,y,dot(0,0,10,gold,2.5)+dot(0,0,5,ice,2),0,s);
    if (job.motif === 'flower') return flower(x, y, s);
    if (job.motif === 'heart') return at(x, y, p('M0 11L-10 0C-17 -10 -4 -17 0 -8C5 -17 17 -10 10 0Z',
      rose, 2.7), 0, s);
    if (job.motif === 'crystal') return at(x, y, p('M0 -13L10 0 0 13 -10 0Z', ice, 2.7) + line('M0 -8V6',
      2, ivory), 0, s);
    if (job.motif === 'leaf') return at(x, y, p('M-8 10Q-14 -8 10 -12Q13 9 -8 10Z', rose, 2.7) + line(
      'M-8 10L4 -5', 2), 0, s);
    return star(x, y, s * 1.2);
  };
  const busyStars = token(0, -50, .75) + token(0, 50, .75) + star(50, 0, .8) + star(-50, 0, .8);
  const working = job.motif === 'flower' ? mail : dot(0, 0, 18, ivory, w) + token(0, 0, 1.1);
  states[3] = [
    [64, 64], t => at(64, 64, busyCircle, t * 180 / Math.PI) + head(2, 64, 64, 88) + at(64, 64, busyStars,
      t * 180 / Math.PI), 6
  ];
  const ring = (k === 11 || k === 1 || k === 4) ? p('M-31 0L0 -31 31 0 0 31Z', 'none', 8) + p('M-31 0L0 -31 31 0 0 31Z', 'none', 4,
    shade) : dot(0, 0, 30, 'none', w + 4) + dot(0, 0, 30, 'none', 4, shade);
  const cross = 'M0 -44V-12M0 12V44M-44 0H-12M12 0H44';
  states[4] = [
    [51, 77], t => head(4, 93, 35, 65) + at(51, 77, ring + line(cross, w + 6) + line(cross, 5, ivory) +
      dot(0, 0, 4, ink) + at(0, 0, star(30, 0, .77) + star(-30, 0, .77), t * 180 / Math.PI)), 7
  ];
  for (const [i, src] of Object.entries({
      1: 'A0',
      2: 'A1',
      5: 'A2',
      6: 'A3',
      7: 'A4',
      8: 'B0',
      9: 'B1',
      10: 'B2',
      11: 'B3',
      12: 'B4',
      13: 'B5',
      14: 'A5'
    })) {
    const b = raw(path.join(dir, src + '.png')),
      idx = +i;
    const img = await scale(b, 384).png().toBuffer();
    const pt = await targets(img, idx, job, warnings);
    const body = embed(img.toString('base64'), 0, 0, 128);
    if (idx === 1) states[idx] = [pt, t => body + at(102, 100 + 3 * Math.sin(t), q, 8 * Math.sin(t), .92),
      8];
    else if (idx === 2) states[idx] = [pt, t => body + at(100, 102 + 4 * Math.sin(t), working, -8 + 6 * Math
      .cos(t)), 6];
    else states[idx] = [pt, () => img];
  }
  return states;
}
const raw = f => fs.readFileSync(f),
  img64 = f => raw(f).toString('base64');
const txt = (x, y, s, n, c = '#21395b', w = 600, a = 'middle') => '<text x="' + x + '" y="' + y +
  '" text-anchor="' + a + '" font-family="Microsoft YaHei" font-weight="' + w + '" font-size="' + n +
  '" fill="' + c + '">' + s + '</text>';
const rect = (x, y, w, h, c, r = 16) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
  '" rx="' + r + '" fill="' + c + '"/>';
const sheet = (w, h, s, layers, dest) => sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' +
  w + '" height="' + h + '">' + s + '</svg>')).composite(layers).png().toFile(dest);
async function draw(s, k, t) {
  if (Buffer.isBuffer(s)) return s;
  const buf = svg(s, 384);
  if (k === 12) {
    const data = await sharp(buf).ensureAlpha().raw().toBuffer();
    for (let j = 0; j < data.length; j += 4) {
      let x = (j / 4) % 384,
        y = Math.floor(j / 1536),
        v = Math.sin(7 * x + 13 * y) * (4325.432);
      if (data[j + 3] && v - Math.floor(v) > .69)
        for (let c = 0; c < 3; c++) data[j + c] = Math.round(data[j + c] * .78 + 255 * .22);
    }
    return sharp(data, {
      raw: {
        width: 384,
        height: 384,
        channels: 4
      }
    }).png().toBuffer();
  }
  if (k === 14 || k === 4) {
    const src = await sharp(buf).ensureAlpha().raw().toBuffer();
    const data = Buffer.alloc(384 * 384 * 4);
    for (let y = 0; y < 384; y++)
      for (let x = 0; x < 384; x++) {
        const start = ((y - y % 3 + 1) * 384 + x - x % 3 + 1) * 4;
        data.writeUInt32LE(src.readUInt32LE(start), (y * 384 + x) * 4);
      }
    return sharp(data, {
      raw: {
        width: 384,
        height: 384,
        channels: 4
      }
    }).png().toBuffer();
  }
  return sharp(buf).png().toBuffer();
}
async function build(k, job, input, dir, cache) {
  const printFrames = {};
  const name = names[k],
    sub = path.join(dir, '光标');
  for (const d of [sub, dir + '/透明图片', cache]) fs.mkdirSync(d, {
    recursive: true
  });
  const master = path.join(input, 'master.png');
  const faces = Array.from({
    length: 6
  }, (_, i) => img64(path.join(cache, 'F' + i + '.png')));
  const warnings=[];
  const defs = await states(k, faces, cache, job, warnings);
  for(const msg of warnings)console.warn(msg);
  const pointer = await scale(master, 384).png().toBuffer();
  defs[0] = [await targets(pointer, 0), () => pointer];
  for (let i = 0; i < 15; i++) {
    const opt = job.hotspots?.[pads(k)]?.[keys[i]];
    if (opt) defs[i][0] = opt;
    const pt = defs[i][0];
    if (!Array.isArray(pt) || pt.length !== 2 || !pt.every(x => Number.isFinite(x) && x >= 0 && x < 128))
      throw Error('校准失败，请给 ' + name + ' ' + keys[i] + ' 指定 hotspots');
  }
  let layers = [],
    debug = [],
    data = [];
  const mix=(a,b,f)=>'#'+a.slice(1).match(/../g).map((x,i)=>Math.round(parseInt(x,16)*(1-f)+parseInt(b.slice(1+i*2,3+i*2),16)*f).toString(16).padStart(2,'0')).join('');
  const theme={motif:job.motif||'star',accent:job.accent||await require('./promo.cjs').accentFrom(master),ink:job.ink,gold:job.gold,
    portrait:(await scale(path.join(cache,'F0.png'),192).png().toBuffer()).toString('base64')};
  theme.ink=theme.ink||mix(theme.accent,'#121216',.74);
  theme.gold=theme.gold||mix(theme.accent,'#ffffff',.4);
  const dark=mix(theme.ink,'#111111',.25), mid=mix(theme.accent,dark,.60), tint=mix('#ffffff',theme.accent,.12);
  let art = rect(0, 0, 1320, 1030, mix('#ffffff',theme.accent,.06), 0) + txt(42, 50, 'WINDOWS    /    CURSOR STUDIO', 16,
    mid, 700, 'start') + txt(40, 109, job.heading + ' · ' + name.slice(3), Math.min(43, Math.floor(
    760 / (Array.from(job.title).length + 10))), dark, 700, 'start') + txt(1276, 104,
    '15 款光标    /    4 组动效    /    4 档尺寸', 21, mid, 600, 'end');
  for (const [i, [pt, fn, rate]] of defs.entries()) {
    const file = pads(i) + '-' + labels[i] + '-' + keys[i],
      count = rate ? 12 : 1;
    const hots = sizes.map(n => pt.map(v => Math.floor(v * n / 128)));
    let frames = [],
      preview = [],
      card;
    for (let j = 0; j < count; j++) {
      const b = i === 0 ? await scale(master, 384).png().toBuffer() : await draw(fn(tau * j / count), k, j);
      if (!j) {
        card = b;
        fs.writeFileSync(dir + '/透明图片/' + file + '.png', b);
      } {
        if (!j && pt) {
          for (let [index, n] of sizes.entries()) {
            const rgba = await scale(b, n).raw().toBuffer();
            const [x, y] = hots[index];
            let best = Infinity;
            for (let u = Math.max(0, x - 2); u <= Math.min(n - 1, x + 2); u++)
              for (let v = Math.max(0, y - 2); v <= Math.min(n - 1, y + 2); v++) {
                const a = rgba[4 * (v * n + u) + 3],
                  cost = (u - x) ** 2 + (v - y) ** 2 + (255 - a) / 512;
                if (a >= 118 && cost < best) {
                  best = cost;
                  hots[index] = [u, v]
                }
              }
          }
        }
        frames.push(await cur(b, hots));
        if (rate && [0, 4, 8].includes(j)) (printFrames[i] ??= {})[j] = b;
        preview.push((await scale(b, 96).png().toBuffer()).toString('base64'));
      }
    }
    const l = 42 + i % 5 * 250,
      y = 145 + Math.floor(i / 5) * 258;
    art += rect(l, y, 236, 244, '#fff') + txt(l + 22, y + 29, pads(i), 15, mid) + txt(l + 118, y +
      223, labels[i], 21, dark);
    if (rate) art += rect(l + 79, y + 5, 78, 23, tint, 10) + txt(l + 118, y + 22, '动态', 14, mid);
    layers.push({
      input: await sharp(card).resize(164, 164, {
        kernel: (k === 14 || k === 4) ? 'nearest' : 'lanczos3'
      }).png().toBuffer(),
      left: l + 36,
      top: y + 30
    });
    const sm = await scale(card, 48).png().toBuffer();
    layers.push({
      input: sm,
      left: 63 + i * 82,
      top: 943
    });
    {
      const actual = file + (rate ? '.ani' : '.cur');
      fs.writeFileSync(sub + '/' + actual, rate ? ani(frames, rate) : frames[0]);
      data.push({
        label: labels[i],
        file: actual,
        hots,
        rate: rate || 0,
        frames: preview,
        poster: (await sharp(card).resize(176, 176, {
          kernel: (k === 14 || k === 4) ? 'nearest' : 'lanczos3'
        }).png().toBuffer()).toString('base64')
      });
    } {
      let [hx, hy] = pt;
      const marker = '<circle cx="' + hx + '" cy="' + hy +
        '" r="2.4" fill="none" stroke="#f00" stroke-width=".7"/><circle cx="' + hx + '" cy="' + hy +
        '" r=".5" fill="#f00"/>';
      debug.push({
        input: card,
        left: i % 5 * 384,
        top: Math.floor(i / 5) * 384
      }, {
        input: svg(marker),
        left: i % 5 * 384,
        top: Math.floor(i / 5) * 384
      });
    }
  }
  art += rect(42, 920, 1236, 94, dark);
  await sheet(1320, 1030, art, layers, dir + '/套装预览.png');
  await sheet(1920, 1152, rect(0, 0, 1920, 1152, '#ddd'), debug, cache + '/marker.png');
  fs.writeFileSync(path.join(cache, 'data.json'), JSON.stringify({
    theme, name,
    data
  }));
  return { printFrames, theme, name, data, warnings };
}
module.exports = {
  build
};
