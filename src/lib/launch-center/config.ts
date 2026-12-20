import type { SatSpriteId } from "./sprites";

export type AppStage = "idea" | "building" | "pad" | "orbit";

export interface PayloadFeature {
  icon: string;
  label: string;
  text: string;
}

export interface LaunchApp {
  id: string;
  no: number;
  name: string;
  fullName: string;
  stage: AppStage;
  launchDate?: string;
  sprite: SatSpriteId;
  url?: string;
  source?: string;
  note?: string;
  tagline: string;
  why?: string;
  payload?: PayloadFeature[];
}

export interface IdeaItem {
  name: string;
  tagline?: string;
}

export interface AboutContent {
  heading: string;
  paragraphs: string[];
}

export interface LaunchCenterConfig {
  owner: string;
  title: string;
  intro: string;
  about: AboutContent;
  apps: LaunchApp[];
  ideas: IdeaItem[];
}

export const STAGE_TEXT: Record<AppStage, string> = {
  orbit: "🛰 在轨运行",
  pad: "🚀 发射台上",
  building: "🔧 工坊建造中",
  idea: "💡 还在想",
};

/**
 * 何侑沅的发射中心 · 作品清单
 *
 * 想加一个新 App？在 apps 里复制一段，改掉内容就行。
 *
 * stage（阶段）决定它出现在岛上的哪里：
 *   "idea"     想法板上的一张便签
 *   "building" 工坊里，正在造
 *   "pad"      发射台上，快做好了
 *   "orbit"    已经发布，一直在天上转
 */
export const LAUNCH_CENTER: LaunchCenterConfig = {
  owner: "何侑沅",
  title: "何侑沅的发射中心",
  intro: "我在这座小岛上造 App。每造好一个，就把它发射上天，变成一颗卫星。",

  about: {
    heading: "我是何侑沅",
    paragraphs: [
      "我今年 11 岁，喜欢把麻烦的事情变成按一下按钮就能做完的事。",
      "这座小岛是我的基地：左边是我住的小屋，中间是造东西的工坊，右边是发射塔。天上在转的，就是我已经做出来的 App。",
      "点一点卫星，可以看看我为什么做它、它能干什么。",
    ],
  },

  apps: [
    {
      id: "cuoti",
      no: 1,
      name: "错题号",
      fullName: "错题收集器",
      stage: "orbit",
      launchDate: "2026-12-06",
      sprite: "cuoti",
      // 「去看看」打开的地址：已登录会进错题本，没登录会由 /mistakes 自动跳去登录页
      url: "/mistakes",
      source: "https://github.com/hippo0201/cuoti_notebook",
      note: "没登录的话，会先打开登录页。",
      tagline: "拍一张试卷，错题自己剪下来。",
      why: "每次订正，都要把错题一个字一个字抄到错题本上，一道题要抄好几分钟，手都抄酸了。我就想：能不能拍一张照片，让电脑帮我把错题剪下来，还能把我写的答案擦掉，以后直接打印出来重做？",
      payload: [
        { icon: "📷", label: "拍照切题", text: "拍一张试卷，自动把每道题框出来，框不准可以自己拖。" },
        { icon: "🧽", label: "擦掉手写", text: "用 AI 把我写的答案和老师的批改擦干净，变回一张新题。" },
        { icon: "🗂️", label: "分学科收好", text: "按数学、语文、英语……放好，还能用关键词搜到。" },
        { icon: "🖨️", label: "拼成试卷", text: "挑几道错题拼成一张卷子，打印出来再做一遍。" },
      ],
    },
    {
      id: "xiaobox",
      no: 2,
      name: "小盒子号",
      fullName: "小盒子 AI 学习工作台",
      stage: "orbit",
      launchDate: "2026-12-20",
      sprite: "xiaobox",
      url: "/xiaobox/index.html",
      note: "单文件离线工作台，免登录，进度与错题自动保存在本机浏览器。",
      tagline: "森林探险风离线学习工作台，同步课堂、听读、错题与互动故事一站搞定。",
      why: "我想给自己造一座森林里的学习工作台：打开就能按六年级上册同步练题、逐句跟读课文、按到期日复习错题，累了还能看带剧情分支的互动小动画，而且双击离线就能用。",
      payload: [
        { icon: "🌲", label: "学习台与专注钟", text: "今日学习、七天日历、10/15/25/40 分钟专注时钟和本地全科检索。" },
        { icon: "📚", label: "同步课堂题库", text: "一至六年级数语英科全套教材、单元挑战、判题解析与续学。" },
        { icon: "🎧", label: "课文听读与错题本", text: "逐句高亮跟读回放，错题按课归档去重、按到期日分级复习。" },
        { icon: "🎬", label: "双语互动故事乐园", text: "教材故事与 5 篇 90 秒三选一互动动画，支持分角色配音与挑战。" },
      ],
    },
  ],

  // 还没开始做的点子，会出现在想法板上
  ideas: [],
};

export function padNo(n: number): string {
  return String(n).padStart(3, "0");
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatCnDate(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export function formatDotDate(isoDate: string): string {
  return isoDate.replaceAll("-", ".");
}

export function daysInOrbit(isoDate: string, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const launched = parseIsoDate(isoDate);
  return Math.max(0, Math.round((today.getTime() - launched.getTime()) / 86_400_000));
}
