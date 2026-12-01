<script setup lang="ts">
import type { Filter } from '@/composables/useStash'

const model = defineModel<Filter>({ required: true })
const filters: { id: Filter; name: string }[] = [
  { id: 'all', name: 'ทั้งหมด' },
  { id: 'text', name: 'ข้อความ' },
  { id: 'image', name: 'รูป' },
  { id: 'gif', name: 'GIF' },
  { id: 'link', name: 'ลิงก์' },
]
</script>

<template>
  <div class="grid grid-cols-5 rounded-[9px] bg-secondary p-0.5 text-[13px]" role="group" aria-label="กรองตามชนิด">
    <button
      v-for="f in filters" :key="f.id" class="h-8 rounded-[7px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
      :class="model === f.id && 'bg-segment font-semibold shadow-sm'" :aria-pressed="model === f.id" @click="model = f.id"
    >{{ f.name }}</button>
  </div>
</template>
