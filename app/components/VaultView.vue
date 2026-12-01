<script setup lang="ts">
import { ChevronLeft, Ellipsis, Eye, EyeOff, KeyRound, LoaderCircle, Plus, Search, Settings } from '@lucide/vue'
import SecretDetail from '@/components/SecretDetail.vue'
import SecretForm from '@/components/SecretForm.vue'
import { useSecrets, type Secret } from '@/composables/useSecrets'

const emit = defineEmits<{ settings: [] }>()
const { state, entries, current, create, unlock, changePass, save, remove, restore } = useSecrets()
const { show } = useToast()

const pass = ref('')
const again = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')
const query = ref('')
const editing = ref<'new' | 'edit' | null>(null)
const changing = ref(false)
const oldPass = ref('')

function clear() {
  pass.value = ''
  again.value = ''
  oldPass.value = ''
  error.value = ''
  visible.value = false
}
watch(() => [state.open, state.hasLock], () => {
  clear()
  if (!state.open) {
    editing.value = null
    changing.value = false
    query.value = ''
  }
})
watch(changing, clear)

const MIN = 10
const ready = computed(() => (state.hasLock ? Boolean(pass.value) : pass.value.length >= MIN && pass.value === again.value))
const canChange = computed(() => Boolean(oldPass.value) && pass.value.length >= MIN && pass.value === again.value)

async function attempt(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  // ให้ปุ่มขึ้นสถานะก่อน การสร้างกุญแจใช้เวลาราวครึ่งวินาที
  await new Promise((r) => setTimeout(r, 30))
  try {
    await fn()
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    busy.value = false
  }
}
const submit = () => ready.value && attempt(() => (state.hasLock ? unlock(pass.value) : create(pass.value)))
const submitChange = () => canChange.value && attempt(async () => {
  await changePass(oldPass.value, pass.value)
  changing.value = false
  show('เปลี่ยนรหัสหลักแล้ว')
})

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? entries.value.filter((e) => [e.name, e.login].join('\n').toLowerCase().includes(q)) : entries.value
})
function pick(id: string) {
  if (editing.value && !confirmLeave()) return
  editing.value = null
  state.openId = id
}
const form = ref<{ dirty: boolean }>()
/** มีที่ยังไม่ได้บันทึก กดครั้งแรกเตือนก่อน */
let warned = 0
function confirmLeave() {
  if (!form.value?.dirty || Date.now() - warned < 4000) return true
  warned = Date.now()
  show('ยังไม่ได้บันทึก กดอีกครั้งเพื่อทิ้ง')
  return false
}
function startNew() {
  if (editing.value && !confirmLeave()) return
  state.openId = null
  editing.value = 'new'
}
async function onSave(s: Secret) {
  try {
    state.openId = await save(editing.value === 'edit' ? state.openId : null, s)
    editing.value = null
  } catch (err) {
    show(err instanceof Error ? err.message : 'บันทึกไม่ได้')
  }
}
async function drop() {
  const id = state.openId
  if (!id) return
  editing.value = null
  await remove(id)
  show('ลบแล้ว', { label: 'เลิกทำ', run: () => restore(id) })
}
const field = 'h-12 w-full bg-transparent px-4 text-[16px] outline-none placeholder:text-muted-foreground'
</script>

