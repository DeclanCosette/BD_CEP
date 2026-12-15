<script setup lang="ts">
import { computed } from 'vue';
import { NAV_GROUPS, type NavGroup } from '@/app/navigation';
import { useSessionStore } from '@/stores/session';
import BaseIcon from '@/components/base/BaseIcon.vue';

const props = defineProps<{ showGroups?: boolean }>();
const session = useSessionStore();

const groups = computed<NavGroup[]>(() =>
  NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.hidden) return false;
      if (item.permission && !session.can(item.permission)) return false;
      return true;
    }),
  })).filter((group) => (props.showGroups === false ? true : group.items.length > 0)),
);
</script>

<template>
  <nav class="sidebar__nav" aria-label="主导航">
    <template v-for="group in groups" :key="group.title">
      <p class="sidebar__group">{{ group.title }}</p>
      <router-link
        v-for="item in group.items"
        :key="item.to"
        class="sidebar__link"
        active-class="is-active"
        :to="item.to"
      >
        <BaseIcon class="sidebar__icon" :name="item.icon" />
        <span>{{ item.label }}</span>
      </router-link>
    </template>
  </nav>
</template>
