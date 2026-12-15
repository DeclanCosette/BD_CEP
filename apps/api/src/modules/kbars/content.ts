import { DomainError } from '../../common/errors';

/** 敏感词预检（v1.0 内置最小词库；正式词库由 admin_settings 维护）。 */
const SENSITIVE_WORDS = ['傻逼', '操你妈', '去死', '滚出公司'];

/** 交易/广告规则（宠物领养豁免价格与付款方式，但仍做人工复核）。 */
const TRADE_WORDS = ['出售', '求购', '代购', '微商', '二维码', '加微信', '转账', '包邮', '价格面议'];

/** 薪酬/人事个案：硬拦截，引导 HR 一对一。 */
const HR_WORDS = ['薪酬', '工资条', '绩效评分', '劳动合同', '社保基数', '公积金'];

export function assertPlainText(body: string, max: number, label = '内容'): string {
  const text = body.trim();
  if (text.length === 0) {
    throw new DomainError('VALIDATION_FAILED', `${label}不能为空`, undefined, 422);
  }
  if (text.length > max) {
    throw new DomainError('VALIDATION_FAILED', `${label}不能超过 ${max} 字`, { max }, 422);
  }
  if (/<\s*[a-zA-Z!/]/.test(text)) {
    throw new DomainError('VALIDATION_FAILED', `${label}仅支持纯文本`, undefined, 422);
  }
  const urls = text.match(/https?:\/\/|www\./gi) ?? [];
  if (urls.length > 2) {
    throw new DomainError('VALIDATION_FAILED', `${label}中最多包含 2 个链接`, { maxUrls: 2 }, 422);
  }
  return text;
}

export function assertNoSensitive(text: string): void {
  if (SENSITIVE_WORDS.some((word) => text.includes(word))) {
    throw new DomainError('VALIDATION_FAILED', '内容包含不适宜的词，请修改后再提交', undefined, 422);
  }
}

export function assertNoTrade(text: string): void {
  if (TRADE_WORDS.some((word) => text.includes(word))) {
    throw new DomainError('VALIDATION_FAILED', '社群内禁止交易与广告信息', undefined, 422);
  }
}

export function assertHrRedirect(text: string): void {
  if (HR_WORDS.some((word) => text.includes(word))) {
    throw new DomainError(
      'VALIDATION_FAILED',
      '涉及薪酬、人事个案的内容不适合公开留言，请走 HR 一对一通道',
      { channel: 'hr_one_on_one', originalCode: 'CEO_MESSAGE_HR_REDIRECT' },
      422,
    );
  }
}
