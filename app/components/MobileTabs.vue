<script setup lang="ts">
import { BookOpen, Clapperboard, Inbox, KeyRound, NotebookPen } from '@lucide/vue'
import type { View } from '@/composables/useStash'

const { state } = useStash()
const tabs: { id: View; name: string; icon: typeof Inbox }[] = [
  { id: 'chat', name: 'ฝาก', icon: Inbox },
  { id: 'notes', name: 'โน๊ต', icon: NotebookPen },
  { id: 'books', name: 'หนังสือ', icon: BookOpen },
  { id: 'anime', name: 'อนิเมะ', icon: Clapperboard },
  { id: 'vault', name: 'ตู้รหัส', icon: KeyRound },
]
</script>

<template>
  <nav class="grid shrink-0 grid-cols-5 rounded-[24px] bg-sidebar md:hidden" aria-label="เมนูหลัก">
    <button
      v-for="t in tabs" :key="t.id"
      class="flex h-13 flex-col items-center justify-center gap-0.5 text-[11px] font-medium active:opacity-60"
      :class="state.view === t.id ? 'text-link' : 'text-muted-foreground'"
      :aria-current="state.view === t.id ? 'page' : undefined"
      @click="state.view = t.id"
    >
      <component :is="t.icon" class="size-6" :stroke-width="state.view === t.id ? 2.2 : 1.8" />{{ t.name }}
    </button>
  </nav>
</template>
