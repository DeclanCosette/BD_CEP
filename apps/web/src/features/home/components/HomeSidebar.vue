<script setup lang="ts">
import { ref } from 'vue';
import type { HomeSidebar } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BirthdayBlessingModal from './BirthdayBlessingModal.vue';

defineProps<{ sidebar: HomeSidebar }>();

const birthdayOpen = ref(false);
</script>

<template>
  <aside class="home-side">
    <div v-if="sidebar.festival" class="card pad fes-card">
      <span class="fes-icon">{{ sidebar.festival.icon || '节' }}</span>
      <div>
        <strong>{{ sidebar.festival.name }}</strong>
        <p>{{ sidebar.festival.description }}</p>
        <router-link class="link" to="/festival">
          去看看 <BaseIcon name="chevronRight" :size="13" />
        </router-link>
      </div>
    </div>

    <div v-if="sidebar.birthdays.length" class="card pad">
      <p class="side-t"><BaseIcon name="gift" :size="15" /> 本月寿星</p>
      <div class="bday-list">
        <div v-for="item in sidebar.birthdays.slice(0, 3)" :key="item.user.id" class="bday">
          <BaseAvatar :name="item.user.name" :src="item.user.avatarUrl" size="sm" :seed="item.user.id" />
          <span>
            <b>{{ item.user.name }}</b>
            <i>{{ item.dept || '半岛' }} · {{ item.date }}</i>
          </span>
        </div>
      </div>
      <button class="btn btn--soft btn--block" type="button" @click="birthdayOpen = true">送一句祝福</button>
    </div>

    <div v-if="sidebar.topics.length" class="card pad">
      <p class="side-t"><BaseIcon name="message" :size="15" /> 大家在聊</p>
      <div class="topic-list">
        <router-link
          v-for="(topic, index) in sidebar.topics.slice(0, 6)"
          :key="topic.tag"
          class="topic"
          :to="{ path: '/forum', query: { tag: topic.tag } }"
        >
          <i>{{ index + 1 }}</i>
          <span>{{ topic.tag }}</span>
          <em>{{ topic.count }}</em>
        </router-link>
      </div>
    </div>

    <div v-if="sidebar.ceoMessage" class="card pad ceo-card">
      <p class="ceo-top"><BaseIcon name="message" :size="15" /> 雷总在线</p>
      <p class="ceo-q">{{ sidebar.ceoMessage.text }}</p>
      <p v-if="sidebar.ceoMessage.reply" class="ceo-a">{{ sidebar.ceoMessage.reply }}</p>
      <router-link class="link" to="/ceo">去看更多 <BaseIcon name="chevronRight" :size="13" /></router-link>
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
  font-size: 12.5px;
  color: var(--accent-d);
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-top: 8px;
}

.fes-card {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  background: var(--gold-soft);
  border-color: var(--line);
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
  font-size: 12px;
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
  font-size: 12px;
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
  font-size: 12px;
  color: var(--ink-3);
  font-family: var(--font);
}

.topic span {
  flex: 1;
}

.topic em {
  font-style: normal;
  font-size: 12px;
  color: var(--ink-3);
}

.topic:hover span {
  color: var(--accent-d);
}

.ceo-card {
  background: var(--card-hero-paper-1);
  border-color: var(--festival-paper-line);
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
  border-left: 2px solid var(--paper-hero-line);
}
</style>
