/**
 * Plugin Eleventy per il banner dei cookie @sitoanorma/cookie-banner e lo standard data-legal.
 *
 *   import sitoanorma from '@sitoanorma/eleventy';
 *   export default (eleventyConfig) => { eleventyConfig.addPlugin(sitoanorma, { config: { policyVersion: '2026-12-01' } }); };
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { Service } from '@sitoanorma/cookie-banner';
import { companyInfoHtml, escapeHtml, type CompanyHtmlOptions, type CompanyInfoData } from './comune/company-data.ts';
import { embedHtml, type EmbedOptions } from './comune/embed-html.ts';
import { serializableConfig } from './comune/head.ts';
import { replaceDeclaration, transformHtml, type HtmlOptions } from './comune/html.ts';

export interface SitoanormaEleventyOptions extends HtmlOptions {
  /** Cartella dei file del banner nel sito. Predefinita "_sitoanorma". */
  assetsDir?: string;
  /** Nonce CSP, se il server lo sostituisce nelle pagine (es. un segnaposto). */
  nonce?: string;
}

/** Le parti di eleventyConfig usate dal plugin. */
export interface EleventyConfigLike {
  addTransform(name: string, fn: (this: { page?: { outputPath?: string | false; inputPath?: string } }, content: string) => string): unknown;
  addShortcode(name: string, fn: (...args: never[]) => string): unknown;
  addPairedShortcode(name: string, fn: (...args: never[]) => string): unknown;
  getFilter(name: string): (...args: unknown[]) => string;
  on(name: string, fn: (event: never) => unknown): unknown;
  versionCheck?(range: string): void;
}

const require = createRequire(import.meta.url);

function asset(name: string, module: string): { file: string; body: Buffer } {
  const body = readFileSync(require.resolve(module));
  return { file: `${name}.${createHash('sha256').update(body).digest('hex').slice(0, 10)}.js`, body };
}

/** Nunjucks passa gli argomenti con nome come ultimo oggetto, con una chiave __keywords. */
function named<T extends object>(o: T | undefined): T {
  const { __keywords: _, ...rest } = (o ?? {}) as Record<string, unknown>;
  return rest as T;
}

const attrs = (o: Record<string, string | undefined>): string =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => ` ${k}="${escapeHtml(v!)}"`)
    .join('');

export type ShortcodeCategory = 'preferences' | 'analytics' | 'marketing';

function category(c: string): string {
  if (c !== 'preferences' && c !== 'analytics' && c !== 'marketing') throw new Error(`[sitoanorma] categoria non valida: "${c}". Usa preferences, analytics o marketing.`);
  return c;
}

/** {% saScript "analytics", "https://…/script.js", "plausible" %} */
export function saScript(cat: ShortcodeCategory, src: string, service?: string): string {
  return `<script type="text/plain"${attrs({ 'data-legal-category': category(cat), 'data-legal-service': service, 'data-legal-src': src })} async></script>`;
}

/** {% saInline "analytics", "google-analytics" %} codice {% endsaInline %} */
export function saInline(code: string, cat: ShortcodeCategory, service?: string): string {
  return `<script type="text/plain"${attrs({ 'data-legal-category': category(cat), 'data-legal-service': service })}>${code}</script>`;
}

/** {% saEmbed "youtube", "ID", "Titolo" %}: il secondo argomento è l'id del video, la ricerca (maps) o l'indirizzo (generic). */
export function saEmbed(provider: EmbedOptions['provider'], value: string, title: string, options?: string | (Partial<EmbedOptions> & { class?: string })): string {
  // Liquid accetta solo argomenti semplici: una stringa è l'id del servizio.
  const { class: className, ...rest } = typeof options === 'string' ? { service: options, class: undefined } : named(options);
  const v = provider === 'maps' && !/^https?:/.test(value) ? { q: value } : provider === 'maps' || provider === 'generic' ? { src: value } : { videoId: String(value) };
  return embedHtml({ provider, title, ...v, ...rest }, className);
}

