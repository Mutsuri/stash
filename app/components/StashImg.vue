<script setup lang="ts">
// รูปที่เข้ารหัส: โหลดเมื่อใกล้จะเห็น แล้วถอดรหัสในเครื่อง
import { ImageOff } from '@lucide/vue'
import { useIntersectionObserver } from '@vueuse/core'
import type { StashImage } from '@/composables/useStash'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ image: StashImage; full?: boolean }>()
const emit = defineEmits<{ ready: [src: string] }>()
const { url } = useFiles()

const root = ref<HTMLElement>()
const src = ref('')
const failed = ref('')
const seen = ref(false)

useIntersectionObserver(root, ([e]) => {
  if (e?.isIntersecting) seen.value = true
}, { rootMargin: '400px' })

async function load() {
  if (!seen.value) return
  failed.value = ''
  const small = !props.full && props.image.thumb
  const id = small || props.image.file
  try {
    const u = await url(id, small ? 'image/jpeg' : props.image.type)
    if (id === (!props.full && props.image.thumb ? props.image.thumb : props.image.file)) {
      src.value = u
      emit('ready', u)
    }
  } catch (err) {
    failed.value = err instanceof Error ? err.message : 'โหลดรูปไม่ได้'
  }
}
watch([seen, () => props.image.file, () => props.full], load)
</script>

<template>
  <span ref="root" class="block">
    <img v-if="src && !failed" v-bind="$attrs" :src="src" :alt="image.name" @error="failed = 'เบราว์เซอร์นี้เปิดรูปชนิดนี้ไม่ได้'">
    <span v-else v-bind="$attrs" class="grid min-h-12 place-items-center bg-accent/60 text-[13px] text-muted-foreground" :class="!failed && 'animate-pulse'">
      <span v-if="failed" class="flex flex-col items-center gap-1 p-2 text-center"><ImageOff class="size-5" /><span class="max-sm:sr-only">{{ failed }}</span></span>
    </span>
  </span>
</template>
