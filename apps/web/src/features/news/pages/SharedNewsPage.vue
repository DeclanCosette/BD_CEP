<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import RichBody from '@/components/base/RichBody.vue';
import { ApiError } from '@/api/client';
import { fetchShared, type SharedNews } from '../api';
import { newsDateTime, placeholderStyle } from '../display';

const route = useRoute();
const news = ref<SharedNews | null>(null);
const error = ref('');
const loading = ref(true);

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    news.value = await fetchShared(String(route.params.token ?? ''));
  } catch (e) {
    if (e instanceof ApiError) {
      error.value =
        e.code === 'SHARE_LINK_EXPIRED'
          ? '链接已过期'
          : e.code === 'SHARE_LINK_REVOKED'
            ? '链接已失效'
            : e.code === 'SHARE_LINK_NOT_FOUND'
              ? '链接无效'
              : '内容暂时无法打开';
    } else error.value = '内容暂时无法打开';
  } finally {
    loading.value = false;
  }
}

onMounted(() => void load());
</script>

<template>
  <div class="shared-page">
    <div v-if="loading" class="muted" style="padding: 60px 0; text-align: center">正在打开…</div>
    <div v-else-if="error" class="shared-empty">
      <h1 class="serif">{{ error }}</h1>
      <p class="muted">如需查看内容，请向分享人重新获取链接。</p>
    </div>
    <article v-else-if="news" class="article">
      <header class="article-head">
        <h1 class="article__title">{{ news.title }}</h1>
        <div class="article-meta">
          <span>{{ news.author.name }}<template v-if="news.author.dept"> · {{ news.author.dept }}</template></span>
          <span>{{ newsDateTime(news.publishedAt) }}</span>
        </div>
      </header>
      <div v-if="news.coverUrl" class="article-cover">
        <img :src="news.coverUrl" :alt="news.title" />
      </div>
      <div v-else class="article-cover article-cover--empty" :style="placeholderStyle(news.title)" />
      <div class="article-body"><RichBody :body="news.body" /></div>
      <p class="shared-note muted">该内容通过临时分享链接访问，链接有效期至 {{ newsDateTime(news.expiresAt) }}。</p>
    </article>
  </div>
</template>

<style scoped>
.shared-page {
  min-height: 100vh;
  padding: 48px 20px;
  background: var(--bg);
}

.shared-empty {
  max-width: 520px;
  margin: 60px auto;
  text-align: center;
}

.shared-empty h1 {
  font-size: 24px;
  margin-bottom: 10px;
}

.article {
  max-width: 860px;
  margin: 0 auto;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 34px 40px 30px;
  box-shadow: var(--sh-1);
}

.article__title {
  font-family: var(--serif);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.45;
}

.article-meta {
  display: flex;
  gap: 12px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--ink-3);
  flex-wrap: wrap;
}

.article-cover {
  border-radius: 12px;
  overflow: hidden;
  aspect-ratio: 21 / 9;
  margin: 18px 0 22px;
  background: var(--sand);
}

.article-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.article-cover--empty {
  min-height: 200px;
}

.article-body :deep(.prose) {
  font-size: 14.5px;
  line-height: 1.95;
  color: #3b342c;
}

.article-body :deep(.prose p) {
  margin-bottom: 16px;
}

.article-body :deep(.prose h2) {
  font-family: var(--serif);
  font-size: 20px;
  margin: 28px 0 12px;
}

.shared-note {
  margin-top: 26px;
  padding-top: 16px;
  border-top: 1px solid var(--line-soft);
  font-size: 12px;
}

@media (max-width: 700px) {
  .shared-page {
    padding: 20px 12px;
  }

  .article {
    padding: 22px 18px;
    border-radius: 14px;
  }

  .article__title {
    font-size: 22px;
  }

  .article-cover {
    aspect-ratio: 16 / 9;
  }
}
</style>
