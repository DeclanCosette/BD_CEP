<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  publishHonorPeriod,
  type HonorCandidate,
  type PublishHonorWinnerInput,
} from '../api';
import { honorErrorText } from '../errors';

interface WinnerDraft {
  userId: string;
  award: string;
  quote: string;
  story: string;
  tagsText: string;
}

const props = withDefaults(
  defineProps<{
    periodId: string;
    candidates?: HonorCandidate[];
  }>(),
  { candidates: () => [] },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ published: [] }>();

const MAX_WINNERS = 6;

const selected = ref<WinnerDraft[]>([]);
const errors = ref<Record<string, string>>({});
const serverError = ref('');
const busy = ref(false);

const sortedCandidates = computed(() =>
  [...props.candidates].sort(
    (a, b) => b.voteCount - a.voteCount || a.name.localeCompare(b.name),
  ),
);

function safeQuote(reason: string): string {
  const base = (reason || '').trim();
  if (!base) return '感谢你的认真付出。';
  const sliced = base.slice(0, 60);
  return sliced.length >= 5 ? sliced : '感谢你的认真付出。';
}

function safeStory(reason: string): string {
  let base = (reason || '').trim() || '感谢你的认真付出。';
  if (base.length < 20) {
    base = `${base}，感谢 TA 在日常工作里的认真与担当，让团队变得更好。`;
  }
  base = base.slice(0, 300);
  if (base.length < 20) {
    base = `${base}感谢 TA 的认真与担当。`.slice(0, 300);
  }
  return base;
}

function safeTags(candidate: HonorCandidate): string[] {
  const valid = (candidate.tags ?? [])
    .map((tag) => tag.trim())
    .filter((tag) => tag.length >= 2 && tag.length <= 8)
    .slice(0, 4);
  return valid.length > 0 ? valid : ['专业', '担当'];
}

function makeDraft(candidate: HonorCandidate, rankIndex: number): WinnerDraft {
  return {
    userId: candidate.userId,
    award: rankIndex === 0 ? '年度之星' : '荣誉提名',
    quote: safeQuote(candidate.reason),
    story: safeStory(candidate.reason),
    tagsText: safeTags(candidate).join('、'),
  };
}

