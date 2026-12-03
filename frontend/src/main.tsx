import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useState } from 'react'
import './styles.css'
import { api, number } from './api'
import { Icon, Metric, Notice, Panel } from './ui'
const Food = lazy(() => import('./food').then((module) => ({ default: module.Food })))
const Route = lazy(() => import('./route').then((module) => ({ default: module.Route })))
const Logic = lazy(() => import('./logic').then((module) => ({ default: module.Logic })))

const NAV = [
  { id: 'home', label: 'Tổng quan' },
  { id: 'food', label: 'Phân loại món ăn' },
  { id: 'route', label: 'Route Planning' },
  { id: 'logic', label: 'Logic' },
] as const
type Page = typeof NAV[number]['id']
type Health = { status: string; food: { ready: boolean }; route: { ready: boolean }; logic: { ready: boolean } }
type Score = { score: number; total: number; extra: number; extraTotal: number; basic: number; hidden: number };
type Summary = { food: { epoch: number; top1: number } | null; route: Score | null; logic: Score | null };
type Team = { instructor: string; group: string; students: string[] }
const SUBJECTS = [
  { id: 'food', title: 'Phân loại ảnh món ăn', line: 'EfficientNet-B0 · Food-101', description: 'Thử một ảnh có sẵn hoặc tải ảnh của bạn để xem năm nhãn mô hình dự đoán.' },
  { id: 'route', title: 'Route Planning', line: 'Uniform Cost Search · A*', description: 'Tìm đường giữa các địa điểm Stanford và quan sát từng bước mở rộng trạng thái.' },
  { id: 'logic', title: 'Logic', line: 'Resolution · Knowledge Base', description: 'Kiểm tra bảng chân trị, giải câu đố và truy vấn cơ sở tri thức từ câu tiếng Anh.' },
] as const

function currentPage(): Page {
  const value = location.hash.slice(1);
  return NAV.find((item) => item.id === value)?.id ?? 'home';
}

function Home({ team, summary }: { team?: Team; summary?: Summary }) {
  return <>
    <section className="hero">
      <div className="hero-text">
        <span className="hero-course">CT223H · TRƯỜNG ĐẠI HỌC CẦN THƠ</span>
        <h1>Nền tảng<br />Trí tuệ nhân tạo</h1>
        <p>Trình diễn tương tác về học từ dữ liệu, tìm kiếm đường đi và suy luận logic.</p>
        <a className="button hero-button" href="#food">Bắt đầu trình diễn</a>
      </div>
      <div className="hero-photos" aria-label="Ảnh món ăn Food-101 trong báo cáo">
        <img src="/assets-local/sample-images/pho.jpg" alt="Phở" />
        <img src="/assets-local/sample-images/sushi.jpg" alt="Sushi" />
        <img src="/assets-local/sample-images/pizza.jpg" alt="Pizza" />
      </div>
    </section>
    <h2 className="section-title">Các phần trình diễn</h2>
    <div className="subject-grid">
      {SUBJECTS.map((subject) => <a href={`#${subject.id}`} className="subject" key={subject.id}>
        <span className={`subject-icon ${subject.id}`}><Icon name={subject.id} /></span>
        <h3>{subject.title}</h3><span className="subject-line">{subject.line}</span>
        <p>{subject.description}</p><strong>Mở demo</strong>
      </a>)}
    </div>
    {summary && <Panel title="Kết quả chạy cục bộ">
      <div className="metrics">
        {summary.food && <Metric title="Food-101 · Top-1 trên Test">{number(summary.food.top1 * 100)}%</Metric>}
        {summary.route && <Metric title="Route Planning · Grader">{number(summary.route.score)} / {number(summary.route.total)}</Metric>}
        {summary.logic && <Metric title="Logic · Grader">{number(summary.logic.score)} / {number(summary.logic.total)}</Metric>}
      </div>
    </Panel>}
    <Panel title="Thông tin báo cáo" className="team-panel">
      <div className="team-row"><div><span>Học phần</span><strong>Nền tảng Trí tuệ nhân tạo</strong></div>
        {team && <><div><span>Giảng viên hướng dẫn</span><strong>{team.instructor}</strong></div>
        <div><span>Nhóm sinh viên · {team.group}</span><strong>{team.students.join(' · ')}</strong></div></>}
      </div>
    </Panel>
  </>;
}

