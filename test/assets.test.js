const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file));
const source = fs.readdirSync(path.join(root, 'lambda')).filter((file) => file.endsWith('.js'))
  .map((file) => read(`lambda/${file}`)).join('\n');

test('every intent in the voice model has a handler', () => {
  const { languageModel } = JSON.parse(read('skill-package/interactionModels/custom/en-US.json')).interactionModel;
  assert.ok(languageModel.invocationName.split(' ').length >= 2);
  for (const { name } of languageModel.intents) assert.ok(source.includes(`'${name}'`), name);
});

test('the README lists every question in the voice model', () => {
  const { intents } = JSON.parse(read('skill-package/interactionModels/custom/en-US.json')).interactionModel.languageModel;
  const readme = read('README.md').toString();
  for (const sample of intents.flatMap((i) => i.samples)) assert.ok(readme.includes(`"${sample}"`), sample);
});

test('skill manifest is valid JSON with an en-US locale', () => {
  assert.ok(JSON.parse(read('skill-package/skill.json')).manifest.publishingInformation.locales['en-US'].name);
});

test('every sound the skill plays is MPEG-2 Layer III, 48 kbps, 24 kHz', () => {
  const files = [...new Set([...source.matchAll(/soundTag\('([^']+)'\)/g)].map((m) => m[1]))];
  assert.equal(files.length, 5);
  for (const file of files) {
    const mp3 = read(`sounds/${file}`);
    // Skip an ID3v2 tag: 10-byte header, then a size stored 7 bits per byte.
    const start = mp3.toString('latin1', 0, 3) === 'ID3'
      ? 10 + mp3.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0) : 0;
    const header = mp3.readUInt32BE(start);
    assert.equal(header >>> 17, 0b111111111111001, `${file}: MPEG-2 Layer III`);
    assert.equal((header >>> 12) & 0xf, 6, `${file}: 48 kbps`);
    assert.equal((header >>> 10) & 3, 1, `${file}: 24 kHz`);
  }
});
