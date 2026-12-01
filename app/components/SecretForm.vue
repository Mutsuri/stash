<script setup lang="ts">
import { Dices, Eye, EyeOff } from '@lucide/vue'
import type { Secret } from '@/composables/useSecrets'
import { generatePassword } from '@/lib/password'

const props = defineProps<{ value?: Secret }>()
const emit = defineEmits<{ save: [value: Secret]; cancel: [] }>()

const start: Secret = { name: props.value?.name ?? '', login: props.value?.login ?? '', password: props.value?.password ?? '', note: props.value?.note ?? '' }
const draft = reactive({ ...start })
const shown = ref(!props.value)
const gen = ref(false)
const length = ref(20)
const symbols = ref(true)
const nameEl = ref<HTMLInputElement>()
onMounted(() => nameEl.value?.focus())

const dirty = computed(() => (Object.keys(start) as (keyof Secret)[]).some((k) => draft[k] !== start[k]))
const ready = computed(() => Boolean(draft.name.trim()))
defineExpose({ dirty })

function roll() {
  draft.password = generatePassword(length.value, symbols.value)
  shown.value = true
}
function toggleGen() {
  gen.value = !gen.value
  if (gen.value && !draft.password) roll()
}
function submit() {
  // ไม่ตัดช่องว่างของรหัสผ่าน เผื่อเป็นส่วนหนึ่งของรหัส
  if (ready.value) emit('save', { ...draft, name: draft.name.trim(), login: draft.login.trim() })
}
const label = 'block px-4 pt-2.5 text-[13px] leading-5 text-muted-foreground'
const field = 'w-full min-w-0 bg-transparent px-4 pb-2.5 text-[17px] leading-6 outline-none placeholder:text-muted-foreground/60'
</script>

<template>
  <form class="flex min-h-0 flex-1 flex-col" autocomplete="off" @submit.prevent="submit">
    <header class="flex h-13 shrink-0 items-center justify-between border-b border-border/70 px-2 md:px-4">
      <Button type="button" variant="ghost" class="rounded-xl text-[16px] text-link" @click="emit('cancel')">ยกเลิก</Button>
      <h2 class="text-[17px] font-semibold">{{ value ? 'แก้ไขรหัส' : 'รหัสใหม่' }}</h2>
      <Button type="submit" variant="ghost" class="rounded-xl text-[16px] font-semibold text-link" :disabled="!ready">บันทึก</Button>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto w-full max-w-xl px-4 pb-10 pt-5 md:px-6">
        <div class="divide-y overflow-hidden rounded-[16px] bg-secondary">
          <label class="block"><span :class="label">ชื่อบริการ</span><input ref="nameEl" v-model="draft.name" :class="field" placeholder="เช่น Google, YouTube" autocomplete="off"></label>
          <label class="block"><span :class="label">ID / อีเมล</span><input v-model="draft.login" :class="field" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true"></label>
          <div>
            <label :class="label" for="secret-password">รหัสผ่าน</label>
            <div class="flex items-center pb-1 pr-2">
              <input id="secret-password" v-model="draft.password" :class="[field, shown && 'font-mono']" :type="shown ? 'text' : 'password'" autocomplete="new-password" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true">
              <Button type="button" variant="ghost" size="icon" class="rounded-xl text-muted-foreground" :aria-label="shown ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="shown = !shown"><EyeOff v-if="shown" class="size-5" /><Eye v-else class="size-5" /></Button>
              <Button type="button" variant="ghost" size="icon" class="rounded-xl text-muted-foreground" :aria-expanded="gen" aria-label="สุ่มรหัสผ่าน" @click="toggleGen"><Dices class="size-5" /></Button>
            </div>
            <div v-if="gen" class="flex flex-wrap items-center gap-x-5 gap-y-2 border-t px-4 py-3 text-[15px]">
              <label class="flex flex-1 items-center gap-3"><span class="whitespace-nowrap tabular-nums">{{ length }} ตัว</span><input v-model.number="length" type="range" min="8" max="40" class="min-w-28 flex-1 accent-(--primary)" aria-label="ความยาวรหัส" @input="roll"></label>
              <label class="flex items-center gap-2"><input v-model="symbols" type="checkbox" class="size-5 accent-(--primary)" @change="roll">อักขระพิเศษ</label>
              <Button type="button" size="sm" class="rounded-xl" @click="roll">สุ่มใหม่</Button>
            </div>
          </div>
          <label class="block"><span :class="label">โน๊ต</span><textarea v-model="draft.note" rows="3" class="field-sizing-content min-h-20 resize-none" :class="field" placeholder="คำถามกันลืม รหัสสำรอง ฯลฯ" /></label>
        </div>
        <p v-if="!ready" class="px-4 pt-2 text-[13px] text-muted-foreground">ใส่ชื่อบริการก่อนบันทึก</p>
      </div>
    </div>
  </form>
</template>
