// Markdown versions of the transcript pages, from the same data as the HTML. They render in the Worker: with three
// languages per episode, one Content-Type rule per static file would pass Static Assets' limit of 100 header rules.
import { LEARN_LOCALES, LOCALES, type Locale } from '../i18n';
import { MARKDOWN_TYPE, label, markdownPath } from '../markdown';
import { SITE } from '../meta';
import { EPISODES, clock, courseLang, coursePath, courseUi, episodePath, findEpisode, gameUrl, heading, publishedDay, transcriptsPath, watchAt, watchLinks, type Episode } from './index';

const others = (code: Locale, path: (c: Locale) => string) => LEARN_LOCALES.filter((c) => c !== code)
  .map((c) => `[${LOCALES.find((l) => l.code === c)!.label}](${SITE + path(c)})`).join(' · ');

export function episodeMarkdown(e: Episode, code: Locale) {
  const t = e[courseLang(code)];
  const ui = courseUi(code);
  const game = gameUrl(e, code);
  const chapters = t.chapters.map((c) => [
    ...(c.title ? [`### ${c.title} ([${clock(c.at)}](${watchAt(t, c.at)}))`] : []),
    ...c.text.map(([at, text]) => `[${clock(at)}] ${text}`),
  ].join('\n\n')).join('\n\n');
  return `# ${heading(t)}

> ${t.summary.join('\n> ')}

Source: ${SITE + episodePath(code, e.id)}
Other languages: ${others(code, (c) => markdownPath(episodePath(c, e.id)))}

- ${ui.learn}: [${label(ui.course)}](${SITE + markdownPath(coursePath(code))})
- ${ui.watch}: ${watchLinks(t).map((w) => `[${w.site}](${w.url})`).join(' · ')} (${clock(t.duration)})
- ${ui.published}: ${publishedDay(t)}
${game ? `- ${ui.game}: [${label(t.gameTitle)}](${game})\n` : ''}
## ${ui.takeaways}

${t.takeaways.map((s) => `- ${s}`).join('\n')}

## ${ui.transcript}

${chapters}
`;
}

export function courseMarkdown(code: Locale) {
  const ui = courseUi(code);
  return `# ${ui.title}

> ${ui.description}

Source: ${SITE + coursePath(code)}
Other languages: ${others(code, (c) => markdownPath(coursePath(c)))}

[${label(ui.allInOne)}](${SITE + transcriptsPath(code)})

${EPISODES.map((e) => {
    const t = e[courseLang(code)];
    return `- [${label(heading(t))}](${SITE + markdownPath(episodePath(code, e.id))}): ${t.summary[0]}`;
  }).join('\n')}
`;
}

/** Every transcript in one file, in course order. */
export const transcriptsMarkdown = (code: Locale) =>
  [`# ${courseUi(code).title}\n\n> ${courseUi(code).description}\n`, ...EPISODES.map((e) => episodeMarkdown(e, code))].join('\n---\n\n');

const respond = (text: string | null) => (text === null ? new Response(null, { status: 404 }) : new Response(text, { headers: { 'Content-Type': MARKDOWN_TYPE } }));
/** The routes' answers; an unknown language or episode is a 404. */
export const courseResponse = (code: Locale | undefined) => respond(code ? courseMarkdown(code) : null);
export const transcriptsResponse = (code: Locale | undefined) => respond(code ? transcriptsMarkdown(code) : null);
export function episodeResponse(code: Locale | undefined, id: string | undefined) {
  const e = findEpisode(id);
  return respond(code && e ? episodeMarkdown(e, code) : null);
}