/** {% saPreferences "Gestisci i cookie" %} */
export function saPreferences(text = 'Preferenze cookie', className?: string): string {
  return `<button type="button" data-legal-action="reopen"${attrs({ class: className })}>${escapeHtml(text)}</button>`;
}

/** {% saCompany azienda %}, con i dati in _data/azienda.json. */
export function saCompany(data: CompanyInfoData, options?: CompanyHtmlOptions): string {
  return companyInfoHtml(data, named(options));
}

export default function sitoanorma(eleventyConfig: EleventyConfigLike, options: SitoanormaEleventyOptions = {}): void {
  const dir = (options.assetsDir ?? '_sitoanorma').replace(/^\/+|\/+$/g, '');
  const banner = asset('cookie-banner', '@sitoanorma/cookie-banner/min');
  const embed = asset('embed', '@sitoanorma/embed/min');
  const { config, dropped } = serializableConfig(options.config ?? {});
  if (dropped.length) console.warn(`[sitoanorma] opzioni del banner ignorate perché sono funzioni: ${dropped.join(', ')}. Usa gli eventi legal:consent e legal:ready.`);

  const counts = new Map<string, number>();
  const warnings = new Set<string>();
  /** Servizi trovati in tutto il sito: restano tra una ricostruzione parziale e l'altra. */
  const site = new Map<string, Service>();

  eleventyConfig.on('eleventy.before', () => {
    counts.clear();
    warnings.clear();
  });

  eleventyConfig.addTransform('sitoanorma', function (content) {
    const out = this.page?.outputPath;
    if (typeof content !== 'string' || !out || !out.endsWith('.html')) return content;
    // Il filtro url aggiunge il pathPrefix del sito.
    const url = (file: string) => eleventyConfig.getFilter('url')(`/${dir}/${file}`);
    const r = transformHtml(content, { config, consentMode: options.consentMode, autoMark: options.autoMark }, { bannerUrl: url(banner.file), embedUrl: url(embed.file), nonce: options.nonce });
    for (const s of r.services) site.set(s.id, s);
    for (const c of r.changes) counts.set(c.service, (counts.get(c.service) ?? 0) + 1);
    for (const w of r.warnings) warnings.add(w);
    return r.html;
  });

  eleventyConfig.on('eleventy.after', async (e: { directories?: { output: string }; dir?: { output: string }; outputMode?: string; results?: { outputPath?: string | false }[] }) => {
    const output = e.directories?.output ?? e.dir?.output;
    if (output && (e.outputMode ?? 'fs') === 'fs') {
      // Come nell'integrazione Astro: ogni pagina dichiara i servizi di tutto il sito, così «Accetta» vale ovunque.
      for (const { outputPath } of e.results ?? []) {
        if (!outputPath || !outputPath.endsWith('.html')) continue;
        const before = await readFile(outputPath, 'utf8');
        const html = replaceDeclaration(before, [...site.values()], config.policyVersion);
        if (html !== before) await writeFile(outputPath, html);
      }
      const target = join(output, dir);
      await mkdir(target, { recursive: true });
      await Promise.all([banner, embed].map((a) => writeFile(join(target, a.file), a.body)));
    }
    for (const w of warnings) console.warn(`[sitoanorma] ${w}`);
    if (counts.size) console.log(`[sitoanorma] elementi di terze parti bloccati: ${[...counts].map(([id, n]) => `${id} ${n}`).join(', ')}.`);
  });

  eleventyConfig.addShortcode('saScript', saScript);
  eleventyConfig.addPairedShortcode('saInline', saInline);
  eleventyConfig.addShortcode('saEmbed', saEmbed);
  eleventyConfig.addShortcode('saPreferences', saPreferences);
  eleventyConfig.addShortcode('saCompany', saCompany);
}

export { sitoanorma };
export { transformHtml, type HtmlOptions } from './comune/html.ts';
export { TRACKERS, type Tracker } from './comune/trackers.ts';
export type { AutoMarkOptions } from './comune/automark.ts';
export type { CompanyInfoData, CompanyHtmlOptions } from './comune/company-data.ts';
export type { EmbedOptions } from './comune/embed-html.ts';
