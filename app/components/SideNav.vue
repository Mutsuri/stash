<script setup lang="ts">
import { Cloud, CloudAlert, Moon, RefreshCw, Search, Settings, Sun } from '@lucide/vue'
import type { View } from '@/composables/useStash'

defineEmits<{ search: []; settings: [] }>()
const { state, openRoom, countOf } = useStash()
const { dark, toggle } = useTheme()
const { sync } = useSync()

const pages: { id: View; name: string }[] = [
  { id: 'notes', name: 'โน๊ต' },
  { id: 'books', name: 'ชั้นหนังสือ' },
  { id: 'anime', name: 'ชั้นอนิเมะ' },
  { id: 'vault', name: 'ตู้รหัส' },
]
const row = 'flex h-11 w-full items-center gap-3 rounded-xl px-2.5 text-left text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring'
const on = 'bg-primary text-primary-foreground font-medium'
const off = 'hover:bg-accent/70'
</script>

<template>
  <nav class="hidden w-68 shrink-0 flex-col overflow-y-auto rounded-[24px] bg-sidebar p-3 md:flex" aria-label="เมนูหลัก">
    <div class="flex items-center justify-between px-2 pb-3 pt-1">
      <span class="flex items-center gap-2.5 text-[26px] font-bold tracking-tight"><StashMark class="size-8" />Stash</span>
      <Button variant="ghost" size="icon" class="rounded-full text-link" :aria-label="dark ? 'ใช้โหมดสว่าง' : 'ใช้โหมดมืด'" @click="toggle">
        <Sun v-if="dark" class="size-5" /><Moon v-else class="size-5" />
      </Button>
    </div>

    <button class="mb-5 flex h-9 shrink-0 items-center gap-2 rounded-[10px] bg-secondary px-2.5 text-[15px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" @click="$emit('search')">
      <Search class="size-4" /> ค้นหา
      <kbd class="ml-auto font-sans text-xs">Ctrl K</kbd>
    </button>

    <h2 v-if="state.rooms.length > 1" class="px-2.5 pb-1.5 text-[13px] text-muted-foreground">ห้อง</h2>
    <div class="space-y-0.5">
      <button
        v-for="r in state.rooms" :key="r.id"
        :class="[row, state.view === 'chat' && state.room === r.id ? on : off]"
        :aria-current="state.view === 'chat' && state.room === r.id ? 'page' : undefined"
        @click="openRoom(r.id)"
      >
        <RoomIcon :id="r.id" />
        <span class="truncate">{{ r.name }}</span>
        <span class="ml-auto tabular-nums" :class="state.view === 'chat' && state.room === r.id ? '' : 'text-muted-foreground'">{{ countOf(r.id) || '' }}</span>
      </button>
    </div>

    <h2 class="px-2.5 pb-1.5 pt-5 text-[13px] text-muted-foreground">คลัง</h2>
    <div class="space-y-0.5">
      <button
        v-for="p in pages" :key="p.id"
        :class="[row, state.view === p.id ? on : off]"
        :aria-current="state.view === p.id ? 'page' : undefined"
        @click="state.view = p.id"
      >
        <RoomIcon :id="p.id" />{{ p.name }}
      </button>
    </div>

    <button :class="[row, off, 'mt-auto shrink-0']" aria-label="ตั้งค่าและสถานะซิงก์" @click="$emit('settings')">
      <RefreshCw v-if="sync.status === 'syncing'" class="size-5 animate-spin text-muted-foreground" />
      <CloudAlert v-else-if="sync.status === 'error'" class="size-5 text-destructive" />
      <Cloud v-else class="size-5 text-muted-foreground" />
      <span class="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">{{ sync.status === 'error' ? sync.error : sync.status === 'syncing' ? 'กำลังซิงก์' : sync.pending ? `รอส่ง ${sync.pending} รายการ` : 'ซิงก์แล้ว' }}</span>
      <Settings class="size-5 text-muted-foreground" />
    </button>
  </nav>
</template>
