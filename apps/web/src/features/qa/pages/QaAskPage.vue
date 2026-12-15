<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDraftStore } from '@/stores/draft';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { createQuestion, suggestSimilar, type SimilarQuestion } from '../api';

interface AskDraft {
  title: string;
  body: string;
  tags: string[];
}

const router = useRouter();
const draftStore = useDraftStore();
const session = useSessionStore();
const toast = useToast();

const draftKey = computed(() => `qa.ask.${session.user?.id ?? 'anon'}`);
const saved = draftStore.load<AskDraft>(draftKey.value);
const restored = !!saved?.value;

const title = ref(saved?.value.title ?? '');
const body = ref(saved?.value.body ?? '');
const tags = ref<string[]>(saved?.value.tags ?? []);
const tagInput = ref('');

const titleError = ref('');
const bodyError = ref('');
const tagError = ref('');
const submitting = ref(false);
const submitted = ref(false);
const similar = ref<SimilarQuestion[]>([]);

const canSubmit = computed(
  () => title.value.trim().length >= 5 && body.value.trim().length >= 10 && !submitting.value,
);

let saveTimer: number | undefined;

function persist() {
  if (submitted.value) return;
  const value: AskDraft = { title: title.value, body: body.value, tags: tags.value };
  if (!value.title && !value.body && value.tags.length === 0) {
    draftStore.remove(draftKey.value);
    return;
  }
  draftStore.save(draftKey.value, value);
}

watch([title, body, tags], () => {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(persist, 600);
});

function addTag() {
  const tag = tagInput.value.trim();
  tagError.value = '';
  if (!tag) return;
  if (tag.length > 12) {
    tagError.value = '标签不能超过 12 个字';
    return;
  }
  if (tags.value.includes(tag)) {
    tagInput.value = '';
    return;
  }
  if (tags.value.length >= 5) {
    tagError.value = '标签最多 5 个';
    return;
  }
  tags.value = [...tags.value, tag];
  tagInput.value = '';
}

function removeTag(tag: string) {
  tags.value = tags.value.filter((item) => item !== tag);
}

function onTagKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addTag();
  }
}

let similarTimer: number | undefined;
watch(title, () => {
  window.clearTimeout(similarTimer);
  if (title.value.trim().length < 5) {
    similar.value = [];
    return;
  }
  similarTimer = window.setTimeout(async () => {
    try {
      const result = await suggestSimilar(title.value.trim(), tags.value);
      similar.value = result.items;
    } catch {
      similar.value = [];
    }
  }, 450);
});

function validate(): boolean {
  titleError.value = '';
  bodyError.value = '';
  const titleText = title.value.trim();
  const bodyText = body.value.trim();
  if (titleText.length < 5) titleError.value = '标题至少 5 个字';
  else if (titleText.length > 60) titleError.value = '标题不能超过 60 个字';
  if (bodyText.length < 10) bodyError.value = '描述至少 10 个字';
  else if (bodyText.length > 800) bodyError.value = '描述不能超过 800 个字';
  return !titleError.value && !bodyError.value;
}

async function submit() {
  if (!validate() || submitting.value) return;
  submitting.value = true;
  try {
    const created = await createQuestion({
      title: title.value.trim(),
      body: body.value.trim(),
      tags: tags.value,
    });
    draftStore.remove(draftKey.value);
    submitted.value = true;
    toast.success(created.status === 'pending' ? '已提交，等待审核' : '问题已发布');
    void router.replace(`/qa/${created.id}`);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '提交失败，请稍后重试');
  } finally {
    submitting.value = false;
  }
}

function cancel() {
  if (title.value || body.value || tags.value.length) {
    if (!window.confirm('有未保存的内容，确定离开吗？')) return;
  }
  void router.push('/qa');
}

onMounted(() => {
  if (restored) toast.toast('已恢复上次未完成的提问', 'default');
});

onBeforeUnmount(() => {
  window.clearTimeout(saveTimer);
  window.clearTimeout(similarTimer);
  persist();
});
</script>

