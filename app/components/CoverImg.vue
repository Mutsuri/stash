<script setup lang="ts">
// ปก: ที่ใส่เอง → AniList → กระดาษเปล่าที่มีชื่อเรื่อง
import type { StashImage } from '@/composables/useStash'

const props = defineProps<{ name: string; url?: string; image?: StashImage }>()
const broken = ref(false)
watch(() => props.url, () => (broken.value = false))
</script>

<template>
  <span class="relative block aspect-[2/3] overflow-hidden rounded-[12px] bg-secondary">
    <StashImg v-if="image" :key="image.file" :image="image" class="aspect-[2/3] w-full object-cover" />
    <img v-else-if="url && !broken" :src="url" :alt="`ปก ${name}`" loading="lazy" referrerpolicy="no-referrer" class="size-full object-cover" @error="broken = true">
    <span v-else class="flex size-full items-center justify-center p-3 text-center text-[15px] font-semibold leading-5 text-muted-foreground"><span class="line-clamp-6 break-words">{{ name || 'ไม่มีปก' }}</span></span>
  </span>
</template>
