# Second Brain Local · 本地笔记检索

Find the text behind a claim. Search Chinese and English notes offline, then jump from a ranked passage to the lines that support it.

在自己的笔记里查证一条结论。输入中文词组或英文单词，点「定位原文」查看出处和上下文。演示使用四篇虚构笔记，无需账号、模型或 API 密钥。

![Offline demo with fictional data](preview.png)

## Try it in a minute

Download the repository, unzip it and open [index.html](index.html) in a modern browser. Keep the adjacent JavaScript files together. No build step or local server is required.

1. Search **现金对账**. The two results describe a pre-release check and a simulated incident.
2. Click **定位原文**. The green lines show the source passage. For a long note the viewer also includes up to 50 lines on either side. Select the title in the library for the complete note.
3. Try **checkpoint** or import a UTF-8 Markdown or text file (up to 256 KiB). Markdown is displayed as text.
4. Reload to discard the session. The demo starts over with the same four notes.

**本地运行**　下载并解压完整项目，双击 `index.html`。点击「新建笔记」或「导入文件」，再输入正文中的词组检索。重名或重复的内容会跳过。文件只在当前页面中处理，刷新后新增笔记会消失，请另存原件。

## Use from Node.js

Node.js 20 or later. No packages to install.

```sh
node demo.js "现金对账"
node demo.js checkpoint
node --test
```

```js
const { Notebook } = require("./notebook");
const book = new Notebook({ size: 520, overlap: 75 });
book.put("Runbook", "Before restart\nSave a checkpoint.");
const [hit] = book.search("checkpoint", { limit: 1 });
if (hit) console.log(hit.title, hit.first, hit.last, hit.content);
```

The library updates an existing title in place. The browser UI refuses to overwrite titles. In both interfaces a second title with the same whitespace-normalized text leaves the first source intact.

## How ranking works

| Stage | Choice | What to inspect |
| --- | --- | --- |
| Split | Overlapping Unicode code-point windows, 520 characters with 75 shared by default | One-based source line range, including blank lines between matches |
| Index | Unicode normalization, lowercase Latin words and numbers, adjacent Han character pairs, small stop list | Per-passage term counts |
| Rank | BM25 with k1 = 1.2 and b = 0.75, compressed as x / (1 + x), scaled by distinct query term coverage | Matched terms and lexical score |
| Optional vector score | Supply a synchronous `embed(text)` returning a finite, nonzero number array. Combine 65% lexical with 35% nonnegative cosine similarity | Strategy and component scores per hit |
| Inspect | Results include title, original passage, chunk index and source line range | Direct source check without generated answers |

The demo runs keyword search only. To try vector ranking, construct `new Notebook({ embed: yourLocalFunction })` before indexing. Missing, invalid or mismatched vectors fall back to keyword scoring for that passage. Use `search(query, { hybrid: false })` for the lexical baseline. A custom embedding function controls its own data handling.

## Scope and limits · 使用边界

- Search covers note bodies. Use at least two adjacent characters for a Chinese phrase. English matches whole tokens. The yellow highlight marks the literal query, so token matches may rank without highlighting.
- Scores order candidates within a query. They do not estimate factual correctness. Overlapping windows may return nearby passages. The in-memory scan is intended for small collections.
- 只检索正文。中文按相邻双字切分，英文按完整单词匹配。黄色标记表示字面一致，绿色标记表示原文片段所在行。分数表示相关程度，核实结论仍需查看原文。
- 这是本地知识库检索模块的独立演示，未包含桌面应用、个人语料、联网搜索或模型权重。测试覆盖重复内容、跨行切片、替换删除、无结果和向量失效回退。

See [notebook.js](notebook.js) for the engine and [notebook.test.js](notebook.test.js) for the executable examples.
