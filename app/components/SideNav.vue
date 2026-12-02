<script setup lang="ts">
import { Moon, Search, Settings, Sun } from '@lucide/vue'
import Avatar from '@/components/Avatar.vue'
import { useProfile } from '@/composables/useProfile'
import type { View } from '@/composables/useStash'

defineEmits<{ search: []; settings: [] }>()
const { state, openRoom, countOf } = useStash()
const trashCount = useTrashCount()
const { dark, toggle } = useTheme()
const { sync } = useSync()

const pages: { id: View; name: string }[] = [
  { id: 'notes', name: 'โน๊ต' },
  { id: 'books', name: 'ชั้นหนังสือ' },
  { id: 'anime', name: 'ชั้นอนิเมะ' },
  { id: 'vault', name: 'ตู้รหัส' },
  { id: 'trash', name: 'ถังขยะ' },
]
const profile = useProfile()
const links = computed(() => [
  ...state.rooms.map((r) => ({ id: r.id, name: r.name, count: countOf(r.id), active: state.view === 'chat' && state.room === r.id, go: () => openRoom(r.id) })),
  ...pages.map((p) => ({ ...p, count: p.id === 'trash' ? trashCount.value : 0, active: state.view === p.id, go: () => { state.view = p.id } })),
])
const status = computed(() => sync.status === 'error' ? sync.error : sync.status === 'syncing' ? 'กำลังซิงก์' : sync.pending ? `รอส่ง ${sync.pending} รายการ` : 'ซิงก์แล้ว')
</script>

<template>
  <nav class="panel hidden w-64 shrink-0 flex-col overflow-y-auto p-3 md:flex" aria-label="เมนูหลัก">
    <div class="flex items-center gap-3 px-2 pb-4 pt-2">
      <StashMark class="size-10" /><span class="text-[22px] font-bold tracking-tight">พุดดิ้ง</span>
    </div>

    <button class="mb-4 flex h-11 shrink-0 items-center gap-2.5 rounded-xl border px-3 text-[15px] text-muted-foreground outline-none transition-colors hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring" @click="$emit('search')">
      <Search class="size-4.5" />ค้นหา
      <kbd class="ml-auto rounded-md bg-secondary px-1.5 py-0.5 font-sans text-xs">Ctrl K</kbd>
    </button>

    <div class="space-y-1">
      <button
        v-for="l in links" :key="l.id"
        class="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
        :class="l.active ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'"
        :aria-current="l.active ? 'page' : undefined" @click="l.go"
      >
        <RoomIcon :id="l.id" plain /><span class="truncate">{{ l.name }}</span>
        <span v-if="l.count" class="ml-auto text-[13px] font-normal tabular-nums">{{ l.count }}</span>
      </button>
    </div>

    <div class="mt-auto flex shrink-0 items-center gap-0.5 rounded-2xl bg-secondary p-1.5">
      <button class="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="แก้โปรไฟล์" @click="profile.state.editing = true">
        <Avatar class="size-9" />
        <span class="min-w-0">
          <span class="block truncate text-[14px] font-semibold leading-5">{{ profile.displayName.value }}</span>
          <span class="flex items-center gap-1.5 text-xs leading-4 text-muted-foreground" :title="status"><span class="size-1.5 shrink-0 rounded-full" :class="sync.status === 'error' ? 'bg-destructive' : sync.status === 'syncing' ? 'animate-pulse bg-primary' : sync.pending ? 'bg-primary' : 'bg-[#3aa76d]'" /><span class="truncate">{{ status }}</span></span>
        </span>
      </button>
      <Button variant="ghost" size="icon" class="rounded-xl text-muted-foreground" :aria-label="dark ? 'ใช้โหมดสว่าง' : 'ใช้โหมดมืด'" @click="toggle"><Sun v-if="dark" class="size-4.5" /><Moon v-else class="size-4.5" /></Button>
      <Button variant="ghost" size="icon" class="rounded-xl text-muted-foreground" aria-label="ตั้งค่าและสถานะซิงก์" @click="$emit('settings')"><Settings class="size-4.5" /></Button>
    </div>
  </nav>
</template>
