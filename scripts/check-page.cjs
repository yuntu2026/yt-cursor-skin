const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert');
const test = file => {
  const src = fs.readFileSync(file, 'utf8').split('<script>')[1].split('</script>')[0];
  const e = {},
    box = () => ({
      style: {},
      children: [],
      classList: {
        toggle: () => true
      },
      append(b) {
        this.children.push(b)
      },
      querySelector() {
        return this.im ??= box()
      },
      getContext() {
        return {
          drawImage() {}
        }
      },
      toDataURL() {
        return 'data:image/png;base64,test'
      },
      setAttribute(k, v) {
        this[k] = v
      },
      click() {
        this.onclick({
          target: this
        })
      }
    }),
    q = k => e[k] ??= box();
  let timeout, timer, time = 0;
  const ctx = {
    document: {
      body: box(),
      createElement: box,
      querySelector: q
    },
    window: {},
    Image: class {
      complete = true;
      naturalWidth = 96
    },
    setTimeout: f => timeout = f,
    setInterval: f => timer = f,
    performance: {
      now: () => time
    }
  };
  vm.runInNewContext(src, ctx);
  assert.equal(q('main').children.length, 15);
  assert.equal(q('#size').children.length, 4);
  for (const b of q('nav').children) {
    b.click();
    for (const size of q('#size').children) {
      size.click();
      for (const [i, c] of q('main').children.entries()) {
        c.click();
        time += 200;
        timer();
        assert(q('#title').textContent.endsWith(size.textContent));
        assert(q('#zone').style.cursor.match(/\) \d+ \d+, auto$/));
      }
    }
  }
  q('#auto').click();
  q('#zone').onpointerover({
    target: {
      tagName: 'INPUT'
    }
  });
  assert(q('#title').textContent.includes('文本选择'));
  q('#zone').onpointerover({
    target: {
      id: 'send'
    }
  });
  assert(q('#title').textContent.includes('链接选择'));
  q('#send').click();
  assert(q('#title').textContent.includes('忙碌'));
  timeout();
  q('#theme').click();
  q('#dot').click();
  assert(q('#hint').textContent.includes('点中'));
  console.log('PASS', file)
};
module.exports = test;
