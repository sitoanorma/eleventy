<p align="center">
  <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=eleventy">
    <img src="https://raw.githubusercontent.com/sitoanorma/cookie-banner/main/.github/logo.svg" alt="SitoANorma" width="72" height="72">
  </a>
</p>

<h1 align="center">@sitoanorma/eleventy</h1>

<p align="center">
  Il banner dei cookie gratuito di <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=eleventy"><strong>SitoANorma</strong></a> per Eleventy 3.<br>
  Un plugin che inserisce il banner, blocca in build script ed embed di terze parti e aggiunge shortcode pronti.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@sitoanorma/eleventy"><img src="https://img.shields.io/npm/v/@sitoanorma/eleventy?color=1a56db" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licenza-PolyForm_Shield-1a56db" alt="Licenza PolyForm Shield 1.0.0"></a>
</p>

English: [README.en.md](README.en.md)

## Installazione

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
      policyVersion: '2026-12-01',
      cookiePolicyUrl: '/cookie-policy',
      services: [
        {
          id: 'google-analytics', name: 'Google Analytics 4', category: 'analytics', provider: 'Google Ireland Ltd',
          cookies: [{ name: '_ga', duration: '2 anni' }, { name: '_ga_*', duration: '2 anni' }],
        },
        { id: 'youtube', name: 'YouTube', category: 'marketing', provider: 'Google Ireland Ltd' },
      ],
    },
  });
}
```

Non servono altre modifiche ai layout. Il plugin scrive all'inizio dell'`<head>` la configurazione e il default di Consent Mode,
copia il banner in `_sitoanorma/` e riscrive script e iframe dei fornitori noti in modo che partano solo dopo il consenso. I
servizi trovati in una pagina finiscono nella dichiarazione di tutte, così la scelta vale per l'intero sito. Rispetta
`pathPrefix`.

## Shortcode

Funzionano in Liquid (il linguaggio predefinito dei file Markdown) e in Nunjucks.

```liquid
{% saEmbed "youtube", "dQw4w9WgXcQ", "Presentazione" %}
{% saEmbed "maps", "Piazza del Duomo, Milano", "Dove siamo" %}
{% saScript "analytics", "https://www.googletagmanager.com/gtag/js?id=G-XXXX", "google-analytics" %}
{% saInline "analytics", "google-analytics" %}gtag('js', new Date()); gtag('config', 'G-XXXX');{% endsaInline %}
{% saPreferences "Preferenze cookie" %}
{% saCompany azienda %}
```

| Shortcode | Argomenti |
| --- | --- |
| `saEmbed` | fornitore (`youtube`, `vimeo`, `maps`, `generic`), id del video o indirizzo, titolo; poi l'id del servizio oppure, in Nunjucks, opzioni con nome (`category`, `poster`, `aspect`, `start`) |
| `saScript` | categoria, indirizzo, id del servizio |
| `saInline` | categoria, id del servizio; il codice sta tra apertura e chiusura |
| `saPreferences` | testo, classe CSS |
| `saCompany` | oggetto con i dati societari, per esempio da `_data/azienda.json` |

```json
{ "name": "Rossi", "legalForm": "S.r.l.", "vat": "01234567890", "pec": "rossi@pec.it" }
```

## Opzioni

| Opzione | Predefinito | Effetto |
| --- | --- | --- |
| `config` | `{}` | Configurazione del [banner](https://github.com/sitoanorma/cookie-banner#opzioni), senza funzioni. |
| `consentMode` | `false` | Default di Google Consent Mode v2 nell'HTML. |
| `autoMark` | `true` | Blocca i fornitori noti; `false` oppure `{ trackers, exclude }`. |
| `assetsDir` | `_sitoanorma` | Cartella dei file del banner. |
| `nonce` | | Nonce CSP, se il tuo server lo sostituisce nelle pagine. |

Con i contenuti `generic` elenca il servizio in `config.services` e passa il suo id a `saEmbed`, così il banner chiede anche la sua categoria.

## Fornitori riconosciuti

| Servizio | Categoria | Riconosciuto da |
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
      { id: 'matomo', category: 'analytics', service: { name: 'Matomo', provider: 'Esempio Srl' }, src: [/\/matomo\.js/] },
    ],
  },
}
```

Dalle pagine spariscono anche i `<link>` con `preconnect`, `dns-prefetch`, `preload`, `prefetch` e `modulepreload` verso i
fornitori bloccati.

Si bloccano anche gli iframe e le immagini pixel dentro `<noscript>`: senza JavaScript il visitatore non può scegliere, quindi il
fornitore non viene contattato.

### Che cosa resta com'è

- Gli altri fornitori. Aggiungili con `autoMark.trackers`, oppure marca il tag a mano:
  `<script type="text/plain" data-legal-category="analytics" data-legal-service="…" data-legal-src="https://…">`.
- Gli elementi che hanno già `data-legal-category` e quelli con `data-automark="off"`.
- Gli script aggiunti nel browser dal codice del sito.

## Leggere il consenso

```html
<script>
  document.addEventListener('legal:consent', (e) => console.log(e.detail.categories));
  document.addEventListener('legal:ready', () => console.log(window.legalConsent.has('analytics')));
</script>
```

## Licenza

[PolyForm Shield 1.0.0](LICENSE) © [Magazzini UFO](https://magazziniufo.it): codice visibile, uso libero nei propri siti e in quelli dei clienti, anche per
lavoro. Non si può usare per realizzare un prodotto concorrente, nemmeno gratuito.
