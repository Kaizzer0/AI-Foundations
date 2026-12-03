import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MathText } from './math'
import { api, label, message, number } from './api'
import { Metric, Notice, Panel, Table, Tabs } from './ui'

type Coord = [number, number];
type Point = { id: string; coords: Coord; tags: string[]; mask?: string };
type Preset = { title: string; start: string; end: string; waypoints: string[] };
type Locations = { landmarks: Point[]; tags: string[]; presets: Preset[] };
type Network = { nodes: Coord[]; edges: [number, number][] };
type GridResult = { path: Coord[]; expanded: Coord[]; cost: number; edges: number; states: number; elapsed_ms: number };
type Result = { algorithm: string; heuristic: string | null; found: boolean; path: Point[]; expanded: Coord[];
  cost: number | null; edges: number; states: number; elapsed_ms: number; waypoint_indices: Record<string, number>;
  waypoint_tags: string[]; valid: boolean };
type Comparison = { ucs: Result; astar: Result };
type References = { grid: string[][]; gridFormula: string; gridExplanation: string; referenceRoutes: { cost: number; edges: number }[] };
type Topic = 'grid' | 'shortest' | 'waypoints' | 'astar';
const TOPICS: [Topic, string][] = [['grid', 'Grid City'], ['shortest', 'Shortest Paths'], ['waypoints', 'Unordered Waypoints'], ['astar', 'A* Search']];

function usePlayback(length: number) {
  const [step, setStep] = useState(length);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  useEffect(() => { setStep(length); setPlaying(false); }, [length]);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setStep((value) => Math.min(length, value + Math.max(1, Math.floor(length / 250)) * speed)), 45);
    return () => window.clearInterval(id);
  }, [playing, length, speed]);
  useEffect(() => { if (step >= length) setPlaying(false); }, [step, length]);
  return { step, playing, speed, setSpeed, finish: () => { setPlaying(false); setStep(length); },
    toggle: () => { if (step >= length) setStep(0); setPlaying(!playing); },
    next: () => { setPlaying(false); setStep((value) => value >= length ? 1 : value + 1); },
    reset: () => { setPlaying(false); setStep(0); } };
}

function Playback({ values, length }: { values: ReturnType<typeof usePlayback>; length: number }) {
  return <div className="playback">
    <div className="actions">
      <button className="secondary" disabled={!length} onClick={values.next}>Từng bước</button>
      <button className="secondary" disabled={!length} onClick={values.toggle}>{values.playing ? 'Tạm dừng' : values.step === 0 || values.step >= length ? 'Chạy mô phỏng' : 'Tiếp tục'}</button>
      <button className="secondary" disabled={!length} onClick={values.reset}>Đặt lại</button>
      <button className="secondary" disabled={!length} onClick={values.finish}>Hiện toàn bộ</button>
      <label className="speed">Tốc độ <input type="range" min={1} max={9} value={values.speed} onChange={(event) => values.setSpeed(Number(event.target.value))} /></label>
    </div>
    {length > 0 && <div className="trace-progress"><progress max={length} value={values.step} aria-label="Tiến độ mô phỏng" /><span>{number(values.step, 0)} / {number(length, 0)} trạng thái</span></div>}
  </div>;
}

