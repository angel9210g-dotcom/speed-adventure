import { useEffect, useMemo, useRef, useState } from 'react'
import { averageFromSegments, evaluateAnswer, fmt, formulaTargets, makeApplication, makeAverage, makeBasic, makeConversion, makeFormulaQuestion, makeUltimateQuestion, pick, rankForScore } from './math'
import { playFeedbackSound } from './music'
import type { AgentPath, AverageData, ProgressMap, Question, QuestionKind, Segment, VisualData } from './types'

const LEVELS = [
  { id: 1, icon: '🧩', name: '公式拼圖', subtitle: '拼出三個速率公式', color: 'blue' },
  { id: 2, icon: '🔄', name: '單位換算', subtitle: '跨越單位轉換橋', color: 'green' },
  { id: 3, icon: '🚲', name: '基礎速率', subtitle: '選對公式再出發', color: 'orange' },
  { id: 4, icon: '🛣️', name: '平均速率', subtitle: '看懂每一段旅程', color: 'purple' },
  { id: 5, icon: '🧭', name: '生活應用', subtitle: '解開六種旅行任務', color: 'green' },
  { id: 6, icon: '🏆', name: '終極挑戰', subtitle: '2 題綜合大挑戰', color: 'orange' },
]

const EMPTY_PROGRESS: ProgressMap = Object.fromEntries(LEVELS.map(l => [l.id, { completed: false, best: 0, stars: 0, firstCorrect: 0, firstTotal: 0 }]))

function loadProgress(): ProgressMap {
  try {
    const saved = JSON.parse(localStorage.getItem('speed-adventure-progress') || '{}') as Partial<ProgressMap>
    return Object.fromEntries(LEVELS.map(({ id }) => [id, { ...EMPTY_PROGRESS[id], ...(saved[id] || {}) }]))
  }
  catch { return EMPTY_PROGRESS }
}

export default function App() {
  const [view, setView] = useState<'map' | 'level' | 'teacher'>('map')
  const [level, setLevel] = useState(1)
  const [progress, setProgress] = useState<ProgressMap>(loadProgress)
  const [teacherSession, setTeacherSession] = useState(false)
  const [teacherCount, setTeacherCount] = useState(5)

  useEffect(() => localStorage.setItem('speed-adventure-progress', JSON.stringify(progress)), [progress])

  const openLevel = (id: number) => { setTeacherSession(false); setLevel(id); setView('level'); window.scrollTo({ top: 0 }) }
  const openTeacherLevel = (id: number) => { setTeacherSession(true); setLevel(id); setView('level'); window.scrollTo({ top: 0 }) }
  const finishLevel = (id: number, score: number, firstCorrect: number, firstTotal: number) => {
    setProgress(prev => ({ ...prev, [id]: { completed: true, best: Math.max(prev[id]?.best || 0, score), stars: score >= 90 ? 3 : score >= 70 ? 2 : 1, firstCorrect, firstTotal } }))
  }
  const clearProgress = () => { localStorage.removeItem('speed-adventure-progress'); setProgress(EMPTY_PROGRESS) }

  return <div className="app-shell">
    <Header view={view} goHome={() => setView('map')} goTeacher={() => setView('teacher')} />
    {view === 'map' && <AdventureMap progress={progress} openLevel={openLevel} />}
    {view === 'teacher' && <TeacherPanel clearProgress={clearProgress} count={teacherCount} setCount={setTeacherCount} openLevel={openTeacherLevel} />}
    {view === 'level' && <LevelRouter level={level} count={teacherSession ? teacherCount : 5} teacherSession={teacherSession} progress={teacherSession ? EMPTY_PROGRESS : progress} onFinish={(score, correct, total) => { if (!teacherSession) finishLevel(level, score, correct, total) }} goHome={() => setView(teacherSession ? 'teacher' : 'map')} />}
    <footer>速率大冒險 · 不需登入，不蒐集個人資料 · 進度只保存在這台裝置</footer>
  </div>
}

function MusicControl() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const playingRef = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [audioError, setAudioError] = useState(false)
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('speed-music-volume') || 0.24))

  useEffect(() => {
    const visibility = () => {
      if (!audio.current || !playingRef.current) return
      if (document.hidden) audio.current.pause()
      else void audio.current.play()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => { document.removeEventListener('visibilitychange', visibility); audio.current?.pause() }
  }, [])

  useEffect(() => { if (audio.current) audio.current.volume = volume; localStorage.setItem('speed-music-volume', String(volume)) }, [volume])

  const toggle = async () => {
    if (!audio.current) return
    if (playing) {
      audio.current.pause(); playingRef.current = false; setPlaying(false); localStorage.setItem('speed-music-enabled', 'false')
    } else {
      try {
        await audio.current.play()
        playingRef.current = true; setPlaying(true); setAudioError(false); localStorage.setItem('speed-music-enabled', 'true')
      } catch {
        setAudioError(true); playingRef.current = false; setPlaying(false)
      }
    }
  }

  return <div className={`music-control ${playing ? 'playing' : ''}`} aria-label="背景音樂控制">
    <audio ref={audio} src={`${import.meta.env.BASE_URL}audio/race-breeze.wav`} loop preload="auto" playsInline onError={() => { setAudioError(true); setPlaying(false); playingRef.current = false }}/>
    <button type="button" aria-pressed={playing} onClick={toggle} title="原創配樂：賽道晨風">
      <span aria-hidden="true">{playing ? '⏸️' : '🎵'}</span>
      <span>{playing ? '暫停音樂' : '開啟音樂'}</span>
    </button>
    {playing && <label><span>音量</span><input aria-label="背景音樂音量" type="range" min="0.05" max="0.5" step="0.01" value={volume} onChange={e => setVolume(Number(e.target.value))}/></label>}
    <small>{audioError ? '音樂載入失敗，請重新整理' : '原創配樂：賽道晨風'}</small>
  </div>
}

