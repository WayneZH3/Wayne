/**
 * Weighted length of an X post, following the published twitter-text v3
 * configuration (read from twitter/twitter-text config/v3.json on 2026-12-06):
 *
 *   maxWeightedTweetLength: 280
 *   scale: 100
 *   defaultWeight: 200
 *   transformedURLLength: 23
 *   emojiParsingEnabled: true
 *   weight 100 for code points in:
 *     U+0000–U+10FF, U+2000–U+200D, U+2010–U+201F, U+2032–U+2037
 *
 * The displayed length is the sum of weights divided by the scale.
 * Code points in those ranges count as 1. Everything else counts as 2,
 * which is why CJK characters and emoji count as 2.
 *
 * Text is NFC-normalized first, same as twitter-text's parser.
 *
 * Emoji sequences (keycaps, flags, tag sequences, skin tones, FE0F, ZWJ)
 * count once, at the default weight of 2. A single pictograph with no
 * extender uses its own code-point weight, so "©" stays 1 and "😀" stays 2.
 *
 * URLs counted as 23 are described in findUrls(). This is a documented
 * subset of twitter-text's autolinker, not a copy of its regexes.
 */

export const LIMIT = 280;
export const URL_WEIGHT = 23;
export const SCALE = 100;
export const DEFAULT_WEIGHT = 200;

export const WEIGHT_RANGES = [
  { start: 0x0000, end: 0x10ff, weight: 100 },
  { start: 0x2000, end: 0x200d, weight: 100 },
  { start: 0x2010, end: 0x201f, weight: 100 },
  { start: 0x2032, end: 0x2037, weight: 100 },
];

const GTLD_LIST = [
  "com", "org", "net", "edu", "gov", "mil", "int", "info", "biz", "name",
  "pro", "museum", "aero", "coop", "asia", "jobs", "mobi", "travel", "tel",
  "post", "xxx", "app", "dev", "xyz", "online", "site", "tech", "store",
  "blog", "news", "media", "design", "studio", "cloud", "email", "link",
  "live", "world", "life", "space", "shop", "club", "wiki", "video", "photo",
  "art", "music", "network", "digital", "today", "website", "page", "top",
  "vip", "bar", "photography", "gallery", "academy", "company", "community",
  "group", "press", "social", "agency", "tools", "systems", "solutions",
  "education", "school", "university", "international", "software", "science",
  "health", "finance", "games", "fun", "cool", "best", "moe", "zip", "mov",
  "red", "green", "blue", "one", "nyc", "london", "tokyo", "cafe", "pizza",
  "legal",
];

// Two-letter ccTLDs. This is a built-in list, not a live IANA feed.
const CCTLD_LIST = (
  "ac ad ae af ag ai al am ao aq ar as at au aw ax az " +
  "ba bb bd be bf bg bh bi bj bm bn bo br bs bt bw by bz " +
  "ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz " +
  "de dj dk dm do dz ec ee eg er es et eu fi fj fk fm fo fr " +
  "ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy " +
  "hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp " +
  "ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly " +
  "ma mc md me mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz " +
  "na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn " +
  "pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl " +
  "sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr " +
  "tt tv tw tz ua ug uk us uy uz va vc ve vg vi vn vu wf ws ye yt za " +
  "zm zw"
).split(" ");

// Internationalized TLDs a Chinese reader is likely to type without a scheme.
const IDN_TLDS = ["中国", "中國", "公司", "网络", "網絡", "香港", "台湾", "台灣"];

const GTLDS = new Set(GTLD_LIST);
const CCTLDS = new Set(CCTLD_LIST);
const IDN_TLD_SET = new Set(IDN_TLDS);
const IDN_TLDS_BY_LENGTH = [...IDN_TLDS].sort((a, b) => b.length - a.length);

const TRAILING_URL_CHARS = new Set([
  ".", ",", ";", ":", "!", "?", "'", '"',
  "，", "。", "！", "？", "、", "；", "：",
]);

export function unitsForCodePoint(codePoint) {
  for (const range of WEIGHT_RANGES) {
    if (codePoint >= range.start && codePoint <= range.end) return 1;
  }
  return 2;
}

