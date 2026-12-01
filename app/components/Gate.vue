<script setup lang="ts">
import { Eye, EyeOff, LoaderCircle } from '@lucide/vue'

const { phase, connect, create, unlock, back, secretText } = useVault()

const secret = ref('')
const pass = ref('')
const again = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')

watch(phase, () => {
  error.value = ''
  show.value = false
  pass.value = ''
  again.value = ''
})

const same = computed(() => phase.value === 'create' && pass.value.trim() !== '' && pass.value.trim() === secretText())
const ready = computed(() => {
  if (phase.value === 'connect') return Boolean(secret.value.trim())
  if (phase.value === 'create') return pass.value.length >= 12 && pass.value === again.value
  return Boolean(pass.value)
})

async function go() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  // ให้ปุ่มขึ้นสถานะก่อน การสร้างกุญแจใช้เวลาราวครึ่งวินาที
  await new Promise((r) => setTimeout(r, 30))
  try {
    if (phase.value === 'connect') {
      await connect(secret.value)
      secret.value = ''
    } else if (phase.value === 'create') await create(pass.value)
    else await unlock(pass.value)
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    busy.value = false
  }
}
const field = 'h-12 w-full bg-transparent px-4 text-[16px] outline-none placeholder:text-muted-foreground'
</script>

<template>
  <div class="grid min-h-dvh place-items-center overflow-y-auto p-5">
    <form v-if="phase !== 'loading'" class="panel w-full max-w-md px-6 py-8 sm:px-8" @submit.prevent="go">
      <StashMark class="mx-auto mb-5 grid! size-20" />

      <template v-if="phase === 'connect'">
        <h1 class="text-center text-[28px] font-bold">เชื่อมต่อพุดดิ้ง</h1>
        <p class="mb-6 mt-1 text-center text-[15px] text-muted-foreground">ใส่รหัสลับจาก Google Sheet<br>ทำครั้งเดียวต่อเครื่อง</p>
        <div class="divide-y overflow-hidden rounded-2xl bg-secondary">
          <input v-model="secret" :class="field" type="password" placeholder="รหัสลับ" aria-label="รหัสลับ" autocomplete="off">
        </div>
      </template>

      <template v-else-if="phase === 'create'">
        <h1 class="text-center text-[28px] font-bold">ตั้งรหัสพุดดิ้ง</h1>
        <p class="mb-6 mt-1 text-center text-[15px] text-muted-foreground">ใช้ล็อกของทุกชิ้นก่อนออกจากเครื่อง<br>อย่างน้อย 12 ตัวอักษร ลืมแล้วเปิดของไม่ได้อีกเลย</p>
        <div class="divide-y overflow-hidden rounded-2xl bg-secondary">
          <div class="flex items-center pr-2">
            <input v-model="pass" :class="field" :type="show ? 'text' : 'password'" placeholder="รหัสพุดดิ้ง" aria-label="รหัสพุดดิ้ง" autocomplete="new-password">
            <Button type="button" variant="ghost" size="icon" :aria-label="show ? 'ซ่อนรหัส' : 'แสดงรหัส'" @click="show = !show"><EyeOff v-if="show" /><Eye v-else /></Button>
          </div>
          <input v-model="again" :class="field" :type="show ? 'text' : 'password'" placeholder="พิมพ์อีกครั้ง" aria-label="พิมพ์รหัสอีกครั้ง" autocomplete="new-password">
        </div>
        <p v-if="again && pass !== again" class="px-4 pt-2 text-[13px] text-muted-foreground">สองช่องยังไม่ตรงกัน</p>
        <p v-if="same" class="px-4 pt-2 text-[13px] leading-5 text-destructive">เหมือนรหัสลับที่อยู่ในชีต คนที่เปิดบัญชี Google นี้ได้จะถอดรหัสของคุณได้</p>
      </template>

      <template v-else>
        <h1 class="text-center text-[28px] font-bold">ปลดล็อก</h1>
        <p class="mb-6 mt-1 text-center text-[15px] text-muted-foreground">ใส่รหัสพุดดิ้งที่ตั้งไว้ในเครื่องแรก</p>
        <div class="overflow-hidden rounded-2xl bg-secondary">
          <div class="flex items-center pr-2">
            <input v-model="pass" :class="field" :type="show ? 'text' : 'password'" placeholder="รหัสพุดดิ้ง" aria-label="รหัสพุดดิ้ง" autocomplete="current-password">
            <Button type="button" variant="ghost" size="icon" :aria-label="show ? 'ซ่อนรหัส' : 'แสดงรหัส'" @click="show = !show"><EyeOff v-if="show" /><Eye v-else /></Button>
          </div>
        </div>
      </template>

      <p v-if="error" class="mt-4 text-center text-[15px] text-destructive" role="alert">{{ error }}</p>
      <button type="submit" class="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-primary text-[17px] font-semibold text-primary-foreground outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:opacity-70 disabled:opacity-40" :disabled="!ready || busy">
        <LoaderCircle v-if="busy" class="size-5 animate-spin" />{{ phase === 'connect' ? 'เชื่อมต่อ' : phase === 'create' ? 'ตั้งรหัส' : 'ปลดล็อก' }}
      </button>
      <button v-if="phase === 'create' || phase === 'unlock'" type="button" class="mt-3 w-full text-[15px] text-link" @click="back">กลับ</button>
    </form>
  </div>
</template>
