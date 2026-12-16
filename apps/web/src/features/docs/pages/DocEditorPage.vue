<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePermission } from '@/composables/usePermission';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import RichBody from '@/components/base/RichBody.vue';
import { markdownToBlocks, normalizeDocBody } from '../markdown';
import {
  createDoc,
  getDoc,
  listDocCategories,
  publishDoc,
  updateDoc,
  type DocDetail,
  type DocVisibility,
} from '../api';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

const docId = computed(() => (route.params.id ? String(route.params.id) : ''));
const isEdit = computed(() => !!docId.value);

const VISIBILITIES: Array<{ key: DocVisibility; label: string; desc: string }> = [
  { key: 'all', label: '全员可见', desc: '所有同事都能在知识库里找到' },
  { key: 'department', label: '指定部门', desc: '只有选中的部门成员可见' },
  { key: 'admin', label: '管理员可见', desc: '仅管理员与发布者可见' },
];

const loading = ref(isEdit.value);
const loadError = ref<unknown>(null);
const saving = ref(false);
const published = ref(false);

const form = reactive({
  title: '',
  category: '',
  summary: '',
  body: '',
  visibility: 'all' as DocVisibility,
  departmentIds: [] as string[],
  extraDepartment: '',
});

const errors = reactive<Record<string, string>>({});
const categories = ref<string[]>([]);
const preview = ref(false);
const titleCount = computed(() => form.title.trim().length);
const bodyCount = computed(() => form.body.length);

const previewBlocks = computed(() => markdownToBlocks(form.body));

function toMarkdown(body: unknown): string {
  if (typeof body === 'string') return body;
  if (body && typeof body === 'object') {
    const record = body as { markdown?: unknown; md?: unknown; text?: unknown };
    for (const key of ['markdown', 'md', 'text'] as const) {
      if (typeof record[key] === 'string') return record[key] as string;
    }
  }
  const blocks = normalizeDocBody(body);
  return blocks
    .map((block) => {
      if (block.type === 'heading') return `${'#'.repeat(block.level ?? 2)} ${block.text ?? ''}`;
      if (block.type === 'list') return (block.items ?? []).map((item) => `- ${item}`).join('\n');
      if (block.type === 'quote') return `> ${block.text ?? ''}`;
      if (block.type === 'divider') return '---';
      return block.text ?? '';
    })
    .filter(Boolean)
    .join('\n\n');
}

async function loadCategories() {
  try {
    const result = await listDocCategories();
    categories.value = result.items.map((item) => item.category);
  } catch {
    categories.value = [];
  }
}

async function loadDoc() {
  if (!docId.value) return;
  loading.value = true;
  loadError.value = null;
  try {
    const doc: DocDetail = await getDoc(docId.value);
    form.title = doc.title;
    form.category = doc.category;
    form.summary = doc.summary ?? '';
    form.body = toMarkdown(doc.body);
    form.visibility = doc.visibility;
    form.departmentIds = [...doc.departmentIds];
    published.value = doc.status === 'published';
  } catch (e) {
    loadError.value = e;
  } finally {
    loading.value = false;
  }
}

void loadCategories();
void loadDoc();

watch(docId, () => void loadDoc());

function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : '保存失败，请稍后重试';
}

function toggleDepartment(id: string) {
  const index = form.departmentIds.indexOf(id);
  if (index >= 0) form.departmentIds.splice(index, 1);
  else form.departmentIds.push(id);
}

function addExtraDepartments() {
  const ids = form.extraDepartment
    .split(/[,，\s]+/)
    .map((id) => id.trim())
    .filter(Boolean);
  for (const id of ids) if (!form.departmentIds.includes(id)) form.departmentIds.push(id);
  form.extraDepartment = '';
}

function validate(): boolean {
  for (const key of Object.keys(errors)) delete errors[key];
  const title = form.title.trim();
  if (title.length < 2 || title.length > 120) errors.title = '标题需为 2—120 个字';
  const category = form.category.trim();
  if (category.length < 1 || category.length > 40) errors.category = '请填写分类（1—40 个字）';
  if (form.summary.trim().length > 200) errors.summary = '摘要最多 200 个字';
  if (!form.body.trim()) errors.body = '正文不能为空';
  if (form.visibility === 'department' && form.departmentIds.length === 0) {
    errors.departmentIds = '请至少选择一个部门';
  }
  if (form.departmentIds.length > 20) errors.departmentIds = '最多选择 20 个部门';
  return Object.keys(errors).length === 0;
}

function payload() {
  return {
    title: form.title.trim(),
    category: form.category.trim(),
    summary: form.summary.trim() || undefined,
    body: form.body,
    visibility: form.visibility,
    departmentIds: form.visibility === 'department' ? [...form.departmentIds] : [],
  };
}

