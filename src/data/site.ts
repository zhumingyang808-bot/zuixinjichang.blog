export const SITE_CONFIG = {
  domain: 'zuixinjichang.blog',
  siteUrl: 'https://zuixinjichang.blog',
  name: '最新机场',
  enName: 'ZuiXinJiChang',
  slogan: '发现最新机场，找到适合你的梯子。',
  subSlogans: [
    '从最新套餐到节点线路，一站了解机场选择。',
    '让每一次网络选择都有依据。',
    '跟进机场变化，掌握最新网络资讯。',
    '比较价格、线路与使用条件，选择适合自己的服务。',
  ],
  homeTitle: '2026最新机场推荐与梯子排行榜｜2027机场选购指南 - 最新机场',
  homeH1: '2026最新机场推荐与梯子排行榜，提前了解2027年值得关注的机场与节点',
  homeDescription:
    '最新机场整理2026机场推荐、最新梯子排行榜及2027机场选购指南，提供热门机场、专线节点、套餐价格、不限时机场、Clash与Shadowrocket使用教程，帮助你比较不同机场的价格、流量和使用条件。',
  heroLead:
    '从月付套餐、节点线路到客户端兼容性，快速了解不同机场的实际差异。查看年度推荐、品牌评测与最新套餐资料，找到适合日常使用、AI工具和海外网络需求的梯子。',
  language: 'zh-CN',
  contactNote: '内容纠错与资料核对规则：请参阅站内「内容纠错」页面了解核实与修订流程。',
  copyrightOwner: '最新机场 ZuiXinJiChang',
  copyrightYear: '2026',
  lastUpdated: '2026-12-22',
};

export interface NavSubItem {
  label: string;
  href: string;
  desc?: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  summary: string;
  children: NavSubItem[];
}

export const MAIN_NAV: NavItem[] = [
  {
    id: 'recommend',
    label: '最新推荐',
    href: '/airport-recommend/',
    summary: '年度核心推荐入口与跨年选购指南',
    children: [
      { label: '2026机场推荐', href: '/2026/', desc: '2026年度汇总与品牌复核档案' },
      { label: '2027机场选购指南', href: '/2027/', desc: '跨年套餐与长期使用前瞻' },
      { label: '最新梯子推荐', href: '/ladder-recommend/', desc: 'Windows / 安卓 / iPhone 多端选择' },
      { label: '综合机场推荐', href: '/airport-recommend/', desc: '套餐、线路与使用条件全面对比' },
      { label: '最近更新', href: '/updates/', desc: '品牌资料复核与实质修订记录' },
    ],
  },
  {
    id: 'rankings',
    label: '机场排行',
    href: '/rankings/',
    summary: '基于品牌公开资料与固定规则的 31 家榜单',
    children: [
      { label: '综合机场排行榜', href: '/rankings/', desc: '重点推荐固定排序与全量品牌名录' },
      { label: 'Clash 机场推荐', href: '/articles/clash-airport-recommend/', desc: '兼容性核查表与专用客户端对比' },
      { label: '高性价比机场', href: '/articles/cost-effective-airports/', desc: '月费与每GB成本横向对比' },
      { label: '不限时机场', href: '/articles/unlimited-time-airports/', desc: '一次性永久流量包选购指南' },
      { label: '稳定机场选购', href: '/articles/stable-airport-guide/', desc: '晚高峰与三网运营商判断方法' },
    ],
  },
  {
    id: 'plans',
    label: '套餐价格',
    href: '/plans/',
    summary: '月付、年付、一次性与历史价格变动对照',
    children: [
      { label: '全部套餐价格库', href: '/plans/', desc: '按周期分类的透明价表与价格变动' },
      { label: '月付套餐对比', href: '/plans/#monthly', desc: '低门槛灵活月付方案一览' },
      { label: '年付套餐对比', href: '/plans/#annual', desc: '年付实际总额与月均折算' },
      { label: '一次性不限时套餐', href: '/plans/#onetime', desc: '按量付费永久包汇总' },
      { label: '流量选择指南', href: '/articles/traffic-usage-100g-200g-500g/', desc: '100GB / 200GB / 500GB 够用多久' },
    ],
  },
  {
    id: 'reviews',
    label: '品牌评测',
    href: '/reviews/',
    summary: '重点推荐品牌深度评测与 31 家完整名录',
    children: [
      { label: '乌龟加速评测', href: '/reviews/wuguijiasu/', desc: '第一顺位 · 三网优化+动态家宽与专属多端' },
      { label: '快狸机场评测', href: '/reviews/kuaili/', desc: '第二顺位 · 最新15元报价核对与专用客户端' },
      { label: '极连云机场评测', href: '/reviews/jilianyun/', desc: '18元/月100G 入门套餐成本分析' },
      { label: '光年梯机场评测', href: '/reviews/guangnianti/', desc: '18元/月110G 与优惠码核实' },
      { label: '大佬云机场评测', href: '/reviews/dalaoyun/', desc: '19.9元入门门槛与使用注意事项' },
      { label: '光速云机场评测', href: '/reviews/guangsuyun/', desc: '17元月付与147元永久包对比' },
      { label: '暮光加速评测', href: '/reviews/muguang/', desc: '20元基础月付套餐成本指南' },
      { label: '全部品牌名录', href: '/brands/', desc: '查看全部 31 家导入品牌档案' },
    ],
  },
  {
    id: 'clients',
    label: '客户端',
    href: '/clients/',
    summary: '主流开源客户端与自带专用客户端配置指南',
    children: [
      { label: 'Clash 机场推荐', href: '/articles/clash-airport-recommend/', desc: '兼容性核查表与选购对照' },
      { label: '自带客户端机场指南', href: '/articles/dedicated-client-airports/', desc: '专用客户端四端安装与使用说明' },
      { label: 'Clash Verge Rev', href: '/clients/clash-verge-rev/', desc: '桌面端订阅导入、更新与代理模式' },
      { label: 'Shadowrocket', href: '/clients/shadowrocket-guide/', desc: 'iPhone / iPad 小火箭订阅与管理' },
      { label: 'Android 客户端', href: '/clients/android-clients/', desc: '安卓设备客户端选择与导入' },
      { label: 'Mihomo 核心基础', href: '/clients/mihomo-clash-guide/', desc: 'Mihomo 与 Clash 生态关系解析' },
    ],
  },
  {
    id: 'knowledge',
    label: '网络百科',
    href: '/knowledge/',
    summary: '协议原理、AI 网络条件与故障排查手册',
    children: [
      { label: '网络基础', href: '/knowledge/airport-vs-vpn-vs-client/', desc: '机场、梯子、VPN 与客户端区别' },
      { label: '节点与线路', href: '/knowledge/node-regions-guide/', desc: '香港、日本、新加坡、美国节点选择' },
      { label: 'AI 网络专题', href: '/ai/', desc: 'ChatGPT、Claude、Gemini 使用条件' },
      { label: '流媒体网络', href: '/knowledge/streaming-netflix-youtube-disney/', desc: 'Netflix、YouTube、Disney+ 指南' },
      { label: '故障排查中心', href: '/troubleshooting/', desc: '节点超时、订阅失败与晚高峰慢排查' },
    ],
  },
];

export const FOOTER_BOTTOM_LINKS = [
  { label: '关于我们', href: '/about/' },
  { label: '隐私政策', href: '/privacy/' },
  { label: '使用条款', href: '/terms/' },
  { label: '免责声明', href: '/disclaimer/' },
  { label: '内容纠错', href: '/corrections/' },
  { label: '更新记录', href: '/updates/' },
  { label: 'Sitemap', href: '/sitemap/' },
];
