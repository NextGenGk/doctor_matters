import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(
  path.join('d:\\aurasutra-v1\\doctor_matters\\mobile\\src\\lib\\livekitConfig.ts'),
  'utf8'
);
const jsSrc = src
  .replace(/export function resolveLiveKitServerUrl\(\s*rawValue\?: string\s*\): string \| null/, 'function resolveLiveKitServerUrl(rawValue)')
  .replace(/let parsed: URL;/, 'let parsed;')
  + '\nreturn resolveLiveKitServerUrl;';
const resolveLiveKitServerUrl = new Function(jsSrc)();

test('resolveLiveKitServerUrl rejects missing, empty, whitespace, invalid, http, ws, and credential URLs', () => {
  assert.equal(resolveLiveKitServerUrl(undefined), null);
  assert.equal(resolveLiveKitServerUrl(''), null);
  assert.equal(resolveLiveKitServerUrl('   \t\n '), null);
  assert.equal(resolveLiveKitServerUrl('not-a-url'), null);
  assert.equal(resolveLiveKitServerUrl('http://livekit.example.com'), null);
  assert.equal(resolveLiveKitServerUrl('https://livekit.example.com'), null);
  assert.equal(resolveLiveKitServerUrl('ws://livekit.example.com'), null);
  assert.equal(resolveLiveKitServerUrl('wss://user:pass@livekit.example.com'), null);
  assert.equal(resolveLiveKitServerUrl('wss://'), null);
});

test('resolveLiveKitServerUrl accepts and normalizes valid wss:// URLs', () => {
  assert.equal(resolveLiveKitServerUrl('  wss://prod-app.livekit.cloud  '), 'wss://prod-app.livekit.cloud');
  assert.equal(resolveLiveKitServerUrl('wss://prod-app.livekit.cloud/'), 'wss://prod-app.livekit.cloud');
  assert.equal(resolveLiveKitServerUrl('wss://lk.aurasutra.org:7880'), 'wss://lk.aurasutra.org:7880');
});
