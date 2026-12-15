<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { HomeSidebar } from '@bd/shared';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDateTime } from '@/lib/date';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  createBirthdayWish,
  deleteCareWish,
  listBirthdayWishes,
  type CareWish,
} from '@/features/care/api';

const props = defineProps<{ birthdays: HomeSidebar['birthdays'] }>();
const open = defineModel<boolean>('open', { default: false });

const { can } = usePermission();
const { success, error: toastError } = useToast();

const selectedId = ref('');
const wishes = ref<CareWish[]>([]);
const total = ref(0);
const readOnly = ref(false);
const canCreate = ref(false);
const loading = ref(false);
const loadError = ref<string | null>(null);
const text = ref('');
const submitting = ref(false);
const deletingId = ref<string | null>(null);
let requestSeq = 0;

const canWrite = computed(() => can('care.wish.create'));
const selected = computed(
  () => props.birthdays.find((item) => item.user.id === selectedId.value) ?? props.birthdays[0] ?? null,
);
const showComposer = computed(() => canWrite.value && canCreate.value && !readOnly.value);
const trimmed = computed(() => text.value.trim());
const canSubmit = computed(
  () => showComposer.value && !submitting.value && trimmed.value.length > 0 && trimmed.value.length <= 100,
);

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

async function loadWishes() {
  const userId = selected.value?.user.id;
  if (!userId) {
    wishes.value = [];
    total.value = 0;
    return;
  }
  const seq = ++requestSeq;
  loading.value = true;
  loadError.value = null;
  try {
    const page = await listBirthdayWishes(userId);
    if (seq !== requestSeq) return;
    wishes.value = page.items;
    total.value = page.total;
    readOnly.value = page.readOnly;
    canCreate.value = page.canCreate;
  } catch (error) {
    if (seq !== requestSeq) return;
    loadError.value = errorText(error, '生日祝福加载失败，请稍后重试');
    wishes.value = [];
    total.value = 0;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

function ensureSelection() {
  if (!props.birthdays.some((item) => item.user.id === selectedId.value)) {
    selectedId.value = props.birthdays[0]?.user.id ?? '';
  }
}

watch(open, (value) => {
  if (!value) return;
  const previous = selectedId.value;
  ensureSelection();
  text.value = '';
  if (previous === selectedId.value) void loadWishes();
});

watch(selectedId, () => {
  if (!open.value) return;
  text.value = '';
  void loadWishes();
});

watch(
  () => props.birthdays.map((item) => item.user.id).join(','),
  () => {
    if (!open.value) return;
    ensureSelection();
  },
);

async function submit() {
  const userId = selected.value?.user.id;
  if (!userId) return;
  const value = text.value.trim();
  if (!value) {
    toastError('请先写下祝福内容');
    return;
  }
  if (value.length > 100) {
    toastError('祝福最多 100 字');
    return;
  }
  submitting.value = true;
  try {
    const wish = await createBirthdayWish(userId, value);
    wishes.value = [...wishes.value, wish];
    total.value += 1;
    text.value = '';
    success('祝福已送达');
  } catch (error) {
    toastError(errorText(error, '祝福发送失败，请稍后重试'));
  } finally {
    submitting.value = false;
  }
}

async function remove(wish: CareWish) {
  if (deletingId.value) return;
  deletingId.value = wish.id;
  try {
    await deleteCareWish(wish.id);
    wishes.value = wishes.value.filter((item) => item.id !== wish.id);
    total.value = Math.max(0, total.value - 1);
    success('已删除祝福');
  } catch (error) {
    toastError(errorText(error, '删除失败，请稍后重试'));
  } finally {
    deletingId.value = null;
  }
}
</script>

<template>
  <BaseModal
    v-model:open="open"
    title="生日祝福"
    labelled-by="birthday-blessing-title"
  >
    <div v-if="!props.birthdays.length" class="bday-modal">
      <BaseEmpty title="本月还没有寿星" desc="等有同事过生日时，再来送一句祝福吧。" icon="gift" />
    </div>

    <div v-else class="bday-modal">
      <div class="bday-picker" role="tablist" aria-label="选择本月寿星">
        <button
          v-for="item in props.birthdays"
          :key="item.user.id"
          type="button"
          class="bday-pick"
          :class="{ on: item.user.id === selectedId }"
          role="tab"
          :aria-selected="item.user.id === selectedId"
          @click="selectedId = item.user.id"
        >
          <BaseAvatar :name="item.user.name" :src="item.user.avatarUrl" size="sm" :seed="item.user.id" />
          <span class="bday-pick__text">
            <b>{{ item.user.name }}</b>
            <i>{{ item.dept || '半岛' }} · {{ item.date }}</i>
          </span>
        </button>
      </div>

      <div v-if="selected" class="bday-head">
        <BaseAvatar
          :name="selected.user.name"
          :src="selected.user.avatarUrl"
          size="md"
          :seed="selected.user.id"
        />
        <div class="bday-head__text">
          <b>{{ selected.user.name }}</b>
          <p>{{ selected.dept || '半岛' }} · 生日 {{ selected.date }}</p>
        </div>
      </div>

      <section class="wish-panel">
        <div class="wish-panel__head">
          <span>大家的祝福</span>
          <em>{{ total }} 条</em>
        </div>

        <div v-if="loading" class="wish-list" aria-busy="true">
          <BaseSkeleton v-for="i in 2" :key="i" height="46px" rounded="10px" />
        </div>

        <div v-else-if="loadError" class="wish-state">
          <p>{{ loadError }}</p>
          <BaseButton size="sm" variant="ghost" @click="loadWishes">重试</BaseButton>
        </div>

        <BaseEmpty v-else-if="!wishes.length" title="还没有祝福" desc="来写第一句吧" icon="gift" />

        <ul v-else class="wish-list">
          <li v-for="wish in wishes" :key="wish.id" class="wish-item">
            <BaseAvatar
              :name="wish.author.displayName"
              :src="wish.author.avatarUrl"
              size="sm"
              :seed="wish.author.id"
            />
            <div class="wish-item__body">
              <div class="wish-item__meta">
                <b>{{ wish.author.displayName }}</b>
                <time>{{ formatDateTime(wish.createdAt) }}</time>
              </div>
              <p>{{ wish.text }}</p>
            </div>
            <button
              v-if="wish.canDelete"
              class="wish-del"
              type="button"
              :disabled="deletingId === wish.id"
              :aria-label="`删除 ${wish.author.displayName} 的祝福`"
              @click="remove(wish)"
            >
              <BaseIcon :name="deletingId === wish.id ? 'clock' : 'trash'" :size="15" />
            </button>
          </li>
        </ul>
      </section>

      <p v-if="readOnly" class="wish-note">祝福墙暂时只读，仍可查看大家的祝福。</p>

      <form v-else-if="showComposer" class="wish-composer" @submit.prevent="submit">
        <BaseTextarea
          v-model="text"
          label="写一句祝福"
          hint="以你的身份实名发布 · 全员可见"
          placeholder="写一句给 TA 的生日祝福…"
          :rows="3"
          :maxlength="100"
        />
        <div class="wish-composer__foot">
          <span>最多 3 段，请勿包含链接或联系方式</span>
          <BaseButton
            type="submit"
            variant="primary"
            size="sm"
            :loading="submitting"
            :disabled="!canSubmit"
          >
            送出祝福
          </BaseButton>
        </div>
      </form>

      <p v-else-if="!canWrite" class="wish-note">当前账号暂无发布生日祝福的权限，仍可查看大家的祝福。</p>
    </div>
  </BaseModal>
</template>

<style scoped>
.bday-modal {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 16px;
}

.bday-picker {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.bday-pick {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  text-align: left;
  transition: border-color 0.15s, background 0.15s;
}

.bday-pick:hover {
  background: var(--bg);
}

.bday-pick.on {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.bday-pick__text {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.bday-pick__text b {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.bday-pick__text i {
  font-style: normal;
  font-size: 12px;
  color: var(--ink-3);
}

.bday-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  background: var(--sand);
}

.bday-head__text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.bday-head__text b {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.bday-head__text p {
  font-size: 12px;
  color: var(--ink-3);
}

.wish-panel {
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  padding: 14px;
}

.wish-panel__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}

.wish-panel__head em {
  font-style: normal;
  font-size: 12px;
  font-weight: 400;
  color: var(--ink-3);
}

.wish-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wish-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  background: var(--card);
}

.wish-item__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.wish-item__meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.wish-item__meta b {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink);
}

.wish-item__meta time {
  font-size: 12px;
  color: var(--ink-3);
}

.wish-item__body p {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.wish-del {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
  flex: 0 0 auto;
  transition: background 0.15s, color 0.15s;
}

.wish-del:hover {
  background: var(--sand);
  color: var(--bad-text);
}

.wish-del:disabled {
  opacity: 0.5;
  cursor: default;
}

.wish-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 22px 12px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ink-3);
}

.wish-composer {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wish-composer__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-3);
}

.wish-note {
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--sand);
  font-size: 12px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .wish-composer__foot {
    justify-content: flex-end;
  }
}
</style>