function CampusMap({ network, landmarks, result, step }: { network?: Network; landmarks: Point[]; result?: Result; step: number }) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const traceLayer = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    if (!node.current || !network) return;
    const instance = L.map(node.current, { preferCanvas: true, scrollWheelZoom: true });
    map.current = instance;
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · Stanford CS221');
    const segments = network.edges.map(([a, b]) => [network.nodes[a], network.nodes[b]]);
    const base = L.polyline(segments, { color: '#98a9c0', opacity: .62, weight: 1.6, interactive: false }).addTo(instance);
    instance.fitBounds(base.getBounds(), { padding: [14, 14] });
    landmarks.forEach((point) => {
      const title = document.createElement('span');
      title.textContent = point.tags.filter((tag) => tag.startsWith('landmark=')).map(label).join(', ');
      L.circleMarker(point.coords, { radius: 3.3, color: '#536e9b', weight: 1, fillOpacity: .7 })
        .bindTooltip(title).addTo(instance);
    });
    traceLayer.current = L.layerGroup().addTo(instance);
    return () => { traceLayer.current = null; map.current = null; instance.remove(); };
  }, [network, landmarks]);
  useEffect(() => {
    if (result?.path.length && map.current) {
      map.current.fitBounds(L.latLngBounds(result.path.map((item) => item.coords)), { padding: [42, 42], maxZoom: 17 });
    }
  }, [result, network]);
  useEffect(() => {
    const layer = traceLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!result) return;
    const stride = Math.max(1, Math.ceil(step / 2000));
    for (let index = 0; index < step; index += stride) {
      L.circleMarker(result.expanded[index], { radius: 2, stroke: false, fillColor: '#729dff', fillOpacity: .5, interactive: false }).addTo(layer);
    }
    if (step < result.expanded.length || !result.path.length) return;
    L.polyline(result.path.map((point) => point.coords), { color: '#2458de', weight: 5, opacity: .95 }).addTo(layer);
    result.path.forEach((point, index) => {
      const waypoint = Object.entries(result.waypoint_indices).find(([, stepIndex]) => stepIndex === index);
      const boundary = index === 0 || index === result.path.length - 1;
      const color = index === 0 ? '#00845e' : boundary ? '#b13354' : waypoint ? '#e88d22' : '#2458de';
      const title = document.createElement('div');
      const name = point.tags.find((tag) => tag.startsWith('landmark='));
      const heading = document.createElement('strong');
      heading.textContent = name ? label(name) : `Vị trí ${index}`;
      title.append(heading);
      const info = document.createElement('p');
      info.textContent = `${point.coords.map((value) => value.toFixed(6)).join(', ')} · ${point.tags.join(' · ')}`;
      title.append(info);
      L.circleMarker(point.coords, { radius: boundary || waypoint ? 7 : 3, color: boundary || waypoint ? '#fff' : color,
        weight: 2, fillColor: color, fillOpacity: 1 }).bindPopup(title).addTo(layer);
    });
  }, [network, result, step]);
  return <div className="map" aria-label="Bản đồ tương tác khuôn viên Stanford" ref={node} />;
}

function GridMap({ result, step, m, n }: { result?: GridResult; step: number; m: number; n: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const coords = [[0, 0], [m, n], ...(result?.expanded ?? [])];
    const minX = Math.min(...coords.map(([x]) => x)) - 1, maxX = Math.max(...coords.map(([x]) => x)) + 1;
    const minY = Math.min(...coords.map(([, y]) => y)) - 1, maxY = Math.max(...coords.map(([, y]) => y)) + 1;
    const unit = Math.min((canvas.width - 54) / (maxX - minX), (canvas.height - 54) / (maxY - minY));
    const cx = (x: number) => canvas.width / 2 + (x - (minX + maxX) / 2) * unit;
    const cy = (y: number) => canvas.height / 2 - (y - (minY + maxY) / 2) * unit;
    ctx.fillStyle = '#f4f7fc'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d6dfef'; ctx.lineWidth = .7;
    for (let x = minX; x <= maxX; x++) { ctx.beginPath(); ctx.moveTo(cx(x), cy(minY)); ctx.lineTo(cx(x), cy(maxY)); ctx.stroke(); }
    for (let y = minY; y <= maxY; y++) { ctx.beginPath(); ctx.moveTo(cx(minX), cy(y)); ctx.lineTo(cx(maxX), cy(y)); ctx.stroke(); }
    for (const [x, y] of result?.expanded.slice(0, step) ?? []) {
      const side = Math.max(2, unit * .67); ctx.fillStyle = '#a9c3fa'; ctx.fillRect(cx(x) - side / 2, cy(y) - side / 2, side, side);
    }
    if (result && step >= result.expanded.length) {
      ctx.beginPath(); ctx.strokeStyle = '#1248ca'; ctx.lineWidth = Math.max(3, unit * .21);
      result.path.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(cx(x), cy(y)); else ctx.lineTo(cx(x), cy(y)); });
      ctx.stroke();
    }
    for (const [x, y, color] of [[0, 0, '#00845e'], [m, n, '#b13354']] as const) {
      ctx.beginPath(); ctx.fillStyle = color; ctx.arc(cx(x), cy(y), Math.max(4, Math.min(9, unit / 2)), 0, 2 * Math.PI); ctx.fill();
    }
  }, [result, step, m, n]);
  return <canvas className="grid-map" ref={ref} width={900} height={450} role="img" aria-label="Lưới Grid City với trạng thái UCS đã mở rộng" />;
}

