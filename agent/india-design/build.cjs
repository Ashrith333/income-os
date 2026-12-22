'use strict';
// Produce a standalone design preview. No Android packaging, credentials or calls.
const fs = require('node:fs');
const path = require('node:path');
function build() {
  const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
  const dictionary = Object.create(null);
  for (const line of read('copy.txt').trimEnd().split(/\r?\n/)) {
    const [key, ...copy] = line.split('|');
    if (!/^[a-zA-Z]+$/.test(key) || Object.hasOwn(dictionary,key) ||
        copy.length !== 4 || copy.some(s => !s.trim() || /[<>]/.test(s))) {
      throw new Error('Check the four draft translations for '+key);
    }
    dictionary[key] = copy;
  }
  const template = read('phone.html.in');
  if (template.split('LANG_DATA').length !== 2) throw new Error('Expected a single language slot');
  return template.replace('LANG_DATA', () => JSON.stringify(dictionary, null, 0));
}
module.exports = build;
if (require.main === module) process.stdout.write(build());
