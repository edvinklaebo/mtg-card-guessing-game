<template>
  <div :class="['game-bg', { dark: isDarkMode }]">
    <div class="game-container">
      <div class="theme-toggle">
        <label>
          <input type="checkbox" v-model="isDarkMode" />
          <span>{{ isDarkMode ? '🌙 Dark Mode' : '☀️ Light Mode' }}</span>
        </label>
      </div>
      <div class="game-header">
        <h1>MTG Guessing Game</h1>
        <div class="stats">
          <span>Score: <b>{{ gameState.score }}</b></span>
          <GameTimer
            :initial-time="300"
            :is-active="gameState.isGameActive"
            @time-up="endGame"
          />
        </div>
      </div>

      <transition name="fade-card" mode="out-in">
        <div v-if="!gameState.isGameActive" class="game-start" key="start">
          <button class="start-btn" @click="startGame" :disabled="!bufferReady">Start Game</button>
          <div v-if="!bufferReady" class="loading-msg">Loading cards...</div>
        </div>
        <div v-else class="game-content" :key="gameState.currentCard?.id">
          <div
            v-if="displayedCardText"
            class="card-text"
            :class="{
              'show-answer': gameState.showAnswer,
              'correct-ring': gameState.showAnswer && gameState.isCorrect
            }"
          >
            {{ displayedCardText }}
          </div>

          <div v-if="gameState.artRevealed && gameState.currentCard?.image_uris?.art_crop">
            <img :src="gameState.currentCard.image_uris.art_crop" alt="Card Art" class="card-art" />
          </div>
          <button v-if="!gameState.artRevealed && !gameState.showAnswer" @click="revealArt" class="reveal-art" :disabled="gameState.showAnswer">Reveal Art (Half Points)</button>

          <div class="choices">
            <button
              v-for="choice in gameState.choices"
              :key="choice"
              :disabled="gameState.showAnswer"
              @click="() => submitGuess(choice)"
              class="choice-btn"
            >
              {{ choice }}
            </button>
          </div>

          <div v-if="gameState.showAnswer" class="answer-feedback">
            <p :class="gameState.isCorrect ? 'correct' : 'incorrect'">
              {{ gameState.isCorrect ? 'Correct!' : 'Wrong!' }}
            </p>
            <p>The card was: <b>{{ gameState.currentCard?.name }}</b></p>
            <div v-if="gameState.currentCard?.image_uris?.normal" class="full-card-container">
              <img :src="gameState.currentCard.image_uris.normal" alt="Full Card" class="full-card" />
            </div>
          </div>
          <canvas ref="confettiCanvas" class="confetti-canvas"></canvas>
        </div>
      </transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted } from 'vue'
import { getRandomCard, getRandomCardNames, processCardText } from '@/services/scryfall'
import type { GameState, Card } from '@/types/card'
import GameTimer from './GameTimer.vue'
import confetti from 'canvas-confetti'

const isDarkMode = ref(false)

function shuffle<T>(arr: T[]): T[] {
  return arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(a => a[1])
}

const CARD_BUFFER_SIZE = 3
const cardBuffer = ref<Card[]>([])
const choicesBuffer = ref<string[][]>([])
const bufferReady = ref(false)

const gameState = ref<GameState>({
  score: 0,
  timeLeft: 300,
  isGameActive: false,
  currentCard: undefined,
  showAnswer: false,
  isCorrect: false,
  artRevealed: false,
  choices: []
})

const displayedCardText = computed(() => {
  const card = gameState.value.currentCard
  if (!card) return ''
  // If vanilla creature (type includes Creature, no oracle_text, has flavor_text), show flavor_text
  const isCreature = /creature/i.test(card.type_line || '')
  const hasOracle = !!card.oracle_text && card.oracle_text.trim() !== ''
  const hasFlavor = 'flavor_text' in card && card.flavor_text && card.flavor_text.trim() !== ''
  if (isCreature && !hasOracle && hasFlavor) {
    return card.flavor_text
  }
  // If has oracle_text, show processed text
  if (hasOracle) {
    return processCardText(card)
  }
  // If has flavor_text only (non-creature), show flavor
  if (hasFlavor) {
    return card.flavor_text
  }
  // Otherwise, show nothing
  return ''
})

