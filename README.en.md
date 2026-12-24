<p align="center">
  <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=eleventy">
    <img src="https://raw.githubusercontent.com/sitoanorma/cookie-banner/main/.github/logo.svg" alt="SitoANorma" width="72" height="72">
  </a>
</p>

<h1 align="center">@sitoanorma/eleventy</h1>

<p align="center">
  The free cookie banner by <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=eleventy"><strong>SitoANorma</strong></a> for Eleventy 3.<br>
  A plugin that adds the banner, blocks third-party scripts and embeds at build time and provides ready-made shortcodes.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@sitoanorma/eleventy"><img src="https://img.shields.io/npm/v/@sitoanorma/eleventy?color=1a56db" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm_Shield-1a56db" alt="PolyForm Shield 1.0.0 license"></a>
</p>

Italiano: [README.md](README.md)

## Installation

```sh
npm i @sitoanorma/eleventy @sitoanorma/cookie-banner
```

```js
// eleventy.config.js
import sitoanorma from '@sitoanorma/eleventy';

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(sitoanorma, {
    consentMode: true,
    config: {
      lang: 'en',
      policyVersion: '2026-12-01',
      cookiePolicyUrl: '/cookie-policy',
      services: [
        {
          id: 'google-analytics', name: 'Google Analytics 4', category: 'analytics', provider: 'Google Ireland Ltd',
          cookies: [{ name: '_ga', duration: '2 years' }, { name: '_ga_*', duration: '2 years' }],
        },
        { id: 'youtube', name: 'YouTube', category: 'marketing', provider: 'Google Ireland Ltd' },
      ],
    },
  });
}
```

Your layouts do not need to change. The plugin writes the configuration and the Consent Mode default at the start of the
`<head>`, copies the banner to `_sitoanorma/` and rewrites scripts and iframes of known providers so that they start only after
consent. Services found on one page are declared on all of them, so the choice covers the whole site. It respects
`pathPrefix`.

## Shortcodes

They work in Liquid (the default language of Markdown files) and in Nunjucks.

```liquid
{% saEmbed "youtube", "dQw4w9WgXcQ", "Introduction" %}
{% saEmbed "maps", "Piazza del Duomo, Milano", "Where we are" %}
{% saScript "analytics", "https://www.googletagmanager.com/gtag/js?id=G-XXXX", "google-analytics" %}
{% saInline "analytics", "google-analytics" %}gtag('js', new Date()); gtag('config', 'G-XXXX');{% endsaInline %}
{% saPreferences "Cookie settings" %}
{% saCompany azienda %}
```

| Shortcode | Arguments |
| --- | --- |
| `saEmbed` | provider (`youtube`, `vimeo`, `maps`, `generic`), video id or address, title; then the service id or, in Nunjucks, named options (`category`, `poster`, `aspect`, `start`) |
| `saScript` | category, address, service id |
| `saInline` | category, service id; the code goes between the opening and closing tags |
| `saPreferences` | text, CSS class |
| `saCompany` | object with the company details, for example from `_data/azienda.json` |

```json
{ "name": "Rossi", "legalForm": "S.r.l.", "vat": "01234567890", "pec": "rossi@pec.it" }
```

## Options

| Option | Default | Effect |
| --- | --- | --- |
| `config` | `{}` | Configuration of the [banner](https://github.com/sitoanorma/cookie-banner#opzioni), without functions. |
| `consentMode` | `false` | Google Consent Mode v2 default in the HTML. |
| `autoMark` | `true` | Blocks known providers; `false` or `{ trackers, exclude }`. |
| `assetsDir` | `_sitoanorma` | Folder of the banner files. |
| `nonce` | | CSP nonce, if your server replaces it in the pages. |

For `generic` content, list the service in `config.services` and pass its id to `saEmbed`, so the banner asks for its category too.

## Detected providers

| Service | Category | Detected from |
| --- | --- | --- |
| `google-tag-manager` | marketing | `googletagmanager.com/gtm.js` |
| `google-analytics` | analytics | `gtag/js?id=G-…`, `gtag('config', 'G-…')` |
| `google-ads` | marketing | `gtag/js?id=AW-…`, `googleadservices.com`, `googlesyndication.com` |
| `meta-pixel` | marketing | `connect.facebook.net/…/fbevents.js`, `fbq('init', …)` |
| `hotjar` | analytics | `static.hotjar.com` |
| `microsoft-clarity` | analytics | `clarity.ms/tag` |
| `linkedin-insight` | marketing | `snap.licdn.com` |
| `tiktok-pixel` | marketing | `analytics.tiktok.com` |
| `plausible` | analytics | `plausible.io/js/` |
| `youtube`, `vimeo` | marketing | iframe |
| `google-maps` | preferences | iframe |

```js
{
  autoMark: {
    exclude: ['plausible'],
    trackers: [
      { id: 'matomo', category: 'analytics', service: { name: 'Matomo', provider: 'Example Ltd' }, src: [/\/matomo\.js/] },
    ],
  },
}
```

`<link>` tags with `preconnect`, `dns-prefetch`, `preload`, `prefetch` and `modulepreload` to blocked providers are removed
from the pages too.

Iframes and pixel images inside `<noscript>` are blocked too: without JavaScript the visitor cannot choose, so the provider is
not contacted.

### What is left alone

- Other providers. Add them with `autoMark.trackers`, or mark the tag by hand:
  `<script type="text/plain" data-legal-category="analytics" data-legal-service="…" data-legal-src="https://…">`.
- Elements that already have `data-legal-category` and those with `data-automark="off"`.
- Scripts added in the browser by the site's own code.

## Reading consent

```html
<script>
  document.addEventListener('legal:consent', (e) => console.log(e.detail.categories));
  document.addEventListener('legal:ready', () => console.log(window.legalConsent.has('analytics')));
</script>
```

## License

[PolyForm Shield 1.0.0](LICENSE) © [Magazzini UFO](https://magazziniufo.it): source available, free to use on your own sites and on your clients' sites, including
paid work. You may not use it to build a competing product, not even a free one.
