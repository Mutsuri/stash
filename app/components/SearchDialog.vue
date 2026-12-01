<script setup lang="ts">
import { BookOpen, Clapperboard, Image, Link, NotebookPen, Text } from '@lucide/vue'
import type { StashItem } from '@/composables/useStash'
import { useShelf, type Title } from '@/composables/useShelf'
import { useNotes } from '@/composables/useNotes'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ go: [item: StashItem]; note: [id: string]; title: [title: Title] }>()
const { titlesOf } = useShelf()
const shelves = computed(() => [
  { name: 'ชั้นหนังสือ', icon: BookOpen, titles: titlesOf('books') },
  { name: 'ชั้นอนิเมะ', icon: Clapperboard, titles: titlesOf('anime') },
])
const { notes } = useNotes()
const { state, live, roomName } = useStash()

const icons = { text: Text, image: Image, link: Link }
const sorted = computed(() => [...live.value].sort((a, b) => b.at - a.at))
function pickTitle(t: Title) {
  open.value = false
  emit('title', t)
}
function pickNote(id: string) {
  open.value = false
  emit('note', id)
}
function pick(x: StashItem) {
  open.value = false
  emit('go', x)
}
</script>

<template>
  <CommandDialog v-model:open="open" title="ค้นหา" description="ค้นจากทุกห้อง">
    <CommandInput placeholder="ค้นข้อความ ลิงก์ รูป โน๊ต หนังสือ หรืออนิเมะ" />
    <CommandList>
      <CommandEmpty>ไม่เจอ ลองคำที่สั้นลง</CommandEmpty>
      <CommandGroup heading="ฝากไว้">
        <CommandItem v-for="x in sorted" :key="x.id" :value="x.id" class="min-h-11 rounded-[10px] text-[15px]" @select="pick(x)">
          <component :is="icons[x.kind]" />
          <span class="min-w-0 flex-1 truncate">{{ [x.text, ...(x.images ?? []).map((i) => i.name)].filter(Boolean).join(' · ') }}</span>
          <span v-if="state.rooms.length > 1" class="shrink-0 text-xs text-muted-foreground">{{ roomName(x.room) }}</span>
        </CommandItem>
      </CommandGroup>
      <CommandGroup v-for="g in shelves" :key="g.name" :heading="g.name">
        <CommandItem v-for="t in g.titles" :key="t.id" :value="t.id" class="min-h-11 rounded-[10px] text-[15px]" @select="pickTitle(t)">
          <component :is="g.icon" />
          <span class="min-w-0 flex-1 truncate">{{ [...new Set([t.name, ...(t.jp ? [t.jp] : []), ...t.aliases])].join(' · ') }}</span>
        </CommandItem>
      </CommandGroup>
      <CommandGroup heading="โน๊ต">
        <CommandItem v-for="n in notes" :key="n.id" :value="n.id" class="min-h-11 rounded-[10px] text-[15px]" @select="pickNote(n.id)">
          <NotebookPen />
          <span class="min-w-0 flex-1 truncate">{{ [n.title, n.text, ...n.checks.map((c) => c.text)].filter((t) => t.trim()).join(' · ') || 'โน๊ต' }}</span>
        </CommandItem>
      </CommandGroup>
    </CommandList>
  </CommandDialog>
</template>
