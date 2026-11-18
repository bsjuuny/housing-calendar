// next build 뒤에 out/ 에 실제로 만들어진 페이지만 모아 out/sitemap.xml 을 쓴다.
// 데이터가 아니라 빌드 결과를 보므로 sitemap 에 없는 페이지(=서버에서 kopis 로 열리는 주소)가 들어가지 않는다.
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://bsjuuny2026.mycafe24.com/housingcalendar';
const OUT = path.join(process.cwd(), 'out');
const eventDir = path.join(OUT, 'event');

if (!fs.existsSync(path.join(OUT, 'index.html'))) {
  console.error('[sitemap] out/index.html 이 없습니다 — next build 가 먼저 끝나야 합니다.');
  process.exit(1);
}

const ids = fs.existsSync(eventDir)
  ? fs.readdirSync(eventDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'skip' && fs.existsSync(path.join(eventDir, d.name, 'index.html')))
      .map((d) => d.name)
      .sort()
  : [];

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const urls = [`${SITE_URL}/`, ...ids.map((id) => `${SITE_URL}/event/${encodeURIComponent(id)}/`)];
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), xml);
console.log(`[sitemap] out/sitemap.xml ${urls.length}개 주소 (공고 ${ids.length})`);
