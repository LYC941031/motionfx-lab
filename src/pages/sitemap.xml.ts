import type { APIRoute } from 'astro';
import { CHANGELOG, EFFECTS } from '../lib/data';

const SITE = 'https://fx.aiunlockhub.com';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** 构建时由 EFFECTS 生成，新增特效自动进 sitemap，不用手改清单。 */
export const GET: APIRoute = () => {
  const latest = CHANGELOG[0]?.date ?? EFFECTS[0].date;
  const urls: { loc: string; lastmod: string; priority: string }[] = [
    { loc: `${SITE}/`, lastmod: latest, priority: '1.0' },
    { loc: `${SITE}/fx/`, lastmod: latest, priority: '0.9' },
    ...[...EFFECTS]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((fx) => ({ loc: `${SITE}/fx/${fx.slug}/`, lastmod: fx.date, priority: '0.8' })),
    { loc: `${SITE}/changelog/`, lastmod: latest, priority: '0.5' },
    { loc: `${SITE}/about/`, lastmod: latest, priority: '0.5' },
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
