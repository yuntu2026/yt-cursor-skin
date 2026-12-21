const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const assets = path.join(__dirname, '../assets');
const styles = require('../assets/styles.json');

function dependency(name) {
  const dirs = [__dirname, path.dirname(process.execPath), path.join(os.homedir(),
    '.cache/codex-runtimes/codex-primary-runtime/dependencies/node')];
  try {
    return require(require.resolve(name, {
      paths: dirs
    }))
  } catch (e) {
    throw new Error('需要 Node.js 和兼容的 ' + name + ' 模块。' + e.message)
  }
}
module.exports = {
  fs,
  path,
  assets,
  styles,
  names: styles.names,
  sharp: dependency('sharp'),
  JSZip: dependency('jszip')
};
