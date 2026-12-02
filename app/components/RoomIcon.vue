<script setup lang="ts">
import { BookOpen, Clapperboard, Hash, Image, Inbox, KeyRound, Link, NotebookPen, Text, Trash2 } from '@lucide/vue'

defineProps<{ id: string; plain?: boolean }>()
const icons: Record<string, typeof Hash> = {
  text: Text, inbox: Inbox, images: Image, links: Link, notes: NotebookPen, books: BookOpen, anime: Clapperboard, vault: KeyRound, trash: Trash2,
}
</script>

<template>
  <span class="grid shrink-0 place-items-center" :class="plain ? 'size-6' : 'size-9 rounded-xl bg-primary/18 text-link'" aria-hidden="true">
    <component :is="icons[id] ?? Hash" class="size-5" :stroke-width="1.9" />
  </span>
</template>
