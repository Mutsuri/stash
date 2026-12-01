const dark = ref(import.meta.client ? document.documentElement.classList.contains('dark') : true)

export function useTheme() {
  return {
    dark: readonly(dark),
    toggle() {
      dark.value = !dark.value
      document.documentElement.classList.toggle('dark', dark.value)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark.value ? '#000000' : '#e8e8ee')
      try {
        localStorage.setItem('stash.theme', dark.value ? 'dark' : 'light')
      } catch {}
    },
  }
}
