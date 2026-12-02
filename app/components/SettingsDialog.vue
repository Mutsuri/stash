<script setup lang="ts">
import { ChevronRight, Copy, KeyRound, LogOut, RefreshCw, Trash2 } from '@lucide/vue'
import Avatar from '@/components/Avatar.vue'
import { useProfile } from '@/composables/useProfile'
import { formatDay, formatTime } from '@/composables/useStash'

const open = defineModel<boolean>('open', { required: true })
const { sync, syncNow } = useSync()
const { secretText, changeSecret, disconnect } = useVault()
const { copy, show } = useToast()
const profile = useProfile()
const stash = useStash()
const trashCount = useTrashCount()
function openTrash() {
  open.value = false
  stash.state.view = 'trash'
}
function editProfile() {
  open.value = false
  profile.state.editing = true
}
const confirming = ref(false)
const secret = ref('')
const editing = ref(false)
const busy = ref(false)
const error = ref('')
watch(open, () => {
  confirming.value = false
  editing.value = false
  secret.value = ''
  error.value = ''
})
async function saveSecret() {
  if (!secret.value.trim() || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await changeSecret(secret.value)
    editing.value = false
    secret.value = ''
    show('เปลี่ยนรหัสลับแล้ว')
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  } finally {
    busy.value = false
  }
}

const status = computed(() => {
  if (sync.status === 'syncing') return 'กำลังซิงก์'
  if (sync.status === 'error') return sync.error
  return sync.lastAt ? `ซิงก์ล่าสุด ${formatDay(sync.lastAt)} ${formatTime(sync.lastAt)}` : 'ยังไม่ได้ซิงก์'
})
const row = 'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:opacity-60'
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="gap-5 bg-card p-5 sm:max-w-md">
      <DialogTitle class="text-center text-[17px]">ตั้งค่า</DialogTitle>
      <DialogDescription class="sr-only">สถานะซิงก์และการเชื่อมต่อเครื่อง</DialogDescription>

      <button :class="[row, 'rounded-[14px] bg-secondary']" @click="editProfile">
        <Avatar class="size-12" />
        <span class="min-w-0 flex-1 truncate font-semibold">{{ profile.displayName.value }}<span class="block text-[13px] font-normal text-muted-foreground">แก้รูปและชื่อ</span></span>
      </button>

      <div class="divide-y overflow-hidden rounded-[14px] bg-secondary">
        <button :class="row" @click="syncNow">
          <RefreshCw class="size-5 text-muted-foreground" :class="sync.status === 'syncing' && 'animate-spin'" />
          <span class="flex-1">ซิงก์ตอนนี้<span class="block text-[13px]" :class="sync.status === 'error' ? 'text-destructive' : 'text-muted-foreground'">{{ status }}</span></span>
          <span v-if="sync.pending" class="text-[13px] text-muted-foreground">รอส่ง {{ sync.pending }}</span>
        </button>
        <button :class="row" @click="openTrash">
          <Trash2 class="size-5 text-muted-foreground" />
          <span class="flex-1">ถังขยะ<span class="block text-[13px] text-muted-foreground">ของที่ลบเก็บไว้ 30 วัน</span></span>
          <span v-if="trashCount" class="text-[13px] tabular-nums text-muted-foreground">{{ trashCount }}</span>
          <ChevronRight class="size-4 text-muted-foreground" />
        </button>
      </div>

      <div>
        <h3 class="px-4 pb-1.5 text-[13px] text-muted-foreground">รหัสลับ</h3>
        <div class="divide-y overflow-hidden rounded-[14px] bg-secondary">
          <button :class="row" @click="copy(secretText())"><Copy class="size-5 text-muted-foreground" />คัดลอกไปเชื่อมเครื่องอื่น</button>
          <button v-if="!editing" :class="row" @click="editing = true"><KeyRound class="size-5 text-muted-foreground" />ใส่รหัสลับใหม่</button>
          <form v-else class="p-3" @submit.prevent="saveSecret">
            <input v-model="secret" type="password" autocomplete="off" class="h-11 w-full rounded-[10px] bg-card px-3 text-[16px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" placeholder="รหัสลับใหม่จากชีต" aria-label="รหัสลับใหม่">
            <p v-if="error" class="px-1 pt-2 text-[13px] text-destructive" role="alert">{{ error }}</p>
            <div class="mt-3 flex gap-2">
              <Button type="button" variant="secondary" class="flex-1 rounded-xl bg-card" @click="editing = false">ยกเลิก</Button>
              <Button type="submit" class="flex-1 rounded-xl" :disabled="!secret.trim() || busy">บันทึก</Button>
            </div>
          </form>
        </div>
        <p class="px-4 pt-1.5 text-[13px] leading-5 text-muted-foreground">เครื่องใหม่ต้องใส่รหัสพุดดิ้งด้วย รหัสลับให้ส่งทางที่คุณไว้ใจเท่านั้น</p>
      </div>

      <div class="overflow-hidden rounded-[14px] bg-secondary">
        <button v-if="!confirming" :class="[row, 'text-destructive']" @click="confirming = true"><LogOut class="size-5" />เลิกใช้บนเครื่องนี้</button>
        <div v-else class="p-4">
          <p class="text-[15px] leading-6">ล้างข้อมูลพุดดิ้งออกจากเครื่องนี้ ของที่ซิงก์แล้วยังอยู่ในชีต</p>
          <p v-if="sync.pending" class="mt-1 text-[15px] font-semibold text-destructive">มี {{ sync.pending }} รายการที่ยังไม่ได้ส่ง จะหายไป</p>
          <div class="mt-3 flex gap-2">
            <Button variant="secondary" class="flex-1 rounded-xl bg-card" @click="confirming = false">ยกเลิก</Button>
            <Button variant="destructive" class="flex-1 rounded-xl" @click="disconnect">ล้างเครื่องนี้</Button>
          </div>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