function Header({ view, goHome, goTeacher }: { view: string, goHome: () => void, goTeacher: () => void }) {
  return <header className="topbar">
    <MusicControl />
    <button className="brand" onClick={goHome} aria-label="回到關卡地圖"><span className="brand-mark">🚙</span><span><b>速率大冒險</b><small>六年級數學探險隊</small></span></button>
    <nav aria-label="主要選單">
      <button className={view === 'map' ? 'active' : ''} onClick={goHome}>學生闖關</button>
      <button className={view === 'teacher' ? 'active' : ''} onClick={goTeacher}>教師操作</button>
    </nav>
  </header>
}

function AdventureMap({ progress, openLevel }: { progress: ProgressMap, openLevel: (id: number) => void }) {
  const done = Object.values(progress).filter(p => p.completed).length
  return <main className="map-page">
    <section className="hero">
      <div><span className="eyebrow">準備好就出發</span><h1>沿著公路，找出速率的祕密！</h1><p>一次專心完成一個任務。答錯也沒關係，提示會陪你想清楚。</p></div>
      <RoadTripIllustration />
    </section>
    <section className="progress-strip" aria-label="總進度">
      <div><b>{done} / 6</b><span>完成關卡</span></div>
      <div className="progress-track"><span style={{ width: `${done / 6 * 100}%` }} /></div>
      <span>{done === 6 ? '太棒了，整趟冒險完成！' : `下一站：${LEVELS[Math.min(done, 5)].name}`}</span>
    </section>
    <section className="level-map" aria-label="闖關地圖">
      <div className="road-line" />
      {LEVELS.map((item, index) => {
        const unlocked = item.id === 1 || progress[item.id - 1]?.completed
        const p = progress[item.id]
        return <article key={item.id} className={`level-card ${item.color} ${index % 2 ? 'right' : 'left'} ${!unlocked ? 'locked' : ''}`}>
          <div className="level-pin"><span>{unlocked ? item.icon : '🔒'}</span><b>{item.id}</b></div>
          <div className="level-copy"><span className="level-label">第 {item.id} 關</span><h2>{item.name}</h2><p>{item.subtitle}</p>
            <div className="stars" aria-label={`${p.stars} 顆星`}>{[1,2,3].map(n => <span key={n} className={n <= p.stars ? 'earned' : ''}>★</span>)}</div>
          </div>
          <button disabled={!unlocked} onClick={() => openLevel(item.id)}>{p.completed ? '再練一次' : unlocked ? '開始挑戰' : '完成上一關後開放'}</button>
        </article>
      })}
    </section>
  </main>
}

function RoadTripIllustration() {
  return <svg className="hero-art" viewBox="0 0 480 250" role="img" aria-label="汽車、腳踏車與旅行公路插圖">
    <path d="M30 205C105 112 180 232 263 144S414 116 458 42" fill="none" stroke="#d9e4ef" strokeWidth="58" strokeLinecap="round"/>
    <path d="M30 205C105 112 180 232 263 144S414 116 458 42" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="16 15"/>
    <g transform="translate(118 132)"><rect width="84" height="37" rx="14" fill="#ef8b52"/><path d="M18 0l17-22h30L78 0" fill="#8fd2e8"/><circle cx="20" cy="38" r="10" fill="#2b4564"/><circle cx="65" cy="38" r="10" fill="#2b4564"/></g>
    <g transform="translate(286 82)" stroke="#4a7bdc" strokeWidth="5" fill="none"><circle cx="0" cy="25" r="17"/><circle cx="54" cy="25" r="17"/><path d="M0 25l20-27 17 27H0l11-17h28l15 17M20-2l-6-10"/></g>
    <circle cx="390" cy="42" r="24" fill="#ffd15c"/><path d="M0 226h480" stroke="#78c59a" strokeWidth="15"/><path d="M42 95l18-38 18 38zM405 183l20-45 20 45z" fill="#78c59a"/><path d="M60 94v32M425 182v36" stroke="#55766a" strokeWidth="8"/>
  </svg>
}

function LevelRouter({ level, count, teacherSession, progress, onFinish, goHome }: { level: number, count: number, teacherSession: boolean, progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void, goHome: () => void }) {
  const info = LEVELS[level - 1]
  const effectiveCount = level === 1 ? 3 : count
  return <main className="level-page">
    <div className="level-heading"><button className="back-button" onClick={goHome}>回到{teacherSession ? '教師台' : '地圖'}</button><div><span>{teacherSession ? (level === 1 ? '固定 3 題' : `教師自訂 ${count} 題`) : `第 ${level} 關`}</span><h1>{info.icon} {info.name}</h1></div><FormulaMini /></div>
    {level === 1 && <FormulaPuzzle count={effectiveCount} onFinish={onFinish} />}
    {level === 2 && <QuestionPractice key={`conversion-${count}`} maker={makeConversion} count={count} onFinish={onFinish} />}
    {level === 3 && <QuestionPractice key={`basic-${count}`} maker={makeBasic} count={count} onFinish={onFinish} />}
    {level === 4 && <QuestionPractice key={`average-${count}`} maker={makeAverage} count={count} onFinish={onFinish} />}
    {level === 5 && <QuestionPractice key={`application-${count}`} maker={makeApplication} count={count} onFinish={onFinish} />}
    {level === 6 && <UltimateChallenge progress={progress} onFinish={onFinish} />}
  </main>
}

function FormulaMini() { return <div className="formula-mini"><span>速率＝距離÷時間</span><span>距離＝速率×時間</span></div> }

