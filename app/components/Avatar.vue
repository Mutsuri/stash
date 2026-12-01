<script setup lang="ts">
import { useProfile } from '@/composables/useProfile'

const { state } = useProfile()
</script>

<template>
  <span class="block shrink-0 overflow-hidden rounded-full">
    <StashImg v-if="state.avatar" :image="state.avatar" class="aspect-square size-full min-h-0! object-cover" />
    <StashMark v-else class="size-full rounded-full! ring-inset" />
  </span>
</template>
