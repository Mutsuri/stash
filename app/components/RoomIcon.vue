<script setup lang="ts">
import { BookOpen, Clapperboard, Hash, Image, Inbox, KeyRound, Link, NotebookPen, Text } from '@lucide/vue'

const props = defineProps<{ id: string }>()
const map: Record<string, { icon: typeof Hash; color: string }> = {
  text: { icon: Text, color: '#737379' },
  inbox: { icon: Inbox, color: '#0a7aff' },
  images: { icon: Image, color: '#28a745' },
  links: { icon: Link, color: '#1591a8' },
  notes: { icon: NotebookPen, color: '#d99a00' },
  books: { icon: BookOpen, color: '#a04fd0' },
  anime: { icon: Clapperboard, color: '#d63b6f' },
  vault: { icon: KeyRound, color: '#737379' },
}
const look = computed(() => map[props.id] ?? { icon: Hash, color: '#737379' })
</script>

<template>
  <span class="grid size-7 shrink-0 place-items-center rounded-[7px] text-white" :style="{ background: look.color }" aria-hidden="true">
    <component :is="look.icon" class="size-4 text-white" :stroke-width="2.2" />
  </span>
</template>
