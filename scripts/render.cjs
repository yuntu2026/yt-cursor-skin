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
async function targets(img, i) {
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
  if (i === 12) pos = [south()[0], west()[1]];
  if (i === 13) pos = north();
  if (i === 14) pos = pick((x, y) => y, (x, y) => x < 112, 6);
  return pos.map(v => (v + .5) / 3)
}
async function states(k, faces, dir, job) {
  const [base, shade, ice, w, ivory] = [
    ['#7167ac', '#d6daff', '#98b8fa', 3.6, '#fffdf9'],
    ['#212056', '#bed3ff', '#5186de', 4.3, '#fffefd'],
    ['#746684', '#f0dcc6', '#9aabc8', 4, '#fff4de'],
    ['#131331', '#b3d8ff', '#449cf5', 5.8, '#fffdfa'],
    ['#191e4d', '#b1c9fa', '#4d8bff', 5.1, '#fffaf6'],
    ['#4a487a', '#d5dcf8', '#84a4cf', 5, '#fff8ee']
  ][k];
  const ink = job.ink || base,
    gold = job.gold || '#ffce6d',
    rose = job.accent || (k === 3 ? '#ff8192' : '#ffafbf'),
    wine = job.ink || ink;
  const p = (d, f = ivory, b = w, c = ink) => '<path d="' + d + '" fill="' + f + '" stroke="' + c +
    '" stroke-width="' + b + '"/>';
  const line = (d, b = w, c = ink) => p(d, 'none', b, c);
  const dot = (x, y, r, f, b = 0, c = ink) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' +
    f + '" stroke="' + c + '" stroke-width="' + b + '"/>';
  const flower = (x, y, s, r = 0) => at(x, y, Array.from({
    length: 5
  }, (_, j) => at(0, 0, p('M0 1Q-11 -5 -6 -12Q-2 -16 0 -12Q4 -16 7 -11Q10 -5 0 1', rose, w * .47,
    wine), 72 * j)).join('') + dot(0, 0, 4.5, gold, 1.5, wine), r, s);
  const star = (x, y, s) => at(x, y, p(k === 5 ? 'M0 -11L9 0 0 11 -9 0Z' :
    'M0 -12Q1 -2 10 0Q1 2 0 12Q-1 2 -10 0Q-1 -2 0 -12', gold, 2.4), 0, s);
  const head = (i, x, y, s) => embed(faces[i], x - s / 2, y - s / 2, s);
  const states = Array(15);
  states[0] = [null, null];
  const bubble = k === 5 || k === 3 ? dot(0, 0, 20, k === 3 ? gold : '#ffe2e6', w) : p(
    'M-15 -15C-6 -26 11 -25 19 -13C28 1 19 20 3 21Q-9 22 -16 14L-25 15L-20 5Q-24 -5 -15 -15Z', '#ffdce9',
    w);
  const q = bubble + line('M-8 -6C-7 -16 9 -15 8 -6Q8 -2 2 1Q0 2 0 4', k === 3 ? 6 : 5) + dot(0, 12, 3,
  ink);
  const mail = p('M-22 -15H22V15H-22Z', ivory, w) + line('M-21 14L-5 -2M21 14L5 -2', 2.6, ice) + p(
    'M-21 -14L0 3 21 -14Z', shade, 2.6) + flower(0, 3, .55);
  const busyCircle = line('M-50 0A50 50 0 0 0 0 50M50 0A50 50 0 0 0 0 -50', w + 3.2, ink) + line(
    'M-50 0A50 50 0 0 0 0 50M50 0A50 50 0 0 0 0 -50', 3.5, shade);
  const token = (x, y, s) => {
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
  const ring = k === 1 ? p('M-31 0L0 -31 31 0 0 31Z', 'none', 8) + p('M-31 0L0 -31 31 0 0 31Z', 'none', 4,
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
    const pt = await targets(img, idx);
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
  if (k === 2) {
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
  if (k === 4) {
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
  const name = names[k],
    sub = path.join(dir, '光标');
  for (const d of [sub, dir + '/透明图片', cache]) fs.mkdirSync(d, {
    recursive: true
  });
  const master = path.join(input, 'master.png');
  const faces = Array.from({
    length: 6
  }, (_, i) => img64(path.join(cache, 'F' + i + '.png')));
  const defs = await states(k, faces, cache, job);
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
  let art = rect(0, 0, 1320, 1030, '#eff2f9', 0) + txt(42, 50, 'WINDOWS    /    CURSOR STUDIO', 16,
    '#526b98', 700, 'start') + txt(40, 109, job.heading + ' · ' + name.slice(3), Math.min(43, Math.floor(
    760 / (Array.from(job.title).length + 10))), '#192d51', 700, 'start') + txt(1276, 104,
    '15 款光标    /    4 组动效    /    4 档尺寸', 21, '#526b98', 600, 'end');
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
        preview.push((await scale(b, 96).png().toBuffer()).toString('base64'));
      }
    }
    const l = 42 + i % 5 * 250,
      y = 145 + Math.floor(i / 5) * 258;
    art += rect(l, y, 236, 244, '#fff') + txt(l + 22, y + 29, pads(i), 15, '#6380a8') + txt(l + 118, y +
      223, labels[i], 21);
    if (rate) art += rect(l + 79, y + 5, 78, 23, '#e8edfc', 10) + txt(l + 118, y + 22, '动态', 14, '#435697');
    layers.push({
      input: await sharp(card).resize(164, 164, {
        kernel: k === 4 ? 'nearest' : 'lanczos3'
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
          kernel: k === 4 ? 'nearest' : 'lanczos3'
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
  art += rect(42, 920, 1236, 94, '#252e47');
  await sheet(1320, 1030, art, layers, dir + '/套装预览.png');
  await sheet(1920, 1152, rect(0, 0, 1920, 1152, '#ddd'), debug, cache + '/marker.png');
  fs.writeFileSync(path.join(cache, 'data.json'), JSON.stringify({
    name,
    data
  }));
  return {
    name,
    data
  };
}
module.exports = {
  build
};
