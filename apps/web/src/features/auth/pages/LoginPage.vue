<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();

const code = ref(typeof route.query.code === 'string' ? route.query.code : '');
const state = typeof route.query.state === 'string' ? route.query.state : undefined;
const devAccount = ref('admin');
const devPassword = ref('admin123');
const loading = ref(false);
const error = ref('');
const devEnabled = import.meta.env.DEV && import.meta.env.VITE_DEV_LOGIN !== 'false';

const redirect = computed(() => {
  const value = route.query.redirect;
  return typeof value === 'string' && value.startsWith('/') ? value : '/home';
});

async function finish() {
  await router.replace(redirect.value);
}

async function exchangeWecom() {
  if (!code.value) {
    error.value = '缺少企业微信授权码，请从企业微信工作台进入。';
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    await session.loginWithWecom(code.value, state);
    await finish();
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '登录失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function devLogin() {
  loading.value = true;
  error.value = '';
  try {
    await session.loginPassword(devAccount.value.trim(), devPassword.value);
    await finish();
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '登录失败，请确认账号密码与种子数据';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (code.value) void exchangeWecom();
});
</script>

<template>
  <div class="login-wrap">
    <section class="login-art" aria-hidden="true">
      <div>
        <p class="eyebrow" style="color: var(--accent-d)">PENINSULA MEDICAL · CULTURE</p>
        <h1 class="login-art__title">桃花岛社区</h1>
        <p class="login-art__sub">把半岛的故事，写在一起。</p>
      </div>

      <div class="login-art__poem">
        <p class="serif">「 人间四月芳菲尽，山寺桃花始盛开。 」</p>
        <p class="login-art__note">在这里，看见公司的此刻，也看见彼此。</p>
      </div>

      <p class="login-art__foot">半岛医疗 · 让医疗更温暖</p>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <div class="login-card__mark">
          <span class="sidebar__mark">桃</span>
        </div>

        <h2 class="login-card__title">欢迎回到桃花岛</h2>
        <p class="login-card__desc">使用企业微信身份进入社区，你的权限由组织角色自动匹配。</p>

        <div v-if="error" class="login-error" role="alert">
          <BaseIcon name="info" :size="16" />
          <span>{{ error }}</span>
        </div>

        <div v-if="code" class="stack" style="margin-top: 20px">
          <BaseButton variant="primary" size="lg" block :loading="loading" @click="exchangeWecom">
            正在完成企业微信登录
          </BaseButton>
        </div>

        <div v-else class="stack" style="margin-top: 20px">
          <a class="btn btn--primary btn--lg btn--block" href="/api/v1/auth/wecom/authorize">
            <BaseIcon name="lock" :size="17" />
            企业微信登录
          </a>
          <p class="login-hint">推荐从企业微信工作台「桃花岛社区」进入，无需重复登录。</p>
        </div>

        <div v-if="devEnabled" class="login-dev">
          <p class="login-dev__title">本地开发登录</p>
          <BaseInput v-model="devAccount" label="账号" placeholder="admin" autocomplete="username" @keyup.enter="devLogin" />
          <BaseInput
            v-model="devPassword"
            label="密码"
            type="password"
            placeholder="admin123"
            autocomplete="current-password"
            @keyup.enter="devLogin"
          />
          <BaseButton block :loading="loading" @click="devLogin">登录</BaseButton>
          <p class="login-hint">开发环境管理员账号：admin / admin123</p>
        </div>

        <p class="login-foot">登录即表示你已阅读并同意社区内容规范。</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.login-art__title {
  font-size: clamp(38px, 4.4vw, 54px);
  letter-spacing: 0.08em;
  margin-top: 10px;
}

.login-art__sub {
  margin-top: 12px;
  font-size: 16px;
  color: var(--ink-2);
  letter-spacing: 0.04em;
}

.login-art__poem {
  font-size: 17px;
  color: var(--ink-2);
  letter-spacing: 0.06em;
}

.login-art__note {
  margin-top: 12px;
  font-size: 13px;
  color: var(--ink-3);
}

.login-art__foot {
  font-size: 12px;
  letter-spacing: 0.18em;
  color: var(--ink-3);
}

.login-card__mark {
  margin-bottom: 22px;
}

.login-card__title {
  font-size: 27px;
  letter-spacing: 0.02em;
}

.login-card__desc {
  margin-top: 9px;
  font-size: 14px;
  color: var(--ink-2);
  line-height: 1.75;
}

.login-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 18px;
  padding: 11px 13px;
  border-radius: 10px;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 13px;
}

.login-hint {
  font-size: 12px;
  color: var(--ink-3);
  line-height: 1.7;
}

.login-dev {
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px dashed var(--line);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.login-dev__title {
  font-size: 12px;
  letter-spacing: 0.14em;
  color: var(--ink-3);
  text-transform: uppercase;
}

.login-foot {
  margin-top: 26px;
  font-size: 11.5px;
  color: var(--ink-3);
}
</style>
