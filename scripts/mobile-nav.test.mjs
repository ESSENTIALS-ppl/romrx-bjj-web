// +BJJ landing, signed-in navigation, Home Screen branding and shared score bands.
import { readFileSync, writeFileSync, mkdtempSync, existsSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(ROOT, p), 'utf8');
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', n, name); };
const app = src('src/App.tsx');
const layout = src('src/components/Layout.tsx');

ok('signed-in default and legacy My Body routes land on My Game', () => {
  assert.match(app, /path="\/dashboard" element=\{<Navigate to="\/dashboard\/my-game" replace \/>\}/);
  assert.match(app, /path="\/dashboard\/my-game"\s+element=\{<MyGame \/>\}/);
  assert.match(app, /path="\/dashboard\/my-body"\s+element=\{<LegacyBodyRedirect \/>\}/);
  assert.match(app, /path="\/my-body"\s+element=\{<LegacyBodyRedirect \/>\}/);
  assert.match(app, /pathname: '\/dashboard\/my-game'/);
});

ok('post-login, payment and results redirects go to My Game', () => {
  for (const p of ['src/pages/Login.tsx', 'src/pages/PaymentSuccess.tsx', 'src/pages/ResultsPreview.tsx']) {
    assert.match(src(p), /navigate\('\/dashboard\/my-game', \{ replace: true \}\)/, p);
    assert.doesNotMatch(src(p), /\/dashboard\/my-body/, p);
  }
});

ok('legacy My Body page and its radar graph are removed', () => {
  assert.equal(existsSync(join(ROOT, 'src/pages/MyBody.tsx')), false);
  assert.equal(existsSync(join(ROOT, 'src/lib/radarSide.ts')), false);
  assert.doesNotMatch(app, /pages\/MyBody/);
  assert.doesNotMatch(src('src/pages/MyGame.tsx'), /<RadarChart|<Radar\b/);
});

