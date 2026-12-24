// Costruisce un sito vero con Eleventy e controlla i file scritti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Eleventy from '@11ty/eleventy';
import sitoanorma, { saEmbed, saScript } from '../dist/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));

async function build(files, options, config = {}) {
  const dir = mkdtempSync(join(root, '.prova-'));
  try {
    mkdirSync(join(dir, 'in'));
    for (const [f, t] of Object.entries(files)) writeFileSync(join(dir, 'in', f), t);
    const e = new Eleventy(join(dir, 'in'), join(dir, 'out'), { quietMode: true, configPath: false, config: (c) => { c.addPlugin(sitoanorma, options); }, ...config });
    await e.write();
    const read = (f) => readFileSync(join(dir, 'out', f), 'utf8');
    return { index: read('index.html'), assets: readdirSync(join(dir, 'out', '_sitoanorma')) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const LAYOUT = (b) => `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>x</title></head><body>${b}</body></html>`;

test('sito con Liquid: banner, tracker bloccati, shortcode, file copiati', async () => {
  const { index, assets } = await build(
    { 'index.html': LAYOUT(`<script async src="https://www.googletagmanager.com/gtag/js?id=G-T1"></script>{% saScript "analytics", "https://terzi.example/a.js", "statistiche" %}{% saInline "marketing", "pixel" %}window.x=1{% endsaInline %}{% saEmbed "youtube", "abcd1234", "Video" %}{% saPreferences "Gestisci" %}`) },
    { consentMode: true, config: { policyVersion: '1', services: [{ id: 'statistiche', name: 'S', category: 'analytics' }, { id: 'pixel', name: 'P', category: 'marketing' }] } },
  );
  assert.match(index, /<meta charset="utf-8"><script id="sitoanorma-consent">window\.legalConsentConfig/);
  assert.match(index, /data-legal-src="https:\/\/www\.googletagmanager/);
  assert.match(index, /<script type="text\/plain" data-legal-category="analytics" data-legal-service="statistiche" data-legal-src="https:\/\/terzi\.example\/a\.js" async><\/script>/);
  assert.match(index, /data-legal-service="pixel">window\.x=1<\/script>/);
  assert.match(index, /<sa-embed provider="youtube" video-id="abcd1234" title="Video"><\/sa-embed>/);
  assert.match(index, /data-legal-action="reopen">Gestisci</);
  for (const a of assets) assert.ok(index.includes(`src="/_sitoanorma/${a}"`), a);
  assert.equal(assets.length, 2);
});

test('sito con Nunjucks, dati societari e pathPrefix', async () => {
  const { index } = await build(
    { 'index.njk': `---\nazienda: { name: Rossi, vat: "01234567890" }\npermalink: /index.html\n---\n` + LAYOUT('{% saCompany azienda, { as: "address" } %}{% saEmbed "maps", "Piazza Duomo, Milano", "Mappa", aspect="1/1" %}') },
    {},
    { pathPrefix: '/blog/' },
  );
  assert.match(index, /<address data-legal="company-info"><span data-legal-field="name">Rossi/);
  assert.match(index, /<sa-embed provider="maps" q="Piazza Duomo, Milano" title="Mappa" category="preferences" aspect="1\/1">/);
  assert.match(index, /src="\/blog\/_sitoanorma\/cookie-banner\./);
});

test('ogni pagina dichiara i servizi trovati in tutto il sito', async () => {
  const { index } = await build({ 'index.html': LAYOUT('niente'), 'video.html': LAYOUT('<iframe src="https://www.youtube.com/embed/abcd1234"></iframe>') }, { config: { policyVersion: '1' } });
  assert.match(index, /data-legal="cookie-declaration">\{"v":"0\.1","updated":"1","services":\[\{"id":"youtube"/);
});

test('shortcode: virgolette protette, categoria sbagliata rifiutata', () => {
  assert.match(saEmbed('generic', 'https://a.example/?a=1&b=2', '"t"'), /src="https:\/\/a\.example\/\?a=1&amp;b=2" title="&quot;t&quot;"/);
  assert.match(saEmbed('generic', 'https://a.example/', 't', 'chat'), /data-legal-service="chat"/);
  assert.throws(() => saScript('statistiche', 'x'), /categoria non valida/);
});

test('<link> anticipati verso i fornitori bloccati tolti in build, non con autoMark: false', async () => {
  const hint = '<link rel="preconnect" href="https://www.googletagmanager.com">';
  const own = '<link rel="preload" href="/app.css" as="style"><link rel="preconnect" href="https://fonts.gstatic.com">';
  const on = await build({ 'index.html': LAYOUT(hint + own) }, {});
  assert.ok(on.index.includes(own) && !on.index.includes(hint));
  const off = await build({ 'index.html': LAYOUT(hint + own) }, { autoMark: false });
  assert.ok(off.index.includes(hint + own));
});
