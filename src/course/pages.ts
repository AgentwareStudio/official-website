// What the routes need for the transcript pages: their static paths and each page's head with its structured data.
import { LINKS } from '../content';
import { LEARN_LOCALES, LOCALES, localeHref, type Locale } from '../i18n';
import { SITE, short } from '../meta';
import type { Doc } from '../products/pages';
import { EPISODES, courseAlternates, courseLang, coursePath, courseUi, episodePath, findEpisode, heading, watchLinks } from './index';

const ORG = { '@type': 'Organization', '@id': `${SITE}/#organization`, name: 'Agentware Studio', url: `${SITE}/` };

const prefixed = () => LOCALES.filter((l) => l.path && LEARN_LOCALES.includes(l.code));
export const episodePaths = () => EPISODES.map((e) => ({ params: { episode: e.id } }));
export const courseLocalePaths = () => prefixed().map((l) => ({ params: { locale: l.path }, props: { code: l.code } }));
export const episodeLocalePaths = () => prefixed().flatMap((l) => EPISODES.map((e) => ({ params: { locale: l.path, episode: e.id }, props: { code: l.code } })));

/** Google checks the course as an object of its own, so it is written out in full (description and provider). */
const course = (code: Locale) => ({
  '@type': 'Course', name: courseUi(code).course, description: courseUi(code).courseDescription,
  url: LINKS.course[code as keyof typeof LINKS.course], inLanguage: code, isAccessibleForFree: true, provider: ORG,
});
const breadcrumb = (items: [name: string, path: string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
});
const trail = (code: Locale): [string, string][] => [
  ['Agentware Studio', localeHref(code, '/')], [courseUi(code).learn, localeHref(code, '/learn/')], [courseUi(code).course, coursePath(code)],
];

/** A search description: the summary's leading sentences that fit in a result, never cut inside one if avoidable. */
function describe(text: string, max = 160) {
  if (text.length <= max) return text;
  let out = '';
  for (const s of text.match(/[^.!?。！？]+[.!?。！？]+["”」]?\s*/g) ?? []) {
    if ((out + s).trimEnd().length > max) break;
    out += s;
  }
  return out.trimEnd() || short(text);
}

export function courseDoc(code: Locale): Doc {
  const ui = courseUi(code);
  const path = coursePath(code);
  return {
    title: ui.title, description: ui.description, path, alternates: courseAlternates(),
    graph: [{
      '@type': 'CollectionPage', '@id': `${SITE + path}#page`, name: ui.title, description: ui.description, url: SITE + path, inLanguage: code,
      publisher: { '@id': ORG['@id'] }, about: course(code),
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: EPISODES.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: heading(e[courseLang(code)]), url: SITE + episodePath(code, e.id) })),
      },
    }, breadcrumb(trail(code))],
  };
}

export function episodeDoc(id: string, code: Locale): Doc {
  const e = findEpisode(id);
  if (!e) throw new Error(`Unknown episode: ${id}`);
  const t = e[courseLang(code)];
  const ui = courseUi(code);
  const path = episodePath(code, id);
  const description = describe(t.summary[0]);
  return {
    title: ui.episodeTitle(t.title, t.label), description, path, alternates: courseAlternates(id),
    graph: [{
      '@type': 'LearningResource', '@id': `${SITE + path}#transcript`, name: heading(t), description: t.summary.join(code === 'en' ? ' ' : ''), url: SITE + path, mainEntityOfPage: SITE + path,
      learningResourceType: 'Transcript', inLanguage: code, isAccessibleForFree: true, dateModified: e.updated,
      teaches: t.takeaways, author: ORG, publisher: { '@id': ORG['@id'] }, isPartOf: course(code),
      video: {
        '@type': 'VideoObject', name: t.videoTitle, description, inLanguage: code, uploadDate: t.video.published,
        duration: `PT${Math.floor(t.duration / 60)}M${t.duration % 60}S`,
        thumbnailUrl: `https://i.ytimg.com/vi/${t.video.youtube}/hqdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${t.video.youtube}`, sameAs: watchLinks(t).map((w) => w.url),
      },
    }, breadcrumb([...trail(code), [heading(t), path]])],
  };
}
