import type { Permission } from '@bd/shared';

export interface NavItem {
  label: string;
  to: string;
  icon: string;
  permission?: Permission;
  hidden?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: '内容',
    items: [
      { label: '首页', to: '/home', icon: 'home', permission: 'home.view' },
      { label: '新闻动态', to: '/news', icon: 'news', permission: 'news.read' },
      { label: '相册', to: '/albums', icon: 'album', permission: 'albums.read' },
      { label: '视频与直播', to: '/videos', icon: 'video', permission: 'videos.read' },
      { label: '节日关怀', to: '/festival', icon: 'festival' },
    ],
  },
  {
    title: '社区',
    items: [
      { label: '员工论坛', to: '/forum', icon: 'forum' },
      { label: '社群 K 吧', to: '/kbars', icon: 'kbar' },
      { label: '雷总在线', to: '/ceo', icon: 'message' },
      { label: '不懂就问', to: '/qa', icon: 'qa' },
    ],
  },
  {
    title: '知识与服务',
    items: [
      { label: '知识库', to: '/docs', icon: 'docs' },
      { label: '资源交换', to: '/resources', icon: 'resource' },
    ],
  },
  {
    title: '组织',
    items: [
      { label: '活动与俱乐部', to: '/clubs', icon: 'club' },
      { label: '投票', to: '/polls', icon: 'poll' },
    ],
  },
  {
    title: '文化',
    items: [
      { label: '点赞卡', to: '/cards', icon: 'card' },
      { label: '关怀中心', to: '/care', icon: 'care' },
      { label: '荣誉榜', to: '/honor', icon: 'honor' },
    ],
  },
  {
    title: '玩与学',
    items: [
      { label: '新员工闯关', to: '/game', icon: 'game' },
      { label: '应用中心', to: '/apps', icon: 'app' },
      { label: 'AI 咨询', to: '/ai', icon: 'ai', permission: 'ai.ask' },
    ],
  },
  {
    title: '全局',
    items: [
      { label: '积分与排行', to: '/points', icon: 'points' },
      { label: '管理后台', to: '/admin/overview', icon: 'admin', permission: 'admin.overview.read' },
    ],
  },
];
