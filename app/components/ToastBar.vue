<script setup lang="ts">
const { toast } = useToast()
function undo() {
  toast.value?.action?.run()
  toast.value = null
}
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-36 z-50 grid place-items-center md:bottom-24" role="status" aria-live="polite">
    <div v-if="toast" class="pointer-events-auto flex items-center gap-3 rounded-2xl bg-foreground px-5 py-3 text-[15px] text-background shadow-lg">
      {{ toast.text }}
      <button v-if="toast.action" class="font-semibold text-[#ffd86b] dark:text-[#8a5a0a]" @click="undo">{{ toast.action.label }}</button>
    </div>
  </div>
</template>
