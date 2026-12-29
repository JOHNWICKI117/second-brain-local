"use strict";
const notes = new Notebook();
const sources = new Map();
const byId = id => document.getElementById(id);
function element(tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function action(label, fn, cls) {
  const button = element("button", label, cls);
  button.addEventListener("click", fn);
  return button;
}

function view(title, first, last) {
  const paper = byId("paper");
  paper.replaceChildren();
  byId("heading").textContent = title;
  // Only render nearby lines for very long files with many line breaks.
  const lines = sources.get(title).split("\n");
  const from = first ? Math.max(0, first - 51) : 0;
  const to = first ? Math.min(lines.length, last + 50) : lines.length;
  if (from) paper.append(element("small", "… 已省略上文"));
  for (let i = from; i < to; i++) {
    const line = element("span", lines[i], first <= i+1 && i+1 <= last ? "active" : "");
    line.prepend(element("i", i+1));
    paper.append(line);
  }
  if (to < lines.length) paper.append(element("small", "… 已省略下文"));
  byId("viewer").showModal();
  byId("viewer").scrollTop = 0;
  paper.querySelector(".active")?.scrollIntoView({block:"center"});
}

function renderLibrary() {
  byId("library").replaceChildren();
  byId("count").textContent = sources.size + " 篇";
  for (const [title, text] of sources) {
    const row = element("div", "", "source");
    const name = action(title, () => view(title), "plain");
    name.append(element("small", text.split("\n").length + " 行 · " + notes.docs.get(title).chunks.length + " 个片段"));
    const remove = action("移除", () => {
      if (!window.confirm("从当前页面移除《" + title + "》？")) return;
      sources.delete(title);
      notes.remove(title);
      byId("notice").textContent = "已移除《" + title + "》。";
      renderLibrary();
    }, "plain");
    remove.setAttribute("aria-label", "移除 " + title);
    row.append(name, remove);
    byId("library").append(row);
  }
  search();
}

function search() {
  const query = byId("query").value.trim();
  const hits = notes.search(query);
  const list = byId("hits");
  list.replaceChildren();
  byId("summary").textContent = "相关片段 · " + hits.length;
  if (!hits.length) {
    list.append(element("p", query ? "没有找到匹配的正文。试试其他词组或导入相关笔记。" : "请输入中文词组或英文单词。", "empty"));
  }
  hits.forEach((hit, i) => {
    const card = element("article", "");
    const header = element("div", "", "row");
    const title = element("h3", hit.title);
    title.prepend(element("span", String(i+1).padStart(2, "0"), "number"));
    header.append(title, element("small", "第 " + hit.first + "–" + hit.last + " 行"));
    const paragraph = element("p", "");
    // Highlight only the literal query. Treat note content as plain text throughout.
    hit.content.split(query).forEach((part, j) => {
      if (j) paragraph.append(element("mark", query));
      paragraph.append(part);
    });
    const footer = element("div", "", "row");
    footer.append(element("small", "得分 " + hit.score.toFixed(3) + "  ·  命中 " + hit.matched.length + " 个词项"),
      action("定位原文 →", () => view(hit.title, hit.first, hit.last)));
    card.append(header, paragraph, footer);
    list.append(card);
  });
}

function addNote(title, text) {
  title = title.trim();
  text = text.replace(/\r\n?/g, "\n");
  if (!title || !text.trim()) return "请填写标题和正文。";
  if (sources.has(title)) return "标题已存在，请换一个标题。";
  const result = notes.put(title, text);
  if (result.status === "duplicate") return "内容与《" + result.title + "》重复，已跳过。";
  sources.set(title, text);
  return "";
}

function restore() {
  const before = sources.size;
  for (const [title, text] of samples) addNote(title, text);
  renderLibrary();
  return sources.size - before;
}

byId("reset").onclick = () => {
  byId("notice").textContent = "补回 " + restore() + " 篇，已跳过同名或重复笔记。";
};
byId("close").onclick = () => byId("viewer").close();
byId("lookup").onsubmit = e => { e.preventDefault(); search(); };
byId("query").addEventListener("search", search);
for (const button of document.querySelectorAll(".hints button")) {
  button.onclick = () => { byId("query").value = button.textContent; search(); };
}
byId("add").onclick = () => byId("editor").showModal();
byId("cancel").onclick = () => byId("editor").close();
byId("draft").onsubmit = e => {
  e.preventDefault();
  const problem = addNote(byId("title").value, byId("body").value);
  if (problem) return window.alert(problem);
  byId("editor").close();
  byId("draft").reset();
  byId("notice").textContent = "已添加临时笔记。";
  renderLibrary();
};
byId("import").onclick = () => byId("file").click();
byId("file").onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  try {
    if (!/\.(md|txt)$/i.test(file.name) || file.size > 256 * 1024) {
      byId("notice").textContent = "请选择不超过 256 KiB 的 TXT 或 Markdown 文件。";
      return;
    }
    const body = new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
    const problem = addNote(file.name, body);
    byId("notice").textContent = problem || "已导入 " + file.name;
    if (!problem) renderLibrary();
  } catch {
    byId("notice").textContent = "读取失败，请检查文件是否为 UTF-8 格式。";
  }
};
restore();