function GridDemo({ references }: { references?: References }) {
  const [m, setM] = useState(4);
  const [n, setN] = useState(3);
  const [shown, setShown] = useState<Coord>([4, 3]);
  const [result, setResult] = useState<GridResult>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const playback = usePlayback(result?.expanded.length ?? 0);
  async function run(x: number, y: number) {
    setBusy(true); setError('');
    try {
      const value = await api<GridResult>('/api/route/grid', { m: x, n: y });
      setShown([x, y]); setResult(value);
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }
  useEffect(() => { void run(4, 3); }, []);
  return <>
    <div className="route-layout">
      <Panel title="Thiết lập lưới">
        <p>UCS xuất phát tại (0, 0). Chi phí mỗi hành động là <code>1 + max(x, 0)</code>.</p>
        <form onSubmit={(event) => { event.preventDefault(); void run(m, n); }}>
          <div className="form-row"><label>Hoành độ đích m<input type="number" min={0} max={12} value={m} required onChange={(event) => setM(Number(event.target.value))} /></label>
            <label>Tung độ đích n<input type="number" min={0} max={12} value={n} required onChange={(event) => setN(Number(event.target.value))} /></label></div>
          <button className="primary" disabled={busy}>{busy ? 'Đang tìm…' : 'Chạy UCS'}</button>
        </form>
        {error && <Notice type="error">{error}</Notice>}
        {result && <div className="metrics"><Metric title="Chi phí đường đi">{result.cost}</Metric><Metric title="Trạng thái mở rộng">{number(result.states, 0)}</Metric></div>}
        {references && <><div className="formula"><MathText latex={references.gridFormula} /></div><p className="muted">{references.gridExplanation}</p></>}
      </Panel>
      <Panel title="Mô phỏng mở rộng trạng thái">
        <GridMap result={result} step={playback.step} m={shown[0]} n={shown[1]} />
        <Playback values={playback} length={result?.expanded.length ?? 0} />
        <div className="legend"><span><i className="green" />Xuất phát</span><span><i className="pink" />Đích</span><span><i className="pale" />Đã mở rộng</span><span><i className="blue" />Đường đi</span></div>
      </Panel>
    </div>
    {references && <Panel title="Nhận định về UCS và đồ thị"><Table heads={['Nhận định', 'Kết quả', 'Giải thích']} rows={references.grid} /></Panel>}
  </>;
}

function StanfordDemo({ topic, locations, network, references }: {
  topic: Exclude<Topic, 'grid'>; locations: Locations; network?: Network; references?: References;
}) {
  const presetIndex = topic === 'shortest' ? 0 : 2;
  const fallback = locations.presets[presetIndex];
  const [start, setStart] = useState(fallback.start);
  const [end, setEnd] = useState(fallback.end);
  const [waypoints, setWaypoints] = useState(fallback.waypoints);
  const [draft, setDraft] = useState('');
  const [algorithm, setAlgorithm] = useState(topic === 'astar' ? 'astar' : 'ucs');
  const [heuristic, setHeuristic] = useState(topic === 'astar' ? 'no-waypoints' : 'straight-line');
  const [result, setResult] = useState<Result>();
  const [compare, setCompare] = useState<Comparison>();
  const [selected, setSelected] = useState(presetIndex);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const runController = useRef<AbortController | null>(null);
  const landmarks = useMemo(() => [...new Set(locations.landmarks.flatMap((item) => item.tags.filter((tag) => tag.startsWith('landmark='))))].sort(), [locations]);
  const playback = usePlayback(result?.expanded.length ?? 0);
  const current = { start, end, waypoints, algorithm, heuristic };
  const selectedExample = locations.presets[selected];
  const matchesExample = selectedExample && start === selectedExample.start && end === selectedExample.end &&
    [...waypoints].sort().join() === [...selectedExample.waypoints].sort().join();
  const ref = matchesExample ? references?.referenceRoutes[selected] : undefined;

  async function run(comparing = false, request = current) {
    runController.current?.abort();
    const ctl = new AbortController();
    runController.current = ctl;
    setBusy(true); setError(''); setCompare(undefined); setResult(undefined);
    try {
      if (comparing) {
        const answer = await api<Comparison>('/api/route/compare', request, ctl.signal);
        setCompare(answer); setResult(answer[request.algorithm === 'astar' ? 'astar' : 'ucs']);
      } else setResult(await api<Result>('/api/route/search', request, ctl.signal));
    } catch (err) { if (!ctl.signal.aborted) setError(message(err)); }
    finally { if (!ctl.signal.aborted) setBusy(false); }
  }
  useEffect(() => { void run(topic === 'astar'); return () => runController.current?.abort(); }, []);
  function choose(index: number) {
    const preset = locations.presets[index];
    setStart(preset.start); setEnd(preset.end); setWaypoints(preset.waypoints); setSelected(index);
    void run(topic === 'astar', { ...current, start: preset.start, end: preset.end, waypoints: preset.waypoints });
  }

  return <>
    <div className="route-layout">
      <Panel title="Cấu hình tuyến">
        <label>Tuyến mẫu<select value={selected} onChange={(event) => choose(Number(event.target.value))}>
          {locations.presets.map((item, index) => <option value={index} key={item.title}>{item.title}</option>)}
        </select></label>
        <form onSubmit={(event) => { event.preventDefault(); void run(); }}>
          <label>Điểm xuất phát<select value={start} onChange={(event) => setStart(event.target.value)}>
            {landmarks.map((tag) => <option key={tag} value={tag}>{label(tag)}</option>)}
          </select></label>
          <label>Thẻ đích<select value={end} onChange={(event) => setEnd(event.target.value)}>
            {locations.tags.map((tag) => <option key={tag} value={tag}>{label(tag)}</option>)}
          </select></label>
          <label>Điểm trung gian<select value={draft} onChange={(event) => setDraft(event.target.value)}>
            <option value="">Chọn waypoint</option>
            {landmarks.map((tag) => <option key={tag} value={tag}>{label(tag)}</option>)}
          </select></label>
          <button type="button" className="secondary" disabled={!draft || waypoints.includes(draft) || waypoints.length >= 5}
            onClick={() => { setWaypoints([...waypoints, draft]); setDraft(''); }}>Thêm waypoint</button>
          <div className="chips">{waypoints.map((tag) => <button type="button" key={tag} aria-label={`Xóa ${label(tag)}`}
            onClick={() => setWaypoints(waypoints.filter((item) => item !== tag))}>{label(tag)} ×</button>)}</div>
          <div className="form-row">
            <label>Thuật toán<select value={algorithm} onChange={(event) => setAlgorithm(event.target.value)}><option value="ucs">UCS</option><option value="astar">A*</option></select></label>
            <label>Heuristic<select value={heuristic} onChange={(event) => setHeuristic(event.target.value)}>
              <option value="straight-line">Đường chim bay</option><option value="no-waypoints">Bỏ qua waypoint</option></select></label>
          </div>
          <div className="actions"><button className="primary" disabled={busy}>{busy ? 'Đang tìm…' : 'Tìm đường'}</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => void run(true)}>So sánh UCS và A*</button></div>
        </form>
        {error && <Notice type="error">{error}</Notice>}
      </Panel>
      <Panel title="Bản đồ Stanford" extra={<span className="tag">Dữ liệu cục bộ</span>}>
        {!network && <Notice>Đang tải đồ thị bản đồ…</Notice>}
        <CampusMap network={network} landmarks={locations.landmarks} result={result} step={playback.step} />
        <Playback values={playback} length={result?.expanded.length ?? 0} />
        <div className="legend"><span><i className="green" />Xuất phát</span><span><i className="pink" />Đích</span><span><i className="orange" />Waypoint</span><span><i className="pale" />Đã mở rộng</span><span><i className="blue" />Tuyến</span></div>
      </Panel>
    </div>
    {result && <Panel title="Kết quả tìm đường">
      {result.found ? <>
        <div className="metrics"><Metric title="Quãng đường">{number(result.cost ?? 0)} m</Metric>
          <Metric title="Số cạnh">{result.edges}</Metric><Metric title="Trạng thái mở rộng">{number(result.states, 0)}</Metric>
          <Metric title="Thời gian tìm kiếm">{number(result.elapsed_ms)} ms</Metric></div>
        <p>Đích thực tế <strong>{label(result.path.at(-1)?.tags.find((tag) => tag.startsWith('landmark=')) ?? end)}</strong> ·
          {' '}{result.valid ? 'Tuyến hợp lệ theo dữ liệu bản đồ.' : 'Tuyến chưa thỏa điều kiện.'}</p>
        {ref && <p className="muted">Tham chiếu trong báo cáo {number(ref.cost)} m · {ref.edges} cạnh.</p>}
        {result.waypoint_tags.length > 0 && <Table heads={['Waypoint', 'Chỉ số trong tuyến', 'Bitmask sau khi ghé']}
          rows={result.waypoint_tags.map((tag) => {
            const index = result.waypoint_indices[tag];
            return [label(tag), index ?? '—', index == null ? '—' : result.path[index].mask];
          })} />}
        {result.waypoint_tags.length === 2 && <p className="muted">
          00 · Chưa ghé. 01 · {label(result.waypoint_tags[0])}. 10 · {label(result.waypoint_tags[1])}. 11 · Đã ghé cả hai.
        </p>}
      </> : <Notice type="error">Không tìm được tuyến thỏa các thẻ đích và waypoint đã chọn.</Notice>}
      {compare && <Table heads={['Thuật toán', 'Quãng đường', 'Số cạnh', 'Trạng thái', 'Thời gian', 'Hợp lệ']}
        rows={Object.values(compare).map((entry) => [entry.algorithm === 'astar' ? 'A*' : 'UCS', entry.cost == null ? '—' : `${number(entry.cost)} m`, entry.edges,
          number(entry.states, 0), `${number(entry.elapsed_ms)} ms`, entry.valid ? 'Có' : 'Không'])} />}
      {topic === 'astar' && <div className="formula"><MathText latex={String.raw`f(n)=g(n)+h(n)\qquad c^{\prime}(u,v)=c(u,v)+h(v)-h(u)`} /></div>}
      <p className="muted">{topic === 'astar' ? 'Thời gian A* gồm cả khởi tạo heuristic. Quãng đường lấy từ tổng khoảng cách cạnh của bản đồ.' : 'Điểm đến được xác định theo thẻ đích. Kết quả phụ thuộc vào thẻ và cạnh được lưu trong bản đồ.'}</p>
    </Panel>}
  </>;
}

