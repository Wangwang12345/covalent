const path = require('path');
const fs = require('fs');
const sh = require('./covalent/lib/exec');
const root = path.join(__dirname, 'covalent', 'data', 'workspaces');
const d = path.join(root, fs.readdirSync(root)[0]);
const cmds = [
  'pwd && ls',
  'wc -c index.html assets/styles.css | tail -1',
  'grep -c "<section" index.html',
  'ls -R',
  'mkdir -p x/y',
  'ls',
];
const out = cmds.map((c) => '$ ' + c + '\n' + sh.run(d, c).out + '\n(exit ' + sh.run(d, c).code + ')\n----');
fs.rmSync(path.join(d, 'x'), { recursive: true, force: true });
fs.writeFileSync(path.join(__dirname, 'shex.txt'), 'dir=' + d + '\n' + out.join('\n'), 'utf8');