export function parsePost(input) {
  const text = (input == null ? "" : String(input)).normalize("NFC");
  const urls = findUrls(text);
  const segments = [];
  let urlIndex = 0;
  let sum = 0;
  let narrowCount = 0;
  let wideCount = 0;

  const pushText = (chunk) => {
    const last = segments[segments.length - 1];
    if (last && last.type === "text") last.text += chunk;
    else segments.push({ type: "text", text: chunk });
  };

  let i = 0;
  while (i < text.length) {
    while (urlIndex < urls.length && urls[urlIndex].start < i) urlIndex += 1;
    if (urlIndex < urls.length && urls[urlIndex].start === i) {
      const url = urls[urlIndex];
      sum += URL_WEIGHT * SCALE;
      segments.push({ type: "url", text: url.text });
      i = url.end;
      urlIndex += 1;
      continue;
    }

    const emojiLen = emojiLengthAt(text, i);
    if (emojiLen > 0) {
      sum += DEFAULT_WEIGHT;
      wideCount += 1;
      pushText(text.slice(i, i + emojiLen));
      i += emojiLen;
      continue;
    }

    const codePoint = text.codePointAt(i);
    const len = codePoint > 0xffff ? 2 : 1;
    const units = unitsForCodePoint(codePoint);
    sum += units * SCALE;
    if (units === 1) narrowCount += 1;
    else wideCount += 1;
    pushText(text.slice(i, i + len));
    i += len;
  }

  const weightedLength = Math.trunc(sum / SCALE);
  return {
    weightedLength,
    limit: LIMIT,
    remaining: LIMIT - weightedLength,
    withinLimit: weightedLength <= LIMIT,
    narrowCount,
    wideCount,
    linkCount: urls.length,
    segments,
    links: urls.map((url) => url.text),
    normalizedText: text,
  };
}

function emojiLengthAt(text, index) {
  const keycap = keycapLength(text, index);
  if (keycap) return keycap;
  const tags = tagSequenceLength(text, index);
  if (tags) return tags;
  const flag = flagLength(text, index);
  if (flag) return flag;

  const base = cpAt(text, index);
  if (!base || !isExtendedPictographic(base.cp)) return 0;
  let pos = consumeVariationAndModifier(text, base.cp, index + base.len);
  let extended = pos > index + base.len;
  while (true) {
    const joiner = cpAt(text, pos);
    if (!joiner || joiner.cp !== 0x200d) break;
    const next = cpAt(text, pos + joiner.len);
    if (!next || !isExtendedPictographic(next.cp)) break;
    pos += joiner.len + next.len;
    pos = consumeVariationAndModifier(text, next.cp, pos);
    extended = true;
  }
  return extended ? pos - index : 0;
}

