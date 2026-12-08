import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useState } from 'react'
import './styles.css'
import { api } from './api'
import { Icon, Notice, Panel } from './ui'

const Food = lazy(() => import('./food').then((module) => ({ default: module.Food })));
const Route = lazy(() => import('./route').then((module) => ({ default: module.Route })));
const Logic = lazy(() => import('./logic').then((module) => ({ default: module.Logic })));

const SUBJECTS = [
  { id: 'food', label: 'Phân loại món ăn', term: 'Food Classification', description: 'Thử ảnh mẫu hoặc tải ảnh lên để xem năm dự đoán của mô hình.' },
  { id: 'route', label: 'Tìm đường', term: 'Route Planning', description: 'Tìm đường tại Stanford và theo dõi các trạng thái thuật toán khảo sát.' },
  { id: 'logic', label: 'Suy luận logic', term: 'Logic', description: 'Kiểm tra công thức, giải câu đố và truy vấn cơ sở tri thức.' },
] as const;
const NAV = [{ id: 'home', label: 'Tổng quan' }, ...SUBJECTS] as const;
type Page = typeof NAV[number]['id'];
type Module = typeof SUBJECTS[number]['id'];
type Health = Record<Module, { ready: boolean }>;
type Connection = { phase: 'connecting' | 'unreachable' | 'disconnected' } | { phase: 'connected'; health: Health };
type Team = { instructor: string; group: string; students: string[] };

function currentPage(): Page {
  const value = location.hash.slice(1);
  return NAV.find((item) => item.id === value)?.id ?? 'home';
}

function Home({ team, connection }: { team?: Team; connection: Connection }) {
  return <>
    <section className="hero">
      <div className="hero-text">
        <span className="hero-course">CT223H · TRƯỜNG ĐẠI HỌC CẦN THƠ</span>
        <h1>Nền tảng<br />Trí tuệ nhân tạo</h1>
        <p>Nhận diện hình ảnh, tìm đường và suy luận logic qua ba phần trình diễn tương tác.</p>
        <button type="button" className="button hero-button" onClick={() => {
          const modules = document.getElementById('modules');
          modules?.focus({ preventScroll: true });
          modules?.scrollIntoView({ block: 'nearest' });
        }}>Chọn phần trình diễn <span aria-hidden="true">↓</span></button>
      </div>
      <div className="hero-visuals" aria-hidden="true">
        <div className="hero-tile hero-food"><img src="/assets-local/sample-images/pho.jpg" alt="" /><span>Ảnh món ăn</span></div>
        <div className="hero-tile hero-route"><div>● ━ ◆ ━ ■</div><span>Tuyến đường</span></div>
        <div className="hero-tile hero-logic"><div>P ∧ Q ⇒ R</div><span>Công thức logic</span></div>
      </div>
    </section>
    <h2 className="section-title" id="modules" tabIndex={-1}>Các phần trình diễn</h2>
    <div className="subject-grid">
      {SUBJECTS.map((subject) => <a href={`#${subject.id}`} className="subject" key={subject.id}>
        <div className="subject-top">
          <span className={`subject-icon ${subject.id}`}><Icon name={subject.id} /></span>
          {connection.phase === 'connected' && <span className={`module-state ${connection.health[subject.id].ready ? 'ready' : ''}`}>
            {connection.health[subject.id].ready ? 'Sẵn sàng' : 'Chưa sẵn sàng'}
          </span>}
        </div>
        <h3>{subject.label}</h3><span className="subject-line" lang="en">{subject.term}</span>
        <p>{subject.description}</p>
        <strong>Mở phần trình diễn <span aria-hidden="true">→</span></strong>
      </a>)}
    </div>
    <Panel title="Giới thiệu dự án" className="team-panel">
      <div className="team-row"><div><span>Học phần</span><strong>CT223H · Nền tảng Trí tuệ nhân tạo</strong></div>
        {team && <><div><span>Giảng viên hướng dẫn</span><strong>{team.instructor}</strong></div>
        <div><span>Nhóm sinh viên · {team.group}</span><strong>{team.students.join(' · ')}</strong></div></>}
      </div>
    </Panel>
  </>;
}

