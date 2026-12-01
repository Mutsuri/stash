<script setup lang="ts">
const { phase, boot } = useVault()
boot()
</script>

<template>
  <TooltipProvider :delay-duration="300">
    <NuxtPage v-if="phase === 'ready'" />
    <Gate v-else />
    <ToastBar />
  </TooltipProvider>
</template>
