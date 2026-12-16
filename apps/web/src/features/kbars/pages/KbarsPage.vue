<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { fetchKbars, applyKbar, fetchMyApplications } from '../api';
import type { KbarApplication, KbarListItem } from '../types';

const router = useRouter();
const toast = useToast();

const items = ref<KbarListItem[]>([]);
const loading = ref(true);
const error = ref('');
const joinedOnly = ref(false);

const myApplications = ref<KbarApplication[]>([]);

const pendingApplication = computed(
  () => myApplications.value.find((item) => item.status === 'pending') ?? null,
);
const rejectedApplication = computed(() => {
  if (pendingApplication.value) return null;
  const latest = myApplications.value[0];
  return latest && latest.status === 'rejected' ? latest : null;
});

const applyOpen = ref(false);
const applyForm = ref({ name: '', description: '', reason: '' });
const submitting = ref(false);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const page = await fetchKbars({ joined: joinedOnly.value, limit: 100 });
    items.value = page.items;
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '社群加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function loadApplications() {
  try {
    const page = await fetchMyApplications();
    myApplications.value = page.items;
  } catch {
    // 状态条失败不阻断列表；稍后重试即可
  }
}

function toggleJoined() {
  joinedOnly.value = !joinedOnly.value;
  void load();
}

function openDetail(item: KbarListItem) {
  void router.push({ name: 'kbar-detail', params: { id: item.id } });
}

function openApply() {
  if (pendingApplication.value) return;
  applyOpen.value = true;
}

async function submitApply() {
  const name = applyForm.value.name.trim();
  const description = applyForm.value.description.trim();
  const reason = applyForm.value.reason.trim();
  if (!name || !description || !reason) {
    toast.warn('请填写社群名称、简介与申请理由');
    return;
  }
  if (name.length < 2 || name.length > 30) {
    toast.warn('社群名称需 2—30 字');
    return;
  }
  if (description.length < 5 || description.length > 200) {
    toast.warn('社群简介需 5—200 字');
    return;
  }
  if (reason.length < 10 || reason.length > 300) {
    toast.warn('申请理由需 10—300 字');
    return;
  }
  submitting.value = true;
  try {
    await applyKbar({ name, description, reason });
    toast.success('申请已提交，等待审核');
    applyOpen.value = false;
    applyForm.value = { name: '', description: '', reason: '' };
    await loadApplications();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '提交失败，请重试');
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  void load();
  void loadApplications();
});
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">社群 K 吧</h1>
        <p class="page-desc">按兴趣聚在一起。养宠、育儿、健身、技术、美食，也可以申请开新吧。</p>
      </div>
      <div class="page-head__actions">
        <button class="pill pill--clickable" :class="{ 'pill--active': joinedOnly }" @click="toggleJoined">
          {{ joinedOnly ? '只看已加入' : '全部社群' }}
        </button>
        <BaseButton variant="ghost" :disabled="!!pendingApplication" @click="openApply">
          <BaseIcon name="plus" :size="16" />
          {{ pendingApplication ? '审核中' : '申请开吧' }}
        </BaseButton>
      </div>
    </header>

    <div v-if="pendingApplication" class="card card--pad apply-bar apply-bar--pending">
      <BaseIcon name="clock" :size="16" />
      <span>你申请的开吧「{{ pendingApplication.name }}」正在审核中</span>
    </div>
    <div v-else-if="rejectedApplication" class="card card--pad apply-bar apply-bar--rejected">
      <BaseIcon name="info" :size="16" />
      <span>你申请的开吧「{{ rejectedApplication.name }}」未通过：{{ rejectedApplication.reviewReason || '未填写原因' }}</span>
    </div>

    <div v-if="error" class="card card--pad">
      <BaseEmpty title="社群加载失败" :desc="error" icon="info">
        <BaseButton size="sm" @click="load">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="loading" class="grid grid--2">
      <div v-for="i in 4" :key="i" class="card card--pad">
        <div class="kbar-card">
          <BaseSkeleton width="46px" height="46px" rounded="13px" />
          <div style="flex: 1">
            <BaseSkeleton width="55%" height="15px" />
            <div style="height: 8px" />
            <BaseSkeleton width="100%" height="12px" />
            <div style="height: 6px" />
            <BaseSkeleton width="72%" height="11px" />
          </div>
        </div>
      </div>
    </div>

    <BaseEmpty
      v-else-if="!items.length"
      :title="joinedOnly ? '还没有加入任何社群' : '还没有社群'"
      :desc="joinedOnly ? '去全部社群看看，找到你的同好吧。' : '还没有社群，点右上角申请开吧，说说你想开什么。'"
      icon="kbar"
    />

    <div v-else class="grid grid--2">
      <article
        v-for="item in items"
        :key="item.id"
        class="card kbar-card kbar-card--clickable"
        role="link"
        tabindex="0"
        @click="openDetail(item)"
        @keyup.enter="openDetail(item)"
      >
        <span class="kbar-ico">{{ item.icon }}</span>
        <div class="kbar-body">
          <div class="kbar-top">
            <strong>{{ item.name }}</strong>
            <span class="kbar-members">{{ item.memberCount }} 人</span>
            <BaseChip v-if="item.joined" tone="olive">已加入</BaseChip>
          </div>
          <p class="kbar-desc clamp-2">{{ item.description }}</p>
          <p class="kbar-last">
            <BaseIcon name="message" :size="13" />
            <template v-if="item.latestPostVisible && item.latestPost">
              {{ item.latestPost.excerpt }}
            </template>
            <template v-else-if="item.latestPostVisible">还没有帖子</template>
            <template v-else>加入后可查看社群动态</template>
          </p>
        </div>
      </article>
    </div>

    <BaseModal v-model:open="applyOpen" title="申请开吧" size="sm">
      <div class="stack">
        <BaseInput v-model="applyForm.name" label="社群名称" placeholder="如：羽毛球俱乐部" :maxlength="30" />
        <BaseTextarea
          v-model="applyForm.description"
          label="社群简介"
          placeholder="一句话说清这个社群聊什么、有什么约定"
          :rows="3"
          :maxlength="200"
        />
        <BaseTextarea
          v-model="applyForm.reason"
          label="申请理由"
          placeholder="为什么想开这个社群，打算怎么运营"
          :rows="4"
          :maxlength="300"
        />
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="applyOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="submitting" @click="submitApply">提交申请</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.apply-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.apply-bar--pending {
  color: var(--warn-text);
  background: var(--gold-soft);
  border-color: var(--gold-soft);
}

.apply-bar--rejected {
  color: var(--bad-text);
}

.kbar-card {
  display: flex;
  gap: 14px;
  padding: 18px;
  text-align: left;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.kbar-card--clickable {
  cursor: pointer;
}

.kbar-card--clickable:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
  border-color: var(--sand-2);
}

.kbar-ico {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: var(--olive-soft);
  color: var(--ok-text);
  display: grid;
  place-items: center;
  font-family: var(--serif);
  font-size: 20px;
  flex: 0 0 auto;
}

.kbar-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.kbar-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.kbar-top strong {
  font-size: 14.5px;
  font-weight: 600;
}

.kbar-members {
  font-size: 11px;
  color: var(--ink-3);
}

.kbar-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
}

.kbar-last {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 700px) {
  .kbar-card {
    padding: 14px;
  }
}
</style>
