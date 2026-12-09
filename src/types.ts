export type QuestionKind = 'formula' | 'conversion' | 'basic' | 'average' | 'application'

export interface Question {
  id: string
  kind: QuestionKind
  category: string
  prompt: string
  answer: number | string
  unit: string
  units?: string[]
  options?: string[]
  hint1: string
  hint2: string
  steps: string[]
  visual?: VisualData
  average?: AverageData
}

export interface Segment {
  speed: number
  time: number
  color: 'blue' | 'orange' | 'gray'
  label: string
  rest?: boolean
}

export interface AverageData {
  title: string
  segments: Segment[]
  distance: number
  time: number
}

export interface AgentPath {
  name: string
  color: string
  start: number
  end: number
  facing: 'left' | 'right'
  icon: 'runner' | 'bike' | 'car'
}

export interface VisualData {
  type: 'same' | 'opposite' | 'meet' | 'chase' | 'delayed' | 'journey'
  agents: AgentPath[]
  startLabel: string
  endLabel: string
  note: string
}

export interface LevelProgress {
  completed: boolean
  best: number
  stars: number
  firstCorrect: number
  firstTotal: number
}

export type ProgressMap = Record<number, LevelProgress>
