// Page titles and descriptions per locale.
// zh-CN is the source language and has its own wording; other locales take the title from
// tools/meta.json and the description from the page's lead copy, shortened for search results, unless
// tools/meta.json has one written for the page (learnDesc).
import meta from '../tools/meta.json';
import { LEARN_LOCALES, type Locale, type Messages } from './i18n';
import { NEWSLETTER } from './newsletter/strings';

export type Page = 'home' | 'learn' | 'notfound' | 'blog' | 'post' | 'start' | 'confirm' | 'products' | 'product' | 'course' | 'episode';
/** Pages whose title and description come from the site copy (blog pages bring their own). */
export type SitePage = 'home' | 'learn' | 'notfound' | 'start' | 'confirm';
/** The path of a site page below its locale's prefix. */
export const pageSub = (page: Page) => ({ learn: 'learn/', start: 'start/', confirm: 'start/confirm/' } as Partial<Record<Page, string>>)[page] ?? '';

export const SITE = 'https://agentware.studio';
/** Language versions in the order the pages' hreflang links and the sitemap list them. */
export const ALTERNATES: Locale[] = ['en', 'zh-CN', 'ja', 'ko', 'es', 'fr', 'de', 'pt-BR'];
/** The language versions of a site page: the course introduction exists in English, Chinese and Japanese only. */
export const pageAlternates = (sub: string) => (sub === 'learn/' ? ALTERNATES.filter((c) => LEARN_LOCALES.includes(c)) : ALTERNATES);
/** Absolute URL of a page (`sub`: '' or 'learn/') in the locale whose path segment is `path` ('' for English). */
export const pageUrl = (path: string, sub: string) => `${SITE}/${path ? `${path}/` : ''}${sub}`;

const ZH: Record<'home' | 'learn' | 'notfound', [string, string]> = {
  home: [
    'Agentware Studio — From Interface to Intent · 从操作界面，到委托意图',
    'Agentware 是为智能体时代而生的软件范式：你说明目标、划定边界、定义完成标准，系统在授权范围内组织行动，并交付可验证的结果。',
  ],
  learn: [
    'AI 公开课 — Agentware Studio',
    'Agentware Studio 一线工程团队出品的 AI 公开课。配备定制可视化动画、网页互动实验与可运行工程模板。首门课程《AI 抽卡毕业课》涵盖大模型原理、AI 编程实战与业务系统搭建。',
  ],
  notfound: ['页面不存在 — Agentware Studio', '这个地址没有页面。'],
};

/** Collapse whitespace; cut at the last space before `n` characters and add an ellipsis. */
export function short(s: string, n = 158) {
  s = s.split(/\s+/).filter(Boolean).join(' ');
  const chars = Array.from(s);
  if (chars.length <= n) return s;
  const head = chars.slice(0, n - 1).join('');
  const cut = head.lastIndexOf(' ');
  return (cut >= 0 ? head.slice(0, cut) : head).replace(/[，,、;；:：]+$/, '') + '…';
}

export function pageMeta(page: SitePage, code: Locale, messages: Messages | null): { title: string; description: string } {
  // The newsletter pages (src/newsletter/strings) have their own copy in every locale.
  if (page === 'start' || page === 'confirm') {
    const m = NEWSLETTER[code].meta;
    return { title: page === 'start' ? m.title : m.confirmTitle, description: m.description };
  }
  if (code === 'zh-CN') {
    const [title, description] = ZH[page];
    return { title, description };
  }
  const m = (meta as Record<string, Record<string, string>>)[code];
  const title = m[page === 'notfound' ? 'nf' : page];
  const lead = {
    home: (messages?.hero as { intro: string }).intro,
    learn: (messages?.learn as { lead: string }).lead,
    notfound: ((messages?.ui as { nf: { title: string } }).nf).title,
  }[page];
  return { title, description: (page === 'learn' && m.learnDesc) || short(lead) };
}
