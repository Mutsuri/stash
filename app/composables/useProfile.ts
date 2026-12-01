// ชื่อและรูปโปรไฟล์ที่โชว์ในแชท ซิงก์ทุกเครื่อง
import type { Crop } from '@/lib/crop'
import type { StashImage } from '@/composables/useStash'
import { storeAvatar } from '@/composables/useImages'

interface ProfileBody {
  t: 'profile'
  name: string
  avatar: StashImage | null
  updatedAt: number
}

const ID = 'profile-1'
const state = reactive({ name: '', avatar: null as StashImage | null, updatedAt: 0, editing: false })
const files = (a: StashImage | null) => (a ? [a.file] : [])

export function useProfile() {
  return {
    state,
    displayName: computed(() => state.name || 'ฉัน'),

    attach() {
      useSync().listen('profile', {
        apply(id, body) {
          if (id !== ID) return
          const b = body as ProfileBody
          Object.assign(state, { name: b.name, avatar: b.avatar, updatedAt: b.updatedAt })
        },
        remove(id) {
          if (id === ID) Object.assign(state, { name: '', avatar: null, updatedAt: 0 })
        },
        filesOf: (id) => (id === ID ? files(state.avatar) : []),
        allFiles: () => files(state.avatar),
      })
    },

    /** file: รูปใหม่, null = เอารูปออก, undefined = รูปเดิม */
    async save(name: string, file: File | null | undefined, crop?: Crop) {
      const old = files(state.avatar)
      const avatar = file ? await storeAvatar(file, crop) : file === null ? null : state.avatar
      const updatedAt = Math.max(Date.now(), state.updatedAt + 1)
      Object.assign(state, { name: name.trim(), avatar, updatedAt })
      await useSync().change(ID, { t: 'profile', name: state.name, avatar, updatedAt } as ProfileBody)
      if (file !== undefined) useFiles().dropUnused(old).catch(console.error)
    },
  }
}