export function Route() {
  const [topic, setTopic] = useState<Topic>('shortest');
  const [locations, setLocations] = useState<Locations>();
  const [network, setNetwork] = useState<Network>();
  const [references, setReferences] = useState<References>();
  const [error, setError] = useState('');
  useEffect(() => {
    const ctl = new AbortController();
    const fail = (err: unknown) => { if (!ctl.signal.aborted) setError(message(err)); };
    api<Locations>('/api/route/locations', undefined, ctl.signal).then(setLocations).catch(fail);
    api<Network>('/api/route/network', undefined, ctl.signal).then(setNetwork).catch(fail);
    api<References>('/assets-local/demo-reference.json', undefined, ctl.signal).then(setReferences).catch(() => {});
    return () => ctl.abort();
  }, []);
  return <>
    <div className="page-head"><h1>Route Planning</h1><p>Stanford CS221 Spring 2025 · Tìm đường bằng UCS và A*</p></div>
    <Tabs items={TOPICS} value={topic} onChange={setTopic} label="Bài toán tìm đường" />
    {error && <Notice type="error">{error}</Notice>}
    {topic === 'grid' ? <GridDemo references={references} /> : locations ?
      <StanfordDemo key={topic} topic={topic} locations={locations} network={network} references={references} /> :
      <Notice>Đang tải địa điểm Stanford…</Notice>}
  </>;
}
