const {
  fs,
  path,
  JSZip,
  assets
} = require('./runtime.cjs');
const {
  execFileSync
} = require('node:child_process');
const checkPage = require('./check-page.cjs');

function run(program, args) {
  return execFileSync(program, args, {
    stdio: 'inherit',
    windowsHide: true,
    timeout: 120000
  });
}

function win() {
  if (process.platform !== 'win32') throw Error('需要 Windows 和 .NET Framework 4.x 才能生成并验证可执行安装包。');
  const win = process.env.SystemRoot;
  const compiler = ['Framework', 'Framework64'].map(x => path.join(win, 'Microsoft.NET', x, 'v4.0.30319',
    'csc.exe')).find(x => fs.existsSync(x));
  if (!compiler) throw Error('未找到 .NET Framework 4.x C# 编译器。');
  return {
    compiler
  };
}

function compile(cache) {
  const {
    compiler
  } = win();
  const common = ['/nologo', '/optimize+', '/reference:System.Windows.Forms.dll'];
  const src = path.join(assets, 'CursorSetup.cs');
  for (const [name, mode] of [
      ['一键安装', []],
      ['一键还原', ['/define:RESTORE']],
      ['setup-test', ['/define:TEST']]
    ]) {
    run(compiler, [...common, name === 'setup-test' ? '/target:exe' : '/target:winexe', ...mode, '/out:' +
      path.join(cache, name + '.exe'), src
    ]);
  }
}

function page(sets, folder, job) {
  const f = path.join(folder, '光标试用.html');
  const template = fs.readFileSync(path.join(assets, 'preview.html'), 'utf8');
  const data = JSON.stringify(sets).replaceAll('<', '\\u003c');
  fs.writeFileSync(f, template.replaceAll('{{title}}', () => job.heading).replace('/*payload*/', () => data));
  checkPage(f);
}

function installKit(set, dir, job, bin) {
  page([set], dir, job);
  for (const name of ['一键安装.exe', '一键还原.exe']) fs.copyFileSync(path.join(bin, name), path.join(dir, name));
  fs.copyFileSync(path.join(assets, '使用说明.txt'), path.join(dir, '使用说明.txt'));
  // --check never edits settings or creates an installation directory.
  run(path.join(dir, '一键安装.exe'), ['--check']);
}

function verify(folder, dirs, cache) {
  run(path.join(cache, 'setup-test.exe'), [cache, ...dirs.map(d => path.join(d, '光标'))]);
}
async function archive(dir, zipPath) {
  const zip = new JSZip();
  const add = (current, folder) => {
    for (const f of fs.readdirSync(current, {
        withFileTypes: true
      })) {
      const full = path.join(current, f.name);
      if (f.isDirectory()) add(full, folder.folder(f.name));
      else if (f.isFile()) folder.file(f.name, fs.readFileSync(full));
      else throw Error('打包不支持符号链接');
    }
  };
  add(dir, zip.folder(path.basename(dir)));
  const buf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: {
      level: 5
    }
  });
  await JSZip.loadAsync(buf, {
    checkCRC32: true
  });
  fs.writeFileSync(zipPath, buf, {
    flag: 'wx'
  });
}
module.exports = {
  compile,
  page,
  installKit,
  verify,
  archive
};
