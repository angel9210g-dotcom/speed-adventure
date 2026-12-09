import type { AverageData, Question, Segment, VisualData } from './types'

export const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]
export const rid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`
export const nearlyEqual = (a: number, b: number, tolerance = 0.001) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b))
export const fmt = (n: number) => Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)))
export const rankForScore = (score: number): [string, string] => score >= 90 ? ['✈️','速率機師'] : score >= 70 ? ['🏎️','速率賽車手'] : score >= 60 ? ['🚴','速率單車手'] : ['🚌','速率11號公車']

export const formulaTargets = [
  { tokens: ['速率', '＝', '距離', '÷', '時間'], hint: '想一想：平均每單位時間走了多少距離？' },
  { tokens: ['時間', '＝', '距離', '÷', '速率'], hint: '知道全程距離和每單位時間走多遠，可以求花了多久。' },
  { tokens: ['距離', '＝', '速率', '×', '時間'], hint: '每單位時間走的距離，重複幾個時間單位。' },
] as const

export function makeConversion(): Question {
  const templates = [
    () => { const kmh = pick([36, 54, 72, 90]); const ans = kmh * 1000 / 60; return q(`把時速 ${kmh} 公里換成分速幾公尺？`, ans, '公尺／分', '先把公里換成公尺，再把 1 小時換成 60 分鐘。', `${kmh} 公里＝${kmh * 1000} 公尺；每分鐘是每小時的 1／60。`, [`${kmh}×1000＝${kmh * 1000}`, `${kmh * 1000}÷60＝${fmt(ans)}`, `答：分速 ${fmt(ans)} 公尺`]) },
    () => { const ms = pick([2, 3, 4, 5]); return q(`秒速 ${ms} 公尺，相當於分速幾公尺？`, ms * 60, '公尺／分', '1 分鐘有 60 秒。', `每秒走 ${ms} 公尺，60 秒共走多少？`, [`${ms}×60＝${ms * 60}`, `答：分速 ${ms * 60} 公尺`]) },
    () => { const kmh = pick([36, 54, 72, 108]); const ans = kmh * 1000 / 3600; return q(`時速 ${kmh} 公里，相當於秒速幾公尺？`, ans, '公尺／秒', '1 公里＝1000 公尺；1 小時＝3600 秒。', '距離和時間都要換成題目要的單位。', [`${kmh}×1000＝${kmh * 1000}`, `${kmh * 1000}÷3600＝${fmt(ans)}`, `答：秒速 ${fmt(ans)} 公尺`]) },
    () => { const mpm = pick([600, 900, 1200, 1500]); const ans = mpm * 60 / 1000; return q(`分速 ${mpm} 公尺，相當於時速幾公里？`, ans, '公里／時', '先算 60 分鐘行駛幾公尺，再把公尺換成公里。', `${mpm}×60 公尺是 1 小時的距離。`, [`${mpm}×60＝${mpm * 60}（公尺／時）`, `${mpm * 60}÷1000＝${fmt(ans)}`, `答：時速 ${fmt(ans)} 公里`]) },
    () => { const mpm = pick([120, 180, 240, 300]); const ans = mpm / 60; return q(`分速 ${mpm} 公尺，相當於秒速幾公尺？`, ans, '公尺／秒', '1 分鐘有 60 秒，要找每 1 秒的距離。', `把每分鐘的距離平均分成 60 份。`, [`${mpm}÷60＝${fmt(ans)}`, `答：秒速 ${fmt(ans)} 公尺`]) },
    () => { const ms = pick([10, 15, 20, 25]); const ans = ms * 3.6; return q(`秒速 ${ms} 公尺，相當於時速幾公里？`, ans, '公里／時', '先換成每小時走幾公尺，再換成公里。', '秒速換成時速，可以先乘 3600，再除以 1000。', [`${ms}×3600＝${ms * 3600}（公尺／時）`, `${ms * 3600}÷1000＝${fmt(ans)}`, `答：時速 ${fmt(ans)} 公里`]) },
  ]
  const item = pick(templates)()
  return { ...item, kind: 'conversion', category: '速率單位換算', units: [item.unit, '公里／時', '公尺／分', '公尺／秒'].filter((v, i, a) => a.indexOf(v) === i) }
}

function q(prompt: string, answer: number, unit: string, hint1: string, hint2: string, steps: string[]): Question {
  return { id: rid(), kind: 'basic', category: '基礎速率', prompt, answer, unit, units: [unit], hint1, hint2, steps }
}

export function makeBasic(): Question {
  const type = Math.floor(Math.random() * 3)
  const speed = pick([4, 5, 6, 8, 12, 15, 20, 25, 40, 50, 60, 80])
  const time = pick([2, 3, 4, 5, 6])
  const distance = speed * time
  if (type === 0) return { ...q(`一輛車 ${time} 小時行駛 ${distance} 公里，平均每小時行駛幾公里？`, speed, '公里／時', '要找「每 1 小時」行駛多少公里。', '把總距離平均分給每一小時。', [`${distance}÷${time}＝${speed}`, `答：時速 ${speed} 公里`]), units: ['公里／時', '公里', '小時'] }
  if (type === 1) return { ...q(`腳踏車以時速 ${speed} 公里騎了 ${time} 小時，共騎了多少公里？`, distance, '公里', '每小時走一樣多，重複幾小時？', '速率×時間＝距離。', [`${speed}×${time}＝${distance}`, `答：${distance} 公里`]), units: ['公里', '公里／時', '小時'] }
  return { ...q(`遊覽車行駛 ${distance} 公里，時速是 ${speed} 公里，需要幾小時？`, time, '小時', '把全程分成每小時一份。', '距離÷速率＝時間。', [`${distance}÷${speed}＝${time}`, `答：${time} 小時`]), units: ['小時', '公里', '公里／時'] }
}

export function averageFromSegments(title: string, segments: Segment[]): AverageData {
  const distance = segments.reduce((sum, s) => sum + (s.rest ? 0 : s.speed * s.time), 0)
  const time = segments.reduce((sum, s) => sum + s.time, 0)
  return { title, segments, distance, time }
}

export function makeAverage(): Question {
  const type = Math.floor(Math.random() * 4)
  let average: AverageData
  if (type === 0) {
    const { a, b, t1, t2 } = pick([
      { a: 60, b: 50, t1: 3, t2: 2 },
      { a: 40, b: 60, t1: 2, t2: 2 },
      { a: 50, b: 75, t1: 3, t2: 2 },
      { a: 40, b: 70, t1: 1, t2: 2 },
      { a: 60, b: 45, t1: 2, t2: 2 },
    ])
    average = averageFromSegments('兩段不同速率的旅程', [{ speed: a, time: t1, color: 'blue', label: '第一段' }, { speed: b, time: t2, color: 'orange', label: '第二段' }])
  } else if (type === 1) {
    const { d, a, b } = pick([
      { d: 60, a: 60, b: 30 },
      { d: 120, a: 60, b: 40 },
      { d: 80, a: 40, b: 40 },
      { d: 90, a: 45, b: 30 },
    ])
    average = averageFromSegments('等距離往返', [{ speed: a, time: d / a, color: 'blue', label: '去程' }, { speed: b, time: d / b, color: 'orange', label: '回程' }])
  } else if (type === 2) {
    const { a, b, t1, rest, t2 } = pick([
      { a: 60, b: 40, t1: 2, rest: 1, t2: 2 },
      { a: 50, b: 50, t1: 2, rest: 1, t2: 2 },
      { a: 60, b: 30, t1: 1, rest: 1, t2: 2 },
      { a: 80, b: 40, t1: 1, rest: 1, t2: 2 },
    ])
    average = averageFromSegments('包含中途休息的旅程', [{ speed: a, time: t1, color: 'blue', label: '行駛' }, { speed: 0, time: rest, color: 'gray', label: '休息', rest: true }, { speed: b, time: t2, color: 'orange', label: '行駛' }])
  } else {
    const { a, b, t1, t2 } = pick([
      { a: 50, b: 75, t1: 3, t2: 2 },
      { a: 45, b: 60, t1: 2, t2: 3 },
      { a: 30, b: 50, t1: 3, t2: 2 },
      { a: 40, b: 60, t1: 2, t2: 3 },
    ])
    average = averageFromSegments('不同距離的兩段旅程', [{ speed: a, time: t1, color: 'blue', label: '第一段' }, { speed: b, time: t2, color: 'orange', label: '第二段' }])
  }
  const ans = average.distance / average.time
  const details = average.segments.map(s => s.rest ? `${s.label} ${fmt(s.time)} 小時` : `${s.label}時速 ${s.speed} 公里，行駛 ${fmt(s.time)} 小時`).join('；')
  return {
    id: rid(), kind: 'average', category: '平均速率', prompt: `${details}。整趟旅程的平均速率是多少？`, answer: ans, unit: '公里／時', units: ['公里／時', '公里', '小時'],
    hint1: '先分別算出每一段的距離。平均速率不是把兩個速率直接平均。',
    hint2: '平均速率＝總距離÷總時間；休息若在整趟旅程中，也要算進總時間。',
    steps: [
      ...average.segments.filter(s => !s.rest).map(s => `${s.speed}×${fmt(s.time)}＝${fmt(s.speed * s.time)}（公里）`),
      `總距離：${fmt(average.distance)} 公里`, `總時間：${fmt(average.time)} 小時`,
      `${fmt(average.distance)}÷${fmt(average.time)}＝${fmt(ans)}`, `答：平均時速 ${fmt(ans)} 公里`,
    ], average,
  }
}

function vis(type: VisualData['type'], agents: VisualData['agents'], note: string, startLabel = '起點', endLabel = '終點'): VisualData {
  return { type, agents, note, startLabel, endLabel }
}

export function makeApplication(forced?: number): Question {
  const type = forced ?? pick([0, 1, 2])
  if (type === 0) {
    const fast = pick([5, 6, 7]), slow = fast - pick([1, 2]), minutes = pick([5, 10]), seconds = minutes * 60, ans = (fast - slow) * seconds
    return app('同方向行進', `小明和小花從操場起點同時出發，朝相同方向跑步。小明秒速 ${fast} 公尺，小花秒速 ${slow} 公尺。${minutes} 分鐘後兩人相距多少公尺？`, ans, '公尺', '先把分鐘換成秒，再分別想兩人走了多遠。', `兩人同方向，較快的人每秒多走 ${fast - slow} 公尺。`, [`${minutes}×60＝${seconds}（秒）`, `${fast}×${seconds}＝${fast * seconds}`, `${slow}×${seconds}＝${slow * seconds}`, `${fast * seconds}－${slow * seconds}＝${ans}`, `答：相距 ${ans} 公尺`], vis('same', [agent('小明','#4a7bdc',0,1,'right','runner'), agent('小花','#ee8b4a',0,slow/fast,'right','runner')], '兩人同向，臉都朝右。'))
  }
  if (type === 1) {
    const a = pick([4, 5, 6]), b = pick([3, 4, 5]), t = pick([20, 30, 40]), ans = (a + b) * t
    const max = Math.max(a, b)
    return app('反方向行進', `小宇和小安從同一個廣場同時出發，分別朝相反方向跑。小宇秒速 ${a} 公尺，小安秒速 ${b} 公尺。${t} 秒後兩人相距多少公尺？`, ans, '公尺', '先算兩人各走了多遠。', '兩人背對背往外走，兩段距離合起來就是相距距離。', [`${a}×${t}＝${a*t}`, `${b}×${t}＝${b*t}`, `${a*t}＋${b*t}＝${ans}`, `答：相距 ${ans} 公尺`], vis('opposite', [agent('小宇','#4a7bdc',.5,.5-.45*a/max,'left','runner'), agent('小安','#ee8b4a',.5,.5+.45*b/max,'right','runner')], '兩人反向，背對背往兩側移動；位移長度依速率比例呈現。','左側','右側'))
  }
  if (type === 2) {
    const a = pick([40, 50, 60]), b = pick([30, 40, 50]), time = pick([2, 3]), distance = (a + b) * time
    return app('相遇問題', `甲、乙兩地相距 ${distance} 公里。爸爸從甲地以時速 ${a} 公里、媽媽從乙地以時速 ${b} 公里同時相向而行。幾小時後相遇？`, time, '小時', '可以先想：1 小時後兩人各走多少公里。', '找一個時間，讓兩人走的距離合起來剛好是兩地距離。', [`爸爸 ${time} 小時走：${a}×${time}＝${a*time}`, `媽媽 ${time} 小時走：${b}×${time}＝${b*time}`, `${a*time}＋${b*time}＝${distance}`, `答：${time} 小時後相遇`], vis('meet', [agent('爸爸','#4a7bdc',0,a/(a+b),'right','car'), agent('媽媽','#8d6bc4',1,a/(a+b),'left','car')], '兩人從不同起點面向彼此。','甲地','乙地'))
  }
  if (type === 3) {
    const front = pick([30, 40, 50]), back = front + pick([10, 20]), time = pick([2, 3]), gap = (back - front) * time
    const leadStart = .9 * gap / (back * time)
    return app('追及問題', `前方的藍車和後方的橘車相距 ${gap} 公里，兩車朝相同方向行駛。藍車時速 ${front} 公里，橘車時速 ${back} 公里。橘車幾小時後追上藍車？`, time, '小時', '先比較 1 小時後，後車能縮短多少距離。', '用兩車各自行駛的距離來檢查何時剛好補上原本的距離。', [`${time} 小時後藍車走：${front}×${time}＝${front*time}`, `${time} 小時後橘車走：${back}×${time}＝${back*time}`, `${back*time}－${front*time}＝${gap}`, `答：${time} 小時後追上`], vis('chase', [agent('藍車','#4a7bdc',leadStart,.9,'right','car'), agent('橘車','#ee8b4a',0,.9,'right','car')], '同方向，兩車都面向右方；移動長度依各自速率呈現。','後方','前方'))
  }
  if (type === 4) {
    const slow = pick([30, 40]), fast = slow * 2, lead = pick([1, 2]), catchTime = lead, leadDistance = slow * lead
    const leadStart = .9 * leadDistance / (fast * catchTime)
    return app('提早或延後出發', `小巴從車站以時速 ${slow} 公里先出發 ${lead} 小時。快車才從同一車站、朝相同方向以時速 ${fast} 公里出發。快車出發後幾小時追上小巴？`, catchTime, '小時', '先算小巴提早出發所走的距離。', `小巴先走了 ${leadDistance} 公里；再比較相同時間內兩車走的距離。`, [`小巴先走：${slow}×${lead}＝${leadDistance}（公里）`, `快車出發 ${catchTime} 小時走：${fast}×${catchTime}＝${fast*catchTime}`, `同一段時間小巴又走：${slow}×${catchTime}＝${slow*catchTime}`, `${fast*catchTime}－${slow*catchTime}＝${leadDistance}`, `答：${catchTime} 小時後追上`], vis('delayed', [agent('小巴','#4a7bdc',leadStart,.9,'right','car'), agent('快車','#ee8b4a',0,.9,'right','car')], '小巴先出發，快車稍後從同一處追趕；移動長度依速率比例呈現。','車站','前方'))
  }
  const average = averageFromSegments('多段旅程', [{ speed: 60, time: 2, color: 'blue', label: '去程' }, { speed: 0, time: 1, color: 'gray', label: '休息', rest: true }, { speed: 40, time: 3, color: 'orange', label: '回程' }])
  const ans = average.distance / average.time
  return { ...app('多段旅程', '旅行車先以時速 60 公里行駛 2 小時，休息 1 小時後，再以時速 40 公里行駛 3 小時。整趟旅程的平均速率是多少？', ans, '公里／時', '先找每段距離，再合併總距離和總時間。', '休息是整趟旅程的一部分，也要計入總時間。', ['60×2＝120（公里）','40×3＝120（公里）','總距離：120＋120＝240（公里）','總時間：2＋1＋3＝6（小時）',`240÷6＝${ans}`,`答：平均時速 ${ans} 公里`], vis('journey',[agent('旅行車','#4a7bdc',0,1,'right','car')],'旅程中包含行駛與休息。')), average }
}

function agent(name: string, color: string, start: number, end: number, facing: 'left'|'right', icon: 'runner'|'bike'|'car') { return { name, color, start, end, facing, icon } }
function app(category: string, prompt: string, answer: number, unit: string, hint1: string, hint2: string, steps: string[], visual: VisualData): Question {
  return { id: rid(), kind:'application', category, prompt, answer, unit, units:[unit, '公尺', '公里', '秒', '分鐘', '小時', '公里／時'].filter((v,i,a)=>a.indexOf(v)===i), hint1, hint2, steps, visual }
}

export function makeFormulaQuestion(): Question {
  const target = pick(formulaTargets)
  return { id: rid(), kind:'formula', category:'公式判斷', prompt:`請選出正確公式：${target.tokens[0]}要怎麼求？`, answer:target.tokens.join(''), unit:'公式', options:formulaTargets.map(f=>f.tokens.join('')), hint1:target.hint, hint2:`正確關係是：${target.tokens.join('')}`, steps:[target.tokens.join('')] }
}

export function makeUltimateQuestion(index: number): Question {
  if (index % 3 === 0) {
    return {
      id: rid(), kind: 'conversion', category: '跨單位速率判斷',
      prompt: '建業列車的時速是 75 公里，米恩列車的分速是 1200 公尺。兩列車同時行駛相同時間，哪一列車會先到達？',
      answer: '建業列車', unit: '公式', options: ['建業列車', '米恩列車', '同時到達'],
      hint1: '先把兩列車的速率換成相同單位。',
      hint2: '時速 75 公里＝每小時 75000 公尺，再除以 60。',
      steps: ['75 公里／時＝75000 公尺／時', '75000÷60＝1250（公尺／分）', '1250 公尺／分＞1200 公尺／分', '答：建業列車會先到達'],
    }
  }
  if (index % 3 === 1) {
    const distance = 6, upTime = 3.8, downTime = 2.2
    const average = averageFromSegments('登山往返旅程', [
      { speed: distance / upTime, time: upTime, color: 'blue', label: '上山' },
      { speed: distance / downTime, time: downTime, color: 'orange', label: '下山' },
    ])
    const answer = average.distance / average.time
    return {
      id: rid(), kind: 'average', category: '往返平均速率',
      prompt: '姐姐登山，上山路長 6 公里，花了 3.8 小時；下山走相同的路，花了 2.2 小時。整趟登山旅程的平均速率是多少？',
      answer, unit: '公里／時', units: ['公里／時', '公里', '小時'],
      hint1: '上山和下山各走 6 公里，先合併總距離。',
      hint2: '平均速率＝總距離÷總時間，不是把上、下山速率相加除以 2。',
      steps: ['總距離：6＋6＝12（公里）', '總時間：3.8＋2.2＝6（小時）', `12÷6＝${fmt(answer)}`, `答：平均時速 ${fmt(answer)} 公里`],
    }
  }
  return makeApplication(pick([0, 1, 2]))
}

export const evaluateAnswer = (input: string, unit: string, question: Question) => {
  const unitOkay = question.unit === '公式' || unit === question.unit
  if (typeof question.answer === 'string') return input.split(' ').join('') === question.answer.split(' ').join('') && unitOkay
  const value = Number(input)
  return Number.isFinite(value) && nearlyEqual(value, question.answer) && unitOkay
}

export function verifyQuestion(question: Question) {
  if (typeof question.answer === 'number' && (!Number.isFinite(question.answer) || question.answer < 0)) return false
  if (typeof question.answer === 'number' && !nearlyEqual(question.answer * 10, Math.round(question.answer * 10))) return false
  if (question.average) {
    const d = question.average.segments.reduce((s, x) => s + (x.rest ? 0 : x.speed * x.time), 0)
    const t = question.average.segments.reduce((s, x) => s + x.time, 0)
    return nearlyEqual(Number(question.answer), d / t)
  }
  return true
}
