<script setup lang="ts">
import { Copy, Eye, EyeOff, Trash2 } from '@lucide/vue'
import type { Entry } from '@/composables/useSecrets'
import { formatDay, formatTime } from '@/composables/useStash'

defineProps<{ entry: Entry }>()
const emit = defineEmits<{ edit: []; remove: [] }>()
const { copy } = useToast()
const shown = ref(false)

const label = 'block text-[13px] leading-5 text-muted-foreground'
</script>

<template>
  <div class="min-h-0 flex-1 overflow-y-auto">
    <div class="mx-auto w-full max-w-xl px-4 pb-10 pt-4 md:px-6 md:pt-8">
      <header class="mb-6 flex items-center gap-4">
        <span class="grid size-16 shrink-0 place-items-center rounded-2xl bg-primary/18 text-[28px] font-semibold uppercase text-link" aria-hidden="true">{{ [...entry.name][0] }}</span>
        <div class="min-w-0 flex-1">
          <h2 class="break-words text-[24px] font-bold leading-8">{{ entry.name }}</h2>
          <p class="text-[13px] text-muted-foreground">แก้ล่าสุด {{ formatDay(entry.updatedAt) }} {{ formatTime(entry.updatedAt) }}</p>
        </div>
        <Button variant="secondary" class="rounded-xl" @click="emit('edit')">แก้ไข</Button>
      </header>

      <div class="divide-y overflow-hidden rounded-[16px] bg-secondary">
        <div v-if="entry.login" class="flex items-center gap-2 py-2.5 pl-4 pr-2">
          <p class="min-w-0 flex-1"><span :class="label">ID / อีเมล</span><span class="block select-all break-all text-[17px] leading-6">{{ entry.login }}</span></p>
          <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="คัดลอก ID" @click="copy(entry.login)"><Copy class="size-5" /></Button>
        </div>
        <div v-if="entry.password" class="flex items-center gap-2 py-2.5 pl-4 pr-2">
          <p class="min-w-0 flex-1"><span :class="label">รหัสผ่าน</span><span class="block break-all text-[17px] leading-6" :class="shown ? 'select-all font-mono' : 'tracking-[0.2em]'">{{ shown ? entry.password : '••••••••••' }}</span></p>
          <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" :aria-label="shown ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="shown = !shown"><EyeOff v-if="shown" class="size-5" /><Eye v-else class="size-5" /></Button>
          <Button variant="ghost" size="icon-lg" class="rounded-xl text-muted-foreground" aria-label="คัดลอกรหัสผ่าน" @click="copy(entry.password)"><Copy class="size-5" /></Button>
        </div>
        <div v-if="entry.note" class="px-4 py-2.5"><span :class="label">โน๊ต</span><p class="whitespace-pre-wrap break-words text-[16px] leading-6">{{ entry.note }}</p></div>
        <p v-if="!entry.login && !entry.password && !entry.note" class="px-4 py-4 text-[15px] text-muted-foreground">ยังไม่มีข้อมูล กดแก้ไขเพื่อเพิ่ม</p>
      </div>

      <button class="mt-5 flex min-h-12 w-full items-center gap-3 rounded-[16px] bg-secondary px-4 text-left text-[16px] text-destructive outline-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-60" @click="emit('remove')"><Trash2 class="size-5" />ลบรหัสนี้</button>
    </div>
  </div>
</template>
