// แถบแจ้งสั้น ๆ ด้านล่าง มีปุ่มเลิกทำได้
interface Toast { text: string; action?: { label: string; run: () => void } }
const toast = ref<Toast | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

function show(text: string, action?: Toast['action']) {
  toast.value = { text, action }
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = null), action ? 6000 : 2200)
}

export function useToast() {
  return {
    toast,
    show,
    async copy(text: string) {
      try {
        await navigator.clipboard.writeText(text)
        show('คัดลอกแล้ว')
      } catch {
        show('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต')
      }
    },
  }
}
