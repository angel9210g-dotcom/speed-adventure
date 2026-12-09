import fs from 'node:fs'
import path from 'node:path'

const sampleRate = 22050
const bpm = 136
const stepSeconds = 60 / bpm / 2
const totalSteps = 64
const duration = totalSteps * stepSeconds
const samples = new Float64Array(Math.ceil(duration * sampleRate))
const frequency = midi => 440 * Math.pow(2, (midi - 69) / 12)

function wave(type, phase) {
  if (type === 'triangle') return 2 * Math.asin(Math.sin(phase)) / Math.PI
  if (type === 'square') return Math.sin(phase) >= 0 ? 1 : -1
  if (type === 'saw') return 2 * ((phase / (Math.PI * 2)) % 1) - 1
  return Math.sin(phase)
}

function addTone(midi, start, length, gain, type = 'sine') {
  const begin = Math.floor(start * sampleRate)
  const end = Math.min(samples.length, Math.ceil((start + length) * sampleRate))
  const hz = frequency(midi)
  for (let i = begin; i < end; i++) {
    const t = (i - begin) / sampleRate
    const attack = Math.min(1, t / 0.012)
    const release = Math.min(1, (length - t) / Math.min(0.09, length * 0.45))
    const envelope = Math.max(0, attack * release)
    samples[i] += wave(type, Math.PI * 2 * hz * t) * envelope * gain
  }
}

function addKick(start) {
  const length = 0.16
  const begin = Math.floor(start * sampleRate)
  const end = Math.min(samples.length, Math.ceil((start + length) * sampleRate))
  let phase = 0
  for (let i = begin; i < end; i++) {
    const t = (i - begin) / sampleRate
    const hz = 125 * Math.pow(46 / 125, t / length)
    phase += Math.PI * 2 * hz / sampleRate
    samples[i] += Math.sin(phase) * Math.exp(-t * 23) * 0.48
  }
}

let seed = 937461
const random = () => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
  return ((seed >>> 0) / 4294967296) * 2 - 1
}

function addHat(start, gain) {
  const length = 0.055
  const begin = Math.floor(start * sampleRate)
  const end = Math.min(samples.length, Math.ceil((start + length) * sampleRate))
  let last = 0
  for (let i = begin; i < end; i++) {
    const t = (i - begin) / sampleRate
    const noise = random()
    const high = noise - last * 0.86
    last = noise
    samples[i] += high * Math.exp(-t * 60) * gain
  }
}

function addEngineRise(start) {
  const length = 0.38
  const begin = Math.floor(start * sampleRate)
  const end = Math.min(samples.length, Math.ceil((start + length) * sampleRate))
  let phase = 0
  for (let i = begin; i < end; i++) {
    const t = (i - begin) / sampleRate
    const hz = 70 + 36 * (t / length)
    phase += Math.PI * 2 * hz / sampleRate
    const envelope = Math.sin(Math.PI * t / length)
    samples[i] += wave('saw', phase) * envelope * 0.055
  }
}

const bass = [38, 38, 38, 45, 35, 35, 42, 45]
const arp = [62, 66, 69, 71, 59, 62, 66, 69, 57, 61, 64, 69, 59, 62, 66, 71]
const melody = [74, null, 76, 78, 81, null, 78, 76, 74, null, 71, 74, 76, null, 74, 71]

for (let step = 0; step < totalSteps; step++) {
  const time = step * stepSeconds
  const half = step % 16
  if (step % 2 === 0) addTone(bass[Math.floor(step / 4) % bass.length], time, 0.2, 0.23, 'triangle')
  addTone(arp[half], time, 0.12, step % 4 === 0 ? 0.105 : 0.07, 'square')
  if (melody[half] !== null && step % 2 === 0) addTone(melody[half], time, 0.25, 0.15, 'sine')
  if (step % 4 === 0) addKick(time)
  if (step % 2 === 1) addHat(time, step % 4 === 3 ? 0.055 : 0.038)
  if (step % 16 === 0) addEngineRise(time)
}

const pcm = Buffer.alloc(samples.length * 2)
for (let i = 0; i < samples.length; i++) {
  const softened = Math.tanh(samples[i] * 1.35) * 0.82
  pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(softened * 32767))), i * 2)
}

const header = Buffer.alloc(44)
header.write('RIFF', 0)
header.writeUInt32LE(36 + pcm.length, 4)
header.write('WAVE', 8)
header.write('fmt ', 12)
header.writeUInt32LE(16, 16)
header.writeUInt16LE(1, 20)
header.writeUInt16LE(1, 22)
header.writeUInt32LE(sampleRate, 24)
header.writeUInt32LE(sampleRate * 2, 28)
header.writeUInt16LE(2, 32)
header.writeUInt16LE(16, 34)
header.write('data', 36)
header.writeUInt32LE(pcm.length, 40)

const outputDir = path.resolve('public/audio')
fs.mkdirSync(outputDir, { recursive: true })
fs.writeFileSync(path.join(outputDir, 'race-breeze.wav'), Buffer.concat([header, pcm]))
console.log(`Generated ${duration.toFixed(2)}s original loop at public/audio/race-breeze.wav`)
