import { useState, type ReactNode } from 'react';
import { LINKS, learn, ui } from '../content';
import { T } from '../lib';
import { LangSwitch, Prism } from './CourseSwitch';
import { courseVideos, href, locale } from '../i18n';

// Read at render time: one build renders every locale in turn.
const showEn = () => locale !== 'en';
/** `en`: the English label under a translated one (not on English pages); `sub`: a note shown on every page. */
function JoinLink({ to, label, en, sub, primary = false }: { to: string; label: ReactNode; en?: string; sub?: string; primary?: boolean }) {
  const ext = to.startsWith('http');
  return (
    <li>
      <a className={`join-link ${primary ? 'is-primary' : ''}`} href={ext ? to : href(to)} {...(ext ? { target: '_blank', rel: 'noopener' } : {})}>
        <span className="join-link__zh">{label}</span>
        {(sub || (en && showEn())) && <span className="join-link__en" lang="en">{sub ?? en}</span>}
        <span className="join-link__arrow" aria-hidden="true">{ext ? '↗' : '→'}</span>
      </a>
    </li>
  );
}

function PageHero({ crumb, title, en, lead, status, motto, lang }: { crumb: string; title: string; en: string; lead: string; status: string; motto?: string[]; lang?: string }) {
  return (
    <section className="page-hero" lang={lang}>
      <div className="wrap">
        <p className="eyebrow"><a href={href('/')}>AGENTWARE STUDIO</a> <span aria-hidden="true">//</span> {crumb}</p>
        <h1 className="page-hero__title">
          {title}
          {en !== title && <em lang="en">{en}</em>}
        </h1>
        <div className="page-hero__foot">
          {motto ? (
            <p className="page-hero__motto"><span lang="en">{motto[0]}</span>{motto[1]}</p>
          ) : <span />}
          <div>
            <p className="page-hero__lead">{lead}</p>
            <p className="status-tag"><i aria-hidden="true" />{status}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// The course is taught in these three languages only, whatever the page locale. Each name keeps its own
// lang so it renders in that language's font (the ja/ko subsets cannot show simplified Chinese).
const COURSE_NAMES = [['zh-CN', 'AI 抽卡毕业课'], ['ja', 'AIガチャ卒業講座'], ['en', 'Graduating from AI Gacha']] as const;
const COURSE_LANGS = [['zh-CN', '中文'], ['ja', '日本語'], ['en', 'English']] as const;
/** A video channel's link text: the site, then the language (each with its own lang, for the fonts). */
const videoLabel = (v: ReturnType<typeof courseVideos>[number], sep: string) => <><span lang="en">{v.site}</span>{sep}<span lang={v.lang}>{v.name}</span></>;
const dotted = (items: readonly (readonly [string, string])[]) =>
  items.map(([l, t], i) => <span key={l} lang={l}>{i > 0 && ' · '}{t}</span>);

export function LearnPage() {
  const c = learn.course;
  // The course language whose course site and videos are shown: the page's own, until the visitor picks another
  // under the course languages (the page itself stays in its language).
  const [at, setAt] = useState(() => Math.max(0, COURSE_LANGS.findIndex(([l]) => l === (locale === 'zh-CN' || locale === 'ja' ? locale : 'en'))));
  const course = LINKS.course[COURSE_LANGS[at][0]];
  const videosOf = (l: string) => courseVideos().filter((v) => v.lang === l);
  return (
    <>
      <PageHero crumb="COURSES & LABS" title={learn.title} en={learn.en} lead={learn.lead} status={learn.status} motto={learn.motto} lang={learn.lang} />
      <section className="course" id="ai-gacha" aria-labelledby="ai-gacha-t" lang={learn.lang}>
        <div className="wrap course__grid">
          <div className="course__side">
            <div className="course__sticky">
              <p className="eyebrow">COURSE 01 // AI GACHA</p>
              <h2 className="course__title" id="ai-gacha-t">{c.name}<em>{dotted(COURSE_NAMES.filter(([, n]) => n !== c.name))}</em></h2>
              <p className="course__desc">{c.body}</p>
              <dl className="facts">
                <div>
                  <dt>{c.langs}</dt>
                  <dd><LangSwitch langs={COURSE_LANGS} value={at} onPick={setAt} /></dd>
                </div>
                <div>
                  <dt>{ui.learn.videos}</dt>
                  <dd className="facts__links">
                    <Prism index={at}>{COURSE_LANGS.map(([l]) => (
                      <span key={l}>{videosOf(l).map((v, i) => (
                        <span key={v.to}>{i > 0 && '\u00a0· '}<a href={v.to} target="_blank" rel="noopener">{videoLabel(v, ' ')}</a></span>
                      ))}</span>
                    ))}</Prism>
                  </dd>
                </div>
                <div>
                  <dt>{ui.learn.transcripts}</dt>
                  <dd className="facts__links"><a href={href('/learn/ai-gacha/')}>{ui.learn.read}</a></dd>
                </div>
              </dl>
              <ul className="join__actions course__go">
                <JoinLink primary to={course} label={ui.learn.actions[0]} sub="learn.agentware.studio" />
              </ul>
            </div>
          </div>
          <div className="lessons" aria-label={ui.learn.seasonsAria}>
            {learn.seasons.map((s) => (
              <div className="lessons__unit season" id={s.id} key={s.id}>
                <p className="eyebrow">{s.no} // {(s.en || s.zh).toUpperCase()}</p>
                <h3>{s.zh}{s.en && <span lang="en"> · {s.en}</span>}</h3>
                {s.specs && <p className="season__specs">{s.specs}</p>}
                <p className="season__body">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="page-cta" lang={learn.lang}>
        <div className="wrap page-cta__inner">
          <h2 className="h-section"><T>{learn.cta}</T></h2>
          <div className="page-cta__actions">
            <ul className="join__actions">
              <JoinLink primary to={course} label={ui.learn.actions[0]} sub="learn.agentware.studio" />
            </ul>
            <Prism index={at}>{COURSE_LANGS.map(([l]) => (
              <ul className="join__actions join__actions--more" key={l}>
                {videosOf(l).map((v) => <JoinLink key={v.to} to={v.to} label={videoLabel(v, ' · ')} sub={v.sub} />)}
              </ul>
            ))}</Prism>
          </div>
        </div>
      </section>
    </>
  );
}

export function NotFoundPage() {
  return (
    <section className="page-hero page-hero--404">
      <div className="wrap">
        <p className="eyebrow">404 // PATH NOT FOUND</p>
        <h1 className="page-hero__title">{ui.nf.title}{showEn() && <em lang="en">Path not found</em>}</h1>
        <div className="page-hero__foot">
          <span />
          <div>
            <p className="page-hero__lead">{ui.nf.lead}</p>
            <ul className="join__actions">
              <JoinLink primary to="/" label={ui.nf.actions[0]} en="Home" />
              <JoinLink to="/learn/" label={ui.nf.actions[1]} en="Learn" />
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
