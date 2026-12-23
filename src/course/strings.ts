// Interface copy of the transcript pages. Kept out of the site's font subsets like the blog (tools/fonts.py): these
// pages load the full CJK slices.
export type CourseLang = 'en' | 'zh' | 'ja';

export const COURSE_UI: Record<CourseLang, {
  learn: string; course: string; courseDescription: string;
  title: string; description: string; lead: string;
  episodeTitle: (title: string, label: string) => string;
  transcript: string; takeaways: string; contents: string; watch: string; duration: string; published: string; game: string; alsoIn: string;
  timesNote: string; all: string; allInOne: string; prev: string; next: string;
}> = {
  zh: {
    learn: 'AI 公开课', course: 'AI 抽卡毕业课',
    courseDescription: '面向 AI 使用者的免费动画课：用一张桌子和一台扭蛋机，讲清大模型怎么工作、怎样让它给出能直接用的结果。',
    title: '《AI 抽卡毕业课》各集文字稿 — Agentware Studio',
    description: '《AI 抽卡毕业课》已上线各集的完整文字稿，按章节整理，每段都标有视频时间点。内容涵盖大模型原理、提示词、上下文窗口、RAG、工具调用与 MCP。',
    lead: '已上线各集的完整文字稿，按章节整理。每段都标有视频时间点，点一下就能跳到对应画面。',
    episodeTitle: (title, label) => `${title}｜AI 抽卡毕业课 ${label.replace(/ /g, '')} 文字稿`,
    transcript: '文字稿', takeaways: '这一集讲了什么', contents: '章节', watch: '观看视频', duration: '时长', published: '发布', game: '课后小游戏', alsoIn: '其他语言',
    timesNote: '时间点对应视频进度，点击可跳转。', all: '全部文字稿', allInOne: '全部文字稿（单文件 Markdown）', prev: '上一集', next: '下一集',
  },
  en: {
    learn: 'AI Courses & Labs', course: 'Graduating from AI Gacha',
    courseDescription: 'A free animated course for people who use AI: with a desk and a gacha machine, it shows how large language models work and how to get results you can use.',
    title: 'Graduating from AI Gacha: Episode Transcripts — Agentware Studio',
    description: 'Full transcripts of Graduating from AI Gacha, by chapter and with video timestamps: how LLMs work, prompts, context windows, RAG, tool calling and MCP.',
    lead: 'The full transcript of every published episode, organized by chapter. Each paragraph has a timestamp that opens the video at that moment.',
    episodeTitle: (title, label) => `${title} | ${label.replace('Episode', 'Ep.')} Transcript · AI Gacha`,
    transcript: 'Transcript', takeaways: 'What this episode covers', contents: 'Chapters', watch: 'Watch', duration: 'Length', published: 'Published', game: 'Mini-game', alsoIn: 'Also in',
    timesNote: 'Timestamps open the video at that moment.', all: 'All transcripts', allInOne: 'All transcripts in one file (Markdown)', prev: 'Previous', next: 'Next',
  },
  ja: {
    learn: 'AI 公開講座', course: 'AIガチャ卒業講座',
    courseDescription: 'AIを使う人のための無料アニメーション講座。ひとつの机とガチャマシンを使って、大規模言語モデルの仕組みと、そのまま使える答えを引き出す方法を解説します。',
    title: '『AIガチャ卒業講座』各話の文字起こし — Agentware Studio',
    description: '『AIガチャ卒業講座』公開済み全話の文字起こし。チャプターごとに整理し、各段落に動画のタイムスタンプを付けています。大規模言語モデルの仕組み、プロンプト、コンテキストウィンドウ、RAG、ツール呼び出し、MCPを解説します。',
    lead: '公開済み全話の文字起こしを、チャプターごとにまとめました。各段落のタイムスタンプを押すと、動画のその場面を開けます。',
    episodeTitle: (title, label) => `${title}｜${label} 文字起こし（AIガチャ卒業講座）`,
    transcript: '文字起こし', takeaways: 'この回の内容', contents: 'チャプター', watch: '動画を見る', duration: '長さ', published: '公開', game: 'ミニゲーム', alsoIn: '他の言語',
    timesNote: 'タイムスタンプを押すと、動画のその場面が開きます。', all: '文字起こし一覧', allInOne: '全話の文字起こしを1ファイルで読む（Markdown）', prev: '前の回', next: '次の回',
  },
};
