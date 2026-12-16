<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { addHonorCandidate, searchHonorMembers, type HonorMemberOption } from '../api';
import { honorErrorText } from '../errors';

const props = withDefaults(
  defineProps<{
    periodId: string;
    existingUserIds?: string[];
  }>(),
  { existingUserIds: () => [] },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ added: [] }>();

const query = ref('');
const members = ref<HonorMemberOption[]>([]);
const loadingMembers = ref(false);
const membersError = ref('');
const selectedUserId = ref('');
const reason = ref('');
const errors = ref<Record<string, string>>({});
const serverError = ref('');
const busy = ref(false);

let searchTimer: ReturnType<typeof setTimeout> | undefined;
let requestSeq = 0;
let lastQuery = '';

const existingSet = computed(() => new Set(props.existingUserIds));
const selectedMember = computed(
  () => members.value.find((item) => item.id === selectedUserId.value) ?? null,
);

async function loadMembers(q: string): Promise<void> {
  const seq = ++requestSeq;
  lastQuery = q;
  loadingMembers.value = true;
  membersError.value = '';
  try {
    const page = await searchHonorMembers(q, 50);
    if (seq !== requestSeq) return;
    members.value = page.items;
  } catch (e) {
    if (seq !== requestSeq) return;
    membersError.value = honorErrorText(e, '成员列表加载失败，请重试');
  } finally {
    if (seq === requestSeq) loadingMembers.value = false;
  }
}

function selectMember(member: HonorMemberOption): void {
  if (existingSet.value.has(member.id)) return;
  selectedUserId.value = member.id;
  if (errors.value.userId) errors.value = { ...errors.value, userId: '' };
}

function validate(): boolean {
  const next: Record<string, string> = {};
  if (!selectedUserId.value) next.userId = '请选择一位在职成员';
  const reasonText = reason.value.trim();
  if (reasonText.length < 10 || reasonText.length > 120) {
    next.reason = '推荐理由需为 10—120 个字';
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit(): Promise<void> {
  serverError.value = '';
  if (!validate()) return;
  if (!props.periodId) return;
  busy.value = true;
  try {
    await addHonorCandidate(props.periodId, {
      userId: selectedUserId.value,
      reason: reason.value.trim(),
    });
    emit('added');
    open.value = false;
  } catch (e) {
    serverError.value = honorErrorText(e);
  } finally {
    busy.value = false;
  }
}

watch(query, (value) => {
  if (!open.value) return;
  if (searchTimer) clearTimeout(searchTimer);
  const next = value.trim();
  searchTimer = setTimeout(() => {
    if (next === lastQuery && members.value.length > 0 && !membersError.value) return;
    void loadMembers(next);
  }, 300);
});

watch(open, (value) => {
  if (!value) return;
  if (searchTimer) clearTimeout(searchTimer);
  query.value = '';
  selectedUserId.value = '';
  reason.value = '';
  errors.value = {};
  serverError.value = '';
  busy.value = false;
  members.value = [];
  membersError.value = '';
  lastQuery = '';
  void loadMembers('');
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});
</script>

<template>
  <BaseModal v-model:open="open" title="添加候选人" size="md">
    <div class="candidate-form">
      <BaseInput
        v-model="query"
        label="搜索在职成员"
        placeholder="输入姓名或工号搜索"
        :maxlength="20"
      />

      <div class="member-box">
        <p v-if="loadingMembers" class="member-state">正在加载在职成员…</p>
        <div v-else-if="membersError" class="member-state member-state--error">
          <span>{{ membersError }}</span>
          <BaseButton size="sm" variant="ghost" @click="loadMembers(query.trim())">重试</BaseButton>
        </div>
        <p v-else-if="members.length === 0" class="member-state">没有找到在职成员</p>
        <ul v-else class="member-list" role="listbox" aria-label="在职成员">
          <li v-for="member in members" :key="member.id">
            <button
              type="button"
              class="member-row"
              :class="{
                'is-selected': selectedUserId === member.id,
                'is-disabled': existingSet.has(member.id),
              }"
              role="option"
              :aria-selected="selectedUserId === member.id"
              :disabled="existingSet.has(member.id)"
              @click="selectMember(member)"
            >
              <BaseAvatar :name="member.name" :src="member.avatarUrl" size="sm" :seed="member.id" />
              <span class="member-row__text">
                <strong>{{ member.name }}</strong>
                <span>
                  {{ member.dept || '未分配部门' }}
                  <template v-if="member.title"> · {{ member.title }}</template>
                </span>
              </span>
              <span v-if="existingSet.has(member.id)" class="member-row__flag">已在本期</span>
              <span v-else-if="selectedUserId === member.id" class="member-row__flag is-active">
                已选择
              </span>
            </button>
          </li>
        </ul>
      </div>
      <p v-if="errors.userId" class="field__error">{{ errors.userId }}</p>
      <p v-else-if="selectedMember" class="field__hint">
        已选择：{{ selectedMember.name }}（{{ selectedMember.dept || '未分配部门' }}）
      </p>

      <BaseTextarea
        v-model="reason"
        label="推荐理由"
        placeholder="写清楚 TA 做了什么、为什么值得被看见（10—120 字）"
        :rows="4"
        :maxlength="120"
        :error="errors.reason"
        hint="10—120 字，将展示在投票页"
      />

      <p v-if="serverError" class="form-error" role="alert">{{ serverError }}</p>
    </div>
    <template #footer>
      <BaseButton variant="ghost" :disabled="busy" @click="open = false">取消</BaseButton>
      <BaseButton variant="primary" :loading="busy" @click="submit">添加候选人</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.candidate-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.member-box {
  max-height: 230px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
}

.member-state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.member-state--error {
  color: var(--bad-text);
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  list-style: none;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  text-align: left;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.member-row:hover:not(:disabled) {
  background: var(--sand);
}

.member-row.is-selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.member-row.is-disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.member-row__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.4;
}

.member-row__text strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}

.member-row__text span {
  font-size: 11.5px;
  color: var(--ink-3);
}

.member-row__flag {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--ink-3);
}

.member-row__flag.is-active {
  color: var(--accent-d);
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