<template>
  <div class="qa-ask">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">问答 · 提个问题</p>
        <h1 class="page-title">提个问题</h1>
        <p class="page-desc">问得越具体，答得越快。先看看有没有相似的问题，能省下不少时间。</p>
      </div>
    </header>

    <div class="qa-ask__grid">
      <BaseCard pad>
        <div class="qa-ask__form">
          <BaseInput
            v-model="title"
            label="问题标题"
            :maxlength="60"
            :error="titleError"
            hint="5—60 字，一句话说清楚卡在哪里"
            placeholder="例如：报销系统登录失败提示无权限，应该找谁？"
          />

          <BaseTextarea
            v-model="body"
            label="问题描述"
            :rows="7"
            :maxlength="800"
            :error="bodyError"
            hint="补充背景、已经试过的方法、期望的结果"
            placeholder="今天上午开始，报销系统登录后提示“无权限访问”，换浏览器也一样……"
          />

          <div class="qa-ask__tags">
            <label class="field__label" for="qa-tag-input">标签</label>
            <div class="qa-ask__tag-row">
              <span v-for="tag in tags" :key="tag" class="qa-tag">
                {{ tag }}
                <button type="button" class="qa-tag__remove" :aria-label="`移除标签 ${tag}`" @click="removeTag(tag)">
                  <BaseIcon name="close" :size="11" />
                </button>
              </span>
              <input
                id="qa-tag-input"
                v-model="tagInput"
                class="input qa-tag-input"
                type="text"
                maxlength="12"
                placeholder="输入后回车添加"
                @keydown="onTagKeydown"
                @blur="addTag"
              />
            </div>
            <span v-if="tagError" class="field__error">{{ tagError }}</span>
            <span v-else class="field__hint">最多 5 个，每个不超过 12 字</span>
          </div>

          <div class="qa-ask__actions">
            <BaseButton variant="ghost" @click="cancel">取消</BaseButton>
            <BaseButton variant="primary" :loading="submitting" :disabled="!canSubmit" @click="submit">
              发布问题
            </BaseButton>
          </div>
        </div>
      </BaseCard>

      <aside class="qa-ask__aside">
        <div class="side-card">
          <p class="side-card__title">
            <BaseIcon name="search" :size="15" />
            可能已有答案
          </p>
          <div v-if="similar.length" class="qa-similar">
            <router-link
              v-for="item in similar"
              :key="item.id"
              class="qa-similar__item"
              :to="`/qa/${item.id}`"
            >
              <span class="qa-similar__title">{{ item.title }}</span>
              <span class="muted">{{ item.answerCount }} 回答</span>
            </router-link>
          </div>
          <p v-else class="muted qa-ask__empty">
            输入标题后，这里会提示相似的问题。
          </p>
        </div>

        <div class="side-card">
          <p class="side-card__title">
            <BaseIcon name="info" :size="15" />
            提问小贴士
          </p>
          <ul class="qa-ask__tips">
            <li>写清楚时间、系统和具体报错。</li>
            <li>说明已经试过的方法，避免重复。</li>
            <li>补充期望结果，方便同事判断。</li>
          </ul>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.qa-ask__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 24px;
  align-items: start;
}

.qa-ask__form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.qa-ask__tags {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.qa-ask__tag-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.qa-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 12.5px;
}

.qa-tag__remove {
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.qa-tag__remove:hover {
  color: var(--bad-text);
}

.qa-tag-input {
  width: 160px;
  height: 32px;
  font-size: 13px;
}

.qa-ask__actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}

.qa-similar {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.qa-similar__item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line-soft);
  font-size: 13px;
}

.qa-similar__item:last-child {
  border-bottom: 0;
}

.qa-similar__item:hover .qa-similar__title {
  color: var(--accent-d);
}

.qa-similar__title {
  color: var(--ink);
  line-height: 1.45;
}

.qa-ask__empty {
  font-size: 12.5px;
  line-height: 1.7;
}

.qa-ask__tips {
  margin: 0;
  padding-left: 1.15em;
  font-size: 12.5px;
  color: var(--ink-2);
  line-height: 1.9;
}

@media (max-width: 980px) {
  .qa-ask__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .qa-tag-input {
    width: 100%;
  }
}
</style>