function FormulaPuzzle({ count, onFinish }: { count: number, onFinish: (score: number, correct: number, total: number) => void }) {
  const total = count
  const [index, setIndex] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [target, setTarget] = useState<(typeof formulaTargets)[number]>(() => formulaTargets[0])
  const [bank, setBank] = useState<string[]>(() => shuffle([...formulaTargets[0].tokens]))
  const [answer, setAnswer] = useState<string[]>([])
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')

  const next = () => {
    if (index + 1 >= total) { setIndex(total); onFinish(Math.round(correct / total * 100), correct, total); return }
    const t = formulaTargets[(index + 1) % formulaTargets.length]
    setIndex(i => i + 1); setTarget(t); setBank(shuffle([...t.tokens])); setAnswer([]); setAttempts(0); setFirstResult(null); setStatus('idle')
  }
  if (index >= total) return <Completion score={Math.round(correct / total * 100)} correct={correct} total={total} retry={() => location.reload()} />
  const choose = (token: string, i: number) => { if (status === 'right' || status === 'solution') return; setAnswer(a => [...a, token]); setBank(b => b.filter((_, n) => n !== i)); setStatus('idle') }
  const remove = (token: string, i: number) => { setBank(b => [...b, token]); setAnswer(a => a.filter((_, n) => n !== i)); setStatus('idle') }
  const check = () => {
    const okay = answer.join('') === target.tokens.join('')
    if (firstResult === null) { setFirstResult(okay); if (okay) setCorrect(c => c + 1) }
    if (okay) { void playFeedbackSound('correct'); setStatus('right') }
    else { void playFeedbackSound('wrong'); setAttempts(a => a + 1); setStatus('wrong') }
  }
  return <section className="activity-card formula-puzzle">
    <ProgressDots current={index} total={total} />
    <div className="task-intro"><span className="mascot">🧠</span><div><h2>把字卡排成正確公式</h2><p>點一下字卡放進答案區；也可以點答案區的字卡拿回來。</p></div></div>
    <div className="formula-question"><span>任務</span><b>請拼出「{target.tokens[0]}」的公式</b></div>
    <div className="answer-slots" aria-label="公式答案區">
      {Array.from({ length: 5 }).map((_, i) => answer[i] ? <button key={`${answer[i]}-${i}`} onClick={() => remove(answer[i], i)}>{answer[i]}</button> : <span key={i}>?</span>)}
    </div>
    <div className="card-bank">{bank.map((t, i) => <button key={`${t}-${i}`} onClick={() => choose(t, i)}>{t}</button>)}</div>
    <Feedback status={status} attempts={attempts} hint1={target.hint} hint2={`看看三個量的關係：${target.tokens.join(' ')}`} />
    <div className="action-row">
      <button className="secondary" onClick={() => { setBank(shuffle([...target.tokens])); setAnswer([]); setStatus('idle') }}>重新排列</button>
      {status !== 'right' && status !== 'solution' && <button className="ghost" disabled={firstResult === null} onClick={() => { setAnswer([...target.tokens]); setBank([]); setStatus('solution') }}>{firstResult === null ? '先作答一次才能看解答' : '看完整解答'}</button>}
      {status === 'right' || status === 'solution' ? <button className="primary" onClick={next}>下一題</button> : <button className="primary" disabled={answer.length < 5} onClick={check}>檢查答案</button>}
    </div>
  </section>
}

function QuestionPractice({ maker, count, onFinish }: { maker: () => Question, count: number, onFinish: (score: number, correct: number, total: number) => void }) {
  const [questions] = useState(() => Array.from({ length: count }, maker))
  const [index, setIndex] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const question = questions[index]

  useEffect(() => { if (question) setUnit(question.units?.[0] || question.unit) }, [question])
  if (!question) return <Completion score={Math.round(correct / count * 100)} correct={correct} total={count} retry={() => location.reload()} />
  const check = () => {
    const okay = evaluateAnswer(input, unit, question)
    if (firstResult === null) { setFirstResult(okay); if (okay) setCorrect(c => c + 1) }
    if (okay) { void playFeedbackSound('correct'); setStatus('right') }
    else { void playFeedbackSound('wrong'); setAttempts(a => a + 1); setStatus('wrong') }
  }
  const next = () => {
    const finalCorrect = correct
    if (index + 1 >= count) onFinish(Math.round(finalCorrect / count * 100), finalCorrect, count)
    setIndex(i => i + 1); setInput(''); setAttempts(0); setFirstResult(null); setStatus('idle')
  }
  return <section className="activity-card question-practice">
    <ProgressDots current={index} total={count} />
    <div className="question-layout">
      <div className="question-main">
        <span className="category-chip">{question.category}</span>
        <h2>{question.prompt}</h2>
        {question.average && <AverageDiagram data={question.average} />}
        {question.visual && <MotionDiagram data={question.visual} />}
        <div className="answer-entry">
          {question.options ? <div className="option-grid">{question.options.map(o => <button key={o} className={input === o ? 'selected' : ''} onClick={() => setInput(o)}>{o}</button>)}</div> : <><label>我的答案<input inputMode="decimal" value={input} onChange={e => { setInput(e.target.value); setStatus('idle') }} placeholder="輸入數值" /></label><label>單位<select value={unit} onChange={e => setUnit(e.target.value)}>{question.units?.map(u => <option key={u}>{u}</option>)}</select></label></>}
        </div>
        <Feedback status={status} attempts={attempts} hint1={question.hint1} hint2={question.hint2} />
        {status === 'solution' && <SolutionSteps steps={question.steps} />}
        <div className="action-row">
          {status !== 'right' && status !== 'solution' && <button className="ghost" disabled={firstResult === null} onClick={() => setStatus('solution')}>{firstResult === null ? '先作答一次才能看解答' : '看完整解答'}</button>}
          {status === 'right' || status === 'solution' ? <button className="primary" onClick={next}>下一題</button> : <button className="primary" onClick={check} disabled={!input}>檢查答案</button>}
        </div>
      </div>
      <aside className="concept-note"><span>旅行筆記</span><b>先判斷要找什麼</b><p>再確認距離和時間的單位是否一致。平均速率要看整趟旅程。</p><div className="triangle-note"><span>距離</span><span>速率</span><span>時間</span></div></aside>
    </div>
  </section>
}

