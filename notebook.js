"use strict";

const STOPWORDS = new Set([
  "the", "and", "that", "this", "with", "from", "have", "will", "your", "http", "https", "www", "about",
  "into", "for", "are", "was", "were", "you", "我", "我们", "你", "你们", "他", "她", "它", "他们",
  "以及", "这个", "那个", "因为", "所以", "如果", "可以", "已经", "进行", "没有", "需要", "通过",
  "这里", "那里", "一个", "一种", "一些", "一下", "然后", "其中", "还是", "就是", "相关", "内容"
]);

function normalizeWhitespace(text) {
  return String(text || "").replace(/\r/g, " ").replace(/\t/g, " ").replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
}

function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length || !left.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (!Number.isFinite(dot) || !leftNorm || !rightNorm) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

// Keep whole Latin words, but split unsegmented Han text into overlapping pairs.
function tokenize(text) {
  const words = normalizeWhitespace(text).normalize("NFKC").toLowerCase()
    .match(/\p{Script=Han}+|[\p{Script=Latin}\p{Number}]+/gu) ?? [];
  return words.flatMap(word => {
    if (!/\p{Script=Han}/u.test(word)) return [word];
    const chars = Array.from(word);
    if (chars.length < 2) return chars;
    return chars.slice(1).map((ch, i) => chars[i] + ch);
  }).filter(term => !STOPWORDS.has(term));
}

function chunkText(text, size = 520, overlap = 75) {
  if (!Number.isInteger(size) || size < 1 || !Number.isInteger(overlap) || overlap < 0 || overlap >= size) {
    throw new RangeError("Require size > overlap >= 0");
  }
  const chars = [...text.replace(/\r\n?/g, "\n")];
  const windows = [];
  let start = 0, line = 1;
  while (start < chars.length) {
    const end = Math.min(chars.length, start + size);
    const body = chars.slice(start, end).join("");
    const content = body.trim();
    if (content) {
      const first = line + (body.match(/^\s*/)[0].match(/\n/g) ?? []).length;
      windows.push({ content, first, last: first + (content.match(/\n/g) ?? []).length });
    }
    if (end >= chars.length) break;
    const next = end - overlap;
    for (let j = start; j < next; j++) if (chars[j] === "\n") line++;
    start = next;
  }
  return windows;
}

function frequencies(items) {
  const counts = new Map();
  for (const key of items) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

class Notebook {
  constructor({size = 520, overlap = 75, embed = null} = {}) {
    this.docs = new Map();
    this.size = size;
    this.overlap = overlap;
    this.embed = embed;
  }

  // The caller can provide a synchronous vector function. The demo has no model dependency.
  vector(text) {
    try {
      const v = this.embed?.(text);
      return Array.isArray(v) && v.length && v.every(Number.isFinite) && v.some(x=>x!==0) ? v : null;
    } catch { return null; }
  }

  put(title, text) {
    if (typeof title !== "string" || !title.trim() || typeof text !== "string" || !text.trim()) {
      throw new TypeError("A non-empty title and document are required");
    }
    title = title.trim();
    const normalized = normalizeWhitespace(text);
    for (const [key, doc] of this.docs) {
      if (key !== title && normalized === doc.normalized) return { status:"duplicate", title:key };
    }
    const chunks = chunkText(text, this.size, this.overlap).map((part, index) => {
      const tokens = tokenize(part.content);
      return { ...part, title, index, tf:frequencies(tokens), count:tokens.length, vector:this.vector(part.content) };
    });
    const status = this.docs.has(title) ? "updated" : "added";
    this.docs.set(title,{ normalized, chunks });
    return { status, title };
  }

  remove(title) { return this.docs.delete(title); }

  search(query, {limit = 6, hybrid = true} = {}) {
    if (!Number.isInteger(limit) || limit < 1) throw new RangeError("Invalid result limit");
    if (!normalizeWhitespace(query)) return [];
    const terms = [...new Set(tokenize(query))];
    const vector = hybrid ? this.vector(query) : null;
    const pages = [...this.docs.values()].flatMap(d => d.chunks);
    if (!pages.length) return [];
    const meanLength = pages.reduce((sum,p)=>sum+p.count,0) / pages.length || 1;
    const weights = terms.map(term => {
      const df = pages.reduce((n, p) => n + Number(p.tf.has(term)), 0);
      return [term, Math.log(1 + (pages.length - df + 0.5) / (df + 0.5))];
    });
    const hits = [];
    for (const p of pages) {
      const matched = [];
      let bm25 = 0;
      for (const [term,idf] of weights) {
        const freq = p.tf.get(term) || 0;
        if (!freq) continue;
        matched.push(term);
        bm25 += idf * freq * 2.2 / (freq + 1.2 * (0.25 + 0.75 * p.count / meanLength));
      }
      const lexical = (bm25 / (1 + bm25)) * (matched.length / Math.max(1, terms.length));
      const mixed = Boolean(vector && p.vector && p.vector.length === vector.length);
      const semantic = mixed ? Math.max(0, cosineSimilarity(vector,p.vector)) : 0;
      const score = mixed ? 0.65 * lexical + 0.35 * semantic : lexical;
      if (score <= 0) continue;
      hits.push({ title:p.title, first:p.first, last:p.last, index:p.index,
        content:p.content, matched, score, lexical, semantic, strategy:mixed?"hybrid":"keyword" });
    }
    hits.sort((a,b)=>b.score-a.score || a.index-b.index);
    return hits.slice(0,limit);
  }
}

if (typeof module !== "undefined") module.exports = {Notebook, chunkText, tokenize, cosineSimilarity};
