<template>
  <div class="timer">
    {{ formatTime(timeLeft) }}
  </div>
</template>

<script setup lang="ts">
import { ref, onUnmounted, watch } from 'vue'

const props = defineProps<{
  initialTime: number
  isActive: boolean
}>()

const emit = defineEmits(['timeUp'])

const timeLeft = ref(props.initialTime)
let timer: number | undefined

function startTimer() {
  if (timer) clearInterval(timer)
  if (props.isActive) {
    timer = setInterval(() => {
      if (timeLeft.value > 0) {
        timeLeft.value--
      } else {
        clearInterval(timer)
        emit('timeUp')
      }
    }, 1000)
  }
}

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

watch(() => props.isActive, (newVal) => {
  if (newVal) {
    timeLeft.value = props.initialTime
    startTimer()
  } else if (timer) {
    clearInterval(timer)
  }
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.timer {
  font-size: 1.5rem;
  font-weight: bold;
  margin: 1rem 0;
}
</style>