ok('signed-in header uses ROMRx +BJJ', () => {
  assert.match(layout, />\s*ROMRx \+BJJ\s*</);
  const walk = (d) => readdirSync(join(ROOT, d)).flatMap((f) => {
    const p = join(d, f);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
  });
  for (const p of walk('src').filter((p) => /\.(tsx?|jsx?|html)$/.test(p))) {
    assert.doesNotMatch(src(p), /ROMRx\s*(?:·|&middot;|\\u00[bB]7)\s*(?:BJJ|\{)/, p);
  }
});

ok('My Body nav links to ROMRx Base', () => {
  assert.match(layout, /to: 'https:\/\/romrx\.io\/app',[\s\S]*?label: 'My Body',[\s\S]*?external: true/);
  assert.match(layout, /<a key=\{to\} href=\{to\}/);
  assert.doesNotMatch(layout, /to: '\/dashboard\/my-body'/);
});

ok('My Coach and My School stay visible and show Coming Soon', () => {
  assert.match(layout, /to: '\/dashboard\/my-coach', icon: UserCheck, label: 'My Coach', comingSoon: true/);
  assert.match(layout, /to: '\/dashboard\/my-school', icon: Building2, label: 'My School', comingSoon: true/);
  assert.match(layout, /mobile \? 'Coming Soon' : 'Soon'/);
  assert.match(app, /path="\/dashboard\/my-coach"\s+element=\{<ComingSoon title="My Coach"/);
  assert.match(app, /path="\/dashboard\/my-school"\s+element=\{<ComingSoon title="My School"/);
  assert.match(src('src/components/ComingSoon.tsx'), />Coming Soon</);
});

ok('mobile menu is accessible and desktop navigation is a single row', () => {
  assert.match(layout, /aria-expanded=\{menuOpen\}/);
  assert.match(layout, /aria-controls="mobile-navigation"/);
  assert.match(layout, /'Open navigation menu'/);
  assert.match(layout, /min-w-\[44px\] min-h-\[44px\]/);
  assert.match(layout, /hidden md:flex flex-nowrap/);
  assert.match(layout, /e\.key === 'Escape'/);
  for (const p of ['src/components/Layout.tsx', 'src/components/ComingSoon.tsx']) {
    assert.equal(src(p).includes('\u2014'), false, p);
  }
});

ok('Home Screen labels, manifest and icons', () => {
  const manifest = JSON.parse(src('public/site.webmanifest'));
  assert.equal(manifest.name, 'ROMRx +BJJ');
  assert.equal(manifest.short_name, 'ROMRx +BJJ');
  for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    const b = readFileSync(join(ROOT, 'public', name));
    assert.equal(b.subarray(1, 4).toString(), 'PNG');
    assert.equal(b.readUInt32BE(16), size);
    assert.equal(b.readUInt32BE(20), size);
    if (name === 'apple-touch-icon.png') assert.equal(b[25], 2, 'Apple icon must be RGB without alpha');
    else assert.ok(manifest.icons.some((i) => i.src === '/' + name && i.sizes === size + 'x' + size));
  }
  const html = ['index.html', 'technique-preview.html', ...readdirSync(join(ROOT, 'public')).filter((f) => f.endsWith('.html')).map((f) => 'public/' + f)];
  for (const p of html) {
    const head = src(p).split(/<\/head>/i)[0];
    assert.match(head, /<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png"\s*\/?>/, p);
    assert.match(head, /<meta name="apple-mobile-web-app-title" content="ROMRx \+BJJ"\s*\/?>/, p);
    assert.match(head, /<link rel="manifest" href="\/site\.webmanifest"\s*\/?>/, p);
  }
});

const tmp = mkdtempSync(join(tmpdir(), 'mobile-nav-'));
async function load(rel) {
  const out0 = ts.transpileModule(src(rel), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const out = out0.replace(/from '\.\/(mobilityBands|lumbarFlag|hipFlexCutoverState)'/g, "from './src_lib_$1.mjs'");
  const f = join(tmp, rel.replace(/[\/]/g, '_').replace(/\.ts$/, '.mjs'));
  writeFileSync(f, out);
  return import(pathToFileURL(f).href);
}
await load('src/lib/lumbarFlag.ts');
const st = await load('src/lib/hipFlexCutoverState.ts');
st.setHipFlexScoredAtMs(Date.parse('2026-11-03T00:00:00Z'));
const mb = await load('src/lib/mobilityBands.ts');
const rd = await load('src/lib/readiness.ts');

ok('shared locked scoring: 86/100 with one low joint remains Needs focus', () => {
  // The /100 value is an average; the band is the worst joint (Base Fix A).
  // This characterizes the existing locked rule and does not change it.
  const a = { assessed_at: '2026-12-20T12:00:00Z', hip_er_l: 23, hip_er_r: 23, hip_ir_l: 24, hip_ir_r: 24,
    hip_abd_l: 40, hip_abd_r: 40, hip_flex_l: 70, hip_flex_r: 70, shoulder_er_l: 85, shoulder_er_r: 85,
    shoulder_flex_l: 141, shoulder_flex_r: 141, ankle_df_l: 6.1, ankle_df_r: 6.1,
    cervical_rot_l: 70, cervical_rot_r: 70, cervical_lat_l: 37, cervical_lat_r: 37,
    cervical_flex: 39, cervical_ext: 48 };
  assert.equal(rd.computePRS(a), 100);
  assert.equal(rd.readinessBand(a), 3);
  // Use two measured joints for a controlled example.
  const two = { assessed_at: a.assessed_at, hip_flex_l: 70, hip_flex_r: 70, shoulder_flex_l: 141 * 0.73, shoulder_flex_r: 141 };
  assert.equal(rd.computePRS(two), 86);
  assert.equal(rd.readinessBand(two), 1);
  assert.equal(rd.readinessBand({ ...a, hip_flex_l: 65 }), 2);
  for (const p of ['src/pages/ResultsPreview.tsx', 'src/pages/Settings.tsx']) {
    assert.match(src(p), /readinessBand\(a\)/, p);
  }
  assert.doesNotMatch(src('src/pages/MyGame.tsx'), /readinessBand|overallBandForAssessment|computePRS/);
});

console.log('\nmobile-nav: ' + n + ' checks passed');
