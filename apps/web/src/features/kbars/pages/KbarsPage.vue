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
import { usePermission } from '@/composables/usePermission';
import { ApiError } from '@/api/client';
import { fetchKbars, createKbar } from '../api';
import type { KbarListItem } from '../types';

const router = useRouter();
const toast = useToast();
const permission = usePermission();

const items = ref<KbarListItem[]>([]);
const loading = ref(true);
const error = ref('');
const joinedOnly = ref(false);

const canCreate = computed(() => permission.isAdmin.value || permission.isReviewer.value);

const createOpen = ref(false);
const form = ref({ name: '', icon: '', description: '' });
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

function toggleJoined() {
  joinedOnly.value = !joinedOnly.value;
  void load();
}

function openDetail(item: KbarListItem) {
  void router.push({ name: 'kbar-detail', params: { id: item.id } });
}

async function submitCreate() {
  const name = form.value.name.trim();
  const description = form.value.description.trim();
  if (!name || !description) {
    toast.warn('请填写社群名称与简介');
    return;
  }
  submitting.value = true;
  try {
    const created = await createKbar({
      name,
      icon: form.value.icon.trim() || undefined,
      description,
    });
    toast.success('社群已创建');
    createOpen.value = false;
    form.value = { name: '', icon: '', description: '' };
    await router.push({ name: 'kbar-detail', params: { id: created.id } });
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '创建失败，请重试');
  } finally {
    submitting.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">COMMUNITY · K-BARS</p>
        <h1 class="page-title">社群 K 吧</h1>
        <p class="page-desc">按兴趣聚在一起。养宠、育儿、健身、技术、美食，找到同好，加入后再一起聊。</p>
      </div>
      <div class="page-head__actions">
        <button class="pill pill--clickable" :class="{ 'pill--active': joinedOnly }" @click="toggleJoined">
          {{ joinedOnly ? '只看已加入' : '全部社群' }}
        </button>
        <BaseButton v-if="canCreate" variant="ghost" @click="createOpen = true">
          <BaseIcon name="plus" :size="16" />
          新建社群
        </BaseButton>
      </div>
    </header>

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
      :desc="joinedOnly ? '去全部社群看看，找到你的同好吧。' : '社群由管理员创建，稍后再来看看。'"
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

    <BaseModal v-model:open="createOpen" title="新建社群" size="sm">
      <div class="stack">
        <BaseInput v-model="form.name" label="社群名称" placeholder="如：养宠交流" :maxlength="30" />
        <BaseInput v-model="form.icon" label="图标文字（可选）" placeholder="取名称首字即可" :maxlength="2" />
        <BaseTextarea
          v-model="form.description"
          label="简介"
          placeholder="一句话说清这个社群聊什么、有什么约定"
          :rows="4"
          :maxlength="200"
        />
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="createOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="submitting" @click="submitCreate">创建</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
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
