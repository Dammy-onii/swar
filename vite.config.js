// Links that are shared need the full address of the site for their picture to show. Set SITE_URL when building, for example
// SITE_URL=https://swar.example npm run build. Netlify, Vercel and Cloudflare Pages say theirs without being asked.
const { SITE_URL, URL: NETLIFY, VERCEL_PROJECT_PRODUCTION_URL: VERCEL, CF_PAGES_URL } = process.env;
const given = SITE_URL || (process.env.NETLIFY && NETLIFY) || (VERCEL && `https://${VERCEL}`) || CF_PAGES_URL || '';
const site = given && `${given.replace(/\/+$/, '')}/`;

const address = {
  name: 'site-address',
  transformIndexHtml(html) {
    if (site) return html.replaceAll('%SITE%', site);
    // Without one, nothing may claim an address that is wrong.
    return html
      .replace(/ *<link rel="canonical"[^>]*>\n/, '')
      .replace(/ *<meta property="og:url"[^>]*>\n/, '')
      .replace(/ *"url": "%SITE%",\n/, '')
      .replaceAll('%SITE%', './');
  },
  generateBundle() {
    const put = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
    put('robots.txt', `User-agent: *\nAllow: /\n${site ? `Sitemap: ${site}sitemap.xml\n` : ''}`);
    if (site)
      put(
        'sitemap.xml',
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}</loc></url></urlset>\n`,
      );
    else this.warn('SITE_URL is not set, so shared links may show no picture. See vite.config.js.');
  },
};

// base './' lets the built game be hosted from any folder. The targets match the check in src/shell/boot.js.
export default {
  base: './',
  plugins: [address],
  build: { target: ['chrome105', 'edge105', 'firefox121', 'safari16'], chunkSizeWarningLimit: 1200 },
};
