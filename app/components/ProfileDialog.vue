<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue'
import AvatarCrop from '@/components/AvatarCrop.vue'
import type { Crop } from '@/lib/crop'
import Avatar from '@/components/Avatar.vue'
import { useProfile } from '@/composables/useProfile'
import { keepsMoving, MAX_ORIGINAL } from '@/composables/useImages'

const { state, save } = useProfile()
const { show } = useToast()

const name = ref('')
const file = ref<File | null>()
const preview = ref('')
const crop = ref<Crop>()
const moving = ref(false)
const busy = ref(false)
const picker = ref<HTMLInputElement>()

function setPreview(url: string) {
  if (preview.value) URL.revokeObjectURL(preview.value)
  preview.value = url
}
watch(() => state.editing, () => {
  name.value = state.name
  file.value = undefined
  crop.value = undefined
  setPreview('')
})
async function take(f?: File) {
  if (!f) return
  if (!f.type.startsWith('image/')) return show('เลือกไฟล์รูป')
  if (f.size > MAX_ORIGINAL) return show('รูปใหญ่เกิน 20 MB')
  moving.value = await keepsMoving(f)
  crop.value = undefined
  file.value = f
  setPreview(URL.createObjectURL(f))
}
function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  take(el.files?.[0])
  el.value = ''
}
function cancelNew() {
  file.value = undefined
  crop.value = undefined
  setPreview('')
}
function failed() {
  cancelNew()
  show('เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG')
}
function clear() {
  file.value = null
  setPreview('')
}
async function submit() {
  if (busy.value) return
  busy.value = true
  try {
    await save(name.value, file.value, crop.value)
    state.editing = false
  } catch {
    show('บันทึกโปรไฟล์ไม่ได้ ลองรูปอื่น')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="state.editing">
    <DialogContent class="gap-5 bg-card p-5 sm:max-w-sm" @paste="take($event.clipboardData?.files[0])" @dragover.prevent @drop.prevent="take($event.dataTransfer?.files[0])">
      <DialogTitle class="text-center text-[17px]">โปรไฟล์</DialogTitle>
      <DialogDescription class="sr-only">แก้รูปและชื่อที่โชว์ในแชท</DialogDescription>
      <form class="flex flex-col items-center" @submit.prevent="submit">
        <AvatarCrop v-if="preview && !moving" :key="preview" :src="preview" @change="crop = $event" @fail="failed" />
        <button v-else type="button" class="rounded-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:opacity-70" aria-label="เลือกรูปโปรไฟล์" @click="picker?.click()">
          <img v-if="preview" :src="preview" alt="รูปใหม่" class="size-28 rounded-full object-cover">
          <StashMark v-else-if="file === null" class="size-28 rounded-full!" />
          <Avatar v-else class="size-28" />
        </button>
        <p v-if="preview" class="mt-1 text-center text-[13px] text-muted-foreground">{{ moving ? 'รูปขยับใช้กลางรูป เลือกส่วนไม่ได้' : 'ลากเพื่อเลื่อน เลื่อนล้อเมาส์หรือบีบนิ้วเพื่อซูม' }}</p>
        <div class="mt-2 flex gap-1">
          <Button type="button" variant="ghost" class="rounded-full text-link" @click="picker?.click()">{{ preview ? 'เลือกรูปอื่น' : 'เลือกรูป' }}</Button>
          <Button v-if="preview || (state.avatar && file !== null)" type="button" variant="ghost" class="rounded-full text-destructive" @click="preview ? cancelNew() : clear()">{{ preview ? 'ยกเลิกรูปใหม่' : 'เอารูปออก' }}</Button>
        </div>
        <label class="mt-3 block w-full overflow-hidden rounded-[14px] bg-secondary">
          <span class="block px-4 pt-2.5 text-[13px] leading-5 text-muted-foreground">ชื่อในแชท</span>
          <input v-model="name" maxlength="40" class="w-full bg-transparent px-4 pb-2.5 text-[17px] outline-none placeholder:text-muted-foreground/60" placeholder="ฉัน" autocomplete="off">
        </label>
        <Button type="submit" class="mt-4 h-11 w-full rounded-[14px] text-[16px]" :disabled="busy"><LoaderCircle v-if="busy" class="animate-spin" />บันทึก</Button>
        <input ref="picker" type="file" accept="image/*" class="hidden" @change="onPick">
      </form>
    </DialogContent>
  </Dialog>
</template>
