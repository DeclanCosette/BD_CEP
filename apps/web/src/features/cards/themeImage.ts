import type { CardTheme } from './api';

/** 本地/静态部署的卡面图（从原型 base64 抽出，放在 apps/web/public/card-themes/）。 */
export const CARD_THEME_IMAGES: Record<string, string> = {
  professional: '/card-themes/professional.jpg',
  innovation: '/card-themes/innovation.jpg',
  customer: '/card-themes/customer.jpg',
  collaboration: '/card-themes/collaboration.jpg',
};

/** 优先使用接口返回的 frontUrl（生产 CDN），为空回退本地 public 卡面图。 */
export function themeImageUrl(theme?: CardTheme | null): string | null {
  return theme?.frontUrl || (theme?.code ? CARD_THEME_IMAGES[theme.code] : undefined) || null;
}

export interface CardThemeFallback {
  code: string;
  name: string;
  image: string;
  color: string;
  deep: string;
}

/** Hero 扇形在主题接口未返回时的兜底顺序与名称。 */
export const CARD_THEME_FALLBACKS: CardThemeFallback[] = [
  {
    code: 'professional',
    name: '专业',
    image: CARD_THEME_IMAGES.professional,
    color: '#F6C445',
    deep: '#7A5A10',
  },
  {
    code: 'innovation',
    name: '创新',
    image: CARD_THEME_IMAGES.innovation,
    color: '#1F5C8B',
    deep: '#0E3550',
  },
  {
    code: 'customer',
    name: '客户',
    image: CARD_THEME_IMAGES.customer,
    color: '#F49BC0',
    deep: '#8A2E52',
  },
  {
    code: 'collaboration',
    name: '协同',
    image: CARD_THEME_IMAGES.collaboration,
    color: '#2FA36B',
    deep: '#135A38',
  },
];