<template>
  <!-- เครื่องนี้ยังไม่เคยใส่รหัสหลัก หรือยังไม่เคยตั้ง -->
  <section v-if="!state.open" class="grid min-h-0 min-w-0 flex-1 place-items-center overflow-y-auto rounded-[24px] bg-card p-6" aria-label="ตู้รหัส">
    <form class="w-full max-w-sm text-center" @submit.prevent="submit">
      <RoomIcon id="vault" class="mx-auto mb-4 size-16! rounded-[16px]! [&_svg]:size-8!" />
      <h1 class="text-[26px] font-bold">{{ state.hasLock ? 'ใส่รหัสหลัก' : 'ตั้งรหัสหลัก' }}</h1>
      <p class="mb-6 mt-1 text-[15px] leading-6 text-muted-foreground">
        <template v-if="state.hasLock">ครั้งเดียวต่อเครื่อง แล้วเปิดตู้ได้เลย</template>
        <template v-else>ใช้เปิดตู้นี้เท่านั้น อย่างน้อย {{ MIN }} ตัวอักษร<br>อย่าซ้ำกับรหัส Stash ลืมแล้วเปิดตู้ไม่ได้อีก</template>
      </p>
      <div class="divide-y overflow-hidden rounded-[14px] bg-secondary text-left">
        <div class="flex items-center pr-2">
          <input v-model="pass" :class="field" :type="visible ? 'text' : 'password'" placeholder="รหัสหลัก" aria-label="รหัสหลัก" autocomplete="off" data-1p-ignore data-lpignore="true">
          <Button type="button" variant="ghost" size="icon" :aria-label="visible ? 'ซ่อนรหัส' : 'แสดงรหัส'" @click="visible = !visible"><EyeOff v-if="visible" /><Eye v-else /></Button>
        </div>
        <input v-if="!state.hasLock" v-model="again" :class="field" :type="visible ? 'text' : 'password'" placeholder="พิมพ์อีกครั้ง" aria-label="พิมพ์รหัสหลักอีกครั้ง" autocomplete="off" data-1p-ignore data-lpignore="true">
      </div>
      <p v-if="!state.hasLock && again && again !== pass" class="px-4 pt-2 text-left text-[13px] text-muted-foreground">สองช่องยังไม่ตรงกัน</p>
      <p v-if="error" class="mt-3 text-[15px] text-destructive" role="alert">{{ error }}</p>
      <button type="submit" class="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-primary text-[17px] font-semibold text-primary-foreground outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:opacity-70 disabled:opacity-40" :disabled="!ready || busy">
        <LoaderCircle v-if="busy" class="size-5 animate-spin" />{{ state.hasLock ? 'เปิดตู้' : 'ตั้งรหัสหลัก' }}
      </button>
    </form>
  </section>

  <div v-else class="flex min-h-0 min-w-0 flex-1 gap-2 md:gap-3">
    <section class="flex w-full shrink-0 flex-col overflow-hidden rounded-[24px] bg-card md:w-80" :class="(current || editing) && 'max-md:hidden'" aria-label="รายการรหัส">
      <header class="flex items-center justify-between px-4 pt-3">
        <h1 class="text-[22px] font-bold">ตู้รหัส</h1>
        <div class="flex">
          <Button variant="ghost" size="icon-lg" class="rounded-full text-link md:hidden" aria-label="ตั้งค่า" @click="emit('settings')"><Settings class="size-5.5" /></Button>
          <DropdownMenu>
            <DropdownMenuTrigger as-child><Button variant="ghost" size="icon-lg" class="rounded-full text-link" aria-label="ตัวเลือกของตู้"><Ellipsis class="size-5.5" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="w-52">
              <DropdownMenuItem @select="changing = true"><KeyRound />เปลี่ยนรหัสหลัก</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon-lg" class="rounded-full text-link" aria-label="เพิ่มรหัส" @click="startNew"><Plus class="size-6" /></Button>
        </div>
      </header>
      <label class="mx-3 mb-2 mt-1 flex h-9 items-center gap-2 rounded-[10px] bg-secondary px-2.5 focus-within:ring-2 focus-within:ring-ring">
        <Search class="size-4 shrink-0 text-muted-foreground" />
        <input v-model="query" type="search" class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground md:text-[15px]" placeholder="ค้นชื่อหรือ ID" aria-label="ค้นในตู้รหัส" autocomplete="off">
      </label>
      <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-1">
        <button
          v-for="e in shown" :key="e.id"
          class="mb-1 flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
          :class="state.openId === e.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'"
          :aria-current="state.openId === e.id ? 'true' : undefined" @click="pick(e.id)"
        >
          <span class="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#737379] text-[17px] font-semibold uppercase text-white" aria-hidden="true">{{ [...e.name][0] }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[16px] font-semibold">{{ e.name }}</span>
            <span class="block truncate text-[13px] leading-5" :class="state.openId === e.id ? 'text-primary-foreground/85' : 'text-muted-foreground'">{{ e.login || 'ไม่มี ID' }}</span>
          </span>
        </button>
        <p v-if="!shown.length" class="px-3 py-10 text-center text-[15px] text-muted-foreground">{{ query ? 'ไม่เจอ ลองคำที่สั้นลง' : 'ตู้ยังว่าง กด + เพื่อเพิ่มรหัสแรก' }}</p>
      </div>
    </section>

    <section class="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[24px] bg-card" :class="!current && !editing && 'max-md:hidden'" aria-label="รายละเอียดรหัส">
      <Button v-if="!editing" variant="ghost" class="m-1 w-fit rounded-full px-2 text-[16px] text-link md:hidden" @click="state.openId = null"><ChevronLeft class="size-6" />ตู้รหัส</Button>
      <SecretForm v-if="editing" ref="form" :key="editing + (state.openId ?? '')" :value="editing === 'edit' ? current : undefined" @save="onSave" @cancel="editing = null" />
      <SecretDetail v-else-if="current" :key="current.id" :entry="current" @edit="editing = 'edit'" @remove="drop" />
      <div v-else class="grid flex-1 place-items-center p-8 text-center text-muted-foreground">
        <div><KeyRound class="mx-auto mb-3 size-10" :stroke-width="1.6" /><p>เลือกรหัสทางซ้าย หรือเพิ่มใหม่</p></div>
      </div>
    </section>

    <Dialog v-model:open="changing">
      <DialogContent class="gap-4 bg-card p-5 sm:max-w-sm">
        <DialogTitle class="text-center text-[17px]">เปลี่ยนรหัสหลัก</DialogTitle>
        <DialogDescription class="text-center text-[13px]">ใช้กับทุกเครื่องหลังซิงก์ อย่างน้อย {{ MIN }} ตัวอักษร</DialogDescription>
        <form @submit.prevent="submitChange">
          <div class="divide-y overflow-hidden rounded-[14px] bg-secondary">
            <input v-model="oldPass" :class="field" type="password" placeholder="รหัสหลักเดิม" aria-label="รหัสหลักเดิม" autocomplete="off" data-1p-ignore data-lpignore="true">
            <input v-model="pass" :class="field" type="password" placeholder="รหัสหลักใหม่" aria-label="รหัสหลักใหม่" autocomplete="off" data-1p-ignore data-lpignore="true">
            <input v-model="again" :class="field" type="password" placeholder="พิมพ์รหัสใหม่อีกครั้ง" aria-label="พิมพ์รหัสใหม่อีกครั้ง" autocomplete="off" data-1p-ignore data-lpignore="true">
          </div>
          <p v-if="error" class="mt-3 text-center text-[15px] text-destructive" role="alert">{{ error }}</p>
          <Button type="submit" class="mt-4 h-11 w-full rounded-[14px] text-[16px]" :disabled="!canChange || busy"><LoaderCircle v-if="busy" class="animate-spin" />เปลี่ยนรหัส</Button>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
