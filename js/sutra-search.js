import { simplified } from './sutra-characters.js?v=1';

const aliases = {
  '裏': '里', '裡': '里', '峯': '峰', '毘': '毗', '呪': '咒',
  '迴': '回', '佗': '他', '衆': '众', '𤦲': '磲',
};
const ignored = /[\p{White_Space}\p{P}\p{M}]/u;

function foldChar(char) {
  return ignored.test(char) ? '' : (aliases[char] || simplified[char] || char);
}

export function normalizeSutra(text) {
  return Array.from(text.normalize('NFKC').toLowerCase(), foldChar).join('');
}

export function splitSutraParagraph(paragraph) {
  const parts = paragraph.type === 'verse'
    ? paragraph.text.split('　')
    : paragraph.text.match(/[^。！？；]+[。！？；]?/g) || [paragraph.text];
  return parts.map((part) => part.trim()).filter(Boolean);
}

function chineseChapterNumber(number) {
  const digits = '零一二三四五六七八九';
  if (number < 10) return `第${digits[number]}品`;
  const tens = number >= 20 ? '二' : '';
  const ones = number % 10 ? digits[number % 10] : '';
  return `第${tens}十${ones}品`;
}

export function buildSutraIndex(chapters) {
  return chapters.map((chapter) => ({
    chapter,
    title: normalizeSutra(`第${chapter.no}品 ${chapter.title}`),
    chineseChapter: chapter.no >= 1 && chapter.no <= 28 ? chineseChapterNumber(chapter.no) : '', 
    sentences: chapter.paragraphs.flatMap(splitSutraParagraph).map((text) => ({
      text,
      normalized: normalizeSutra(text),
    })),
  }));
}

export function searchSutra(index, query) {
  const key = normalizeSutra(query);
  if (!key) return index.map(({ chapter }) => ({ chapter }));
  return index.flatMap(({ chapter, title, chineseChapter, sentences }) => {
    if (key === chineseChapter) return [{ chapter }];
    const sentenceIndex = sentences.findIndex(({ normalized }) => normalized.includes(key));
    if (sentenceIndex >= 0) {
      return [{ chapter, sentenceIndex, text: sentences[sentenceIndex].text }];
    }
    const passage = sentences.map(({ normalized }) => normalized).join('');
    const hit = passage.indexOf(key);
    if (hit >= 0) {
      let offset = 0;
      const start = sentences.findIndex(({ normalized }) => {
        offset += normalized.length;
        return offset > hit;
      });
      const text = sentences.slice(start, start + 2).map((sentence) => sentence.text).join('');
      return [{ chapter, sentenceIndex: start, text }];
    }
    return title.includes(key) ? [{ chapter }] : [];
  });
}

export function sutraSnippet(text, query) {
  const chars = Array.from(text);
  const key = normalizeSutra(query);
  const normalized = normalizeSutra(text);
  const start = normalized.indexOf(key);
  if (start < 0 || !key) return { before: chars.slice(0, 64).join(''), match: '', after: '' };

  let offset = 0;
  let from = -1;
  let to = chars.length;
  for (const [i, char] of chars.entries()) {
    offset += normalizeSutra(char).length;
    if (from < 0 && offset > start) from = i;
    if (offset >= start + key.length) {
      to = i + 1;
      break;
    }
  }
  const previewStart = Math.max(0, from - 12);
  const previewEnd = to + 17;
  return {
    before: (previewStart ? '…' : '') + chars.slice(previewStart, from).join(''),
    match: chars.slice(from, to).join(''),
    after: chars.slice(to, previewEnd).join('') + (previewEnd < chars.length ? '…' : ''),
  };
}
