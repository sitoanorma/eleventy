import sitoanorma from '@sitoanorma/eleventy';

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(sitoanorma, {
    consentMode: true,
    config: {
      policyVersion: '2026-12-01',
      cookiePolicyUrl: '/cookie-policy/',
      services: [
        { id: 'statistiche', name: 'Statistiche di prova', category: 'analytics', provider: 'Esempio S.r.l.' },
        { id: 'contenuti', name: 'Contenuti di prova', category: 'marketing', provider: 'Esempio S.r.l.' },
      ],
    },
  });
  return { dir: { input: 'src' } };
}
