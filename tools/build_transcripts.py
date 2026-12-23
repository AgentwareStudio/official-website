#!/usr/bin/env python3
"""Generate the course transcripts (src/course/data/<episode>.json) from the video release packages.

Usage:  python3 tools/build_transcripts.py --library <content>/series/ai-gacha [--course ../ai-gacha-course-site]

Only the episodes in tools/course_videos.json are written: list an episode there once its videos are public (this
repository is public too, so unreleased episodes must not appear in it). Sources, per episode and language:
  <library>/sNN/eNN/copy/<lang>.yaml   the published title, summary, takeaways and chapters
  <library>/sNN/eNN/subs/<lang>.srt    the published subtitles: the time of every paragraph
  <course>/content/kb/<episode>.json   the narration script: the same words with punctuation and paragraphs
  <course>/release.json                whether the episode's mini-game is on the course site
Subtitles and script must agree word for word, or the build stops: a transcript has to be what the video says.
"""
import argparse, bisect, datetime, difflib, json, pathlib, re, sys, unicodedata

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/course/data'
LANGS = ('en', 'zh', 'ja')
MIN_MATCH = 0.99


def seconds(value):
    """YAML 1.1 reads an unquoted 1:23 as the base-60 integer 83; quoted times stay strings."""
    if isinstance(value, int):
        return value
    total = 0
    for part in str(value).split(':'):
        total = total * 60 + int(part)
    return total


def words(text):
    return [c for c in unicodedata.normalize('NFKC', text).lower() if c.isalnum()]


def cues(path):
    for block in re.split(r'\n\s*\n', path.read_text(encoding='utf-8-sig').replace('\r', '').strip()):
        lines = block.split('\n')
        h, m, s, ms = map(int, re.match(r'(\d+):(\d+):(\d+)[,.](\d+)', lines[1]).groups())
        yield h * 3600 + m * 60 + s + ms / 1000, ' '.join(lines[2:])


def tidy(text, lang):
    """The script joins its lines with spaces; Chinese and Japanese take none after their punctuation."""
    text = re.sub(r'\s+', ' ', text).strip()
    return text if lang == 'en' else re.sub(r'(?<=[，。、？！：；”’」』）…—]) ', '', text)


def paragraphs(srt, chunks, lang, where):
    """The script's paragraphs as (start in seconds, text), timed by the subtitles."""
    spoken, times = [], []
    for start, text in cues(srt):
        w = words(text)
        spoken += w
        times += [start] * len(w)
    script, starts = [], []
    for c in chunks:
        starts.append(len(script))
        script += words(c['text'])
    blocks = [b for b in difflib.SequenceMatcher(None, script, spoken, autojunk=False).get_matching_blocks() if b.size]
    matched = sum(b.size for b in blocks)
    if matched < MIN_MATCH * max(len(script), len(spoken)):
        sys.exit(f'{where}: subtitles and script differ ({matched} of {len(script)} / {len(spoken)} characters agree)')
    out = []
    for c, at in zip(chunks, starts):
        b = next(b for b in blocks if b.a + b.size > at)
        out.append((int(times[b.b + max(0, at - b.a)]), tidy(c['text'], lang)))
    return out


def episode(ep, videos, library, course, released):
    season, number = (1, int(ep[2:])) if ep.startswith('ep') else (int(ep[1]), int(ep[3:]))
    package = library / f's{season:02d}/e{number:02d}'
    kb = json.loads((course / f'content/kb/{ep}.json').read_text(encoding='utf-8'))
    data = {'id': ep, 'season': season, 'number': number, 'game': ep in released}
    for lang in LANGS:
        where = f'{ep} {lang}'
        copy = yaml.safe_load((package / f'copy/{lang}.yaml').read_text(encoding='utf-8'))
        meta = yaml.safe_load((package / 'video.yaml').read_text(encoding='utf-8'))
        label, title = kb['titles'][ep][lang].split(' · ', 1)
        paras = paragraphs(package / f'subs/{lang}.srt', [c for c in kb['chunks'] if c['lang'] == lang], lang, where)
        chapters = [{'at': seconds(c['at']), 'title': c['title'], 'text': []} for c in copy.get('chapters') or [{'at': 0, 'title': None}]]
        # The trailer has no chapters: its one untitled chapter holds the whole text.
        # Chapter times are rounded to the second: a paragraph belongs to the chapter that starts with it.
        begins = [c['at'] - 1 for c in chapters]
        for at, text in paras:
            chapters[max(0, bisect.bisect_right(begins, at) - 1)]['text'].append([at, text])
        for c in chapters:
            if not c['text']:
                sys.exit(f'{where}: no paragraph starts in chapter "{c["title"]}"')
        data[lang] = {
            'label': label, 'title': title, 'videoTitle': copy['title'],
            'summary': [line.strip() for line in copy['summary'].strip().split('\n') if line.strip()],
            'takeaways': copy['takeaways'], 'gameTitle': copy['game'], 'duration': seconds(meta['duration'][lang]),
            'video': videos[lang], 'chapters': chapters,
        }
    return data


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--library', type=pathlib.Path, required=True)
    ap.add_argument('--course', type=pathlib.Path, default=ROOT.parent / 'ai-gacha-course-site')
    a = ap.parse_args()
    published = json.loads((ROOT / 'tools/course_videos.json').read_text(encoding='utf-8'))
    released = json.loads((a.course / 'release.json').read_text(encoding='utf-8'))['production']
    built = {ep: episode(ep, videos, a.library, a.course, released) for ep, videos in published.items()}
    OUT.mkdir(parents=True, exist_ok=True)
    # The sitemap's <lastmod>: the day an episode's content last changed, kept when a rebuild changes nothing.
    today = datetime.date.today().isoformat()
    for ep, data in built.items():
        path = OUT / f'{ep}.json'
        old = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
        updated = old.pop('updated', None)
        data['updated'] = updated if updated and old == data else today
    for old in OUT.glob('*.json'):
        old.unlink()
    for ep, data in built.items():
        (OUT / f'{ep}.json').write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(ep, ' '.join(f'{lang}: {len(data[lang]["chapters"])} chapters' for lang in LANGS))
