import yaml from 'js-yaml';
import t from './src/_data/t.js';
import * as seo from './seo.js';

const KIND = ['original', 'hymn', 'contemporary'];
const VTYPE = ['vocal', 'piano'];
const KEY = /^[A-G][b#]?m?$/;

// Check occasionPages.yml; drafts are dropped from the published build, so their pages and links appear only in npm start.
function loadOccasionPages(pages, occasions) {
  for (const [id, p] of Object.entries(pages)) {
    if (!occasions.includes(id)) throw new Error(`occasionPages.yml: unknown occasion ${id}`);
    for (const f of ['ref', 'ref_en', 'verse', 'verse_en', 'text', 'text_en']) if (!p[f]) throw new Error(`occasionPages.yml ${id}: missing ${f}`);
    if (!p.reviewed && process.env.ELEVENTY_RUN_MODE !== 'serve') delete pages[id];
  }
  return pages;
}

// Parse works.yml and refuse to build on data mistakes (bad key, duplicate slug or video, missing field).
function loadWorks(works, occasions) {
  const seen = new Set(), vids = new Set();
  for (const w of works) {
    const where = `works.yml: ${w.slug || w.title}`;
    for (const f of ['slug', 'title', 'title_en', 'kind', 'versions']) if (!w[f]) throw new Error(`${where}: missing ${f}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(w.slug)) throw new Error(`${where}: slug must be kebab-case`);
    if (seen.has(w.slug)) throw new Error(`${where}: duplicate slug`);
    seen.add(w.slug);
    if (!KIND.includes(w.kind)) throw new Error(`${where}: kind must be ${KIND.join(' | ')}`);
    for (const o of w.occasions || []) if (!occasions.includes(o)) throw new Error(`${where}: unknown occasion ${o}`);
    for (const v of w.versions) {
      if (!v.youtube_id || vids.has(v.youtube_id)) throw new Error(`${where}: missing or duplicate youtube_id ${v.youtube_id}`);
      vids.add(v.youtube_id);
      if (!VTYPE.includes(v.type)) throw new Error(`${where}: version type must be vocal | piano`);
      if (!KEY.test(v.key || '')) throw new Error(`${where}: bad key ${v.key} (write C, Bb, C#, Cm)`);
    }
    for (const l of w.lyrics || []) if (!t.zh.parts[l.part] || !l.text) throw new Error(`${where}: lyrics part must be ${Object.keys(t.zh.parts).join(' | ')} with text`);
    if (w.lyrics && w.kind !== 'original') throw new Error(`${where}: lyrics are for originals only (copyright)`);
    if (w.devotion) for (const f of ['ref', 'ref_en', 'verse', 'verse_en', 'text', 'text_en']) if (!w.devotion[f]) throw new Error(`${where}: devotion missing ${f}`);
    if (w.spotify && !w.spotify.startsWith('https://open.spotify.com/')) throw new Error(`${where}: spotify must be an open.spotify.com URL`);
    w.occasions ||= [];
    w.keys = [...new Set(w.versions.map((v) => v.key))];
  }
  return works;
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension('yml', (contents, filePath) => {
    const data = yaml.load(contents);
    if (filePath.endsWith('occasionPages.yml')) return loadOccasionPages(data, [...t.seasons, ...t.uses]);
    return filePath.endsWith('works.yml') ? loadWorks(data, [...t.seasons, ...t.uses]) : data;
  });

  // lychnword, lychnia: the finished pages of these apps, built in their own repo; not templates
  for (const p of ['assets', 'lychnword', 'lychnia', 'CNAME', 'robots.txt', 'googlef453320dbab9cf01.html']) eleventyConfig.addPassthroughCopy(p);

  // ©️ in the data carries an emoji variation selector; drop it everywhere text is shown
  eleventyConfig.addFilter('clean', (s) => String(s ?? '').replace(/️/g, ''));
  eleventyConfig.addFilter('keySign', (k) => (k || '').replace(/b/g, '♭').replace(/#/g, '♯'));
  eleventyConfig.addFilter('keyName', (k, t) => {
    if (!k) return '';
    const minor = k.endsWith('m'), root = (minor ? k.slice(0, -1) : k).replace(/b/g, '♭').replace(/#/g, '♯');
    return `${root}${t.keyGap}${minor ? t.minor : t.major}`;
  });
  // English display of a Chinese name or source: exact name map first, then ordered term replacement
  eleventyConfig.addFilter('tr', (s, t) => {
    s = String(s ?? '').replace(/️/g, '');
    if (!t.names) return s;
    if (t.names[s]) return t.names[s];
    for (const { from, to } of t.terms) s = s.split(from).join(to);
    return s.replace(/\s+(\d)/g, ' $1').trim();
  });
  eleventyConfig.addFilter('mmss', (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  eleventyConfig.addFilter('fmt', (s, n) => String(s).replace('{n}', n));
  eleventyConfig.addFilter('thumb', (v) => `https://i.ytimg.com/vi/${v.youtube_id}/${v.thumb === 'hq' ? 'hqdefault' : 'maxresdefault'}.jpg`);
  eleventyConfig.addFilter('altUrl', (url, lang) => (lang === 'en' ? url.replace(/^\/en/, '') || '/' : '/en' + url));
  eleventyConfig.addFilter('versionLabel', seo.versionLabel);
  eleventyConfig.addFilter('songTitle', seo.songTitle);
  eleventyConfig.addFilter('songDescription', seo.songDescription);
  eleventyConfig.addFilter('songLd', seo.songLd);
  eleventyConfig.addFilter('homeLd', seo.homeLd);
  // JSON for a <script> block: escape < so text can never close the tag
  eleventyConfig.addFilter('ldJson', (o) => JSON.stringify(o).replace(/</g, '\\u003c'));
  eleventyConfig.addFilter('latestDate', (w) => w.versions.map((v) => v.date).sort().at(-1));
  eleventyConfig.addFilter('byKind', (works, kind) => works.filter((w) => w.kind === kind));
  eleventyConfig.addFilter('withSheet', (works) => works.filter((w) => w.sheet_music));
  eleventyConfig.addFilter('withOccasion', (works, o) => works.filter((w) => w.occasions.includes(o)));
  // Originals list the other originals; other songs list those sharing the most seasons/services, else the same kind
  eleventyConfig.addFilter('related', (works, w) => {
    const others = works.filter((x) => x.slug !== w.slug);
    const shared = (x) => x.occasions.filter((o) => w.occasions.includes(o)).length;
    const byOccasion = others.filter(shared).sort((a, b) => shared(b) - shared(a) || (b.kind === w.kind) - (a.kind === w.kind));
    if (w.kind !== 'original' && byOccasion.length >= 3) return { items: byOccasion.slice(0, 8), byOccasion: true };
    return { items: others.filter((x) => x.kind === w.kind).slice(0, 8), byOccasion: false };
  });
  eleventyConfig.addFilter('countOccasion', (works, o) => works.filter((w) => w.occasions.includes(o)).length);
  eleventyConfig.addFilter('usedOccasions', (works, ids) => ids.filter((o) => works.some((w) => w.occasions.includes(o))));
  eleventyConfig.addFilter('videoMap', (works) => JSON.stringify(Object.fromEntries(works.flatMap((w) => w.versions.map((v) => [v.youtube_id, w.slug])))));
  eleventyConfig.addFilter('json', (v) => JSON.stringify(v));
  eleventyConfig.addFilter('sortedKeys', (works) => [...new Set(works.flatMap((w) => w.keys))].sort((a, b) => {
    const r = (k) => 'CDEFGAB'.indexOf(k[0]) * 10 + (k[1] === 'b' ? 0 : k[1] === '#' ? 2 : 1) + (k.endsWith('m') ? 0.5 : 0);
    return r(a) - r(b);
  }));

  return {
    dir: { input: 'src', includes: '_includes', data: '_data', output: '_site' },
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
  };
}
