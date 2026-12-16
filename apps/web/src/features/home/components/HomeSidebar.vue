<script setup lang="ts">
import { ref } from 'vue';
import type { HomeSidebar } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BirthdayBlessingModal from './BirthdayBlessingModal.vue';

defineProps<{ sidebar: HomeSidebar }>();

const birthdayOpen = ref(false);

/** 「12/10」：兼容后端的「12 月 10 日」与 ISO 日期两种形态。 */
function shortDate(value: string): string {
  if (value.includes('月')) return value.replace(/\s*月\s*/, '/').replace(/\s*日$/, '');
  const [, month, day] = value.slice(0, 10).split('-');
  if (!month || !day) return value;
  return `${Number(month)}/${Number(day)}`;
}

/** ISO 日期 → 日 / 月 */
function dayOf(value: string): string {
  const [, , day] = value.slice(0, 10).split('-');
  return day ? `${Number(day)}` : '--';
}

function monthOf(value: string): string {
  const [, month] = value.slice(0, 10).split('-');
  return month ? `${Number(month)} 月` : '';
}
</script>

<template>
  <aside class="home-side">
    <!-- 侧栏 · 下一个节日 -->
    <div v-if="sidebar.festival" class="card pad fes-card">
      <span class="fes-icon">{{ sidebar.festival.icon || '节' }}</span>
      <div>
        <strong>{{ sidebar.festival.name }} · {{ shortDate(sidebar.festival.date) }}</strong>
        <p>{{ sidebar.festival.description }}</p>
        <router-link class="link" to="/festival">
          去领福利 <BaseIcon name="chevronRight" :size="13" />
        </router-link>
      </div>
    </div>

    <!-- 侧栏 · 本周寿星 -->
    <div v-if="sidebar.birthdays.length" class="card pad">
      <h3 class="side-t">本周寿星</h3>
      <div class="bday-list">
        <div v-for="item in sidebar.birthdays.slice(0, 3)" :key="item.user.id" class="bday">
          <BaseAvatar :name="item.user.name" :src="item.user.avatarUrl" size="sm" :seed="item.user.id" />
          <span>
            <b>{{ item.user.name }}</b>
            <i>{{ item.dept || '半岛' }} · {{ shortDate(item.date) }}</i>
          </span>
        </div>
      </div>
      <button class="btn btn--soft btn--block" type="button" @click="birthdayOpen = true">送一句祝福</button>
    </div>

    <!-- 侧栏 · 大家在聊 -->
    <div v-if="sidebar.topics.length" class="card pad">
      <h3 class="side-t">大家在聊</h3>
      <div class="topic-list">
        <router-link
          v-for="(topic, index) in sidebar.topics.slice(0, 6)"
          :key="topic.tag"
          class="topic"
          :to="{ path: '/forum', query: { tag: topic.tag } }"
        >
          <i>{{ index + 1 }}</i>
          <span>#{{ topic.tag }}</span>
          <em>{{ topic.count }}</em>
        </router-link>
      </div>
    </div>

    <!-- 侧栏 · 近期活动 -->
    <div v-if="sidebar.activities.length" class="card pad">
      <h3 class="side-t">近期活动</h3>
      <div class="mini-acts">
        <router-link
          v-for="act in sidebar.activities.slice(0, 3)"
          :key="act.id"
          class="mini-act"
          :to="`/clubs/${act.clubId}`"
        >
          <span class="mini-date">
            <b>{{ dayOf(act.date) }}</b>
            <i>{{ monthOf(act.date) }}</i>
          </span>
          <span class="mini-act-b">
            <b>{{ act.title }}</b>
            <i>{{ act.clubName }}<template v-if="act.place"> · {{ act.place }}</template></i>
          </span>
        </router-link>
      </div>
    </div>

    <!-- 侧栏 · 雷总在线 -->
    <div v-if="sidebar.ceoMessage" class="card pad ceo-card">
      <div class="ceo-top"><BaseIcon name="star" :size="15" /><span>雷总在线</span></div>
      <p class="ceo-q">“{{ sidebar.ceoMessage.text }}”</p>
      <p v-if="sidebar.ceoMessage.reply" class="ceo-a">{{ sidebar.ceoMessage.reply }}</p>
      <router-link class="link" to="/ceo">去看看 <BaseIcon name="chevronRight" :size="13" /></router-link>
    </div>

    <BirthdayBlessingModal v-model:open="birthdayOpen" :birthdays="sidebar.birthdays" />
  </aside>
</template>

<style scoped>
.home-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pad {
  padding: 20px;
}

.side-t {
  font-size: 13.5px;
  font-weight: 600;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12.5px;
  color: var(--accent-d);
  margin-top: 8px;
}

.fes-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  background: #fcf6ee;
  border-color: #efdfcc;
}

.fes-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--accent);
  color: var(--card);
  display: grid;
  place-items: center;
  font-family: var(--serif);
  font-size: 19px;
  flex: 0 0 auto;
}

.fes-card strong {
  font-size: 13px;
  display: block;
}

.fes-card p {
  font-size: 11.5px;
  color: var(--ink-2);
  line-height: 1.6;
  margin-top: 4px;
}

.bday-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 14px;
}

.bday {
  display: flex;
  align-items: center;
  gap: 9px;
}

.bday span {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.bday b {
  font-size: 12.5px;
  font-weight: 500;
}

.bday i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.topic-list {
  display: flex;
  flex-direction: column;
}

.topic {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 0;
  font-size: 12.5px;
  color: var(--ink-2);
}

.topic i {
  font-style: normal;
  width: 16px;
  font-size: 11px;
  color: var(--ink-3);
  font-family: var(--serif);
}

.topic span {
  flex: 1;
}

.topic em {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.topic:hover span {
  color: var(--accent-d);
}

.mini-acts {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mini-act {
  display: flex;
  gap: 10px;
  align-items: center;
}

.mini-date {
  width: 42px;
  height: 44px;
  border-radius: 9px;
  background: var(--sand);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  line-height: 1.1;
}

.mini-date b {
  font-family: var(--serif);
  font-size: 17px;
  color: var(--accent-d);
}

.mini-date i {
  font-style: normal;
  font-size: 9.5px;
  color: var(--ink-3);
}

.mini-act-b {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
  min-width: 0;
}

.mini-act-b b {
  font-size: 12.5px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-act-b i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-act:hover b {
  color: var(--accent-d);
}

.ceo-card {
  background: #fbf5ec;
  border-color: #eedfcb;
}

.ceo-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--gold);
  margin-bottom: 8px;
}

.ceo-q {
  font-size: 12.5px;
  color: var(--ink-2);
  line-height: 1.6;
}

.ceo-a {
  font-size: 12px;
  color: var(--ink-3);
  line-height: 1.6;
  margin-top: 6px;
  padding-left: 10px;
  border-left: 2px solid #e8d3b7;
}
</style>
