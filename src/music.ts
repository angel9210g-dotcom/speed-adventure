const TEMPO = 136
const STEP_SECONDS = 60 / TEMPO / 2

const noteFrequency = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

export class RaceMusicEngine {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private timer: number | null = null
  private nextStepTime = 0
  private step = 0
  private volume = 0.24
  private active = false
  private noise: AudioBuffer | null = null

  async start() {
    if (!this.context) this.setup()
    if (!this.context || !this.master) return
    this.active = true
    await this.context.resume()
    this.master.gain.cancelScheduledValues(this.context.currentTime)
    this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.04)
    this.nextStepTime = this.context.currentTime + 0.06
    this.scheduler()
    if (this.timer === null) this.timer = window.setInterval(() => this.scheduler(), 80)
  }

  pause() {
    this.active = false
    if (!this.context || !this.master) return
    const now = this.context.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setTargetAtTime(0.0001, now, 0.035)
    window.setTimeout(() => { if (!this.active) void this.context?.suspend() }, 180)
  }

  async resume() {
    if (this.active || !this.context) return
    await this.start()
  }

  setVolume(value: number) {
    this.volume = Math.max(0.02, Math.min(0.55, value))
    if (this.context && this.master && this.active) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.05)
    }
  }

  close() {
    this.active = false
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    void this.context?.close()
    this.context = null
  }

  private setup() {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return
    this.context = new AudioContextClass()
    this.master = this.context.createGain()
    this.master.gain.value = 0.0001
    this.compressor = this.context.createDynamicsCompressor()
    this.compressor.threshold.value = -18
    this.compressor.knee.value = 12
    this.compressor.ratio.value = 5
    this.compressor.attack.value = 0.005
    this.compressor.release.value = 0.18
    this.master.connect(this.compressor).connect(this.context.destination)
    this.noise = this.makeNoiseBuffer()
  }

  private scheduler() {
    if (!this.active || !this.context) return
    while (this.nextStepTime < this.context.currentTime + 0.28) {
      this.scheduleStep(this.step, this.nextStepTime)
      this.step = (this.step + 1) % 32
      this.nextStepTime += STEP_SECONDS
    }
  }

  private scheduleStep(step: number, time: number) {
    const bass = [38, 38, 38, 45, 35, 35, 42, 45]
    const arp = [62, 66, 69, 71, 59, 62, 66, 69, 57, 61, 64, 69, 59, 62, 66, 71]
    const melody: Array<number | null> = [74, null, 76, 78, 81, null, 78, 76, 74, null, 71, 74, 76, null, 74, 71]
    const half = step % 16
    if (step % 2 === 0) this.tone(bass[Math.floor(step / 4) % bass.length], time, 0.19, 'triangle', 0.19)
    this.tone(arp[half], time, 0.105, 'square', step % 4 === 0 ? 0.085 : 0.055)
    if (melody[half] !== null && step % 2 === 0) this.tone(melody[half]!, time, 0.23, 'sine', 0.105)
    if (step % 4 === 0) this.kick(time)
    if (step % 2 === 1) this.hat(time, step % 4 === 3 ? 0.042 : 0.028)
    if (step === 0 || step === 16) this.engineRise(time)
  }

  private tone(midi: number, time: number, duration: number, type: OscillatorType, level: number) {
    if (!this.context || !this.master) return
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(noteFrequency(midi), time)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(level, time + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    osc.connect(gain).connect(this.master)
    osc.start(time)
    osc.stop(time + duration + 0.02)
  }

  private kick(time: number) {
    if (!this.context || !this.master) return
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(120, time)
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.12)
    gain.gain.setValueAtTime(0.28, time)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14)
    osc.connect(gain).connect(this.master)
    osc.start(time)
    osc.stop(time + 0.15)
  }

  private hat(time: number, level: number) {
    if (!this.context || !this.master || !this.noise) return
    const source = this.context.createBufferSource()
    const filter = this.context.createBiquadFilter()
    const gain = this.context.createGain()
    source.buffer = this.noise
    filter.type = 'highpass'
    filter.frequency.value = 5200
    gain.gain.setValueAtTime(level, time)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)
    source.connect(filter).connect(gain).connect(this.master)
    source.start(time)
    source.stop(time + 0.06)
  }

  private engineRise(time: number) {
    if (!this.context || !this.master) return
    const osc = this.context.createOscillator()
    const filter = this.context.createBiquadFilter()
    const gain = this.context.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(72, time)
    osc.frequency.exponentialRampToValueAtTime(104, time + 0.34)
    filter.type = 'lowpass'
    filter.frequency.value = 420
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(0.065, time + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.38)
    osc.connect(filter).connect(gain).connect(this.master)
    osc.start(time)
    osc.stop(time + 0.4)
  }

  private makeNoiseBuffer() {
    if (!this.context) return null
    const buffer = this.context.createBuffer(1, Math.floor(this.context.sampleRate * 0.08), this.context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }
}

let feedbackContext: AudioContext | null = null

export async function playFeedbackSound(kind: 'correct' | 'wrong') {
  const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return
  if (!feedbackContext) feedbackContext = new AudioContextClass()
  if (feedbackContext.state === 'suspended') await feedbackContext.resume()
  const now = feedbackContext.currentTime
  const notes = kind === 'correct'
    ? [{ midi: 74, at: 0 }, { midi: 78, at: .07 }, { midi: 81, at: .14 }, { midi: 86, at: .22 }]
    : [{ midi: 64, at: 0 }, { midi: 62, at: .12 }]
  notes.forEach(({ midi, at }, index) => {
    if (!feedbackContext) return
    const osc = feedbackContext.createOscillator()
    const gain = feedbackContext.createGain()
    osc.type = kind === 'correct' && index > 1 ? 'triangle' : 'sine'
    osc.frequency.setValueAtTime(noteFrequency(midi), now + at)
    gain.gain.setValueAtTime(0.0001, now + at)
    gain.gain.exponentialRampToValueAtTime(kind === 'correct' ? 0.16 : 0.1, now + at + .012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + (kind === 'correct' ? .16 : .2))
    osc.connect(gain).connect(feedbackContext.destination)
    osc.start(now + at)
    osc.stop(now + at + .23)
  })
}
