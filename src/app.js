import { LIMIT, parsePost } from "./weighted-length.js";

const COPY = {
  en: {
    htmlLang: "en",
    docTitle: "X post length",
    eyebrow: "In the browser",
    title: "X post length",
    lede: "A weighted-length calculator for a standard post. The draft stays in this page.",
    lang: "中文",
    label: "Draft",
    placeholder: "Write a post…",
    caption: "remaining of 280",
    narrow: "Weight 1",
    wide: "Weight 2",
    links: "Links",
    examples: "Try",
    exampleLabels: ["English", "中文", "Link"],
    preview: "Preview",
    previewEmpty: "The draft shows up here. Links that count as 23 are marked.",
    linkTitle: "Counts as 23",
    rulesSummary: "Counting rules used here",
    rules: [
      "The number on screen is the standard 280 from X’s public twitter-text v3 config. It is not a longer paid-account limit.",
      "Code points in the published weight-1 ranges count as 1, including Latin letters, digits, spaces, newlines, and common punctuation. Other characters count as 2, including Chinese, Japanese, Korean, and emoji.",
      "A joined emoji counts once, as 2. That includes skin tones, flags, keycaps, variation selector 16, and sequences joined by a zero-width joiner.",
      "An http or https link counts as 23, however long it looks. So does a www link, and a bare domain such as example.com when its last label is in this page’s built-in TLD list. Highlighted text is what was counted as a link.",
      "The draft is NFC-normalized before counting. Trailing punctuation after a link is not part of the 23.",
    ],
    footer:
      "Not affiliated with X. This page only measures length. It does not post, and it does not check media, polls, or invalid characters. The README lists the gaps, including dotted IP addresses and uncommon domain suffixes.",
    statusEmpty: "Nothing typed yet. 280 remaining.",
    statusOk: (used, left) => `${used} weighted. ${left} remaining of ${LIMIT}.`,
    statusClose: (used, left) => `${used} weighted. ${left} left of ${LIMIT}.`,
    statusOver: (used, over) => `${used} weighted. ${over} over the standard ${LIMIT}.`,
  },
  zh: {
    htmlLang: "zh-Hans",
    docTitle: "X 帖子长度",
    eyebrow: "在浏览器里",
    title: "X 帖子长度",
    lede: "按标准帖子的加权长度计算。草稿只留在这个页面里。",
    lang: "English",
    label: "草稿",
    placeholder: "写一条帖子…",
    caption: "距 280 还剩",
    narrow: "权重 1",
    wide: "权重 2",
    links: "链接",
    examples: "试试",
    exampleLabels: ["英文", "中文", "链接"],
    preview: "预览",
    previewEmpty: "草稿会显示在这里。按 23 计算的链接会被标出来。",
    linkTitle: "按 23 计算",
    rulesSummary: "这里使用的计数规则",
    rules: [
      "屏幕上的上限是 280，来自 X 公开的 twitter-text v3 配置。这里没有单独的付费长文上限。",
      "落在公开“权重 1”区间里的码位算 1，包括拉丁字母、数字、空格、换行和常见标点。其余字符算 2，包括中文、日文、韩文和 emoji。",
      "连在一起的 emoji 只算一次，记为 2。包括肤色、旗帜、按键帽、变体选择符 16，以及用零宽连接符连起来的序列。",
      "http 或 https 链接无论看起来多长，都算 23。www 链接也是。像 example.com 这样的裸域名，只有最后一段在本页内置的顶级域名表里时才算 23。被标出的文字就是按链接计算的部分。",
      "计数前会先做 Unicode NFC 规范化。链接后面的标点不算进那 23 个。",
    ],
    footer:
      "与 X 无关。这个页面只测量长度，不会发帖，也不检查媒体、投票或非法字符。README 写明了做不到的地方，包括点分 IP 地址和不常见的域名后缀。",
    statusEmpty: "还没有输入。还剩 280。",
    statusOk: (used, left) => `加权长度 ${used}。距 ${LIMIT} 还剩 ${left}。`,
    statusClose: (used, left) => `加权长度 ${used}。距 ${LIMIT} 还剩 ${left}。`,
    statusOver: (used, over) => `加权长度 ${used}。超出标准上限 ${LIMIT} 共 ${over}。`,
  },
};

const EXAMPLES = [
  "Shipping the notes today. The short version is ready.",
  "今天把短的这一版发出去。",
  "Notes: https://example.com/docs/length and a wave 👋",
];

