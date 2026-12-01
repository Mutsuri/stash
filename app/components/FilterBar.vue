<script setup lang="ts">
import { Image, LayoutGrid, Link, Text } from '@lucide/vue'
import type { Filter } from '@/composables/useStash'

const model = defineModel<Filter>({ required: true })
const filters: { id: Filter; name: string; icon?: typeof Link }[] = [
  { id: 'all', name: 'ทั้งหมด', icon: LayoutGrid },
  { id: 'text', name: 'ข้อความ', icon: Text },
  { id: 'image', name: 'รูป', icon: Image },
  { id: 'gif', name: 'GIF' },
  { id: 'link', name: 'ลิงก์', icon: Link },
]
</script>

<template>
  <div class="flex gap-1 text-[14px] max-md:justify-between" role="group" aria-label="กรองตามชนิด">
    <button
      v-for="f in filters" :key="f.id" class="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring md:px-3"
      :class="model === f.id ? 'bg-accent font-semibold text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'" :aria-pressed="model === f.id" @click="model = f.id"
    ><component :is="f.icon" v-if="f.icon" class="hidden size-4 xl:block" />{{ f.name }}</button>
  </div>
</template>
