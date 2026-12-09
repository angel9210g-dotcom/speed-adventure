import { describe, expect, it } from 'vitest'
import { evaluateAnswer, makeApplication, makeAverage, makeBasic, makeConversion, makeUltimateQuestion, nearlyEqual, rankForScore, verifyQuestion } from '../src/math'

describe('數學出題引擎', () => {
  it('大量隨機題都產生有限且非負的答案', () => {
    for (let i = 0; i < 1000; i++) {
      const questions = [makeConversion(), makeBasic(), makeAverage(), makeApplication(), makeUltimateQuestion(i)]
      questions.forEach(q => expect(verifyQuestion(q)).toBe(true))
    }
  })

  it('平均速率由總距離除以含休息的總時間', () => {
    let found = false
    for (let i = 0; i < 100; i++) {
      const q = makeAverage()
      if (q.average?.segments.some(s => s.rest)) {
        const distance = q.average.segments.reduce((sum, s) => sum + (s.rest ? 0 : s.speed * s.time), 0)
        const time = q.average.segments.reduce((sum, s) => sum + s.time, 0)
        expect(nearlyEqual(Number(q.answer), distance / time)).toBe(true)
        found = true
        break
      }
    }
    expect(found).toBe(true)
  })

  it('同方向人物同向，反方向人物背對背', () => {
    const same = makeApplication(0).visual!
    const opposite = makeApplication(1).visual!
    expect(same.agents.map(a => a.facing)).toEqual(['right', 'right'])
    expect(opposite.agents.map(a => a.facing)).toEqual(['left', 'right'])
    const leftDistance = Math.abs(opposite.agents[0].end - opposite.agents[0].start)
    const rightDistance = Math.abs(opposite.agents[1].end - opposite.agents[1].start)
    expect(leftDistance).not.toBe(rightDistance)
  })

  it('追及與延後出發動畫會在同一位置相遇', () => {
    for (const type of [3, 4]) {
      const visual = makeApplication(type).visual!
      expect(visual.agents[0].end).toBeCloseTo(visual.agents[1].end)
      expect(visual.agents[1].end - visual.agents[1].start).toBeGreaterThan(visual.agents[0].end - visual.agents[0].start)
    }
  })

  it('接受等值小數並拒絕錯誤單位', () => {
    const q = { ...makeBasic(), answer: 1 / 3, unit: '公里／時', units: ['公里／時', '公里'] }
    expect(evaluateAnswer('0.3333', '公里／時', q)).toBe(true)
    expect(evaluateAnswer('0.3333', '公里', q)).toBe(false)
  })

  it('第二關只產生時速、分速、秒速的複合單位換算', () => {
    const allowed = new Set(['公里／時', '公尺／分', '公尺／秒'])
    for (let i = 0; i < 300; i++) {
      const q = makeConversion()
      expect(q.category).toBe('速率單位換算')
      expect(allowed.has(q.unit)).toBe(true)
      expect(q.prompt).toMatch(/時速|分速|秒速/)
      expect(q.prompt).not.toMatch(/^\d+\s*(小時|分鐘|秒|公里|公尺)/)
    }
  })

  it('終極挑戰稱號門檻符合 60、70、90%', () => {
    expect(rankForScore(59)[1]).toBe('速率11號公車')
    expect(rankForScore(60)[1]).toBe('速率單車手')
    expect(rankForScore(70)[1]).toBe('速率賽車手')
    expect(rankForScore(90)[1]).toBe('速率機師')
  })

  it('第五關只出現課本 104、105 頁的同向、反向與相遇題', () => {
    const allowed = new Set(['同方向行進', '反方向行進', '相遇問題'])
    for (let i = 0; i < 500; i++) expect(allowed.has(makeApplication().category)).toBe(true)
  })

  it('追及問題只保留給證書後最難額外挑戰', () => {
    for (let i = 0; i < 500; i++) expect(makeApplication().category).not.toBe('追及問題')
    expect(makeApplication(3).category).toBe('追及問題')
  })

  it('終極挑戰固定為一題選擇與兩題計算', () => {
    const questions = [0, 1, 2].map(makeUltimateQuestion)
    expect(questions.filter(q => q.options).length).toBe(1)
    expect(questions.filter(q => !q.options).length).toBe(2)
    expect(new Set(questions.map(q => q.prompt)).size).toBe(3)
  })
})
