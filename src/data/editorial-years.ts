export interface EditorialYearEntry {
  year: number;
  label: string;
  url: string;
  status: 'reviewed' | 'preview' | 'archived';
  lastReviewedAt: string;
  summary: string;
}

export const EDITORIAL_YEARS = {
  currentReviewedYear: 2026,
  currentYearUrl: '/2026/',
  nextYear: 2027,
  nextYearUrl: '/2027/',
  lastSubstantiveReview: '2026-12-09',
  heroYearBadge: '2026 年度实测档案 · 2027 前瞻已开启',
  heroSwitchItems: [
    { year: 2026, label: '2026 年度推荐', url: '/2026/', active: true },
    { year: 2027, label: '2027 选购前瞻', url: '/2027/', active: false },
  ],
  years: [
    {
      year: 2026,
      label: '2026 年度机场专题',
      url: '/2026/',
      status: 'reviewed',
      lastReviewedAt: '2026-12-09',
      summary: '基于站长 2026 年 12 月核对的 31 家品牌档案、当前月付/年付/一次性套餐及客户端适配现状。',
    },
    {
      year: 2027,
      label: '2027 机场选购前瞻',
      url: '/2027/',
      status: 'preview',
      lastReviewedAt: '2026-12-09',
      summary: '聚焦跨年续费策略、2027 年前值得持续观察的服务条件、协议演进与客户端兼容性准备。',
    },
  ] satisfies EditorialYearEntry[],
};
