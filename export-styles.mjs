// export-styles.mjs —— 导出讲义的外观款式
// 这里只放「现有讲义里已有、但服务端模板表还没登记」的几款。
// 字段与 /module-library/templates 完全一致，后端把对应记录加进模板表即可直接生效，
// 前端不用再改一行；登记之前这些款式在下拉里显示为「待开通」，不会被当成可用模板。
//
// 三款版式都取自当前在用的讲义（帮教/自招系列）：
//   siyue-modules  现款合订讲义：模块对照表 + 【模块】/【题型】/【例】/【练】编号 + 例题虚线框 + 页码
//   real-exam      真题解读册：按真题卷顺序，保留原题排版，页脚姓名/日期
//   tiered-drill   分层练习册：基础/提升/拓展三级分节，题后留白
export const PENDING_STYLES = [
  {
    id: 'siyue-modules',
    name: '思跃合订讲义（现款）',
    pending: true,
    header: '2026 秋季 · 年级 · 教研室编',
    footer: '第 _ / _ 页',
    paper: 'A4',
    fontSize: 11,
    marginMm: 18,
    answerLines: 0,
    sections: ['本讲模块对照表', '【模块】知识梳理', '【题型】分类', '【例】例题', '【练】随堂练习', '课后作业'],
    cover: false,
    style: {
      infoBlock: 'top-right',            // 右上角「学期 + 年级 + 教研室编」
      logo: 'top-left',                  // 左上角机构标识
      moduleTable: true,                 // 讲首页三线表：模块 / 方法 / 例题范围
      codeStyle: 'corner-bracket',       // 【例1】【练1-1】方括号编号
      exampleFrame: 'dashed',            // 例题区虚线框（板书留白）
      columns: 2,                        // 小问并排
    },
  },
  {
    id: 'real-exam',
    name: '真题解读册',
    pending: true,
    header: '真题解读 · 年份 / 地区',
    footer: '姓名：________  日期：________',
    paper: 'A4',
    fontSize: 10.5,
    marginMm: 16,
    answerLines: 0,
    sections: ['真题速览', '逐题解读', '方法提炼'],
    cover: true,
    style: {
      infoBlock: 'header-center',
      logo: 'none',
      moduleTable: false,
      codeStyle: 'source',               // 保留原题编号
      exampleFrame: 'none',
      columns: 1,
      keepOriginal: true,                // 沿用原卷题干排版与图片
    },
  },
  {
    id: 'tiered-drill',
    name: '分层练习册（基础 / 提升 / 拓展）',
    pending: true,
    header: '专项练习 · 学生版',
    footer: '姓名：________  用时：______  得分：______',
    paper: 'A4',
    fontSize: 11,
    marginMm: 18,
    answerLines: 5,
    sections: ['训练目标', '基础巩固', '能力提升', '拓展探究', '错题回看'],
    cover: false,
    style: {
      infoBlock: 'header-center',
      logo: 'none',
      moduleTable: false,
      codeStyle: 'decimal',              // 1. 2. 3. 连续编号
      exampleFrame: 'none',
      columns: 1,
      answerLinesPerTier: [3, 5, 8],     // 三级留白递进
    },
  },
];
