# X post length

A small static page that shows the weighted length of a standard X post while you type.

It runs in the browser. There is no server, account, or upload. This repository was a placeholder README before this page; the tool is new, and it does not claim a history, users, or a live deployment.

The same README continues in Simplified Chinese below.

## Run the page

From this directory:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>. `npm start` runs that same command.

The page loads `src/weighted-length.js` as a module. Some browsers block modules opened from a `file://` URL, so use the local server above instead of double-clicking `index.html`.

## Run the tests

Node.js 18 or newer. There is no install step and there are no dependencies.

```bash
npm test
```

That runs `node --test` on `test/weighted-length.test.js`. The tests cover the weight table, NFC, emoji sequences, links, and the 280 limit. They do not launch a browser.

## Counting rules

The numbers come from the public [twitter-text v3 configuration](https://github.com/twitter/twitter-text/blob/master/config/v3.json), as published on GitHub when this page was written (6 December 2026):

| Setting | Value |
| --- | --- |
| `maxWeightedTweetLength` | 280 |
| `scale` | 100 |
| `defaultWeight` | 200 |
| `transformedURLLength` | 23 |
| `emojiParsingEnabled` | true |

The weighted length is the sum of the weights divided by 100. Because every weight used here is a multiple of 100, the result is a whole number.

**Weight 1.** Code points in these inclusive ranges weigh 100, so they count as 1:

- U+0000–U+10FF
- U+2000–U+200D
- U+2010–U+201F
- U+2032–U+2037

That covers ASCII and most Latin, the usual digits and punctuation, spaces, and newlines. An em dash (U+2014) and a prime (U+2032) are in those ranges, so each counts as 1.

**Weight 2.** Every other code point weighs 200 and counts as 2. Chinese, Japanese, Korean, emoji, and fullwidth forms fall here. `你` counts as 2. `Ａ` (fullwidth A) counts as 2. `(` counts as 1 and `（` counts as 2.

**NFC.** The draft is passed through `String.prototype.normalize("NFC")` before counting, which is what twitter-text does. `A` plus a combining acute plus `B` counts as 2, not 3.

**Emoji.** With emoji parsing enabled, a joined emoji counts once at the default weight, so it contributes 2 rather than the sum of its code points. This page treats these as one emoji:

- a keycap (`1️⃣`, or a digit / `#` / `*` plus U+20E3)
- a pair of regional indicators (🇺🇸)
- a tag sequence such as the England flag
- an Extended_Pictographic character plus a skin tone, variation selector 16 (U+FE0F), or a zero-width joiner sequence

A pictograph with no extender uses its own code-point weight. `😀` is already weight 2. `©` is inside a weight-1 range, so it stays 1, while `©️` (copyright plus U+FE0F) counts as 2. A redundant U+FE0F after an emoji that is already emoji-presentation, such as 👍 plus U+FE0F, is not absorbed. U+FE0E (text presentation) is not absorbed either, so ❤ plus U+FE0E counts as 4.

Grouping uses Unicode properties, not a frozen emoji list. A newer joiner sequence such as 🧑‍💻 counts as 2. twitter-text 3.1.0 still splits some of those and counts them higher. The v3 config says a joined emoji has one default weight; this page follows that.

**Links count as 23.** That is `transformedURLLength` from the same config. X’s counting documentation describes t.co wrapping as 23 regardless of the visible URL. Each link below contributes 23, and the preview highlights that span:

- `http://` and `https://` URLs whose host ends in a known TLD, including a port and a path
- `www.` links and bare domains such as `example.com`, on the same TLD rule
- internationalized TLDs in the built-in list (`中国`, `中國`, `公司`, `网络`, `網絡`, and a few others)

The TLD list is in `src/weighted-length.js`. It is every two-letter ccTLD this file includes, a curated set of common gTLDs, and those IDN TLDs. It is not a live copy of the IANA database. A suffix that is not in the list is counted character by character unless you write `http://` or `https://` and the final label is still a known TLD. `node.js` and `file.txt` are not links. `me@example.com` is not a link.

The matcher also follows a few twitter-text results that are easy to miss:

- The link stops at the longest host prefix that ends in a known TLD. `example.com.notarealtld` counts only `example.com` as 23.
- A DNS label longer than 63 characters after IDNA conversion is not a link. The page uses the platform `URL` parser for that conversion.
- Trailing `. , ; : ! ?` and an unmatched `)` are left outside the link. A balanced pair such as `URL_(disambiguation)` stays inside.
- CJK characters are not included in the path. `https://example.com/路径` counts the URL through the slash, then weighs `路径` as text. Latin and Cyrillic letters can be part of the path.
- A bare domain does not swallow the Han, Hiragana, Katakana, or Hangul characters before it. `详见example.com` weighs `详见` as text and `example.com` as 23.
- A token whose last label is a real ccTLD is a link even when it is short. `I.am` and `read.it` count as 23. The preview marks them so you can see the choice. `e.g.` and `U.S.` do not, because those last labels are a single letter.

Spaces and newlines count. An empty draft has length 0. Three spaces have length 3.

The breakdown on the page is the same total: weight-1 characters, plus twice the weight-2 units (including each joined emoji), plus 23 for each link.

## What this does not do

- It is not part of X, and it does not post.
- It always measures against 280. Paid accounts can be allowed longer posts; this page has no second limit. The remainder is allowed to go negative so you can see how far past 280 the draft is.
- It does not count images, video, polls, or quote posts.
- It does not reject noncharacters or directional overrides. Those still have a weight. X may refuse a post this page still measures.
- A dotted IPv4 URL such as `http://192.168.0.1/` is counted character by character. twitter-text 3.1.0’s extractor does the same. A bracketed IPv6 host is not detected as a link either.
- `http://user:pass@example.com` and `http://localhost` are not shortened.
- A scheme URL whose final label is not in the built-in list, such as `https://example.notarealtld/foo`, is not shortened.
- The live X composer can change. Treat a result near 280 as a guide and check the composer before posting.

While this was written, the counter was compared with twitter-text 3.1.0 on ordinary Latin text, CJK, punctuation, emoji sequences from that library’s own examples, and the link shapes above. twitter-text is not a dependency of this page. The joiner-sequence difference described earlier is the one intentional mismatch with that version.

## License

[MIT](LICENSE).

---

# X 帖子长度

一个很小的静态页面：你打字的时候，它显示一条标准 X 帖子的加权长度。

它在浏览器里运行。没有服务器，没有账号，也不会上传草稿。这个仓库在加入这个页面前只有一个占位 README。这是一个新的小工具，没有用户量、星标或上线记录可讲。

## 打开页面

在本目录执行：

```bash
python3 -m http.server 8080
```

然后打开 <http://localhost:8080>。`npm start` 跑的是同一条命令。

页面以模块方式加载 `src/weighted-length.js`。有的浏览器会拦截从 `file://` 打开的模块，所以请用上面的本地服务器，不要指望双击 `index.html` 一定能用。

## 运行测试

需要 Node.js 18 或更新版本。不用安装依赖。

```bash
npm test
```

这会用 `node --test` 运行 `test/weighted-length.test.js`。测试覆盖权重表、NFC、emoji 序列、链接和 280 上限。测试不会打开浏览器。

## 计数规则

数字来自公开的 [twitter-text v3 配置](https://github.com/twitter/twitter-text/blob/master/config/v3.json)。下面的值是写这个页面时（2026 年 12 月 6 日）GitHub 上的内容：

| 设置 | 值 |
| --- | --- |
| `maxWeightedTweetLength` | 280 |
| `scale` | 100 |
| `defaultWeight` | 200 |
| `transformedURLLength` | 23 |
| `emojiParsingEnabled` | true |

加权长度等于权重之和除以 100。这里用到的权重都是 100 的倍数，所以结果是整数。

**权重 1。** 下面这些闭区间里的码位权重是 100，算 1 个：

- U+0000–U+10FF
- U+2000–U+200D
- U+2010–U+201F
- U+2032–U+2037

这包括 ASCII 和大部分拉丁字母、常见数字和标点、空格、换行。破折号（U+2014）和撇号式的 prime（U+2032）也在里面，各算 1。

**权重 2。** 其他码位权重是 200，算 2 个。中文、日文、韩文、emoji 和全角字符都在这里。`你` 算 2。全角 `Ａ` 算 2。半角 `(` 算 1，全角 `（` 算 2。

**NFC。** 计数前会调用 `String.prototype.normalize("NFC")`，twitter-text 也是这样。`A` 加组合尖音符再加 `B` 算 2，不算 3。

**Emoji。** 配置打开了 emoji 解析之后，连在一起的 emoji 按默认权重只算一次，也就是 2，而不是把里面每个码位相加。这个页面把下面这些当作一个 emoji：

- 按键帽（`1️⃣`，或者数字、`#`、`*` 后面跟 U+20E3）
- 一对区域指示符（🇺🇸）
- 标签序列，例如英格兰旗帜
- 一个 Extended_Pictographic 字符，再加肤色、变体选择符 16（U+FE0F），或零宽连接符序列

没有这些附加部分的象形符号，按它自己的码位权重。`😀` 本来就是 2。`©` 落在权重 1 的区间里，所以还是 1；`©️`（版权号加 U+FE0F）算 2。已经是 emoji 表现形式的符号后面如果多了一个 U+FE0F（例如 👍 再加 U+FE0F），不会被吞掉。U+FE0E（文本表现形式）也不会被吞掉，所以 ❤ 加 U+FE0E 算 4。

分组用的是 Unicode 属性，不是一份冻结的 emoji 清单。较新的连接序列，例如 🧑‍💻，算 2。twitter-text 3.1.0 仍会把其中一些拆开，算得更多。v3 配置写的是连接后的 emoji 使用一次默认权重；这个页面按那句话做。

**链接算 23。** 这就是同一份配置里的 `transformedURLLength`。X 的计数说明把 t.co 包装记为 23，和原来的网址看起来有多长无关。下面这些每个贡献 23，预览里会把这段标出来：

- 主机以已知顶级域名结尾的 `http://` 和 `https://` 链接，包括端口和路径
- 同样规则下的 `www.` 链接，以及 `example.com` 这种裸域名
- 内置表里的国际化顶级域名（`中国`、`中國`、`公司`、`网络`、`網絡`，以及另外几个）

顶级域名表在 `src/weighted-length.js`。里面有这份文件收录的全部两位 ccTLD、一组常见 gTLD，以及上面的国际化顶级域名。它不是 IANA 数据库的实时副本。不在表里的后缀按字符计算，除非你写了 `http://` 或 `https://` 并且最后一段仍然是已知顶级域名。`node.js` 和 `file.txt` 不是链接。`me@example.com` 不是链接。

匹配器还跟了几条容易漏掉、但 twitter-text 会这样算的结果：

- 链接停在“以已知顶级域名结尾”的最长主机前缀。`example.com.notarealtld` 里只有 `example.com` 算 23。
- IDNA 转换之后超过 63 个字符的 DNS 标签不算链接。页面用平台的 `URL` 解析器做这个转换。
- 末尾的 `. , ; : ! ?` 以及多出来的 `)` 留在链接外面。成对的括号，例如 `URL_(disambiguation)`，留在里面。
- 路径里不收中日韩字符。`https://example.com/路径` 只把网址算到斜杠，`路径` 按正文计权重。拉丁字母和西里尔字母可以留在路径里。
- 裸域名不会把前面的汉字、平假名、片假名或谚文吞进去。`详见example.com` 里，`详见` 按正文，`example.com` 算 23。
- 最后一段如果是真实的两位 ccTLD，就算很短也当成链接。`I.am` 和 `read.it` 算 23。预览会标出来，方便你看到这个选择。`e.g.` 和 `U.S.` 不算，因为最后一段只有一个字母。

空格和换行要算。空草稿长度是 0。三个空格长度是 3。

页面上的分项加起来就是总数：权重 1 的字符个数，加上权重 2 的单位数的两倍（每个连接起来的 emoji 算一个单位），再加上每个链接的 23。

## 这个工具不做的事

- 它不是 X 的一部分，也不会发帖。
- 它始终按 280 计算。付费账号可以发更长的帖子；这个页面没有第二档上限。余数可以变成负数，这样能看出草稿超出 280 多少。
- 它不算图片、视频、投票或引用帖。
- 它不拒绝非字符或方向控制符。这些字符仍然有权重。X 可能拒绝一篇这个页面仍会给出长度的草稿。
- `http://192.168.0.1/` 这种点分 IPv4 网址按字符计算。twitter-text 3.1.0 的提取器也是这样。方括号里的 IPv6 主机同样不会被当成链接。
- `http://user:pass@example.com` 和 `http://localhost` 不会被缩短成 23。
- 最后一段不在内置表里的 scheme 网址，例如 `https://example.notarealtld/foo`，不会被缩短。
- X 的编辑框以后可能改规则。接近 280 时，把它当作参考，发出去之前再看一眼编辑框。

写这个页面时，计数器和 twitter-text 3.1.0 对过一批普通拉丁文本、中日韩文本、标点、该库示例里的 emoji 序列，以及上面这些链接形状。twitter-text 不是本页的依赖。前面说的连接序列差异，是和那个版本之间有意留下的一处不同。

## 许可证

[MIT](LICENSE)。
