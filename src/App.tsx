import { useEffect, useMemo, useRef, useState } from 'react'
import { averageFromSegments, evaluateAnswer, fmt, formulaTargets, makeApplication, makeAverage, makeBasic, makeConversion, makeFormulaQuestion, makeUltimateQuestion, pick, rankForScore } from './math'
import { playFeedbackSound } from './music'
import type { AgentPath, AverageData, ProgressMap, Question, QuestionKind, Segment, VisualData } from './types'

const LEVELS = [
  { id: 1, icon: '🧩', name: '公式拼圖', subtitle: '拼出三個速率公式', color: 'blue' },
  { id: 2, icon: '🔄', name: '單位換算', subtitle: '跨越單位轉換橋', color: 'green' },
  { id: 3, icon: '🚲', name: '基礎速率', subtitle: '選對公式再出發', color: 'orange' },
  { id: 4, icon: '🛣️', name: '平均速率', subtitle: '看懂每一段旅程', color: 'purple' },
  { id: 5, icon: '🧭', name: '生活應用', subtitle: '同方向、反方向與相遇', color: 'green' },
  { id: 6, icon: '🏆', name: '終極挑戰', subtitle: '3 題綜合大挑戰', color: 'orange' },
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
  const restartAdventure = () => { localStorage.removeItem('speed-adventure-progress'); setProgress(EMPTY_PROGRESS); setTeacherSession(false); setLevel(1); setView('map'); window.scrollTo({ top: 0 }) }

  return <div className="app-shell">
    <Header view={view} goHome={() => setView('map')} goTeacher={() => setView('teacher')} />
    {view === 'map' && <AdventureMap progress={progress} openLevel={openLevel} />}
    {view === 'teacher' && <TeacherPanel clearProgress={clearProgress} count={teacherCount} setCount={setTeacherCount} openLevel={openTeacherLevel} />}
    {view === 'level' && <LevelRouter level={level} count={teacherSession ? teacherCount : 5} teacherSession={teacherSession} progress={teacherSession ? EMPTY_PROGRESS : progress} onFinish={(score, correct, total) => { if (!teacherSession) finishLevel(level, score, correct, total) }} onRestart={restartAdventure} goHome={() => setView(teacherSession ? 'teacher' : 'map')} />}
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

function LevelRouter({ level, count, teacherSession, progress, onFinish, onRestart, goHome }: { level: number, count: number, teacherSession: boolean, progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void, onRestart: () => void, goHome: () => void }) {
  const info = LEVELS[level - 1]
  const effectiveCount = level === 1 ? 3 : count
  return <main className="level-page">
    <div className="level-heading"><button className="back-button" onClick={goHome}>回到{teacherSession ? '教師台' : '地圖'}</button><div><span>{teacherSession ? (level === 1 || level === 6 ? '固定 3 題' : `教師自訂 ${count} 題`) : `第 ${level} 關`}</span><h1>{info.icon} {info.name}</h1></div><FormulaMini /></div>
    {level === 1 && <FormulaPuzzle count={effectiveCount} onFinish={onFinish} onContinue={goHome} />}
    {level === 2 && <QuestionPractice key={`conversion-${count}`} maker={makeConversion} count={count} onFinish={onFinish} onContinue={goHome} />}
    {level === 3 && <QuestionPractice key={`basic-${count}`} maker={makeBasic} count={count} onFinish={onFinish} onContinue={goHome} />}
    {level === 4 && <QuestionPractice key={`average-${count}`} maker={makeAverage} count={count} onFinish={onFinish} onContinue={goHome} />}
    {level === 5 && <QuestionPractice key={`application-${count}`} maker={makeApplication} count={count} onFinish={onFinish} onContinue={goHome} />}
    {level === 6 && <UltimateChallenge progress={progress} onFinish={onFinish} onRestart={onRestart} />}
  </main>
}

function FormulaMini() { return <div className="formula-mini"><span>速率＝距離÷時間</span><span>距離＝速率×時間</span></div> }

const FORMULA_CARDS = ['速率', '距離', '時間', '×', '÷']

function FormulaPuzzle({ count, onFinish, onContinue }: { count: number, onFinish: (score: number, correct: number, total: number) => void, onContinue: () => void }) {
  const total = count
  const [index, setIndex] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [target, setTarget] = useState<(typeof formulaTargets)[number]>(() => formulaTargets[0])
  const [bank, setBank] = useState<string[]>(() => shuffle([...FORMULA_CARDS]))
  const [answer, setAnswer] = useState<string[]>([])
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const rhs: string[] = [...target.tokens.slice(2)]

  const next = () => {
    if (index + 1 >= total) { setIndex(total); onFinish(Math.round(correct / total * 100), correct, total); return }
    const t = formulaTargets[(index + 1) % formulaTargets.length]
    setIndex(i => i + 1); setTarget(t); setBank(shuffle([...FORMULA_CARDS])); setAnswer([]); setAttempts(0); setFirstResult(null); setStatus('idle')
  }
  if (index >= total) return <Completion score={Math.round(correct / total * 100)} correct={correct} total={total} onContinue={onContinue} />
  const choose = (token: string, i: number) => { if (status === 'right' || status === 'solution' || answer.length >= 3) return; setAnswer(a => [...a, token]); setBank(b => b.filter((_, n) => n !== i)); setStatus('idle') }
  const remove = (token: string, i: number) => { setBank(b => [...b, token]); setAnswer(a => a.filter((_, n) => n !== i)); setStatus('idle') }
  const check = () => {
    const okay = answer.join('') === rhs.join('')
    if (firstResult === null) { setFirstResult(okay); if (okay) setCorrect(c => c + 1) }
    if (okay) { void playFeedbackSound('correct'); setStatus('right') }
    else { void playFeedbackSound('wrong'); setAttempts(a => a + 1); setStatus('wrong') }
  }
  return <section className="activity-card formula-puzzle">
    <ProgressDots current={index} total={total} />
    <div className="task-intro"><span className="mascot">🧠</span><div><h2>把字卡排成正確公式</h2><p>點一下字卡放進答案區；也可以點答案區的字卡拿回來。</p></div></div>
    <div className="formula-question"><span>任務</span><b>完成「{target.tokens[0]}＝」後面的公式</b></div>
    <div className="formula-build-row">
      <b className="formula-prefix">{target.tokens[0]}＝</b>
      <div className="answer-slots" aria-label={`${target.tokens[0]}等號後面的公式答案區`}>
        {Array.from({ length: 3 }).map((_, i) => answer[i] ? <button key={`${answer[i]}-${i}`} onClick={() => remove(answer[i], i)}>{answer[i]}</button> : <span key={i}>?</span>)}
      </div>
    </div>
    <div className="card-bank">{bank.map((t, i) => <button key={`${t}-${i}`} onClick={() => choose(t, i)}>{t}</button>)}</div>
    <Feedback status={status} attempts={attempts} hint1={target.hint} hint2={`看看等號後面的關係：${rhs.join(' ')}`} />
    <div className="action-row">
      <button className="secondary" onClick={() => { setBank(shuffle([...FORMULA_CARDS])); setAnswer([]); setStatus('idle') }}>重新排列</button>
      {status !== 'right' && status !== 'solution' && <button className="solution-button" disabled={firstResult === null} onClick={() => { setAnswer([...rhs]); setBank(FORMULA_CARDS.filter(card => !rhs.includes(card))); setStatus('solution') }}>看完整解答</button>}
      {status === 'right' || status === 'solution' ? <button className="primary" onClick={next}>下一題</button> : <button className="primary" disabled={answer.length !== 3} onClick={check}>檢查答案</button>}
    </div>
  </section>
}

function QuestionPractice({ maker, count, onFinish, onContinue }: { maker: () => Question, count: number, onFinish: (score: number, correct: number, total: number) => void, onContinue: () => void }) {
  const [questions] = useState(() => makeUniqueQuestions(maker, count))
  const [index, setIndex] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const question = questions[index]

  useEffect(() => { if (question) setUnit(question.units?.[0] || question.unit) }, [question])
  if (!question) return <Completion score={Math.round(correct / count * 100)} correct={correct} total={count} onContinue={onContinue} />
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
          {status !== 'right' && status !== 'solution' && <button className="solution-button" disabled={firstResult === null} onClick={() => setStatus('solution')}>看完整解答</button>}
          {status === 'right' || status === 'solution' ? <button className="primary" onClick={next}>下一題</button> : <button className="primary" onClick={check} disabled={!input}>檢查答案</button>}
        </div>
      </div>
      <aside className="concept-note"><span>旅行筆記</span><b>先判斷要找什麼</b><p>再確認距離和時間的單位是否一致。平均速率要看整趟旅程。</p><div className="triangle-note"><span>距離</span><span>速率</span><span>時間</span></div></aside>
    </div>
  </section>
}

function AverageDiagram({ data }: { data: AverageData, reveal?: number }) {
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

function Completion({ score, correct, total, onContinue }: { score: number, correct: number, total: number, onContinue: () => void }) {
  return <section className="completion-card"><div className="badge-big">🏅</div><span className="eyebrow">關卡完成</span><h2>完成所有題目與訂正！</h2><div className="score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}><b>{score}%</b><span>首次答對率</span></div><p>第一次作答答對 {correct} 題／共 {total} 題。這份紀錄會加入最後的冒險稱號統計。</p><button className="primary" onClick={onContinue}>繼續冒險</button></section>
}

interface ChallengeRecord { question: Question, correct: boolean, input: string, unit: string }
function UltimateChallenge({ progress, onFinish, onRestart }: { progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void, onRestart: () => void }) {
  const [questions, setQuestions] = useState(() => Array.from({ length: 3 }, (_, i) => makeUltimateQuestion(i)))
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
    if (bonusStarted) return <BonusChallenge onRestart={onRestart} />
    return <ChallengeReport records={baselineRecords || records} progress={progress} onFinish={onFinish} onContinueBonus={() => setBonusStarted(true)} onRestart={onRestart} retryWrong={(wrong) => { if (!baselineRecords) setBaselineRecords(records); setQuestions(wrong); setIndex(0); setRecords([]); setInput(''); setUnit(wrong[0]?.units?.[0] || wrong[0]?.unit || ''); setAttempts(0); setFirstResult(null); setStatus('idle') }} />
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
  return <section className="activity-card challenge-card"><ProgressDots current={index} total={questions.length}/><div className="challenge-banner"><span>🏁</span><div><b>不提示題型</b><p>先讀懂問題，再決定要用哪個公式。</p></div></div><h2>{q.prompt}</h2>{q.average && <AverageDiagram data={q.average}/>} {q.visual && <MotionDiagram data={q.visual}/>}<div className="answer-entry">{q.options ? <div className="option-grid">{q.options.map(o=><button key={o} className={input===o?'selected':''} onClick={()=>setInput(o)}>{o}</button>)}</div> : <><label>我的答案<input inputMode="decimal" value={input} onChange={e=>setInput(e.target.value)}/></label><label>單位<select value={unit} onChange={e=>setUnit(e.target.value)}>{q.units?.map(u=><option key={u}>{u}</option>)}</select></label></>}</div><Feedback status={status} attempts={attempts} hint1={q.hint1} hint2={q.hint2}/>{status==='solution'&&<SolutionSteps steps={q.steps}/>}<div className="action-row">{status!=='right'&&status!=='solution'&&<button className="solution-button" disabled={firstResult===null} onClick={()=>setStatus('solution')}>看完整解答</button>}{status==='right'?<button className="primary" onClick={()=>next()}>下一題</button>:status==='solution'?<button className="primary" onClick={()=>next(true)}>下一題</button>:<button className="primary" disabled={!input} onClick={submit}>送出答案</button>}</div></section>
}

function ChallengeReport({ records, progress, onFinish, retryWrong, onContinueBonus, onRestart }: { records: ChallengeRecord[], progress: ProgressMap, onFinish: (score: number, correct: number, total: number) => void, retryWrong: (q: Question[]) => void, onContinueBonus: () => void, onRestart: () => void }) {
  const correct = records.filter(r => r.correct).length, challengeScore = Math.round(correct / records.length * 100)
  const prior = [1, 2, 3, 4, 5].map(id => progress[id]).filter(Boolean)
  const overallCorrect = prior.reduce((sum, item) => sum + item.firstCorrect, 0) + correct
  const overallTotal = prior.reduce((sum, item) => sum + item.firstTotal, 0) + records.length
  const score = overallTotal ? Math.round(overallCorrect / overallTotal * 100) : challengeScore
  const badge = rankForScore(score)
  const cats = Array.from(new Set(records.map(r => r.question.category))).map(cat => { const rs = records.filter(r => r.question.category === cat); return { cat, value: Math.round(rs.filter(r => r.correct).length / rs.length * 100) } })
  const wrong = records.filter(r => !r.correct)
  const [certificateIssued, setCertificateIssued] = useState(false)
  useEffect(() => onFinish(challengeScore, correct, records.length), [])
  return <section className="report-card">
    <div className="rank-badge"><span>{badge[0]}</span><div><small>冒險稱號</small><h2>{badge[1]}</h2></div></div>
    <div className="report-score"><div className="score-ring" style={{ '--score': `${score * 3.6}deg` } as React.CSSProperties}><b>{score}%</b><span>總答對率</span></div><div><h3>挑戰完成！</h3><p>所有關卡第一次作答共答對 {overallCorrect} 題／{overallTotal} 題。</p><small>訂正能幫助學會觀念；稱號只讀取每題第一次作答。</small></div></div>
    <h3>終極挑戰各類題型正確率</h3>
    <div className="category-stats">{cats.map(c=><div key={c.cat}><span>{c.cat}</span><div><i style={{width:`${c.value}%`}}/></div><b>{c.value}%</b></div>)}</div>
    {wrong.length>0?<><div className="focus-note"><b>需要加強</b><span>{Array.from(new Set(wrong.map(w=>w.question.category))).join('、')}。先看懂錯題步驟，再重新挑戰。</span></div><div className="wrong-list">{wrong.map((r,i)=><details key={r.question.id}><summary>錯題 {i+1}：{r.question.prompt}</summary><SolutionSteps steps={r.question.steps}/></details>)}</div><button className="primary" onClick={()=>retryWrong(wrong.map(w=>w.question))}>重新挑戰錯題</button></>:<div className="feedback right"><b>全部答對！</b><span>你已經能靈活運用速率概念。</span></div>}
    {!certificateIssued ? <div className="certificate-invite"><span aria-hidden="true">🎓</span><div><b>終極挑戰完成</b><p>你的學習成果已經準備好，點一下領取專屬證書。</p></div><button className="primary" onClick={()=>setCertificateIssued(true)}>頒發證書</button></div> : <><Certificate badge={badge} score={score} />{score < 60 ? <div className="retry-invite"><span aria-hidden="true">🚌</span><div><b>公車準備再次出發</b><p>再練習一次，把觀念想得更清楚，就能向速率單車手前進。</p></div><button className="primary" onClick={onRestart}>再挑戰一次</button></div> : <div className="bonus-invite"><span aria-hidden="true">🏁</span><div><b>最難額外挑戰</b><p>最後挑戰一題追及問題，完成後讓專屬飛機起飛！</p></div><button className="primary" onClick={onContinueBonus}>繼續挑戰</button></div>}</>}
  </section>
}

function Certificate({ badge, score }: { badge: [string, string], score: number }) {
  return <section className="certificate-card" aria-label="速率大冒險學習證書"><div className="certificate-corners"/><span className="certificate-label">CERTIFICATE</span><h3>速率大冒險學習證書</h3><p>頒發給完成六個關卡與終極挑戰的你</p><div className="certificate-rank"><span>{badge[0]}</span><b>{badge[1]}</b></div><div className="certificate-score">首次作答總答對率 <strong>{score}%</strong></div><div className="certificate-seal">速率<br/>達人</div></section>
}

function BonusChallenge({ onRestart }: { onRestart: () => void }) {
  const [question] = useState(() => makeApplication(3))
  const [input, setInput] = useState('')
  const [unit, setUnit] = useState(question.units?.[0] || question.unit)
  const [attempts, setAttempts] = useState(0)
  const [firstResult, setFirstResult] = useState<boolean | null>(null)
  const [status, setStatus] = useState<'idle'|'right'|'wrong'|'solution'>('idle')
  const [finished, setFinished] = useState(false)
  if (finished) return <AirplaneCelebration onRestart={onRestart} />
  const submit = () => {
    const okay = evaluateAnswer(input, unit, question)
    void playFeedbackSound(okay ? 'correct' : 'wrong')
    if (firstResult === null) setFirstResult(okay)
    if (okay) setStatus('right'); else { setAttempts(value => value + 1); setStatus('wrong') }
  }
  return <section className="activity-card bonus-challenge"><div className="challenge-banner"><span>🏁</span><div><b>最難額外挑戰</b><p>用三個基本公式逐步推理，不需要背新的追及公式。</p></div></div><span className="category-chip">{question.category}</span><h2>{question.prompt}</h2>{question.visual && <MotionDiagram data={question.visual}/>}<div className="answer-entry"><label>我的答案<input inputMode="decimal" value={input} onChange={e=>{setInput(e.target.value);if(status!=='solution')setStatus('idle')}} placeholder="輸入數值"/></label><label>單位<select value={unit} onChange={e=>setUnit(e.target.value)}>{question.units?.map(value=><option key={value}>{value}</option>)}</select></label></div><Feedback status={status} attempts={attempts} hint1={question.hint1} hint2={question.hint2}/>{status==='solution'&&<SolutionSteps steps={question.steps}/>}<div className="action-row">{status!=='right'&&status!=='solution'&&<button className="solution-button" disabled={firstResult===null} onClick={()=>setStatus('solution')}>看完整解答</button>}{status==='solution'?<button className="primary" onClick={()=>setStatus('idle')}>回到作答</button>:status==='right'?<button className="primary" onClick={()=>setFinished(true)}>完成加碼挑戰</button>:<button className="primary" disabled={!input} onClick={submit}>送出答案</button>}</div></section>
}

function AirplaneCelebration({ onRestart }: { onRestart: () => void }) {
  return <section className="airplane-finish">
    <span className="eyebrow">加碼挑戰完成</span>
    <h2>飛向下一段數學旅程！</h2>
    <p>你完成了最難的追及問題，也能用距離、時間和速率一步步推理。</p>
    <div className="model-sky" role="img" aria-label="一架寫實金屬飛機模型向右上方起飛">
      <span className="model-cloud cloud-one"/><span className="model-cloud cloud-two"/>
      <img className="model-plane-photo" src={`${import.meta.env.BASE_URL}images/airplane-model.png`} alt="寫實金屬飛機模型"/>
    </div>
    <div className="airplane-message"><span>✦</span><b>成為最厲害的速率機師，飛機已起飛</b><span>✦</span></div>
    <button className="primary restart-button" onClick={onRestart}>再來一次</button>
  </section>
}

type RateUnit = '公里／秒' | '公里／分' | '公里／時' | '公尺／秒' | '公尺／分' | '公尺／時' | '公分／秒' | '公分／分' | '公分／時'

const RATE_UNIT_DATA: Record<RateUnit, { label: string, distanceCm: number, timeSeconds: number }> = {
  '公里／秒': { label: '公里／秒', distanceCm: 100000, timeSeconds: 1 },
  '公里／分': { label: '公里／分鐘', distanceCm: 100000, timeSeconds: 60 },
  '公里／時': { label: '公里／小時', distanceCm: 100000, timeSeconds: 3600 },
  '公尺／秒': { label: '公尺／秒', distanceCm: 100, timeSeconds: 1 },
  '公尺／分': { label: '公尺／分鐘', distanceCm: 100, timeSeconds: 60 },
  '公尺／時': { label: '公尺／小時', distanceCm: 100, timeSeconds: 3600 },
  '公分／秒': { label: '公分／秒', distanceCm: 1, timeSeconds: 1 },
  '公分／分': { label: '公分／分鐘', distanceCm: 1, timeSeconds: 60 },
  '公分／時': { label: '公分／小時', distanceCm: 1, timeSeconds: 3600 },
}

const RATE_UNITS = Object.keys(RATE_UNIT_DATA) as RateUnit[]

function TeacherPanel({ clearProgress, count, setCount, openLevel }: { clearProgress: () => void, count: number, setCount: (count: number) => void, openLevel: (id: number) => void }) {
  const [type, setType] = useState<QuestionKind>('average')
  const [conversionFrom, setConversionFrom] = useState<RateUnit>('公里／時')
  const [conversionTo, setConversionTo] = useState<RateUnit>('公尺／分')
  const [speed1, setSpeed1] = useState(60), [speed2, setSpeed2] = useState(50)
  const [time1, setTime1] = useState(3), [time2, setTime2] = useState(2), [distance, setDistance] = useState(300)
  const [direction, setDirection] = useState<'same'|'opposite'>('same')
  const [show, setShow] = useState(false), [step, setStep] = useState(0), [confirmClear, setConfirmClear] = useState(false)
  const question = useMemo(() => makeTeacherQuestion(type, speed1, speed2, time1, time2, distance, direction, conversionFrom, conversionTo), [type,speed1,speed2,time1,time2,distance,direction,conversionFrom,conversionTo])
  const randomize = () => { setSpeed1(pick([40,50,60,70,80])); setSpeed2(pick([30,40,50,60])); setTime1(pick([1,2,3,4])); setTime2(pick([1,2,3])); setDistance(pick([120,180,240,300])); setShow(false); setStep(0) }
  const resetReveal = () => { setShow(false); setStep(0) }
  const setConversionValue = (value: number) => { setSpeed1(Math.max(1, Math.round(value))); resetReveal() }
  const adjustConversionValue = (delta: number) => { setSpeed1(current => Math.max(1, Math.round(current + delta))); resetReveal() }
  const rateUnitOptions = RATE_UNITS.map(unit=><option key={unit} value={unit}>{RATE_UNIT_DATA[unit].label}</option>)

  return <main className="teacher-page">
    <div className="teacher-title"><div><span className="eyebrow">教師操作模式</span><h1>速率教學控制台</h1><p>設定數值後，題目、圖像與算式會同步更新。</p></div><button className="secondary" onClick={()=>document.documentElement.requestFullscreen?.()}>全螢幕投影</button></div>
    <section className="teacher-levels"><div><b>直接進入關卡</b><span>不受學生解鎖進度限制，並套用目前題數。</span></div>{LEVELS.map(l=><button key={l.id} onClick={()=>openLevel(l.id)}><span>{l.icon}</span>{l.name}</button>)}</section>
    <div className="teacher-grid">
      <aside className="control-panel">
        <h2>題目設定</h2>
        <label>題型<select value={type} onChange={e=>{setType(e.target.value as QuestionKind);resetReveal()}}><option value="formula">公式拼圖</option><option value="conversion">單位換算</option><option value="basic">基礎速率</option><option value="average">平均速率</option><option value="application">生活應用</option></select></label>
        {type==='conversion' ? <div className="conversion-unit-panel">
          <div className="conversion-equation" role="group" aria-label="自訂速率換算等式">
            <div className="equation-side">
              <span className="equation-caption">左邊數值</span>
              <div className="equation-number">
                <span>（</span>
                <input aria-label="左邊數值" type="number" min="1" step="1" inputMode="numeric" value={speed1} onChange={e=>setConversionValue(Number(e.target.value))}/>
                <span>）</span>
                <span className="equation-arrows">
                  <button type="button" aria-label="增加左邊數值" onClick={()=>adjustConversionValue(1)}>▲</button>
                  <button type="button" aria-label="減少左邊數值" onClick={()=>adjustConversionValue(-1)}>▼</button>
                </span>
              </div>
              <label>左邊單位<select aria-label="左邊單位" value={conversionFrom} onChange={e=>{setConversionFrom(e.target.value as RateUnit);resetReveal()}}>{rateUnitOptions}</select></label>
            </div>
            <span className="equation-equals" aria-hidden="true">＝</span>
            <div className="equation-side">
              <span className="equation-caption">換算空格</span>
              <div className="equation-result" aria-label="換算答案空格">（　）</div>
              <label>右邊單位<select aria-label="右邊單位" value={conversionTo} onChange={e=>{setConversionTo(e.target.value as RateUnit);resetReveal()}}>{rateUnitOptions}</select></label>
            </div>
          </div>
          <button type="button" className="secondary full" onClick={()=>{setConversionFrom(conversionTo);setConversionTo(conversionFrom);resetReveal()}}>交換左右單位</button>
        </div> : <>
          <div className="two-cols">
            <label>第一段速率<input type="number" min="1" value={speed1} onChange={e=>setSpeed1(Number(e.target.value))}/></label>
            <label>第一段時間<input type="number" min="0.5" step="0.5" value={time1} onChange={e=>setTime1(Number(e.target.value))}/></label>
            <label>第二段速率<input type="number" min="1" value={speed2} onChange={e=>setSpeed2(Number(e.target.value))}/></label>
            <label>第二段時間<input type="number" min="0.5" step="0.5" value={time2} onChange={e=>setTime2(Number(e.target.value))}/></label>
          </div>
          <label>自訂距離<input type="number" min="1" value={distance} onChange={e=>setDistance(Number(e.target.value))}/></label>
          <label>行進方向<select value={direction} onChange={e=>setDirection(e.target.value as 'same'|'opposite')}><option value="same">同方向（面向相同）</option><option value="opposite">反方向（背對背）</option></select></label>
        </>}
        <label>每關題數<input type="number" min="1" max="5" value={count} onChange={e=>setCount(Math.max(1,Math.min(5,Number(e.target.value))))}/><small>每關最多 5 題，目前設定：{count} 題</small></label>
        <button className="primary full" onClick={randomize}>隨機生成新題目</button>
        <div className="danger-zone"><b>學習進度</b>{confirmClear?<><span>確定清除這台裝置的學生進度？</span><button onClick={()=>{clearProgress();setConfirmClear(false)}}>確定清除</button><button className="ghost" onClick={()=>setConfirmClear(false)}>取消</button></>:<button className="ghost" onClick={()=>setConfirmClear(true)}>清除進度</button>}</div>
      </aside>
      <section className="projection-card">
        <div className="projection-toolbar"><span>投影預覽</span><div><button className="secondary" onClick={()=>setShow(s=>!s)}>{show?'隱藏答案':'顯示答案'}</button><button className="secondary" onClick={()=>setStep(s=>Math.min(question.steps.length,s+1))}>揭曉下一步</button><button className="ghost" onClick={resetReveal}>重置題目</button></div></div>
        <span className="category-chip">{question.category}</span><h2>{question.prompt}</h2>
        {question.average&&<AverageDiagram data={question.average} reveal={step}/>} {question.visual&&<MotionDiagram data={question.visual}/>} {step>0&&<SolutionSteps steps={question.steps.slice(0,step)}/>} {show&&<div className="teacher-answer"><span>答案</span><b>{typeof question.answer==='number'?fmt(question.answer):question.answer} {question.unit==='公式'?'':question.unit}</b></div>}
      </section>
    </div>
  </main>
}

function rateUnitLongLabel(unit: RateUnit) {
  return RATE_UNIT_DATA[unit].label
}

function convertRate(value: number, from: RateUnit, to: RateUnit) {
  const source = RATE_UNIT_DATA[from], target = RATE_UNIT_DATA[to]
  return value * source.distanceCm * target.timeSeconds / source.timeSeconds / target.distanceCm
}

function formatRateValue(value: number) {
  if (Number.isInteger(value)) return String(value)
  if (Math.abs(value) >= .1) return String(Number(value.toFixed(1)))
  return value.toFixed(10).replace(/0+$/,'').replace(/\.$/,'')
}

function rateEqualitySymbol(value: number) {
  return Number(formatRateValue(value)) === value ? '＝' : '≈'
}

function timeUnitLabel(unit: string) {
  return unit === '時' ? '小時' : unit === '分' ? '分鐘' : '秒'
}

function teacherConversionSteps(value: number, from: RateUnit, to: RateUnit) {
  const [fromDistance,fromTime] = from.split('／'), [toDistance,toTime] = to.split('／')
  let currentValue=value, currentTime=fromTime
  const steps:string[]=[]
  if (fromDistance !== toDistance) {
    const distanceFactor=RATE_UNIT_DATA[from].distanceCm/RATE_UNIT_DATA[to].distanceCm
    const next=currentValue*distanceFactor
    const operation=distanceFactor>1?`×${Math.round(distanceFactor)}`:`÷${Math.round(1/distanceFactor)}`
    steps.push(`先換距離單位：${formatRateValue(currentValue)}${operation}${rateEqualitySymbol(next)}${formatRateValue(next)}（${toDistance}／${timeUnitLabel(currentTime)}）`)
    currentValue=next
  }
  const timeOrder=['秒','分','時']
  let currentIndex=timeOrder.indexOf(currentTime), targetIndex=timeOrder.indexOf(toTime)
  while (currentIndex!==targetIndex) {
    const towardSmaller=currentIndex>targetIndex
    const next=towardSmaller?currentValue/60:currentValue*60
    const nextIndex=currentIndex+(towardSmaller?-1:1)
    const nextTime=timeOrder[nextIndex]
    steps.push(`再換時間單位：${formatRateValue(currentValue)}${towardSmaller?'÷':'×'}60${rateEqualitySymbol(next)}${formatRateValue(next)}（${toDistance}／${timeUnitLabel(nextTime)}）`)
    currentValue=next; currentIndex=nextIndex; currentTime=nextTime
  }
  if (steps.length===0) steps.push('左右兩邊的距離單位與時間單位相同，不需要換算')
  steps.push(`答：（${fmt(value)}）${rateUnitLongLabel(from)}${rateEqualitySymbol(currentValue)}（${formatRateValue(currentValue)}）${rateUnitLongLabel(to)}`)
  return steps
}

function makeTeacherQuestion(type: QuestionKind, s1: number, s2: number, t1: number, t2: number, distance: number, direction: 'same'|'opposite', conversionFrom: RateUnit, conversionTo: RateUnit): Question {
  if (type === 'formula') return makeFormulaQuestion()
  if (type === 'conversion') { const answer=convertRate(s1,conversionFrom,conversionTo), shownAnswer=formatRateValue(answer); return {id:'teacher',kind:type,category:'單位換算',prompt:`（${fmt(s1)}）${rateUnitLongLabel(conversionFrom)}＝（　）${rateUnitLongLabel(conversionTo)}`,answer:shownAnswer,unit:conversionTo,units:[conversionTo],hint1:'先換距離單位，再依序換時間單位。',hint2:'公里、公尺、公分要一起換；小時、分鐘、秒也要一起換。',steps:teacherConversionSteps(s1,conversionFrom,conversionTo)}}
  if (type === 'basic') { const ans=distance/t1; return {id:'teacher',kind:type,category:'基礎速率',prompt:`一輛車 ${t1} 小時行駛 ${distance} 公里，平均速率是多少？`,answer:ans,unit:'公里／時',units:['公里／時'],hint1:'找每小時走多少。',hint2:'速率＝距離÷時間。',steps:['速率＝距離÷時間',`${distance}÷${t1}＝${fmt(ans)}（公里／時）`,`答：時速 ${fmt(ans)} 公里`]}}
  if (type === 'average') { const segments:Segment[]=[{speed:s1,time:t1,color:'blue',label:'第一段'},{speed:s2,time:t2,color:'orange',label:'第二段'}]; const average=averageFromSegments('自訂兩段旅程',segments); const d1=s1*t1,d2=s2*t2,ans=average.distance/average.time; return {id:'teacher',kind:type,category:'平均速率',prompt:`第一段時速 ${s1} 公里，行駛 ${t1} 小時；第二段時速 ${s2} 公里，行駛 ${t2} 小時。平均速率是多少？`,answer:ans,unit:'公里／時',units:['公里／時'],hint1:'先算各段距離。',hint2:'平均速率＝總距離÷總時間。',steps:[`第一段距離＝速率×時間：${s1}×${t1}＝${fmt(d1)}（公里）`,`第二段距離＝速率×時間：${s2}×${t2}＝${fmt(d2)}（公里）`,`總距離：${fmt(d1)}＋${fmt(d2)}＝${fmt(average.distance)}（公里）`,`總時間：${fmt(t1)}＋${fmt(t2)}＝${fmt(average.time)}（小時）`,'平均速率＝總距離÷總時間',`${fmt(average.distance)}÷${fmt(average.time)}＝${fmt(ans)}（公里／時）`,`答：平均時速 ${fmt(ans)} 公里`],average}}
  const diff=direction==='same'?Math.abs(s1-s2):s1+s2, ans=diff*t1
  const maxSpeed=Math.max(s1,s2)
  const visual:VisualData=direction==='same'?{type:'same',startLabel:'起點',endLabel:'前方',note:'同方向時，兩人的臉朝相同方向；位移長度依速率比例呈現。',agents:[{name:'甲',color:'#4a7bdc',start:0,end:.9*s1/maxSpeed,facing:'right',icon:'runner'},{name:'乙',color:'#ee8b4a',start:0,end:.9*s2/maxSpeed,facing:'right',icon:'runner'}]}:{type:'opposite',startLabel:'左側',endLabel:'右側',note:'反方向時，兩人背對背；位移長度依速率比例呈現。',agents:[{name:'甲',color:'#4a7bdc',start:.5,end:.5-.45*s1/maxSpeed,facing:'left',icon:'runner'},{name:'乙',color:'#ee8b4a',start:.5,end:.5+.45*s2/maxSpeed,facing:'right',icon:'runner'}]}
  const hourly=direction==='same'?Math.abs(s1-s2):s1+s2
  const relation=direction==='same'?`${Math.max(s1,s2)}－${Math.min(s1,s2)}`:`${s1}＋${s2}`
  return {id:'teacher',kind:type,category:direction==='same'?'同方向行進':'反方向行進',prompt:`甲、乙同時從同一地點${direction==='same'?'朝相同':'朝相反'}方向出發，速率分別是 ${s1} 與 ${s2} 公里／時。${t1} 小時後相距多少公里？`,answer:ans,unit:'公里',units:['公里'],hint1:direction==='same'?'先想每小時相差多少公里。':'先想每小時合計拉開多少公里。',hint2:'再用每小時的相差或合計距離乘以時間。',steps:[`${direction==='same'?'每小時相差':'每小時合計拉開'}：${relation}＝${fmt(hourly)}（公里）`,direction==='same'?'相距距離＝每小時相差距離×時間':'相距距離＝每小時合計距離×時間',`${fmt(hourly)}×${fmt(t1)}＝${fmt(ans)}（公里）`,`答：相距 ${fmt(ans)} 公里`],visual}
}

function makeUniqueQuestions(maker: () => Question, count: number) {
  const questions: Question[] = []
  const prompts = new Set<string>()
  for (let attempt = 0; questions.length < count && attempt < 500; attempt++) {
    const question = maker()
    const key = question.prompt.replace(/\s+/g, ' ').trim()
    if (prompts.has(key)) continue
    prompts.add(key)
    questions.push(question)
  }
  if (questions.length < count) throw new Error(`題庫不足：需要 ${count} 道不重複題目`)
  return questions
}

function shuffle<T>(array: T[]) { for (let i=array.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[array[i],array[j]]=[array[j],array[i]]} return array }
