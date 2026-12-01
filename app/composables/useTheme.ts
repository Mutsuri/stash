const dark = ref(import.meta.client ? document.documentElement.classList.contains('dark') : true)

export function useTheme() {
  return {
    dark: readonly(dark),
    toggle() {
      dark.value = !dark.value
      document.documentElement.classList.toggle('dark', dark.value)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark.value ? '#0f0f11' : '#efeff1')
      try {
        localStorage.setItem('stash.theme', dark.value ? 'dark' : 'light')
      } catch {}
    },
  }
}