function App() {
  const [page, setPage] = useState(currentPage);
  const [generation, reset] = useState(0);
  const [connection, setConnection] = useState<Connection>({ phase: 'connecting' });
  const [team, setTeam] = useState<Team>();
  const [presenting, setPresenting] = useState(false);
  const [full, setFull] = useState(Boolean(document.fullscreenElement));
  const [error, setError] = useState('');
  useEffect(() => {
    const change = () => { setPage(currentPage()); window.scrollTo(0, 0); };
    const fullscreen = () => setFull(Boolean(document.fullscreenElement));
    window.addEventListener('hashchange', change);
    document.addEventListener('fullscreenchange', fullscreen);
    return () => {
      window.removeEventListener('hashchange', change);
      document.removeEventListener('fullscreenchange', fullscreen);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    let everConnected = false;
    async function update() {
      try {
        const health = await api<Health>('/api/health', undefined, controller.signal);
        if (controller.signal.aborted) return;
        if (!SUBJECTS.every(({ id }) => typeof health[id]?.ready === 'boolean')) throw new Error('Invalid health response');
        everConnected = true;
        setConnection({ phase: 'connected', health });
      } catch {
        if (!controller.signal.aborted) setConnection({ phase: everConnected ? 'disconnected' : 'unreachable' });
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(update, 8000);
      }
    }
    void update();
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, []);
  const connected = connection.phase === 'connected';
  useEffect(() => {
    if (!connected || team) return;
    const controller = new AbortController();
    void api<Team>('/assets-local/team.json', undefined, controller.signal).then(setTeam).catch(() => {});
    return () => controller.abort();
  }, [connected, team]);

  const health = connection.phase === 'connected' ? connection.health : undefined;
  const readyCount = SUBJECTS.filter(({ id }) => health?.[id].ready).length;
  const status = connection.phase === 'connecting' ? 'Đang kết nối' :
    connection.phase === 'unreachable' ? 'Chưa kết nối được' :
    connection.phase === 'disconnected' ? 'Đã mất kết nối' :
    readyCount === SUBJECTS.length ? 'Hệ thống sẵn sàng' : `${readyCount}/3 phần sẵn sàng`;

  async function toggleFull() {
    try {
      setError('');
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { setError('Trình duyệt chưa thể chuyển chế độ toàn màn hình.'); }
  }

  function togglePresentation() {
    setPresenting(!presenting);
    setError('');
    if (presenting && document.fullscreenElement) void toggleFull();
  }

  const activePage = NAV.find((item) => item.id === page);
  return <div className={`app ${presenting ? 'presentation' : ''}`}>
    <a className="skip-link" href="#content" onClick={(event) => {
      event.preventDefault();
      document.getElementById('content')?.focus();
    }}>Bỏ qua điều hướng</a>
    <aside className="sidebar">
      <a href="#home" className="brand" aria-label="AI Foundations · Tổng quan"><span className="brand-mark">AI</span>
        <span className="brand-text">AI Foundations<small>CT223H · Đại học Cần Thơ</small></span>
      </a>
      <nav aria-label="Điều hướng chính">
        {NAV.map((item) => <a href={`#${item.id}`} key={item.id} aria-current={page === item.id ? 'page' : undefined}
          aria-label={item.label} title={item.label}>
          <Icon name={item.id} size={22} /><span>{item.label}</span>
        </a>)}
      </nav>
      <div className="sidebar-footer" role="status" title={status}>
        <i className={readyCount === SUBJECTS.length ? 'online' : connected ? 'partial' : ''} /><span>{status}</span>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <span className="breadcrumb">{activePage?.label}</span>
        <div className="top-actions">
          <button className="subtle" onClick={() => { reset((value) => value + 1); setError(''); window.scrollTo(0, 0); }}><Icon name="reset" size={19} /> Đặt lại demo</button>
          <button className={`subtle ${presenting ? 'active' : ''}`} aria-pressed={presenting} onClick={togglePresentation}><Icon name="screen" size={19} /> {presenting ? 'Thoát trình chiếu' : 'Trình chiếu'}</button>
          <button className="subtle fullscreen-action" onClick={() => void toggleFull()}>{full ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</button>
        </div>
      </header>
      <main className="main" id="content" tabIndex={-1} key={generation}>
        {error && <Notice type="error">{error}</Notice>}
        {!connected && page !== 'home' && <Notice type={connection.phase === 'connecting' ? 'info' : 'error'}>
          {connection.phase === 'connecting' ? 'Đang kiểm tra kết nối đến dịch vụ.' : `${status}. Hệ thống sẽ tự kết nối lại.`}
        </Notice>}
        {page !== 'home' && health && !health[page].ready && <Notice>Phần này chưa sẵn sàng.</Notice>}
        {page === 'home' && <Home team={team} connection={connection} />}
        <Suspense fallback={<Notice>Đang tải phần trình diễn…</Notice>}>
          {page === 'food' && <Food connected={connected} ready={health?.food.ready ?? false} />}
          {page === 'route' && <Route ready={health?.route.ready ?? false} />}
          {page === 'logic' && <Logic ready={health?.logic.ready ?? false} />}
        </Suspense>
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