const confettiCanvas = ref<HTMLCanvasElement | null>(null)

async function fillBuffer() {
  bufferReady.value = false
  while (cardBuffer.value.length < CARD_BUFFER_SIZE) {
    const card = await getRandomCard()
    // Avoid duplicates in buffer
    if (!cardBuffer.value.some(c => c.id === card.id)) {
      const wrongNames = await getRandomCardNames(card.name, 3)
      const choices = shuffle([card.name, ...wrongNames])
      cardBuffer.value.push(card)
      choicesBuffer.value.push(choices)
    }
  }
  bufferReady.value = true
}

async function loadNewCard() {
  cardBuffer.value.shift()
  choicesBuffer.value.shift()
  fillBuffer()
  const card = cardBuffer.value[0]
  const choices = choicesBuffer.value[0]
  gameState.value.currentCard = card
  gameState.value.choices = choices
  gameState.value.showAnswer = false
  gameState.value.isCorrect = false
  gameState.value.artRevealed = false
}

async function startGame() {
  gameState.value = {
    score: 0,
    timeLeft: 300,
    isGameActive: true,
    currentCard: undefined,
    showAnswer: false,
    isCorrect: false,
    artRevealed: false,
    choices: []
  }
  // Use preloaded buffer
  const card = cardBuffer.value[0]
  const choices = choicesBuffer.value[0]
  gameState.value.currentCard = card
  gameState.value.choices = choices
}

function endGame() {
  gameState.value.isGameActive = false
}

function revealArt() {
  gameState.value.artRevealed = true
}

async function submitGuess(choice: string) {
  if (!gameState.value.currentCard) return
  const isCorrect = choice === gameState.value.currentCard.name
  gameState.value.isCorrect = isCorrect
  gameState.value.showAnswer = true
  if (isCorrect) {
    gameState.value.score += gameState.value.artRevealed ? 0.5 : 1
    await nextTick()
    launchConfetti()
  }
  // Show answer for 2 seconds then load next card
  setTimeout(async () => {
    if (gameState.value.isGameActive) {
      await loadNewCard()
    }
  }, 2000)
}

function launchConfetti() {
  if (!confettiCanvas.value) return
  confetti.create(confettiCanvas.value, { resize: true, useWorker: true })({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 }
  })
}

onMounted(() => {
  fillBuffer()
})
</script>

<style scoped>
.game-bg {
  min-height: 100vh;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.3s;
}
.game-bg.dark {
  background: #232526;
}

.theme-toggle {
  text-align: right;
  margin-bottom: 0.5rem;
}
.theme-toggle label {
  font-size: 1rem;
  color: #888;
  cursor: pointer;
  user-select: none;
}
.theme-toggle input[type="checkbox"] {
  margin-right: 0.5em;
}

.game-container {
  max-width: 420px;
  width: 100%;
  margin: 2rem auto;
  padding: 2rem 1.2rem 1.5rem 1.2rem;
  background: #fff;
  border-radius: 18px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.07), 0 1.5px 6px rgba(0,0,0,0.04);
  position: relative;
  overflow: hidden;
  transition: background 0.3s;
}
.game-bg.dark .game-container {
  background: #2d2d2d;
  color: #f7f7f9;
}

.game-header {
  text-align: center;
  margin-bottom: 1.5rem;
}

.game-header h1 {
  font-family: 'Segoe UI', 'Arial', sans-serif;
  font-size: 2rem;
  letter-spacing: 1px;
  color: #2d3a4a;
  margin-bottom: 0.5rem;
}
.game-bg.dark .game-header h1 {
  color: #e3eafc;
}

.stats {
  display: flex;
  justify-content: center;
  gap: 2rem;
  font-size: 1.1rem;
  color: #444;
}
.game-bg.dark .stats {
  color: #e3eafc;
}