async function save(shouldPublish: boolean) {
  if (saving.value || !validate()) return;
  saving.value = true;
  try {
    const doc = isEdit.value
      ? await updateDoc(docId.value, payload())
      : await createDoc(payload());

    if (shouldPublish && !published.value && can('docs.publish')) {
      await publishDoc(doc.id, {
        visibility: form.visibility,
        departmentIds: form.visibility === 'department' ? [...form.departmentIds] : [],
      });
      published.value = true;
      toast.success('文档已发布');
    } else {
      toast.success(isEdit.value ? '已保存修改' : '草稿已保存');
    }
    void router.replace(`/docs/${doc.id}`);
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    saving.value = false;
  }
}

function addCategory(value: string) {
  if (!form.category) form.category = value;
}
</script>

<template>
  <div class="doc-editor">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">知识库 · {{ isEdit ? '编辑' : '新建' }}</p>
        <h1 class="page-title">{{ isEdit ? '编辑文档' : '写一篇文档' }}</h1>
        <p class="page-desc">把流程、经验与共识写清楚，让后来的人少问一句。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" @click="router.push(isEdit ? `/docs/${docId}` : '/docs')">
          取消
        </BaseButton>
        <BaseButton :loading="saving" @click="save(false)">
          保存{{ published ? '修改' : '草稿' }}
        </BaseButton>
        <BaseButton
          v-if="can('docs.publish') && !published"
          variant="primary"
          :loading="saving"
          @click="save(true)"
        >
          发布
        </BaseButton>
      </div>
    </header>

    <div v-if="!isEdit && !can('docs.create')" class="card">
      <BaseEmpty title="暂无新建权限" desc="如需撰写文档，请联系管理员开通权限。" icon="lock" />
    </div>

    <div v-else-if="loading" class="doc-editor__loading">
      <BaseSkeleton width="40%" height="16px" />
      <BaseSkeleton height="44px" rounded="10px" />
      <BaseSkeleton height="220px" rounded="10px" />
    </div>

    <div v-else-if="loadError" class="card doc-editor__error" role="alert">
      <p>{{ errorText(loadError) }}</p>
      <div class="doc-editor__error-actions">
        <BaseButton size="sm" @click="loadDoc">重试</BaseButton>
        <BaseButton size="sm" variant="ghost" @click="router.push('/docs')">返回知识库</BaseButton>
      </div>
    </div>

    <div v-else class="doc-editor__layout">
      <BaseCard class="doc-editor__main">
        <BaseInput
          v-model="form.title"
          label="标题"
          placeholder="例如：报销流程与常见问题"
          :maxlength="120"
          :error="errors.title"
        />
        <p class="doc-editor__hint muted">{{ titleCount }} / 120</p>

        <div class="field doc-editor__category">
          <span class="field__label">分类</span>
          <BaseInput
            v-model="form.category"
            placeholder="例如：人事制度、技术规范"
            :maxlength="40"
            :error="errors.category"
          />
          <div v-if="categories.length" class="doc-editor__category-chips">
            <button
              v-for="item in categories"
              :key="item"
              type="button"
              class="doc-editor__cat-chip"
              :class="{ 'is-active': form.category === item }"
              @click="addCategory(item)"
            >
              {{ item }}
            </button>
          </div>
        </div>

        <BaseTextarea
          v-model="form.summary"
          label="摘要（可选）"
          placeholder="一句话说清这篇文档解决什么问题"
          :rows="2"
          :maxlength="200"
          :error="errors.summary"
        />

        <div class="field">
          <div class="doc-editor__body-head">
            <span class="field__label">正文（Markdown）</span>
            <div class="doc-editor__toggle" role="tablist" aria-label="编辑或预览">
              <button
                type="button"
                class="doc-editor__toggle-btn"
                :class="{ 'is-active': !preview }"
                role="tab"
                :aria-selected="!preview"
                @click="preview = false"
              >
                编辑
              </button>
              <button
                type="button"
                class="doc-editor__toggle-btn"
                :class="{ 'is-active': preview }"
                role="tab"
                :aria-selected="preview"
                @click="preview = true"
              >
                预览
              </button>
            </div>
          </div>

          <BaseTextarea
            v-if="!preview"
            v-model="form.body"
            placeholder="用 Markdown 书写：# 标题、## 小节、- 列表、> 引用……"
            :rows="18"
            :error="errors.body"
            :show-count="false"
          />
          <div v-else class="doc-editor__preview">
            <RichBody v-if="form.body.trim()" :body="previewBlocks" />
            <p v-else class="muted">还没有内容，切回编辑写点什么吧。</p>
          </div>
          <div class="doc-editor__body-foot">
            <span v-if="errors.body" class="doc-editor__error-text">{{ errors.body }}</span>
            <span class="muted">{{ bodyCount }} 字符</span>
          </div>
        </div>
      </BaseCard>

      <aside class="doc-editor__side">
        <BaseCard pad>
          <h3 class="doc-editor__side-title">可见范围</h3>
          <div class="doc-editor__visibility">
            <button
              v-for="item in VISIBILITIES"
              :key="item.key"
              type="button"
              class="doc-editor__vis"
              :class="{ 'is-active': form.visibility === item.key }"
              @click="form.visibility = item.key"
            >
              <BaseIcon
                :name="item.key === 'all' ? 'users' : item.key === 'department' ? 'user' : 'lock'"
                :size="16"
              />
              <span>
                <strong>{{ item.label }}</strong>
                <em>{{ item.desc }}</em>
              </span>
            </button>
          </div>

          <div v-if="form.visibility === 'department'" class="doc-editor__depts">
            <div class="doc-editor__depts-list">
              <button
                v-if="session.user?.deptId"
                type="button"
                class="doc-editor__dept"
                :class="{ 'is-active': form.departmentIds.includes(session.user.deptId) }"
                @click="toggleDepartment(session.user.deptId)"
              >
                {{ session.user.deptName || '本部门' }}
              </button>
              <span
                v-for="deptId in form.departmentIds.filter((id) => id !== session.user?.deptId)"
                :key="deptId"
                class="doc-editor__dept is-active"
              >
                {{ deptId.slice(0, 8) }}
                <button
                  type="button"
                  class="doc-editor__dept-remove"
                  aria-label="移除部门"
                  @click="toggleDepartment(deptId)"
                >
                  ×
                </button>
              </span>
            </div>
            <div class="doc-editor__dept-add">
              <BaseInput
                v-model="form.extraDepartment"
                placeholder="其他部门 ID，逗号分隔"
                @keyup.enter="addExtraDepartments"
              />
              <BaseButton size="sm" variant="ghost" @click="addExtraDepartments">添加</BaseButton>
            </div>
            <p v-if="errors.departmentIds" class="doc-editor__error-text">
              {{ errors.departmentIds }}
            </p>
          </div>
        </BaseCard>

        <BaseCard pad class="doc-editor__tips">
          <h3 class="doc-editor__side-title">写作小提示</h3>
          <ul class="doc-editor__tip-list">
            <li>先写结论，再写步骤。</li>
            <li>一条流程一步，别把人绕晕。</li>
            <li>需要别人配合的地方，写清找谁。</li>
          </ul>
          <div class="doc-editor__status">
            <BaseChip :tone="published ? 'olive' : 'gold'">
              {{ published ? '已发布' : '草稿' }}
            </BaseChip>
            <span class="muted">{{ isEdit ? '保存后生成新版本' : '保存后可在详情页发布' }}</span>
          </div>
        </BaseCard>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.doc-editor__loading {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.doc-editor__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px;
  gap: 18px;
  align-items: start;
}

