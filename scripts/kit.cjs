const {
  fs,
  path,
  assets,
  styles,
  names
} = require('./runtime.cjs');
const {
  build
} = require('./render.cjs'), prepare = require('./slice.cjs'), validate = require('./validate.cjs'), pack =
  require('./pack.cjs');
const [mode, where] = process.argv.slice(2);
if (!['plan', 'build'].includes(mode) || !where) throw Error('node kit.cjs plan|build 工程目录');
const work = path.resolve(where);
const job = JSON.parse(fs.readFileSync(path.join(work, 'job.json'), 'utf8').replace(/^\uFEFF/, ''));
for (const field of ['character', 'skin', 'identity', 'prop'])
  if (typeof job[field] !== 'string' || !job[field].trim()) throw Error('请补全 job.json 的 ' + field);
if (!Array.isArray(job.styles) || !job.styles.length || job.styles.some(id => !Number.isInteger(id) || id <
    1 || id > 6)) throw Error('styles 须为 1 到 6 的整数数组');
for (const flag of ['gold', 'ink', 'accent'])
  if (job[flag] && !/^#[a-f0-9]{6}$/i.test(job[flag])) throw Error('颜色须为 #RRGGBB');
const selected = [...new Set(job.styles.map(i => i - 1))];
job.motif ??= 'star';
if (!['star', 'heart', 'crystal', 'leaf', 'flower'].includes(job.motif)) throw Error('不支持的 motif');
job.title = job.character + ' · ' + job.skin;
job.heading = job.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const base = Array.from(job.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')).slice(0, 36).join('').trim()
  .replace(/[. ]+$/, '') + '-光标';
const sid = k => names[k].slice(0, 2);
const input = k => path.join(work, 'input', sid(k));

function prompts(k) {
  const common = job.title + '\n' + job.identity + '\n' + styles.symbols[k] +
    '\n优先遵守角色原本的发色、瞳色、毛色、服装和物种。分格图的神态与姿势以每格具体动作为准。';
  return {
    master: common + '\n' + styles.styles[k] + '\n' + styles.master,
    F: common + '\n' + styles.poses.replace('{{prop}}', () => job.prop),
    A: common + '\n' + styles.common + '\n' + styles.A,
    B: common + '\n' + styles.common + '\n' + styles.B
  };
}

function plan() {
  for (const k of selected) {
    const location = input(k);
    fs.mkdirSync(location, {
      recursive: true
    });
    for (const [key, prompt] of Object.entries(prompts(k))) fs.writeFileSync(path.join(location, key +
      '.txt'), prompt);
    console.log(names[k], location);
  }
}
async function main() {
  if (mode === 'plan') return plan();
  for (const k of selected)
    for (const key of ['master', 'F', 'A', 'B']) {
      if (!fs.existsSync(path.join(input(k), key + '.png'))) throw Error('缺少图稿 ' + names[k] + ' ' + key +
        '.png');
    }
  const dir = fs.mkdtempSync(path.join(work, 'run-')),
    cache = path.join(dir, 'qa'),
    out = path.join(dir, base);
  fs.mkdirSync(cache);
  fs.mkdirSync(out);
  console.log('BUILD', dir);
  const sets = [],
    dirs = [];
  pack.compile(cache);
  for (const k of selected) {
    const qa = path.join(cache, sid(k)),
      dest = path.join(out, names[k]);
    await prepare(input(k), qa);
    const set = await build(k, job, input(k), dest, qa);
    validate(path.join(dest, '光标'), set.data);
    pack.installKit(set, dest, job, cache);
    sets.push(set);
    dirs.push(dest);
  }
  pack.verify(out, dirs, cache);
  if (sets.length > 1) pack.page(sets, out, job);
  for (const d of dirs) await pack.archive(d, path.join(dir, base + '-' + path.basename(d) + '.zip'));
  if (sets.length > 1) await pack.archive(out, path.join(dir, base + '-合集.zip'));
  console.log('PASS', sets.length * 15, '枚光标，输出目录', dir);
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1
});
