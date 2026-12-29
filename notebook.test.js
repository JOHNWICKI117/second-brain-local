const test = require("node:test");
const assert = require("node:assert/strict");
const {Notebook, tokenize, chunkText, cosineSimilarity} = require("./notebook");

test("Chinese substrings work without spaces",()=>{
  const n = new Notebook();
  n.put("a","请在每日完成现金对账并归档");
  assert.equal(n.search("现金对账")[0].matched.length,3);
});
test("Latin words and full-width numerals normalize",()=>{
  assert.deepEqual(tokenize("Revenue ２０２６"),["revenue","2026"]);
});
test("Duplicate text preserves the first source",()=>{
  const n = new Notebook();
  n.put("a","cash flow");
  assert.deepEqual(n.put("b","  cash\nflow "),{status:"duplicate",title:"a"});
  assert.equal(n.docs.size,1);
});
test("A replacement removes old tokens",()=>{
  const n = new Notebook();
  n.put("a","cash");
  assert.equal(n.put("a","revenue").status,"updated");
  assert.deepEqual(n.search("cash"),[]);
  n.remove("a");
  assert.deepEqual(n.search("revenue"),[]);
});
test("Source lines include blank lines and normalize CRLF",()=>{
  assert.deepEqual(chunkText("\r\n\r\nhello\nworld\n")[0],{first:3,last:4,content:"hello\nworld"});
});
test("Overlapping text retains line references and emoji",()=>{
  const c = chunkText("ab\ncd\n🚲e",5,2);
  assert.deepEqual(c.map(x=>x.first),[1,2]);
  assert.equal(c[1].content,"cd\n🚲e");
});
test("Bad overlap cannot loop",()=>{
  assert.throws(()=>chunkText("a",10,10),RangeError);
  assert.throws(()=>chunkText("a",4,-1),RangeError);
});
test("Unrelated and empty queries do not return a fabricated answer",()=>{
  const n = new Notebook();
  n.put("a","A ledger");
  assert.deepEqual(n.search("housing"),[]);
  assert.deepEqual(n.search(""),[]);
});
test("Vector errors leave lexical retrieval intact",()=>{
  const n = new Notebook({embed:()=>{throw Error("offline")}});
  n.put("a","ledger");
  assert.equal(n.search("ledger")[0].strategy,"keyword");
  assert.equal(cosineSimilarity([0,0],[1,2]),0);
  assert.equal(cosineSimilarity([1],[1,2]),0);
});
test("Optional vectors retrieve a synonym, keyword mode does not",()=>{
  const n = new Notebook({embed:s=>["car","vehicle"].includes(s)?[1,0]:[0,1]});
  n.put("a","car"); n.put("b","train");
  assert.equal(n.search("vehicle")[0].title,"a");
  assert.deepEqual(n.search("vehicle",{hybrid:false}),[]);
});
test("Repeated query terms do not inflate the score",()=>{
  const n = new Notebook();
  n.put("a","cash funds");n.put("b","a cash flow note");
  assert.deepEqual(n.search("cash cash"),n.search("cash"));
  assert.equal(n.search("cash",{limit:1}).length,1);
});
test("Fixture search returns both source notes",()=>{
  const n = new Notebook();
  for (const [k,v] of require("./samples")) n.put(k,v);
  assert.equal(n.search("现金对账").length,2);
});