function App() {
  const [page, setPage] = useState(currentPage);
  const [generation, reset] = useState(0);
  const [health, setHealth] = useState<Health>();
  const [team, setTeam] = useState<Team>();
  const [summary, setSummary] = useState<Summary>();
  const [full, setFull] = useState(Boolean(document.fullscreenElement));
  const [error, setError] = useState('');
  useEffect(() => {
    const change = () => { setPage(currentPage()); window.scrollTo(0, 0); };
    const fullscreen = () => setFull(Boolean(document.fullscreenElement));
    window.addEventListener('hashchange', change);
    document.addEventListener('fullscreenchange', fullscreen);
    return () => { window.removeEventListener('hashchange', change); document.removeEventListener('fullscreenchange', fullscreen); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const update = () => api<Health>('/api/health', undefined, controller.signal).then(setHealth).catch(() => {
      if (!controller.signal.aborted) setHealth(undefined);
    });
    void update();
    const id = window.setInterval(update, 8000);
    void api<Team>('/assets-local/team.json', undefined, controller.signal).then(setTeam).catch(() => {});
    void api<Summary>('/assets-local/test-summary.json', undefined, controller.signal).then(setSummary).catch(() => {});
    return () => { window.clearInterval(id); controller.abort(); };
  }, []);

  const readyCount = health ? [health.food, health.route, health.logic].filter((item) => item.ready).length : 0;
  const toggleFull = async () => {
    try {
      setError('');
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setError('Trình duyệt không thể chuyển sang chế độ toàn màn hình.'); }
  };

  return <div className="app">
    <aside className="sidebar">
      <a href="#home" className="brand"><span className="brand-mark">AI</span><span>AI Foundations<small>CT223H · Đại học Cần Thơ</small></span></a>
      <nav aria-label="Điều hướng chính">
        {NAV.map((item) => <a href={`#${item.id}`} key={item.id} aria-current={page === item.id ? 'page' : undefined}>
          <Icon name={item.id} size={23} />{item.label}
        </a>)}
      </nav>
      <div className="sidebar-footer"><i className={readyCount ? 'online' : ''} />{health ? `${readyCount}/3 module sẵn sàng` : 'Đang kết nối hệ thống'}</div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <span className="breadcrumb">{NAV.find((item) => item.id === page)?.label}</span>
        <div className="top-actions">
          <button className="subtle" onClick={() => { reset((value) => value + 1); setError(''); }}><Icon name="reset" size={19} /> Đặt lại demo</button>
          <button className="subtle" onClick={() => void toggleFull()}><Icon name="screen" size={19} /> {full ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</button>
        </div>
      </header>
      <main className="main" id="content" key={generation}>
        {error && <Notice type="error">{error}</Notice>}
        {page === 'home' && <Home team={team} summary={summary} />}
        <Suspense fallback={<Notice>Đang tải phần trình diễn…</Notice>}>
          {page === 'food' && <Food ready={health?.food.ready ?? false} />}
          {page === 'route' && <Route />}
          {page === 'logic' && <Logic />}
        </Suspense>
        {(page === 'route' || page === 'logic') && summary?.[page] && (() => {
          const result = summary[page];
          return <Panel title="Kết quả bộ chấm cục bộ">
            <div className="metrics">
              <Metric title="Điểm bài tập">{number(result.score)} / {number(result.total)}</Metric>
              {result.extraTotal > 0 && <Metric title="Điểm cộng">{number(result.extra)} / {number(result.extraTotal)}</Metric>}
              {result.hidden > 0 && <Metric title="Phần hidden đã chạy">{result.hidden}</Metric>}
            </div>
            <p className="muted">Bộ chấm Stanford CS221 Spring 2025 chạy trên máy demo. Các phần hidden chỉ ghi nhận chạy trong giới hạn của bộ chấm.</p>
          </Panel>;
        })()}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
