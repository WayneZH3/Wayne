import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LIMIT,
  URL_WEIGHT,
  parsePost,
  unitsForCodePoint,
} from "../src/weighted-length.js";

function lengthOf(text) {
  return parsePost(text).weightedLength;
}

describe("code point weights", () => {
  it("counts ASCII as 1 and CJK as 2", () => {
    assert.equal(unitsForCodePoint("A".codePointAt(0)), 1);
    assert.equal(unitsForCodePoint(" ".codePointAt(0)), 1);
    assert.equal(unitsForCodePoint("你".codePointAt(0)), 2);
    assert.equal(unitsForCodePoint("あ".codePointAt(0)), 2);
    assert.equal(unitsForCodePoint("ア".codePointAt(0)), 2);
    assert.equal(unitsForCodePoint("한".codePointAt(0)), 2);
    assert.equal(unitsForCodePoint("。".codePointAt(0)), 2);
    assert.equal(lengthOf("Hi"), 2);
    assert.equal(lengthOf("你好"), 4);
    assert.equal(lengthOf("Hi你好"), 6);
  });

  it("uses inclusive range edges from the v3 config", () => {
    assert.equal(unitsForCodePoint(0x10ff), 1);
    assert.equal(unitsForCodePoint(0x1100), 2);
    assert.equal(unitsForCodePoint(0x200d), 1);
    assert.equal(unitsForCodePoint(0x200e), 2);
    assert.equal(unitsForCodePoint(0x2010), 1);
    assert.equal(unitsForCodePoint(0x201f), 1);
    assert.equal(unitsForCodePoint(0x2020), 2);
    assert.equal(unitsForCodePoint(0x2032), 1);
    assert.equal(unitsForCodePoint(0x2037), 1);
    assert.equal(unitsForCodePoint(0x2038), 2);
    assert.equal(lengthOf("—"), 1);
    assert.equal(lengthOf("′"), 1);
  });

  it("counts fullwidth forms as 2 and halfwidth katakana as 2", () => {
    assert.equal(lengthOf("Ａ"), 2);
    assert.equal(lengthOf("（"), 2);
    assert.equal(lengthOf("("), 1);
    assert.equal(lengthOf("ｱ"), 2);
  });
});

describe("normalization and emoji", () => {
  it("folds a combining accent with NFC before counting", () => {
    assert.equal(lengthOf("A\u0301B"), 2);
    assert.equal(parsePost("A\u0301B").normalizedText, "\u00c1B");
  });

  it("counts U+FB2C after NFC decomposition", () => {
    const normalized = "A\uFB2C".normalize("NFC");
    assert.deepEqual(
      [...normalized].map((ch) => ch.codePointAt(0)),
      [0x41, 0x05e9, 0x05bc, 0x05c1],
    );
    assert.equal(lengthOf("A\uFB2C"), 4);
  });

  it("counts a joined emoji once, at weight 2", () => {
    assert.equal(lengthOf("😀"), 2);
    assert.equal(lengthOf("👍🏻"), 2);
    assert.equal(lengthOf("👨‍👩‍👧‍👦"), 2);
    assert.equal(lengthOf("🇺🇸"), 2);
    assert.equal(lengthOf("1️⃣"), 2);
    assert.equal(lengthOf("1\u20E3"), 2);
    assert.equal(lengthOf("#\u20E3"), 2);
    assert.equal(lengthOf("❤️"), 2);
    assert.equal(lengthOf("❤"), 2);
    assert.equal(lengthOf("©️"), 2);
    assert.equal(lengthOf("©"), 1);
    assert.equal(lengthOf("🏴󠁧󠁢󠁥󠁮󠁧󠁿"), 2);
    assert.equal(lengthOf("🧑‍💻"), 2);
    assert.equal(lengthOf("🏳️‍🌈"), 2);
    assert.equal(lengthOf("👨‍❤️‍👨"), 2);
    assert.equal(lengthOf("H🐱☺👨‍👩‍👧‍👦"), 7);
    assert.equal(lengthOf("🙋🏽👨‍🎤"), 4);
  });

  it("does not fold a text-presentation selector or a redundant FE0F", () => {
    assert.equal(lengthOf("❤\uFE0E"), 4);
    assert.equal(lengthOf("👍\uFE0F"), 4);
  });

  it("counts a flag pair once and a leftover regional indicator on its own", () => {
    assert.equal(lengthOf("🇺🇸🇺"), 4);
    assert.equal(lengthOf("123🇺🇸"), 5);
  });

  it("counts 140 family emoji as exactly the standard limit", () => {
    assert.equal(lengthOf("👨‍👩‍👧‍👦".repeat(140)), 280);
    assert.equal(parsePost("👨‍👩‍👧‍👦".repeat(140)).withinLimit, true);
    assert.equal(parsePost("👨‍👩‍👧‍👦".repeat(141)).withinLimit, false);
  });
});