.doc-editor__main {
  padding: 24px 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.doc-editor__hint {
  margin-top: -10px;
  text-align: right;
  font-size: 11.5px;
}

.doc-editor__category {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.doc-editor__category-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.doc-editor__cat-chip {
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-3);
  font-size: 11.5px;
}

.doc-editor__cat-chip:hover {
  color: var(--ink);
  border-color: var(--sand-3);
}

.doc-editor__cat-chip.is-active {
  background: var(--sand);
  color: var(--ink);
}

.doc-editor__body-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.doc-editor__toggle {
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
}

.doc-editor__toggle-btn {
  height: 24px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.doc-editor__toggle-btn.is-active {
  background: var(--sand);
  color: var(--ink);
}

.doc-editor__preview {
  min-height: 320px;
  padding: 20px 22px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--bg);
}

.doc-editor__body-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 6px;
  font-size: 11.5px;
}

.doc-editor__error-text {
  color: var(--bad-text);
  font-size: 11.5px;
}

.doc-editor__side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: 18px;
}

.doc-editor__side-title {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 12px;
}

.doc-editor__visibility {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.doc-editor__vis {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 11px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  color: var(--ink-3);
  text-align: left;
}

.doc-editor__vis:hover {
  border-color: var(--sand-3);
}

.doc-editor__vis.is-active {
  border-color: var(--sand-3);
  background: var(--sand);
  color: var(--ink);
}

.doc-editor__vis span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.doc-editor__vis strong {
  font-size: 12.5px;
  font-weight: 500;
}

.doc-editor__vis em {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.doc-editor__depts {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.doc-editor__depts-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.doc-editor__dept {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 11.5px;
}

.doc-editor__dept.is-active {
  background: var(--sand);
  border-color: var(--sand-3);
  color: var(--ink);
}

.doc-editor__dept-remove {
  font-size: 13px;
  line-height: 1;
  color: var(--ink-3);
}

.doc-editor__dept-add {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.doc-editor__dept-add :deep(.field) {
  flex: 1;
}

.doc-editor__tips .doc-editor__tip-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-3);
  line-height: 1.6;
  padding-left: 16px;
  list-style: disc;
}

.doc-editor__status {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font-size: 11.5px;
}

.doc-editor__error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.doc-editor__error-actions {
  display: flex;
  gap: 8px;
}

@media (max-width: 980px) {
  .doc-editor__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .doc-editor__side {
    position: static;
  }
}

@media (max-width: 700px) {
  .doc-editor__main {
    padding: 18px 16px;
  }
}
</style>
