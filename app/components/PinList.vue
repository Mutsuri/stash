<script setup lang="ts">
import { Copy, PinOff } from '@lucide/vue'
import { firstUrl, formatDay, type StashItem } from '@/composables/useStash'

const emit = defineEmits<{ go: [item: StashItem] }>()
const { state, pins, roomName, togglePin } = useStash()
const { copy } = useToast()

const tile = { text: 'text', image: 'images', link: 'links' }
const title = (x: StashItem) => (x.kind === 'link' ? firstUrl(x.text)?.hostname.replace(/^www\./, '') : x.text) ?? ''
</script>

<template>
  <ul v-if="pins.length" class="space-y-2.5">
    <li v-for="x in pins" :key="x.id" class="overflow-hidden rounded-[18px] bg-secondary">
      <button class="flex w-full gap-3 p-3 pb-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" @click="emit('go', x)">
        <RoomIcon v-if="!x.images?.[0]" :id="tile[x.kind]" class="mt-0.5" />
        <StashImg v-else :image="x.images[0]" class="size-12 shrink-0 rounded-[10px] object-cover" />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[15px] font-semibold">{{ title(x) || x.images?.[0]?.name }}</span>
          <span class="block text-xs leading-5 text-muted-foreground">{{ state.rooms.length > 1 ? `${roomName(x.room)} · ` : "" }}{{ formatDay(x.at) }}</span>
        </span>
      </button>
      <div class="flex gap-1 pb-1.5 pl-10">
        <Button v-if="x.text" variant="ghost" size="sm" class="text-link" @click="copy(x.text)"><Copy />คัดลอก</Button>
        <Button variant="ghost" size="sm" class="text-link" @click="togglePin(x.id)"><PinOff />เลิกปัก</Button>
      </div>
    </li>
  </ul>
  <p v-else class="px-1 text-sm leading-6 text-muted-foreground">ยังไม่มีของที่ปักไว้ เปิดเมนูของรายการไหนก็ได้แล้วเลือก "ปักหมุด"</p>
</template>