function AverageDiagram({ data, reveal = 4 }: { data: AverageData, reveal?: number }) {
  const slots = data.segments.flatMap((segment, si) => {
    const whole = Math.floor(segment.time)
    const parts = whole > 0 ? Array.from({ length: whole }, () => 1) : []
    if (segment.time - whole > 0.001) parts.push(segment.time - whole)
    return parts.map((duration, pi) => ({ ...segment, duration, key: `${si}-${pi}`, distance: segment.rest ? 0 : segment.speed * duration }))
  })
  const totalVisual = slots.reduce((s, x) => s + Math.max(x.distance, 15), 0)
  return <div className="average-visual" aria-label="平均速率橫向距離線段圖">
    <div className="diagram-title"><b>{data.title}</b><span>每格代表相同的 1 小時；休息格也算時間</span></div>
    <div className="time-row"><span className="row-label">時間</span><div>{slots.map((s, i) => <span key={s.key} style={{ flex: Math.max(s.distance,15) / totalVisual }}>{fmt(s.duration)} 小時</span>)}</div></div>
    <div className="distance-row"><span className="row-label">距離</span><div>{slots.map(s => <span key={s.key} className={s.color} style={{ flex: Math.max(s.distance,15) / totalVisual }}>{s.rest ? '休息 0 公里' : `${fmt(s.distance)} 公里`}</span>)}</div></div>
    {reveal >= 2 && <div className="diagram-summary"><span>總距離 <b>{fmt(data.distance)} 公里</b></span><span>總時間 <b>{fmt(data.time)} 小時</b></span></div>}
  </div>
}

