const {
  sharp,
  fs,
  path
} = require('./runtime.cjs');
async function inspect(file) {
  const meta = await sharp(file).metadata();
  if (!meta.hasAlpha || meta.width < 128 || meta.height < 128) throw Error(file + ' 需要透明 PNG，长宽至少为 128 像素');
  const {
    data,
    info: {
      width: w,
      height: h
    }
  } = await sharp(file).toColourspace('srgb').ensureAlpha().raw().toBuffer({
    resolveWithObject: true
  });
  if (data.filter((n, i) => i % 4 === 3 && n < 60).length < w * h * .05) throw Error(file + ' 缺少有效透明区域');
  if (!data.some((n, i) => i % 4 === 3 && n > 160)) throw Error(file + ' 全透明');
  return {
    data,
    w,
    h
  };
}
// Connected regions give the true bounding boxes even with uneven gutters.
async function split(file, kind, cache) {
  const {
    data,
    w,
    h
  } = await inspect(file);
  const seen = new Uint8Array(w * h),
    stack = new Int32Array(w * h),
    boxes = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || data[4 * i + 3] < 80) continue;
    let top = 0,
      size = 0,
      x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0;
    seen[i] = 1;
    stack[top++] = i;
    while (top) {
      const j = stack[--top],
        x = j % w,
        y = Math.floor(j / w);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      size++;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          let at = j + dy * w + dx;
          if (x + dx >= 0 && x + dx < w && at >= 0 && at < w * h && !seen[at] && data[at * 4 + 3] >= 80) {
            seen[at] = 1;
            stack[top++] = at;
          }
        }
    }
    if (size > w * h * .002) boxes.push({
      x0,
      y0,
      x1,
      y1,
      size
    });
  }
  const slots = Array.from({
    length: 6
  }, () => []);
  for (const b of boxes) {
    const j = Math.floor((b.x0 + b.x1) / w) + 2 * Math.floor((b.y0 + b.y1) * 1.5 / h);
    slots[j].push(b);
  }
  for (let i = 0; i < 6; i++) {
    const slot = slots[i],
      dest = path.join(cache, kind + i + '.png');
    const fix = path.join(path.dirname(file), 'fix', kind + i + '.png');
    if (fs.existsSync(fix)) {
      await inspect(fix);
      fs.copyFileSync(fix, dest);
      continue;
    }
    if (!slot.length || slot.some(b => b.x1 - b.x0 > w * .56 || b.y1 - b.y0 > h * .39) || Math.max(...slot
        .map(b => b.size)) < w * h * .011)
      throw Error(file + ' ' + kind + i + ' 缺图或越格。重做该图集或单独补 fix/' + kind + i + '.png');
    const left = Math.max(0, Math.min(...slot.map(b => b.x0)) - 3),
      top = Math.max(0, Math.min(...slot.map(b => b.y0)) - 3);
    const width = Math.min(w, Math.max(...slot.map(b => b.x1)) + 4) - left,
      height = Math.min(h, Math.max(...slot.map(b => b.y1)) + 4) - top;
    await sharp(file).extract({
      left,
      top,
      width,
      height
    }).png().toFile(dest);
  }
}
module.exports = async function prepare(input, cache) {
  fs.mkdirSync(cache, {
    recursive: true
  });
  await inspect(path.join(input, 'master.png'));
  for (const k of ['F', 'A', 'B']) await split(path.join(input, k + '.png'), k, cache);
};