describe("urls", () => {
  it("counts http and https urls as 23 regardless of their visible length", () => {
    assert.equal(URL_WEIGHT, 23);
    assert.equal(lengthOf("http://test.co"), 23);
    assert.equal(lengthOf("http://a.co"), 23);
    assert.equal(lengthOf("https://example.com/very/long/path?q=1"), 23);
    assert.equal(lengthOf("Hi http://test.co"), 26);
    assert.equal(lengthOf("HTTPS://www.ExaMPLE.COM/index.html"), 23);
    assert.equal(lengthOf("http://example.com:8080/a"), 23);
    assert.equal(lengthOf("https://example.com/a?b=1&c=2#top"), 23);
  });

  it("keeps surrounding punctuation outside the link", () => {
    assert.equal(lengthOf("https://example.com/foo."), 24);
    assert.equal(lengthOf("(https://example.com/foo)"), 25);
    assert.equal(lengthOf("https://en.wikipedia.org/wiki/URL_(disambiguation)"), 23);
    assert.equal(lengthOf("https://en.wikipedia.org/wiki/URL_(disambiguation)."), 24);
    assert.equal(lengthOf("text https://example.com/path_(test) more"), 33);
    assert.equal(lengthOf("go to http://example.com/foo/bar)."), 31);
    assert.equal(lengthOf("text)https://example.com"), 28);
  });

  it("stops a url before CJK text and counts that text by weight", () => {
    assert.equal(lengthOf("详见https://example.com/foo。"), 29);
    assert.equal(lengthOf("详见https://example.com/路径结束"), 35);
    assert.equal(lengthOf("https://example.com/foo/下一句"), 29);
    assert.equal(lengthOf("（https://example.com）"), 27);
  });

  it("counts bare domains and www links when the final label is a known TLD", () => {
    assert.equal(lengthOf("example.com"), 23);
    assert.equal(lengthOf("EXAMPLE.COM"), 23);
    assert.equal(lengthOf("www.example.com"), 23);
    assert.equal(lengthOf("foo.co.jp"), 23);
    assert.equal(lengthOf("hello.io"), 23);
    assert.equal(lengthOf("foo.bar"), 23);
    assert.equal(lengthOf("foo.photography"), 23);
    assert.equal(lengthOf("café.com"), 23);
    assert.equal(lengthOf("hello.中国"), 23);
    assert.equal(lengthOf("foo.公司"), 23);
    assert.equal(lengthOf("详见example.com"), 27);
    assert.equal(lengthOf("详见www.example.com"), 27);
    assert.equal(lengthOf("end with example.com."), 33);
    assert.equal(lengthOf("I.am"), 23);
  });

  it("does not treat emails, file suffixes, or unknown TLDs as links", () => {
    assert.equal(lengthOf("me@example.com"), 14);
    assert.equal(lengthOf("node.js"), 7);
    assert.equal(lengthOf("file.txt"), 8);
    assert.equal(lengthOf("v1.2.3"), 6);
    assert.equal(lengthOf("e.g. this"), 9);
    assert.equal(lengthOf("U.S. policy"), 11);
    assert.equal(lengthOf(".example.com"), 12);
    assert.equal(lengthOf("ftp://example.com"), 17);
    assert.equal(lengthOf("例子.com"), 8);
    assert.equal(lengthOf("https://example.notarealtld/foo"), 31);
    assert.equal(lengthOf("https://user:pass@example.com/a"), 31);
    assert.equal(lengthOf("http://domain-.com"), 18);
    assert.equal(lengthOf("http://localhost/foo"), 20);
    assert.equal(lengthOf("test_underscore.com"), 19);
    assert.equal(lengthOf("http://test_underscore.twitter.com"), 23);
  });

  it("does not shorten a host whose punycode label exceeds 63 characters", () => {
    const text = `http://${"あ".repeat(60)}.com`;
    assert.equal(parsePost(text).linkCount, 0);
    assert.equal(lengthOf(text), 131);
    assert.equal(lengthOf(`http://${"あ".repeat(20)}.com`), 23);
  });

  it("counts a dotted IPv4 host by characters, not as 23", () => {
    const text = "http://192.168.0.1/index.html";
    assert.equal(lengthOf(text), text.length);
    assert.equal(parsePost(text).linkCount, 0);
  });

  it("keeps Cyrillic in the path and reports the link text", () => {
    const parsed = parsePost("http://example.com/Русские_слова");
    assert.equal(parsed.weightedLength, 23);
    assert.deepEqual(parsed.links, ["http://example.com/Русские_слова"]);
  });

  it("counts ten https links as 240 with the spaces between them", () => {
    const link = "https://www.twitter.com/aloha";
    const text = `${Array(10).fill(link).join(" ")} `;
    assert.equal(lengthOf(text), 240);
    assert.equal(parsePost(text).linkCount, 10);
  });
});

describe("limit", () => {
  it("treats 280 narrow characters as the standard limit", () => {
    assert.equal(LIMIT, 280);
    const full = parsePost("a".repeat(280));
    assert.equal(full.weightedLength, 280);
    assert.equal(full.remaining, 0);
    assert.equal(full.withinLimit, true);

    const over = parsePost("a".repeat(281));
    assert.equal(over.weightedLength, 281);
    assert.equal(over.remaining, -1);
    assert.equal(over.withinLimit, false);
  });

  it("treats 140 CJK characters as the same limit", () => {
    assert.equal(lengthOf("你".repeat(140)), 280);
    assert.equal(lengthOf("你".repeat(141)), 282);
  });

  it("counts spaces and newlines", () => {
    assert.equal(lengthOf(""), 0);
    assert.equal(lengthOf("   "), 3);
    assert.equal(lengthOf("\n"), 1);
    assert.equal(lengthOf("a\nb"), 3);
  });

  it("keeps narrow + wide + links consistent with the total", () => {
    const samples = [
      "Hi 你好 https://example.com/a/b 👍🏻。",
      "see example.com and node.js",
      "👨‍👩‍👧‍👦".repeat(3) + " end",
      "",
    ];
    for (const sample of samples) {
      const parsed = parsePost(sample);
      assert.equal(
        parsed.narrowCount + parsed.wideCount * 2 + parsed.linkCount * URL_WEIGHT,
        parsed.weightedLength,
      );
    }
  });
});
