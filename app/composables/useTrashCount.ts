// จำนวนของในถังขยะทุกหมวด (รหัสนับเฉพาะตอนเปิดตู้แล้ว)
import { useNotes } from '@/composables/useNotes'
import { useSecrets } from '@/composables/useSecrets'
import { useShelf } from '@/composables/useShelf'

export function useTrashCount() {
  const stash = useStash()
  const notes = useNotes()
  const shelf = useShelf()
  const secrets = useSecrets()
  return computed(() => stash.trash.value.length + notes.trash.value.length + shelf.trash.value.length + secrets.state.trash.length)
}