.card-text {
  background: #f3f6fa;
  padding: 1.5rem;
  border-radius: 12px;
  margin-bottom: 1.1rem;
  min-height: 80px;
  white-space: pre-wrap;
  font-size: 1.05rem;
  font-family: 'Segoe UI', 'Arial', sans-serif;
  box-shadow: 0 1px 4px rgba(0,0,0,0.04);
  transition: box-shadow 0.2s, border 0.2s, background 0.3s, color 0.3s;
  border: 2px solid transparent;
  color: #222;
}
.game-bg.dark .card-text {
  background: #232526;
  color: #f7f7f9;
}

.correct-ring {
  box-shadow: 0 0 0 3px #4CAF50, 0 2px 8px rgba(0,0,0,0.08);
  border: 2px solid #4CAF50;
}

.card-art {
  display: block;
  margin: 1rem auto;
  max-width: 260px;
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
}

.reveal-art {
  display: block;
  margin: 0 auto 1.1rem auto;
  background: #e3eafc;
  color: #2d3a4a;
  border: none;
  border-radius: 5px;
  padding: 0.5rem 1.1rem;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(44,62,80,0.06);
  transition: background 0.2s, transform 0.1s, color 0.3s;
}
.reveal-art:disabled {
  background: #f3f6fa;
  color: #aaa;
  cursor: not-allowed;
}
.reveal-art:not(:disabled):hover {
  background: #d1e0fa;
  transform: translateY(-1px) scale(1.03);
}
.game-bg.dark .reveal-art {
  background: #232526;
  color: #e3eafc;
}
.game-bg.dark .reveal-art:disabled {
  background: #232526;
  color: #555;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  justify-content: center;
  margin-bottom: 1rem;
}

.choice-btn {
  flex: 1 1 40%;
  min-width: 110px;
  padding: 0.7rem 1rem;
  font-size: 1rem;
  background: #f7f7f9;
  border: 1.2px solid #dbe2ea;
  border-radius: 7px;
  cursor: pointer;
  font-weight: 500;
  transition: background 0.2s, transform 0.1s, color 0.3s;
  box-shadow: 0 1px 4px rgba(44,62,80,0.04);
  color: #2d3a4a;
}
.choice-btn:disabled {
  background: #f3f6fa;
  color: #aaa;
  cursor: not-allowed;
}
.choice-btn:not(:disabled):hover {
  background: #e3eafc;
  transform: translateY(-1px) scale(1.03);
}
.game-bg.dark .choice-btn {
  background: #232526;
  color: #e3eafc;
  border: 1.2px solid #444;
}
.game-bg.dark .choice-btn:disabled {
  background: #232526;
  color: #555;
}

.answer-feedback {
  text-align: center;
  margin-top: 1.1rem;
  font-size: 1.05rem;
}

.full-card-container {
  margin-top: 1.1rem;
}

.full-card {
  display: block;
  margin: 0 auto;
  max-width: 260px;
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
}

.confetti-canvas {
  position: fixed;
  pointer-events: none;
  left: 0;
  top: 0;
  width: 100vw;
  height: 100vh;
  z-index: 9999;
}

.correct {
  color: #4CAF50;
  font-weight: bold;
}

.incorrect {
  color: #f44336;
  font-weight: bold;
}

.show-answer {
  border: 2px solid #f44336;
}

.fade-card-enter-active, .fade-card-leave-active {
  transition: opacity 0.4s cubic-bezier(.4,0,.2,1);
}
.fade-card-enter-from, .fade-card-leave-to {
  opacity: 0;
}

.start-btn {
  background: #e3eafc;
  color: #2d3a4a;
  border: none;
  border-radius: 7px;
  padding: 0.9rem 2.2rem;
  font-size: 1.15rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(44,62,80,0.06);
  transition: background 0.2s, transform 0.1s, color 0.3s;
}
.start-btn:disabled {
  background: #f3f6fa;
  color: #aaa;
  cursor: not-allowed;
}
.start-btn:not(:disabled):hover {
  background: #d1e0fa;
  transform: translateY(-1px) scale(1.03);
}
.game-bg.dark .start-btn {
  background: #232526;
  color: #e3eafc;
}
.game-bg.dark .start-btn:disabled {
  background: #232526;
  color: #555;
}

.loading-msg {
  margin-top: 1.2rem;
  color: #888;
  font-size: 1rem;
  text-align: center;
}
</style>
