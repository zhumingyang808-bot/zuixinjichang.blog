export interface UpdateRecord {
  date: string;
  effectiveDate?: string;
  category: '年度档案' | '品牌数据' | '客户端教程' | '价格变动' | '工程建设';
  title: string;
  summary: string;
  targetUrl: string;
}

export const UPDATE_RECORDS: UpdateRecord[] = [
  {
    date: '2026-12-22',
    effectiveDate: '2026-12-22 核对收录',
    category: '品牌数据',
    title: '新增「乌龟加速」至编辑推荐首位并发布独立深度评测',
    summary:
      '收录乌龟加速（Mini 28.8元/200GB、Pro 65.8元/500GB、Max 98.8元/800GB、企业商务版 378元/3500GB），记录三网双程优化中转、动态家宽、专属多端客户端及 8.8 折优惠码「乌龟加速全新升级2027」（截至 2027-03-10 23:59）。',
    targetUrl: '/reviews/wuguijiasu/',
  },
  {
    date: '2026-12-22',
    effectiveDate: '2026-12-22 最新确认',
    category: '价格变动',
    title: '更新快狸最新 ¥15 报价与专用客户端（含 iOS Nextin）核查说明',
    summary:
      '根据 2026-12-22 最新确认，快狸入门报价更新为 ¥15 起；同步清除历史 12 元/100GB 及阶段记录 22 元/150GB（8折参考 17.60 元）等未确认延续的确定性口径，暂不将旧流量或折扣条件套用到 15 元新价上，其余细则以官网结算页为准；继续明确快狸采用 Win/Mac/Android 自研客户端与 iOS 配套 Nextin。',
    targetUrl: '/reviews/kuaili/',
  },
  {
    date: '2026-12-22',
    effectiveDate: '2026-12-22 核查',
    category: '客户端教程',
    title: '升级 Clash 机场推荐专题：新增兼容性核查表与专用客户端对比',
    summary:
      '区分已确认兼容 Clash/Mihomo 订阅与专用客户端服务商，新增自带客户端指南、Clash 与专用客户端对比、涨价应对、2027 续费核对清单等 6 篇专题文章。',
    targetUrl: '/articles/clash-airport-recommend/',
  },
  {
    date: '2026-12-22',
    effectiveDate: '2026-12-22 核查',
    category: '品牌数据',
    title: '规范商业链接属性、暂缓榴莲云 HTTP 明文直跳并复核优惠码',
    summary:
      '全站商业推广入口统一补充 sponsored 与 nofollow 属性并增加披露说明；保留榴莲云内部档案的同时暂缓前台 HTTP 明文跳转；对存在大小写差异或冲突的优惠码统一提示以官网结算页为准。',
    targetUrl: '/plans/',
  },
  {
    date: '2026-12-09',
    effectiveDate: '2026-12-09 建库',
    category: '品牌数据',
    title: '完成首批 30 家机场品牌资料建库与固定榜单整理',
    summary:
      '整理并去重导入首批 30 个品牌档案，建立统一月付、年付与一次性套餐同口径对照表。',
    targetUrl: '/brands/',
  },
  {
    date: '2026-12-09',
    effectiveDate: '2026-12-09 发布',
    category: '年度档案',
    title: '发布 2026 年度机场总结与 2027 选购前瞻专题',
    summary:
      '建立跨年度内容分离机制，2026 专题汇总当期已核对品牌与价格基准，2027 专题聚焦跨年续费与长期观察条件。',
    targetUrl: '/2027/',
  },
];
