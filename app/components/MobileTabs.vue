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
  <nav class="panel grid shrink-0 grid-cols-5 p-1 md:hidden" aria-label="เมนูหลัก">
    <button
      v-for="t in tabs" :key="t.id"
      class="flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-60"
      :class="state.view === t.id ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'"
      :aria-current="state.view === t.id ? 'page' : undefined"
      @click="state.view = t.id"
    >
      <span class="grid h-7 w-13 place-items-center rounded-full transition-colors" :class="state.view === t.id && 'bg-primary text-primary-foreground'"><component :is="t.icon" class="size-5" :stroke-width="1.9" /></span>{{ t.name }}
    </button>
  </nav>
</template>