function keycapLength(text, index) {
  const base = text[index];
  if (!/[0-9#*]/.test(base || "")) return 0;
  let end = index + 1;
  if (text[end] === "\uFE0F") end += 1;
  if (text[end] !== "\u20E3") return 0;
  return end + 1 - index;
}

function tagSequenceLength(text, index) {
  const base = cpAt(text, index);
  if (!base || base.cp !== 0x1f3f4) return 0;
  let pos = index + base.len;
  let tags = 0;
  while (true) {
    const tag = cpAt(text, pos);
    if (!tag || tag.cp < 0xe0020 || tag.cp > 0xe007e) break;
    tags += 1;
    pos += tag.len;
  }
  const cancel = cpAt(text, pos);
  if (tags === 0 || !cancel || cancel.cp !== 0xe007f) return 0;
  return pos + cancel.len - index;
}

function flagLength(text, index) {
  const first = cpAt(text, index);
  if (!first || !isRegionalIndicator(first.cp)) return 0;
  const second = cpAt(text, index + first.len);
  if (!second || !isRegionalIndicator(second.cp)) return 0;
  return first.len + second.len;
}

function consumeVariationAndModifier(text, baseCp, pos) {
  const vs = cpAt(text, pos);
  if (vs && vs.cp === 0xfe0f) {
    const after = cpAt(text, pos + vs.len);
    const joins = after && (after.cp === 0x200d || isSkinTone(after.cp));
    // A redundant FE0F after an emoji that is already emoji-presentation
    // (for example 👍️) is counted on its own. FE0F is consumed when it
    // actually changes presentation, or when a joiner or skin tone follows.
    if (!isEmojiPresentation(baseCp) || joins) pos += vs.len;
  }
  const modifier = cpAt(text, pos);
  if (modifier && isSkinTone(modifier.cp)) pos += modifier.len;
  return pos;
}

function findUrls(text) {
  const urls = [];
  let i = 0;
  while (i < text.length) {
    const schemeEnd = matchSchemeUrl(text, i);
    if (schemeEnd) {
      urls.push({ start: i, end: schemeEnd, text: text.slice(i, schemeEnd) });
      i = schemeEnd;
      continue;
    }
    const bareEnd = matchBareUrl(text, i);
    if (bareEnd) {
      urls.push({ start: i, end: bareEnd, text: text.slice(i, bareEnd) });
      i = bareEnd;
      continue;
    }
    const codePoint = text.codePointAt(i);
    i += codePoint > 0xffff ? 2 : 1;
  }
  return urls;
}

function matchSchemeUrl(text, index) {
  const match = /^https?:\/\//i.exec(text.slice(index));
  if (!match) return null;
  const hostStart = index + match[0].length;
  if (text[hostStart] === "[") return null;
  const hostEnd = matchHost(text, hostStart, readSchemeLabel);
  if (hostEnd == null || !dnsLabelsFit(text.slice(hostStart, hostEnd))) return null;
  const end = trimUrlEnd(text, index, extendPortAndPath(text, hostEnd));
  return end > hostStart ? end : null;
}

function matchBareUrl(text, index) {
  if (!isUrlBoundary(text, index)) return null;
  const hostEnd = matchHost(text, index, readBareLabel);
  if (hostEnd == null || !dnsLabelsFit(text.slice(index, hostEnd))) return null;
  const end = trimUrlEnd(text, index, extendPortAndPath(text, hostEnd));
  return end > index ? end : null;
}

// twitter-text rejects a host when any DNS label is longer than 63 characters
// after IDNA conversion. The WHATWG URL parser does that conversion.
function dnsLabelsFit(host) {
  try {
    const ascii = new URL(`http://${host}`).hostname;
    return ascii.split(".").every((label) => label.length > 0 && label.length <= 63);
  } catch {
    return false;
  }
}

// Hosts need a final label in the built-in TLD list. The match stops at the
// longest prefix that ends in a known TLD, so "example.com.notarealtld"
// counts only "example.com".
function matchHost(text, index, readLabel) {
  let pos = index;
  let labels = 0;
  let lastGood = null;
  while (pos < text.length) {
    let label = readLabel(text, pos);
    if (!label && labels > 0) label = readIdnTld(text, pos);
    if (!label) break;
    if (label.text.startsWith("-") || label.text.endsWith("-")) break;
    labels += 1;
    pos = label.end;
    if (labels >= 2 && isKnownTld(label.text)) lastGood = pos;
    if (text[pos] !== ".") break;
    const next = readLabel(text, pos + 1) || readIdnTld(text, pos + 1);
    if (!next) break;
    pos += 1;
  }
  return lastGood;
}

function extendPortAndPath(text, end) {
  let pos = end;
  if (text[pos] === ":" && isDigit(text[pos + 1])) {
    pos += 1;
    while (isDigit(text[pos])) pos += 1;
  }
  if (text[pos] === "/" || text[pos] === "?" || text[pos] === "#") {
    while (pos < text.length) {
      const codePoint = text.codePointAt(pos);
      if (!isPathChar(codePoint)) break;
      pos += codePoint > 0xffff ? 2 : 1;
    }
  }
  return pos;
}

function trimUrlEnd(text, start, end) {
  while (end > start) {
    const prev = codePointBefore(text, end);
    const ch = String.fromCodePoint(prev.cp);
    if (TRAILING_URL_CHARS.has(ch)) {
      end = prev.index;
      continue;
    }
    if (ch === ")") {
      let open = 0;
      let close = 0;
      for (let i = start; i < end; i += 1) {
        if (text[i] === "(") open += 1;
        else if (text[i] === ")") close += 1;
      }
      if (close > open) {
        end = prev.index;
        continue;
      }
    }
    break;
  }
  return end;
}

function readBareLabel(text, index) {
  return readLabel(text, index, isBareLabelStart, isBareLabelChar);
}

function readSchemeLabel(text, index) {
  return readLabel(text, index, isSchemeLabelStart, isSchemeLabelChar);
}

function readLabel(text, index, isStart, isChar) {
  const first = text.codePointAt(index);
  if (first === undefined || !isStart(first)) return null;
  let pos = index + (first > 0xffff ? 2 : 1);
  while (pos < text.length) {
    const codePoint = text.codePointAt(pos);
    if (!isChar(codePoint)) break;
    pos += codePoint > 0xffff ? 2 : 1;
  }
  const value = text.slice(index, pos);
  if (value.endsWith("-") || value.endsWith("_")) return null;
  return { text: value, end: pos };
}

function readIdnTld(text, index) {
  for (const tld of IDN_TLDS_BY_LENGTH) {
    if (!text.startsWith(tld, index)) continue;
    const after = index + tld.length;
    const next = text.codePointAt(after);
    if (next !== undefined && isIdnTldContinuation(next)) continue;
    return { text: tld, end: after };
  }
  return null;
}

function isKnownTld(label) {
  if (IDN_TLD_SET.has(label)) return true;
  const lower = label.toLowerCase();
  if (GTLDS.has(lower)) return true;
  return lower.length === 2 && CCTLDS.has(lower);
}

function isUrlBoundary(text, index) {
  if (index === 0) return true;
  const { cp } = codePointBefore(text, index);
  if (cp <= 0x7f) return !/[A-Za-z0-9@/._-]/.test(String.fromCodePoint(cp));
  const ch = String.fromCodePoint(cp);
  if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u.test(ch)) {
    return true;
  }
  return !/[\p{L}\p{N}]/u.test(ch);
}

function isBareLabelStart(cp) {
  if (cp >= 0xff00) return false;
  return /[0-9]/.test(String.fromCodePoint(cp)) || isLatinLetter(cp);
}

function isBareLabelChar(cp) {
  return cp === 0x2d || isBareLabelStart(cp) || isMark(cp);
}

function isSchemeLabelStart(cp) {
  if (cp === 0x2d || cp === 0x5f || cp === 0x25) return false;
  return isSchemeLabelChar(cp);
}

function isSchemeLabelChar(cp) {
  if (cp === 0x2d || cp === 0x5f || cp === 0x25) return true;
  const ch = String.fromCodePoint(cp);
  return /[\p{L}\p{N}\p{M}\p{So}]/u.test(ch);
}

function isPathChar(cp) {
  if (cp <= 0x20 || cp === 0x7f) return false;
  const ch = String.fromCodePoint(cp);
  if (/[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]/.test(ch)) return true;
  return /\p{Script=Latin}|\p{Script=Cyrillic}|\p{M}/u.test(ch);
}

function isLatinLetter(cp) {
  return /\p{Script=Latin}/u.test(String.fromCodePoint(cp));
}

function isMark(cp) {
  return /\p{M}/u.test(String.fromCodePoint(cp));
}

function isIdnTldContinuation(cp) {
  return /[\p{L}\p{N}]/u.test(String.fromCodePoint(cp));
}

function isExtendedPictographic(cp) {
  return /\p{Extended_Pictographic}/u.test(String.fromCodePoint(cp));
}

function isEmojiPresentation(cp) {
  return /\p{Emoji_Presentation}/u.test(String.fromCodePoint(cp));
}

function isRegionalIndicator(cp) {
  return cp >= 0x1f1e6 && cp <= 0x1f1ff;
}

function isSkinTone(cp) {
  return cp >= 0x1f3fb && cp <= 0x1f3ff;
}

function isDigit(ch) {
  return ch !== undefined && ch >= "0" && ch <= "9";
}

function cpAt(text, index) {
  if (index < 0 || index >= text.length) return null;
  const cp = text.codePointAt(index);
  return { cp, len: cp > 0xffff ? 2 : 1 };
}

function codePointBefore(text, index) {
  const unit = text.charCodeAt(index - 1);
  if (unit >= 0xdc00 && unit <= 0xdfff && index >= 2) {
    const high = text.charCodeAt(index - 2);
    if (high >= 0xd800 && high <= 0xdbff) {
      return { cp: text.codePointAt(index - 2), index: index - 2 };
    }
  }
  return { cp: unit, index: index - 1 };
}
