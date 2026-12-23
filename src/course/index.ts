// The first course's transcripts (/learn/ai-gacha/): every published episode's narration, by chapter and with its times
// in the video. The data is generated (tools/build_transcripts.py) and is large: only pages rendered at build time and
// the Worker import this module, never a browser island.
import { LEARN_LOCALES, LOCALES, localeHref, type Locale } from '../i18n';
import { COURSE_UI, type CourseLang } from './strings';

export interface Transcript {
  label: string;
  title: string;
  videoTitle: string;
  summary: string[];
  takeaways: string[];
  gameTitle: string;
  /** Seconds. */
  duration: number;
  video: { youtube: string; bilibili?: string; published: string };
  /** `at` and each paragraph's time: seconds from the start of the video. */
  chapters: { at: number; title: string | null; text: [at: number, text: string][] }[];
}
export type Episode = { id: string; season: number; number: number; /** Its mini-game is on the course site. */ game: boolean; /** The day its content last changed (YYYY-MM-DD). */ updated: string } & Record<CourseLang, Transcript>;

export const EPISODES = Object.values(import.meta.glob<Episode>('./data/*.json', { eager: true, import: 'default' }))
  .sort((a, b) => a.season - b.season || a.number - b.number);
export const findEpisode = (id: string | undefined) => EPISODES.find((e) => e.id === id);

const KEYS: Partial<Record<Locale, CourseLang>> = { en: 'en', 'zh-CN': 'zh', ja: 'ja' };
/** The course language of a page locale (the pages exist in LEARN_LOCALES only). */
export const courseLang = (code: Locale) => KEYS[code]!;
export const courseUi = (code: Locale) => COURSE_UI[courseLang(code)];
/** The locale of a `[locale]` route parameter (zh and ja; English has none). */
export const courseLocale = (param: string | undefined) => LOCALES.find((l) => l.path && l.path === param && LEARN_LOCALES.includes(l.code))?.code;

export const coursePath = (code: Locale) => localeHref(code, '/learn/ai-gacha/');
export const episodePath = (code: Locale, id: string) => `${coursePath(code)}${id}/`;
/** All of a language's transcripts in one Markdown file. */
export const transcriptsPath = (code: Locale) => `${coursePath(code)}transcripts.md`;
/** A page's language versions (paths). */
export const courseAlternates = (id?: string) =>
  Object.fromEntries(LEARN_LOCALES.map((c) => [c, id ? episodePath(c, id) : coursePath(c)])) as Partial<Record<Locale, string>>;

/** When each transcript page last changed; the list changes with its newest episode. */
export function courseLastmod() {
  const dates = new Map<string, Date>();
  const newest = new Date(EPISODES.map((e) => e.updated).sort().reverse()[0]);
  for (const c of LEARN_LOCALES) {
    dates.set(coursePath(c), newest);
    for (const e of EPISODES) dates.set(episodePath(c, e.id), new Date(e.updated));
  }
  return dates;
}

export const heading = (t: Transcript) => `${t.label} · ${t.title}`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const publishedDay = (t: Transcript) => new Date(t.video.published).toISOString().slice(0, 10);

/** Where the episode can be watched, the site the page's language uses first (its times link there). */
export const watchLinks = (t: Transcript) => [
  ...(t.video.bilibili ? [{ site: 'Bilibili', url: `https://www.bilibili.com/video/${t.video.bilibili}/`, at: '?t=' }] : []),
  { site: 'YouTube', url: `https://www.youtube.com/watch?v=${t.video.youtube}`, at: '&t=' },
];
/** The video from `at` seconds. */
export const watchAt = (t: Transcript, at: number) => { const w = watchLinks(t)[0]; return at ? `${w.url}${w.at}${at}` : w.url; };
/** The episode's mini-game on the course site, once it is there. */
export const gameUrl = (e: Episode, code: Locale) => (e.game ? `https://learn.agentware.studio/ai-gacha/${courseLang(code)}/ep/${e.id}` : null);