function parseTags(text: string): string[] {
  return text
    .split(/[,，、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function isSelected(userId: string): boolean {
  return selected.value.some((item) => item.userId === userId);
}

function rankOf(userId: string): number {
  return selected.value.findIndex((item) => item.userId === userId) + 1;
}

function toggle(candidate: HonorCandidate): void {
  const index = selected.value.findIndex((item) => item.userId === candidate.userId);
  if (index >= 0) {
    selected.value.splice(index, 1);
    clearErrorsFor(candidate.userId);
    return;
  }
  if (selected.value.length >= MAX_WINNERS) {
    serverError.value = `获奖人最多 ${MAX_WINNERS} 位`;
    return;
  }
  serverError.value = '';
  selected.value.push(makeDraft(candidate, selected.value.length));
}

function removeWinner(userId: string): void {
  const index = selected.value.findIndex((item) => item.userId === userId);
  if (index >= 0) selected.value.splice(index, 1);
  if (index === 0 && selected.value[0]?.award === '荣誉提名') {
    selected.value[0].award = '年度之星';
  }
  clearErrorsFor(userId);
}

function clearErrorsFor(userId: string): void {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors.value)) {
    if (!key.startsWith(`${userId}.`)) next[key] = value;
  }
  errors.value = next;
}

function candidateOf(userId: string): HonorCandidate | undefined {
  return sortedCandidates.value.find((item) => item.userId === userId);
}

function validateWinner(winner: WinnerDraft): Record<string, string> {
  const next: Record<string, string> = {};
  const award = winner.award.trim();
  if (award.length < 2 || award.length > 12) next.award = '奖项需为 2—12 个字';
  const quote = winner.quote.trim();
  if (quote.length < 5 || quote.length > 60) next.quote = '引言需为 5—60 个字';
  const story = winner.story.trim();
  if (story.length < 20 || story.length > 300) next.story = '故事需为 20—300 个字';
  const tags = parseTags(winner.tagsText);
  if (tags.length < 1 || tags.length > 4) {
    next.tags = '标签需为 1—4 个，用逗号或空格分隔';
  } else {
    const bad = tags.find((tag) => tag.length < 2 || tag.length > 8);
    if (bad) next.tags = `标签「${bad}」需为 2—8 个字`;
  }
  return next;
}

function validate(): boolean {
  const next: Record<string, string> = {};
  if (selected.value.length === 0) {
    next.selection = '请至少选择一位获奖者';
  }
  for (const winner of selected.value) {
    const winnerErrors = validateWinner(winner);
    for (const [field, message] of Object.entries(winnerErrors)) {
      next[`${winner.userId}.${field}`] = message;
    }
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit(): Promise<void> {
  serverError.value = '';
  if (!validate()) {
    const first = Object.values(errors.value).find((message) => message);
    if (first) serverError.value = first;
    return;
  }
  if (!props.periodId) return;
  const winners: PublishHonorWinnerInput[] = selected.value.map((winner, index) => ({
    userId: winner.userId,
    rank: index + 1,
    award: winner.award.trim(),
    quote: winner.quote.trim(),
    story: winner.story.trim(),
    tags: parseTags(winner.tagsText),
  }));
  busy.value = true;
  try {
    await publishHonorPeriod(props.periodId, { confirm: true, winners });
    emit('published');
    open.value = false;
  } catch (e) {
    serverError.value = honorErrorText(e);
  } finally {
    busy.value = false;
  }
}

watch(open, (value) => {
  if (!value) return;
  selected.value = [];
  errors.value = {};
  serverError.value = '';
  busy.value = false;
});
</script>

<template>
  <BaseModal v-model:open="open" title="发布评选结果" size="lg">
    <div class="publish-form">
      <p class="publish-intro">
        按票数从高到低列出候选人；勾选顺序即获奖名次（最多 {{ MAX_WINNERS }} 位）。请确认或修改每位获奖者的奖项、引言、故事与标签。
      </p>

      <p v-if="sortedCandidates.length === 0" class="publish-empty">暂无候选人可选</p>
      <ul v-else class="publish-list">
        <li v-for="candidate in sortedCandidates" :key="candidate.userId">
          <label class="publish-row" :class="{ 'is-selected': isSelected(candidate.userId) }">
            <input
              type="checkbox"
              :checked="isSelected(candidate.userId)"
              @change="toggle(candidate)"
            />
            <span class="publish-rank" :class="{ 'is-active': isSelected(candidate.userId) }">
              {{ isSelected(candidate.userId) ? rankOf(candidate.userId) : '—' }}
            </span>
            <span class="publish-name">{{ candidate.name }}</span>
            <span class="publish-meta">{{ candidate.dept }} · {{ candidate.voteCount }} 票</span>
          </label>
        </li>
      </ul>
      <p v-if="errors.selection" class="field__error">{{ errors.selection }}</p>

      <div v-if="selected.length > 0" class="winner-editors">
        <section v-for="(winner, index) in selected" :key="winner.userId" class="winner-editor">
          <header class="winner-editor__head">
            <span class="winner-editor__rank">{{ index + 1 }}</span>
            <div class="winner-editor__who">
              <strong>{{ candidateOf(winner.userId)?.name ?? '候选人' }}</strong>
              <span>
                {{ candidateOf(winner.userId)?.dept || '—' }}
                · {{ candidateOf(winner.userId)?.voteCount ?? 0 }} 票
              </span>
            </div>
            <BaseButton size="sm" variant="ghost" @click="removeWinner(winner.userId)">
              取消选择
            </BaseButton>
          </header>

          <BaseInput
            v-model="winner.award"
            label="奖项"
            placeholder="如 年度之星 / 荣誉提名"
            :maxlength="12"
            :error="errors[`${winner.userId}.award`]"
            :hint="`${winner.award.length}/12 字（2—12 字）`"
          />

          <BaseTextarea
            v-model="winner.quote"
            label="引言"
            placeholder="一句能被记住的话（5—60 字）"
            :rows="2"
            :maxlength="60"
            :error="errors[`${winner.userId}.quote`]"
            hint="5—60 字"
          />

          <BaseTextarea
            v-model="winner.story"
            label="故事"
            placeholder="TA 做了什么、带来了什么改变（20—300 字）"
            :rows="3"
            :maxlength="300"
            :error="errors[`${winner.userId}.story`]"
            hint="20—300 字"
          />

          <div class="field">
            <BaseInput
              v-model="winner.tagsText"
              label="标签"
              placeholder="用逗号或空格分隔，如：专业、担当"
              :maxlength="40"
              :error="errors[`${winner.userId}.tags`]"
              hint="1—4 个，每个 2—8 字"
            />
            <div v-if="parseTags(winner.tagsText).length" class="tag-preview">
              <BaseChip v-for="tag in parseTags(winner.tagsText)" :key="tag" tone="gold">
                {{ tag }}
              </BaseChip>
            </div>
          </div>
        </section>
      </div>

      <p v-if="serverError" class="form-error" role="alert">{{ serverError }}</p>
    </div>
    <template #footer>
      <BaseButton variant="ghost" :disabled="busy" @click="open = false">取消</BaseButton>
      <BaseButton variant="primary" :loading="busy" @click="submit">确认发布</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.publish-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.publish-intro {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-3);
}

.publish-empty {
  padding: 16px 0;
  font-size: 13px;
  color: var(--ink-3);
}

.publish-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  list-style: none;
}

.publish-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.publish-row:hover {
  background: var(--sand);
}

.publish-row.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.publish-row input {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
}

.publish-rank {
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--sand);
  font-size: 11.5px;
  color: var(--ink-3);
}

.publish-rank.is-active {
  background: var(--accent);
  color: var(--card);
  font-weight: 600;
}

.publish-name {
  font-size: 13px;
  color: var(--ink);
  font-weight: 500;
}

.publish-meta {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--ink-3);
}

.winner-editors {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 4px;
}

.winner-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--sand);
}

.winner-editor__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.winner-editor__rank {
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--gold-soft);
  border: 1px solid var(--gold);
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.winner-editor__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.4;
}

.winner-editor__who strong {
  font-size: 13.5px;
  color: var(--ink);
}

.winner-editor__who span {
  font-size: 11.5px;
  color: var(--ink-3);
}

.tag-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.form-error {
  padding: 9px 12px;
  border: 1px solid var(--bad-text);
  border-radius: 10px;
  font-size: 12.5px;
  color: var(--bad-text);
  background: var(--card);
}
</style>
