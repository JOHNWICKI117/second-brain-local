// Fictional notes for offline testing.
const samples = [
  [
    "交付手册 · 研发",
    "版本 1.2 采用灰度发布。\n发布前要对订单回放、现金对账和缺失数据做回归测试。\n回滚必须同时恢复规则版本和输入快照。"
  ],
  [
    "实验笔记 · 检索",
    "对照组使用关键词检索。实验组结合向量和关键词。\n评估时分开统计检索命中、引用正确和无证据时的拒答。"
  ],
  [
    "值班记录 · 模拟环境",
    "问题记录：重启导致一笔订单重复写入。\n修复方案：校验订单标识并对照前次存档。\n复核结果：重启后现金对账一致。"
  ],
  [
    "Research log · Fixtures",
    "The replay uses synthetic orders and an offline calendar.\nReconcile cash after each fill. Save a checkpoint before restarting."
  ]
];
if (typeof module !== "undefined") module.exports = samples;