function useAnimationProgress() {
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const startRef = useRef(0)
  const baseRef = useRef(0)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    startRef.current = performance.now()
    const tick = (now: number) => {
      const next = Math.min(1, baseRef.current + (now - startRef.current) / 5000)
      setProgress(next)
      if (next < 1) frame = requestAnimationFrame(tick); else { setPlaying(false); baseRef.current = 0 }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  const toggle = () => { if (playing) { baseRef.current = progress; setPlaying(false) } else { if (progress >= 1) { setProgress(0); baseRef.current = 0 } setPlaying(true) } }
  const replay = () => { setPlaying(false); setProgress(0); baseRef.current = 0; requestAnimationFrame(() => setPlaying(true)) }
  return { progress, playing, toggle, replay }
}

function MotionDiagram({ data }: { data: VisualData }) {
  const anim = useAnimationProgress()
  return <div className="motion-card">
    <svg viewBox="0 0 800 230" role="img" aria-label={`${data.type}移動線段圖`}>
      <path d="M70 178H730" stroke="#ccd8e5" strokeWidth="16" strokeLinecap="round"/><path d="M75 178H725" stroke="#fff" strokeWidth="3" strokeDasharray="18 16"/>
      <text x="70" y="215" textAnchor="middle">{data.startLabel}</text><text x="730" y="215" textAnchor="middle">{data.endLabel}</text>
      {data.agents.map((a, i) => { const x = 95 + (a.start + (a.end - a.start) * anim.progress) * 610; return <g key={a.name} transform={`translate(${x} ${72 + i * 54})`}><AgentFigure agent={a}/><text y="-34" textAnchor="middle" fill={a.color} fontWeight="800">{a.name}</text></g> })}
    </svg>
    <div className="motion-controls"><button onClick={anim.toggle}>{anim.playing ? '暫停' : anim.progress > 0 ? '繼續播放' : '播放動畫'}</button><button className="secondary" onClick={anim.replay}>重新播放</button><span>{data.note}</span></div>
  </div>
}

function AgentFigure({ agent }: { agent: AgentPath }) {
  const flip = agent.facing === 'left' ? -1 : 1
  if (agent.icon === 'car') return <g transform={`scale(${flip} 1)`}><rect x="-27" y="-18" width="54" height="27" rx="9" fill={agent.color}/><path d="M-14-18L-3-31H16L25-18" fill="#bde6ef"/><circle cx="-16" cy="11" r="7" fill="#33445e"/><circle cx="17" cy="11" r="7" fill="#33445e"/></g>
  return <g transform={`scale(${flip} 1)`}><circle cx="4" cy="-17" r="12" fill="#ffd1ad" stroke={agent.color} strokeWidth="3"/><path d="M14-18l9 5-9 3z" fill="#ef8b52"/><path d="M2-5L-3 14M-2 3l-16 8M-1 5l15 9M-3 14l-14 17M-3 14l15 17" stroke={agent.color} strokeWidth="7" strokeLinecap="round"/></g>
}

function Feedback({ status, attempts, hint1, hint2 }: { status: string, attempts: number, hint1: string, hint2: string }) {
  if (status === 'right') return <div className="feedback right"><b>答對了！</b><span>你的判斷很清楚，繼續前進。</span></div>
  if (status === 'solution') return <div className="feedback info"><b>完整解答</b><span>看懂每一步後，再到下一題試試看。</span></div>
  if (status === 'wrong' || attempts > 0) return <div className="feedback wrong"><b>再想一下</b><span>{attempts >= 2 ? hint2 : hint1}</span></div>
  return null
}

function SolutionSteps({ steps }: { steps: string[] }) { return <div className="solution-steps"><h3>逐步解題</h3>{steps.map((s, i) => <div key={i}><span>{i + 1}</span><p>{s}</p></div>)}</div> }
function ProgressDots({ current, total }: { current: number, total: number }) { return <div className="question-progress"><span>第 {current + 1} / {total} 題</span><div>{Array.from({ length: total }).map((_, i) => <i key={i} className={i < current ? 'done' : i === current ? 'current' : ''} />)}</div></div> }

function Completion({ score, correct, total, retry }: { score: number, correct: number, total: number, retry: () => void }) {
  return <section className="completion-card"><div className="badge-big">🏅</div><span className="eyebrow">關卡完成</span><h2>完成所有題目與訂正！</h2><div className="score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}><b>{score}%</b><span>首次答對率</span></div><p>第一次作答答對 {correct} 題／共 {total} 題。這份紀錄會加入最後的冒險稱號統計。</p><button className="primary" onClick={retry}>重新練習</button></section>
}

interface ChallengeRecord { question: Question, correct: boolean, input: string, unit: string }
function UltimateChallenge({ progress, onFinish }: { progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void }) {
  const [questions, setQuestions] = useState(() => Array.from({ length: 2 }, (_, i) => makeUltimateQuestion(i)))
  const [index, setIndex] = useState(0)
  const [records, setRecords] = useState<ChallengeRecord[]>([])
  const [baselineRecords, setBaselineRecords] = useState<ChallengeRecord[] | null>(null)
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState(questions[0].units?.[0] || questions[0].unit)
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const [bonusStarted, setBonusStarted] = useState(false)
  const q = questions[index]
  if (!q) {
    if (bonusStarted) return <BonusChallenge />
    return <ChallengeReport records={baselineRecords || records} progress={progress} onFinish={onFinish} onContinueBonus={() => setBonusStarted(true)} retryWrong={(wrong) => { if (!baselineRecords) setBaselineRecords(records); setQuestions(wrong); setIndex(0); setRecords([]); setInput(''); setUnit(wrong[0]?.units?.[0] || wrong[0]?.unit || ''); setAttempts(0); setFirstResult(null); setStatus('idle') }} />
  }
  const submit = () => {
    const okay = evaluateAnswer(input, unit, q)
    void playFeedbackSound(okay ? 'correct' : 'wrong')
    if (firstResult === null) setFirstResult(okay)
    if (okay) setStatus('right'); else { setAttempts(a => a + 1); setStatus('wrong') }
  }
  const next = (solution = false) => {
    const rec = { question: q, correct: firstResult === true && !solution, input, unit }
    setRecords(r => [...r, rec]); const nq = questions[index + 1]
    setIndex(i => i + 1); setInput(''); setUnit(nq?.units?.[0] || nq?.unit || ''); setAttempts(0); setFirstResult(null); setStatus('idle')
  }
  return <section className="activity-card challenge-card"><ProgressDots current={index} total={questions.length}/><div className="challenge-banner"><span>🏁</span><div><b>不提示題型</b><p>先讀懂問題，再決定要用哪個公式。</p></div></div><h2>{q.prompt}</h2>{q.average && <AverageDiagram data={q.average}/>} {q.visual && <MotionDiagram data={q.visual}/>}<div className="answer-entry">{q.options ? <div className="option-grid">{q.options.map(o=><button key={o} className={input===o?'selected':''} onClick={()=>setInput(o)}>{o}</button>)}</div> : <><label>我的答案<input inputMode="decimal" value={input} onChange={e=>setInput(e.target.value)}/></label><label>單位<select value={unit} onChange={e=>setUnit(e.target.value)}>{q.units?.map(u=><option key={u}>{u}</option>)}</select></label></>}</div><Feedback status={status} attempts={attempts} hint1={q.hint1} hint2={q.hint2}/>{status==='solution'&&<SolutionSteps steps={q.steps}/>}<div className="action-row">{status!=='right'&&status!=='solution'&&<button className="ghost" disabled={firstResult===null} onClick={()=>setStatus('solution')}>{firstResult===null?'先作答一次才能看解答':'看完整解答'}</button>}{status==='right'?<button className="primary" onClick={()=>next()}>下一題</button>:status==='solution'?<button className="primary" onClick={()=>next(true)}>下一題</button>:<button className="primary" disabled={!input} onClick={submit}>送出答案</button>}</div></section>
}

function ChallengeReport({ records, progress, onFinish, retryWrong, onContinueBonus }: { records: ChallengeRecord[], progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void, retryWrong: (q: Question[]) => void, onContinueBonus: () => void }) {
  const correct = records.filter(r => r.correct).length, challengeScore = Math.round(correct / records.length * 100)
  const prior = [1, 2, 3, 4, 5].map(id => progress[id]).filter(Boolean)
  const overallCorrect = prior.reduce((sum, item) => sum + item.firstCorrect, 0) + correct
  const overallTotal = prior.reduce((sum, item) => sum + item.firstTotal, 0) + records.length
  const score = overallTotal ? Math.round(overallCorrect / overallTotal * 100) : challengeScore
  const badge = rankForScore(score)
  const cats = Array.from(new Set(records.map(r => r.question.category))).map(cat => { const rs = records.filter(r => r.question.category === cat); return { cat, value: Math.round(rs.filter(r => r.correct).length / rs.length * 100) } })
  const wrong = records.filter(r => !r.correct)
  useEffect(() => onFinish(challengeScore, correct, records.length), [])
  return <section className="report-card"><div className="rank-badge"><span>{badge[0]}</span><div><small>冒險稱號</small><h2>{badge[1]}</h2></div></div><div className="report-score"><div className="score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}><b>{score}%</b><span>總答對率</span></div><div><h3>挑戰完成！</h3><p>所有關卡第一次作答共答對 {overallCorrect} 題／{overallTotal} 題。</p><small>訂正能幫助學會觀念；稱號只讀取每題第一次作答。</small></div></div><h3>終極挑戰各類題型正確率</h3><div className="category-stats">{cats.map(c=><div key={c.cat}><span>{c.cat}</span><div><i style={{width:`${c.value}%`}}/></div><b>{c.value}%</b></div>)}</div>{wrong.length>0?<><div className="focus-note"><b>需要加強</b><span>{Array.from(new Set(wrong.map(w=>w.question.category))).join('、')}。先看懂錯題步驟，再重新挑戰。</span></div><div className="wrong-list">{wrong.map((r,i)=><details key={r.question.id}><summary>錯題 {i+1}：{r.question.prompt}</summary><SolutionSteps steps={r.question.steps}/></details>)}</div><button className="primary" onClick={()=>retryWrong(wrong.map(w=>w.question))}>重新挑戰錯題</button></>:<div className="feedback right"><b>全部答對！</b><span>你已經能靈活運用速率概念。</span></div>}<div className="bonus-invite"><span aria-hidden="true">🛫</span><div><b>證書後加碼挑戰</b><p>還有一題「提早或延後出發」任務，完成後讓專屬飛機起飛！</p></div><button className="primary" onClick={onContinueBonus}>繼續挑戰</button></div></section>
}

function BonusChallenge() {
  const [question] = useState(() => makeApplication(4))
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState(question.units?.[0] || question.unit)
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const [finished, setFinished] = useState(false)
  if (finished) return <AirplaneCelebration />
  const submit = () => {
    const okay = evaluateAnswer(input, unit, question)
    void playFeedbackSound(okay ? 'correct' : 'wrong')
    if (firstResult === null) setFirstResult(okay)
    if (okay) setStatus('right'); else { setAttempts(value => value + 1); setStatus('wrong') }
  }
  return <section className="activity-card bonus-challenge"><div className="challenge-banner"><span>⏰</span><div><b>證書後加碼挑戰</b><p>仔細分清楚誰先出發、誰後出發。</p></div></div><span className="category-chip">{question.category}</span><h2>{question.prompt}</h2>{question.visual && <MotionDiagram data={question.visual}/>}<div className="answer-entry"><label>我的答案<input inputMode="decimal" value={input} onChange={e=>{setInput(e.target.value);if(status!=='solution')setStatus('idle')}} placeholder="輸入數值"/></label><label>單位<select value={unit} onChange={e=>setUnit(e.target.value)}>{question.units?.map(value=><option key={value}>{value}</option>)}</select></label></div><Feedback status={status} attempts={attempts} hint1={question.hint1} hint2={question.hint2}/>{status==='solution'&&<SolutionSteps steps={question.steps}/>}<div className="action-row">{status!=='right'&&status!=='solution'&&<button className="ghost" disabled={firstResult===null} onClick={()=>setStatus('solution')}>{firstResult===null?'先作答一次才能看解答':'看完整解答'}</button>}{status==='solution'?<button className="primary" onClick={()=>setStatus('idle')}>回到作答</button>:status==='right'?<button className="primary" onClick={()=>setFinished(true)}>完成加碼挑戰</button>:<button className="primary" disabled={!input} onClick={submit}>送出答案</button>}</div></section>
}

function AirplaneCelebration() {
  return <section className="airplane-finish"><span className="eyebrow">加碼挑戰完成</span><h2>飛向下一段數學旅程！</h2><p>你能分清楚提早與延後出發，也能用距離、時間和速率一步步推理。</p><svg viewBox="0 0 900 430" role="img" aria-label="穿越雲端的金屬立體飛機"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#cfeeff"/><stop offset=".55" stopColor="#edf8ff"/><stop offset="1" stopColor="#fbfdff"/></linearGradient><linearGradient id="planeBody" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffffff"/><stop offset=".16" stopColor="#91a6ba"/><stop offset=".31" stopColor="#f7fafc"/><stop offset=".48" stopColor="#6e8499"/><stop offset=".65" stopColor="#edf3f7"/><stop offset=".82" stopColor="#7f94a8"/><stop offset="1" stopColor="#d9e3eb"/></linearGradient><linearGradient id="wing" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#79a7ec"/><stop offset=".28" stopColor="#244f9e"/><stop offset=".55" stopColor="#6d98dc"/><stop offset=".78" stopColor="#173d80"/><stop offset="1" stopColor="#8fb5ed"/></linearGradient><linearGradient id="orangeMetal" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffd1a9"/><stop offset=".35" stopColor="#ef8b52"/><stop offset=".7" stopColor="#a94621"/><stop offset="1" stopColor="#f7a36f"/></linearGradient><radialGradient id="engineMetal" cx="35%" cy="30%"><stop stopColor="#fdfefe"/><stop offset=".35" stopColor="#a8b8c6"/><stop offset=".72" stopColor="#41596e"/><stop offset="1" stopColor="#172c3e"/></radialGradient><filter id="planeShadow" x="-20%" y="-30%" width="150%" height="180%"><feDropShadow dx="0" dy="16" stdDeviation="13" floodColor="#1d3d5e" floodOpacity=".32"/><feDropShadow dx="-5" dy="-4" stdDeviation="4" floodColor="#ffffff" floodOpacity=".7"/></filter></defs><rect width="900" height="430" rx="30" fill="url(#sky)"/><circle cx="760" cy="85" r="43" fill="#ffd76a" opacity=".9"/><g fill="#fff" opacity=".94"><path d="M40 310c10-42 72-47 94-14 29-41 101-24 102 27H40z"/><path d="M650 345c14-52 90-57 117-18 34-48 111-23 113 36H650z"/><path d="M80 95c8-30 53-34 70-8 21-30 73-14 74 24H80z"/></g><g className="plane-art" filter="url(#planeShadow)" transform="translate(185 105) rotate(-7 260 110)"><path d="M20 142c48-18 105-31 176-38L319 28c14-9 34-6 44 7l9 12-80 52c66-1 133 5 198 18l57 12c24 5 38 17 38 30s-17 24-43 25l-253 4-116 80c-14 10-34 7-44-7l-7-10 70-64-116-5-67 39c-11 6-25 3-32-8l-4-7 52-49-55-15z" fill="#455d73" opacity=".42"/><path d="M20 132c48-18 105-31 176-38L319 18c14-9 34-6 44 7l9 12-80 52c66-1 133 5 198 18l57 12c24 5 38 17 38 30s-17 24-43 25l-253 4-116 80c-14 10-34 7-44-7l-7-10 70-64-116-5-67 39c-11 6-25 3-32-8l-4-7 52-49-55-15z" fill="url(#planeBody)" stroke="#4d657b" strokeWidth="5"/><path d="M290 89l82-52-53-19-123 76zM289 178l-116 80-51-17 70-64z" fill="url(#wing)" stroke="#183e7d" strokeWidth="3"/><path d="M490 107l-20-47 39 7 38 52zM514 174l-27 39 39-3 32-37z" fill="url(#orangeMetal)" stroke="#9b4826" strokeWidth="3"/><g><ellipse cx="285" cy="181" rx="28" ry="20" fill="#334b60" opacity=".45"/><ellipse cx="285" cy="175" rx="28" ry="20" fill="url(#engineMetal)" stroke="#2d465d" strokeWidth="4"/><ellipse cx="285" cy="175" rx="11" ry="9" fill="#152a3b"/><ellipse cx="362" cy="180" rx="25" ry="18" fill="#334b60" opacity=".42"/><ellipse cx="362" cy="174" rx="25" ry="18" fill="url(#engineMetal)" stroke="#2d465d" strokeWidth="4"/><ellipse cx="362" cy="174" rx="10" ry="8" fill="#152a3b"/></g><g fill="#25445f" stroke="#d8f2ff" strokeWidth="2"><ellipse cx="383" cy="132" rx="13" ry="9"/><ellipse cx="420" cy="135" rx="13" ry="9"/><ellipse cx="457" cy="139" rx="13" ry="9"/></g><g fill="#eef7ff"><ellipse cx="379" cy="129" rx="4" ry="2.5"/><ellipse cx="416" cy="132" rx="4" ry="2.5"/><ellipse cx="453" cy="136" rx="4" ry="2.5"/></g><path d="M44 122c120-13 320-20 492 17" fill="none" stroke="#ffffff" strokeWidth="7" opacity=".72"/><path d="M44 148c150 22 336 25 492 2" fill="none" stroke="#4b6074" strokeWidth="5" opacity=".42"/><path d="M200 112c62-10 136-12 213-3" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="4 11" opacity=".8"/><path d="M522 126q36 8 52 22-24-2-51-5z" fill="#1c405d" stroke="#a9d9ee" strokeWidth="2"/></g><path d="M110 238c-45 3-72 19-91 42M122 260c-35 11-55 26-69 45" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".9"/></svg><div className="airplane-message"><span>✦</span><b>任務完成，金屬飛機已起飛！</b><span>✦</span></div></section>
}

function TeacherPanel({ clearProgress, count, setCount, openLevel }: { clearProgress: () => void, count: number, setCount: (count: number) => void, openLevel: (id: number) => void }) {
  const [type, setType] = useState<QuestionKind>('average')
  const [speed1, setSpeed1] = useState(60), [speed2, setSpeed2] = useState(50)
  const [time1, setTime1] = useState(3), [time2, setTime2] = useState(2), [distance, setDistance] = useState(300)
  const [direction, setDirection] = useState<'same'|'opposite'>('same')
  const [show, setShow] = useState(false), [step, setStep] = useState(0), [confirmClear, setConfirmClear] = useState(false)
  const question = useMemo(() => makeTeacherQuestion(type, speed1, speed2, time1, time2, distance, direction), [type,speed1,speed2,time1,time2,distance,direction])
  const randomize = () => { setSpeed1(pick([40,50,60,70,80])); setSpeed2(pick([30,40,50,60])); setTime1(pick([1,2,3,4])); setTime2(pick([1,2,3])); setDistance(pick([120,180,240,300])); setShow(false); setStep(0) }
  return <main className="teacher-page"><div className="teacher-title"><div><span className="eyebrow">教師操作模式</span><h1>速率教學控制台</h1><p>設定數值後，題目、圖像與算式會同步更新。</p></div><button className="secondary" onClick={()=>document.documentElement.requestFullscreen?.()}>全螢幕投影</button></div><section className="teacher-levels"><div><b>直接進入關卡</b><span>不受學生解鎖進度限制，並套用目前題數。</span></div>{LEVELS.map(l=><button key={l.id} onClick={()=>openLevel(l.id)}><span>{l.icon}</span>{l.name}</button>)}</section><div className="teacher-grid"><aside className="control-panel"><h2>題目設定</h2><label>題型<select value={type} onChange={e=>{setType(e.target.value as QuestionKind);setShow(false);setStep(0)}}><option value="formula">公式拼圖</option><option value="conversion">單位換算</option><option value="basic">基礎速率</option><option value="average">平均速率</option><option value="application">生活應用</option></select></label><div className="two-cols"><label>第一段速率<input type="number" min="1" value={speed1} onChange={e=>setSpeed1(Number(e.target.value))}/></label><label>第一段時間<input type="number" min="0.5" step="0.5" value={time1} onChange={e=>setTime1(Number(e.target.value))}/></label><label>第二段速率<input type="number" min="1" value={speed2} onChange={e=>setSpeed2(Number(e.target.value))}/></label><label>第二段時間<input type="number" min="0.5" step="0.5" value={time2} onChange={e=>setTime2(Number(e.target.value))}/></label></div><label>自訂距離<input type="number" min="1" value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label><label>行進方向<select value={direction} onChange={e=>setDirection(e.target.value as 'same'|'opposite')}><option value="same">同方向（面向相同）</option><option value="opposite">反方向（背對背）</option></select></label><label>每關題數<input type="number" min="1" max="5" value={count} onChange={e=>setCount(Math.max(1,Math.min(5,Number(e.target.value))))}/><small>每關最多 5 題，目前設定：{count} 題</small></label><button className="primary full" onClick={randomize}>隨機生成新題目</button><div className="danger-zone"><b>學習進度</b>{confirmClear?<><span>確定清除這台裝置的學生進度？</span><button onClick={()=>{clearProgress();setConfirmClear(false)}}>確定清除</button><button className="ghost" onClick={()=>setConfirmClear(false)}>取消</button></>:<button className="ghost" onClick={()=>setConfirmClear(true)}>清除進度</button>}</div></aside><section className="projection-card"><div className="projection-toolbar"><span>投影預覽</span><div><button className="secondary" onClick={()=>setShow(s=>!s)}>{show?'隱藏答案':'顯示答案'}</button><button className="secondary" onClick={()=>setStep(s=>Math.min(question.steps.length,s+1))}>揭曉下一步</button><button className="ghost" onClick={()=>{setShow(false);setStep(0)}}>重置題目</button></div></div><span className="category-chip">{question.category}</span><h2>{question.prompt}</h2>{question.average&&<AverageDiagram data={question.average} reveal={step}/>} {question.visual&&<MotionDiagram data={question.visual}/>} {step>0&&<SolutionSteps steps={question.steps.slice(0,step)}/>} {show&&<div className="teacher-answer"><span>答案</span><b>{typeof question.answer==='number'?fmt(question.answer):question.answer} {question.unit==='公式'?'':question.unit}</b></div>}</section></div></main>
}

function makeTeacherQuestion(type: QuestionKind, s1: number, s2: number, t1: number, t2: number, distance: number, direction: 'same'|'opposite'): Question {
  if (type === 'formula') return makeFormulaQuestion()
  if (type === 'conversion') { const answer=s1*1000/60; return {id:'teacher',kind:type,category:'單位換算',prompt:`把時速 ${s1} 公里換成分速幾公尺？`,answer,unit:'公尺／分',units:['公尺／分'],hint1:'公里先換公尺。',hint2:'小時再換分鐘。',steps:[`${s1}×1000＝${s1*1000}（公尺）`,`${s1*1000}÷60＝${fmt(answer)}`,`答：分速 ${fmt(answer)} 公尺`]}}
  if (type === 'basic') { const ans=distance/t1; return {id:'teacher',kind:type,category:'基礎速率',prompt:`一輛車 ${t1} 小時行駛 ${distance} 公里，平均速率是多少？`,answer:ans,unit:'公里／時',units:['公里／時'],hint1:'找每小時走多少。',hint2:'距離÷時間。',steps:[`${distance}÷${t1}＝${fmt(ans)}`,`答：時速 ${fmt(ans)} 公里`]}}
  if (type === 'average') { const segments:Segment[]=[{speed:s1,time:t1,color:'blue',label:'第一段'},{speed:s2,time:t2,color:'orange',label:'第二段'}]; const average=averageFromSegments('自訂兩段旅程',segments); const ans=average.distance/average.time; return {id:'teacher',kind:type,category:'平均速率',prompt:`第一段時速 ${s1} 公里，行駛 ${t1} 小時；第二段時速 ${s2} 公里，行駛 ${t2} 小時。平均速率是多少？`,answer:ans,unit:'公里／時',units:['公里／時'],hint1:'先算各段距離。',hint2:'總距離÷總時間。',steps:[`${s1}×${t1}＝${fmt(s1*t1)}（公里）`,`${s2}×${t2}＝${fmt(s2*t2)}（公里）`,`總距離：${fmt(average.distance)} 公里`,`總時間：${fmt(average.time)} 小時`,`${fmt(average.distance)}÷${fmt(average.time)}＝${fmt(ans)}`],average}}
  const diff=direction==='same'?Math.abs(s1-s2):s1+s2, ans=diff*t1
  const maxSpeed=Math.max(s1,s2)
  const visual:VisualData=direction==='same'?{type:'same',startLabel:'起點',endLabel:'前方',note:'同方向時，兩人的臉朝相同方向；位移長度依速率比例呈現。',agents:[{name:'甲',color:'#4a7bdc',start:0,end:.9*s1/maxSpeed,facing:'right',icon:'runner'},{name:'乙',color:'#ee8b4a',start:0,end:.9*s2/maxSpeed,facing:'right',icon:'runner'}]}:{type:'opposite',startLabel:'左側',endLabel:'右側',note:'反方向時，兩人背對背；位移長度依速率比例呈現。',agents:[{name:'甲',color:'#4a7bdc',start:.5,end:.5-.45*s1/maxSpeed,facing:'left',icon:'runner'},{name:'乙',color:'#ee8b4a',start:.5,end:.5+.45*s2/maxSpeed,facing:'right',icon:'runner'}]}
  return {id:'teacher',kind:type,category:direction==='same'?'同方向行進':'反方向行進',prompt:`甲、乙同時從同一地點${direction==='same'?'朝相同':'朝相反'}方向出發，速率分別是 ${s1} 與 ${s2} 公里／時。${t1} 小時後相距多少公里？`,answer:ans,unit:'公里',units:['公里'],hint1:'先算兩人各走多遠。',hint2:'依方向決定距離合併方式。',steps:[`${s1}×${t1}＝${fmt(s1*t1)}`,`${s2}×${t1}＝${fmt(s2*t1)}`,`${fmt(s1*t1)}${direction==='same'?'－':'＋'}${fmt(s2*t1)}＝${fmt(ans)}`,`答：相距 ${fmt(ans)} 公里`],visual}
}

function shuffle<T>(array: T[]) { for (let i=array.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[array[i],array[j]]=[array[j],array[i]]} return array }
