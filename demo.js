const {Notebook} = require("./notebook");
const notes = new Notebook();
for (const [title,text] of require("./samples")) notes.put(title,text);
const query = process.argv.slice(2).join(" ") || "现金对账";
for (const r of notes.search(query)) {
  console.log("[" + r.title + " · L" + r.first + "–" + r.last + "]", r.score.toFixed(3));
  console.log(r.content);
}
