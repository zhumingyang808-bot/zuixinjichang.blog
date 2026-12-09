export interface UpdateRecord {
  date: string;
  category: '年度档案' | '品牌数据' | '客户端教程' | '工程建设';
  title: string;
  summary: string;
  targetUrl: string;
}

export const UPDATE_RECORDS: UpdateRecord[] = [
  {
    date: '2026-12-09',
    category: '品牌数据',
    title: '完成 30 家机场品牌资料核对与固定榜单建库',
    summary:
      '导入站长实测确认的 30 个品牌档案，固定前六名顺序（快狸、极连云、光年梯、大佬云、光速云、暮光加速），统一月付、年付与一次性套餐口径。',
    targetUrl: '/brands/',
  },
  {
    date: '2026-12-09',
    category: '年度档案',
    title: '发布 2026 年度机场总结与 2027 选购前瞻专题',
    summary:
      '建立跨年度内容分离机制，2026 专题汇总现有实测品牌与价格基准，2027 专题聚焦跨年续费与长期观察条件。',
    targetUrl: '/2027/',
  },
  {
    date: '2026-12-09',
    category: '客户端教程',
    title: '更新 Clash Verge Rev、Shadowrocket 与 Mihomo 基础教程',
    summary:
      '梳理桌面端与移动端订阅导入、代理模式与 TUN 模式选择逻辑，补充订阅更新失败与节点超时排查流程。',
    targetUrl: '/clients/',
  },
];
