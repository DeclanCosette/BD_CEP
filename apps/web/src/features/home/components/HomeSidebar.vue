<script setup lang="ts">
import type { HomeAlbumItem, HomeSidebar } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';

defineProps<{ albums: HomeAlbumItem[]; sidebar: HomeSidebar }>();

function monthDay(value: string): { day: string; month: string } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: '--', month: '--' };
  return {
    day: `${date.getDate()}`.padStart(2, '0'),
    month: `${date.getMonth() + 1} 月`,
  };
}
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
      <router-link class="btn btn--soft btn--block" to="/festival">送一句祝福</router-link>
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

    <div v-if="albums.length" class="card pad">
      <p class="side-t"><BaseIcon name="album" :size="15" /> 最近的现场</p>
      <div class="mini-albums">
        <router-link v-for="album in albums.slice(0, 3)" :key="album.id" class="mini-album" :to="`/albums/${album.id}`">
          <span class="mini-album-art">
            <img v-if="album.coverUrl" :src="album.coverUrl" :alt="album.title" loading="lazy" />
            <BaseIcon v-else name="album" :size="18" />
          </span>
          <span class="mini-album-b">
            <b>{{ album.title }}</b>
            <i>{{ album.photoCount }} 张 · {{ album.eventDate }}</i>
          </span>
        </router-link>
      </div>
    </div>

    <div v-if="sidebar.activities.length" class="card pad">
      <p class="side-t"><BaseIcon name="calendar" :size="15" /> 近期活动</p>
      <div class="mini-acts">
        <router-link
          v-for="act in sidebar.activities.slice(0, 3)"
          :key="act.id"
          class="mini-act"
          :to="`/clubs/${act.clubId}`"
        >
          <span class="mini-date">
            <b>{{ monthDay(act.date).day }}</b>
            <i>{{ monthDay(act.date).month }}</i>
          </span>
          <span class="mini-act-b">
            <b>{{ act.title }}</b>
            <i>{{ act.clubName }}<template v-if="act.place"> · {{ act.place }}</template></i>
          </span>
        </router-link>
      </div>
    </div>

    <div v-if="sidebar.ceoMessage" class="card pad ceo-card">
      <p class="ceo-top"><BaseIcon name="message" :size="15" /> 雷总在线</p>
      <p class="ceo-q">{{ sidebar.ceoMessage.text }}</p>
      <p v-if="sidebar.ceoMessage.reply" class="ceo-a">{{ sidebar.ceoMessage.reply }}</p>
      <router-link class="link" to="/ceo">去看更多 <BaseIcon name="chevronRight" :size="13" /></router-link>
    </div>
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
  background: #fcf6ee;
  border-color: #efdfcc;
}

.fes-icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--accent);
  color: #fff;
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

.mini-albums,
.mini-acts {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mini-album {
  display: flex;
  gap: 10px;
  align-items: center;
}

.mini-album-art {
  width: 48px;
  height: 36px;
  border-radius: 8px;
  background: var(--sand);
  display: grid;
  place-items: center;
  color: var(--ink-3);
  overflow: hidden;
  flex: 0 0 auto;
}

.mini-album-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mini-album-b {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.mini-album-b b {
  font-size: 12.5px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-album-b i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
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
  min-width: 0;
  display: flex;
  flex-direction: column;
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