const draft = document.querySelector("#draft");
const composer = document.querySelector("#composer");
const bar = document.querySelector("#bar");
const remaining = document.querySelector("#remaining");
const status = document.querySelector("#status");
const preview = document.querySelector("#preview");
const stats = document.querySelector("#stats");
const langButton = document.querySelector("#lang");

let lang = initialLanguage();

langButton.addEventListener("click", () => {
  lang = lang === "en" ? "zh" : "en";
  try {
    localStorage.setItem("x-length-lang", lang);
  } catch {
    // The language still switches for this visit if storage is blocked.
  }
  renderChrome();
  renderDraft();
});

document.querySelector("#example-buttons").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-example]");
  if (!button) return;
  draft.value = EXAMPLES[Number(button.dataset.example)];
  draft.focus();
  renderDraft();
});

draft.addEventListener("input", renderDraft);

renderChrome();
renderDraft();

function initialLanguage() {
  try {
    const saved = localStorage.getItem("x-length-lang");
    if (saved === "en" || saved === "zh") return saved;
  } catch {
    // Ignore storage failures and use the browser language.
  }
  const browser = (navigator.language || "").toLowerCase();
  return browser.startsWith("zh") ? "zh" : "en";
}

function renderChrome() {
  const copy = COPY[lang];
  document.documentElement.lang = copy.htmlLang;
  document.title = copy.docTitle;
  text("#eyebrow", copy.eyebrow);
  text("#title", copy.title);
  text("#lede", copy.lede);
  text("#lang", copy.lang);
  text("#draft-label", copy.label);
  text("#count-caption", copy.caption);
  text("#examples-label", copy.examples);
  text("#preview-title", copy.preview);
  text("#rules-summary", copy.rulesSummary);
  text("#footer", copy.footer);
  draft.placeholder = copy.placeholder;
  langButton.setAttribute("aria-label", copy.lang);

  const rules = document.querySelector("#rules-body");
  rules.replaceChildren();
  const list = document.createElement("ul");
  for (const rule of copy.rules) {
    const item = document.createElement("li");
    item.textContent = rule;
    list.append(item);
  }
  rules.append(list);

  const buttons = document.querySelector("#example-buttons");
  buttons.replaceChildren();
  copy.exampleLabels.forEach((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.example = String(index);
    button.textContent = label;
    buttons.append(button);
  });

  stats.replaceChildren();
  for (const key of ["narrow", "wide", "links"]) {
    const wrap = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = copy[key];
    const value = document.createElement("dd");
    value.id = `stat-${key}`;
    value.textContent = "0";
    wrap.append(term, value);
    stats.append(wrap);
  }
}

function renderDraft() {
  const copy = COPY[lang];
  const parsed = parsePost(draft.value);
  const ratio = Math.min(1, parsed.weightedLength / LIMIT);
  bar.style.width = `${ratio * 100}%`;
  remaining.textContent = String(parsed.remaining);

  composer.classList.toggle("is-over", !parsed.withinLimit);
  composer.classList.toggle(
    "is-close",
    parsed.withinLimit && parsed.weightedLength > 0 && parsed.remaining <= 20,
  );

  if (parsed.weightedLength === 0) status.textContent = copy.statusEmpty;
  else if (!parsed.withinLimit) {
    status.textContent = copy.statusOver(parsed.weightedLength, -parsed.remaining);
  } else if (parsed.remaining <= 20) {
    status.textContent = copy.statusClose(parsed.weightedLength, parsed.remaining);
  } else {
    status.textContent = copy.statusOk(parsed.weightedLength, parsed.remaining);
  }

  document.querySelector("#stat-narrow").textContent = String(parsed.narrowCount);
  document.querySelector("#stat-wide").textContent = String(parsed.wideCount);
  document.querySelector("#stat-links").textContent =
    parsed.linkCount === 0 ? "0" : `${parsed.linkCount} × 23`;

  preview.replaceChildren();
  if (parsed.weightedLength === 0) {
    preview.classList.add("is-empty");
    preview.textContent = copy.previewEmpty;
    return;
  }
  preview.classList.remove("is-empty");
  for (const segment of parsed.segments) {
    if (segment.type === "url") {
      const mark = document.createElement("span");
      mark.className = "link";
      mark.title = copy.linkTitle;
      mark.textContent = segment.text;
      preview.append(mark);
    } else {
      preview.append(segment.text);
    }
  }
}

function text(selector, value) {
  document.querySelector(selector).textContent = value;
}
