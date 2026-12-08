import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MathText } from './math'
import { label, number } from './api'
import { Metric, Notice, Panel, Table, Tabs } from './ui'
import { useRequest } from './use-request'

type Coord = [number, number];
type Point = { id: string; coords: Coord; tags: string[]; mask?: string };
type Preset = { title: string; start: string; end: string; waypoints: string[] };
type Locations = { landmarks: Point[]; tags: string[]; presets: Preset[] };
type Network = { nodes: Coord[]; edges: [number, number][] };
type GridResult = { path: Coord[]; expanded: Coord[]; cost: number; edges: number; states: number; elapsed_ms: number };
type Result = {
  algorithm: string; found: boolean; path: Point[]; expanded: Coord[];
  cost: number | null; edges: number; states: number; elapsed_ms: number;
  waypoint_indices: Record<string, number>; waypoint_tags: string[]; valid: boolean;
};
type Comparison = { ucs: Result; astar: Result };
type Mode = 'ucs' | 'astar' | 'compare';
type Heuristic = 'straight-line' | 'no-waypoints';
type Config = { start: string; end: string; waypoints: string[]; mode: Mode; heuristic: Heuristic };
type Topic = 'grid' | 'shortest' | 'waypoints' | 'astar';
const TOPICS: [Topic, string][] = [
  ['grid', 'Tìm đường trên lưới'], ['shortest', 'Đường đi ngắn nhất'],
  ['waypoints', 'Tìm đường qua nhiều điểm'], ['astar', 'Tìm kiếm A*'],
];

function usePlayback(result?: { expanded: Coord[] }) {
  const length = result?.expanded.length ?? 0;
  const [step, setStep] = useState(length);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  useEffect(() => { setStep(length); setPlaying(false); }, [result, length]);
  useEffect(() => {
    if (!playing || !length) return;
    const id = window.setInterval(() => setStep((value) => Math.min(length, value + Math.max(1, Math.floor(length / 250)) * speed)), 45);
    return () => window.clearInterval(id);
  }, [playing, length, speed]);
  useEffect(() => { if (step >= length) setPlaying(false); }, [step, length]);
  return {
    step: Math.min(step, length), playing, speed, setSpeed,
    finish: () => { setPlaying(false); setStep(length); },
    toggle: () => {
      if (playing) setPlaying(false);
      else { if (step >= length) setStep(0); setPlaying(true); }
    },
    next: () => { setPlaying(false); setStep((value) => value >= length ? 1 : value + 1); },
    reset: () => { setPlaying(false); setStep(0); },
  };
}

function Playback({ values, length }: { values: ReturnType<typeof usePlayback>; length: number }) {
  if (!length) return null;
  return <div className="playback">
    <div className="actions">
      <button className="secondary" onClick={values.next} title="Xem một trạng thái tiếp theo">Từng bước</button>
      <button className="secondary" onClick={values.toggle}>{values.playing ? 'Tạm dừng' : values.step === 0 || values.step >= length ? 'Chạy mô phỏng' : 'Tiếp tục'}</button>
      <button className="secondary" onClick={values.reset} title="Quay về đầu mô phỏng">Đặt lại</button>
      <button className="primary" onClick={values.finish}>Hiển thị kết quả cuối</button>
      <label className="speed">Tốc độ <input type="range" min={1} max={9} value={values.speed} onChange={(event) => values.setSpeed(Number(event.target.value))} /></label>
    </div>
    <div className="trace-progress"><progress max={length} value={values.step} aria-label="Tiến độ mô phỏng" />
      <span>{number(values.step, 0)} / {number(length, 0)} trạng thái</span></div>
  </div>;
}

function MapLegend({ campus = false }: { campus?: boolean }) {
  return <div className="legend map-legend">
    <span><i className="green" />Xuất phát</span><span><i className="pink" />Điểm đến</span>
    {campus && <span><i className="orange" />Điểm trung gian</span>}
    <span><i className="pale" />Đã khảo sát</span><span><i className="blue" />Tuyến đường</span>
  </div>;
}

type MarkerKind = 'start' | 'end' | 'waypoint' | 'both';
const MARKERS = {
  start: { color: '#007654', symbol: '●', label: 'Xuất phát' },
  end: { color: '#a5294a', symbol: '■', label: 'Điểm đến' },
  waypoint: { color: '#a85616', symbol: '◆', label: 'Điểm trung gian' },
  both: { color: '#534693', symbol: '◎', label: 'Xuất phát và điểm đến' },
};

function mapMarker(layer: L.LayerGroup, point: Point, kind: MarkerKind, tag?: string) {
  const marker = MARKERS[kind];
  const name = tag ?? point.tags.find((item) => item.startsWith('landmark=')) ?? point.tags.find((item) => item.startsWith('amenity=')) ?? point.id;
  const title = marker.label + ' · ' + label(name);
  const symbol = document.createElement('span');
  symbol.textContent = marker.symbol;
  symbol.style.color = marker.color;
  symbol.setAttribute('aria-hidden', 'true');
  const popup = document.createElement('div');
  const heading = document.createElement('strong');
  heading.textContent = title;
  popup.append(heading, document.createElement('br'), point.coords.map((value) => value.toFixed(6)).join(', '));
  const tooltip = document.createElement('span');
  tooltip.textContent = title;
  L.marker(point.coords, {
    icon: L.divIcon({ className: 'map-pin', html: symbol, iconSize: [25, 25] }),
    title, alt: title,
  }).bindTooltip(tooltip).bindPopup(popup).addTo(layer);
}

function CampusMap({ network, landmarks, config, result, step }: {
  network: Network; landmarks: Point[]; config: Config; result?: Result; step: number;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const traceLayer = useRef<L.LayerGroup | null>(null);
  const pinLayer = useRef<L.LayerGroup | null>(null);
  const showFinal = Boolean(result && step >= result.expanded.length);
  useEffect(() => {
    if (!node.current) return;
    const instance = L.map(node.current, { preferCanvas: true, scrollWheelZoom: false, zoomControl: false });
    map.current = instance;
    L.control.zoom({ zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(instance);
    instance.attributionControl.setPrefix(false);
    instance.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · Stanford CS221');
    const segments = network.edges.map(([a, b]) => [network.nodes[a], network.nodes[b]]);
    const base = L.polyline(segments, { color: '#8399b7', opacity: .72, weight: 1.7, interactive: false }).addTo(instance);
    instance.fitBounds(base.getBounds(), { padding: [14, 14] });
    traceLayer.current = L.layerGroup().addTo(instance);
    routeLayer.current = L.layerGroup().addTo(instance);
    pinLayer.current = L.layerGroup().addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false, debounceMoveend: true }));
    observer.observe(node.current);
    return () => {
      observer.disconnect();
      traceLayer.current = null; routeLayer.current = null; pinLayer.current = null; map.current = null;
      instance.remove();
    };
  }, [network]);
  useEffect(() => {
    if (result?.path.length && map.current) {
      map.current.fitBounds(L.latLngBounds(result.path.map((item) => item.coords)), { padding: [36, 36], maxZoom: 17, animate: false });
    }
  }, [result, network]);
  useEffect(() => {
    const layer = pinLayer.current;
    if (!layer) return;
    layer.clearLayers();
    const forTag = (tag: string) => landmarks.find((point) => point.tags.includes(tag));
    const start = forTag(config.start);
    const end = showFinal ? result?.path.at(-1) ?? forTag(config.end) : forTag(config.end);
    const unique = new Map<string, Point>();
    for (const tag of config.waypoints) {
      const index = showFinal ? result?.waypoint_indices[tag] : undefined;
      const point = index == null ? forTag(tag) : result?.path[index];
      if (point && point.id !== start?.id && point.id !== end?.id) unique.set(point.id, point);
    }
    unique.forEach((point) => mapMarker(layer, point, 'waypoint'));
    if (start) mapMarker(layer, start, start.id === end?.id ? 'both' : 'start', config.start);
    if (end && end.id !== start?.id) mapMarker(layer, end, 'end', config.end.startsWith('landmark=') ? config.end : undefined);
  }, [config, landmarks, network, result, showFinal]);
  useEffect(() => {
    const layer = traceLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!result || showFinal && result.found) return;
    const stride = Math.max(1, Math.ceil(step / 1500));
    for (let index = 0; index < step; index += stride) {
      L.circleMarker(result.expanded[index], { radius: 2.6, stroke: false, fillColor: '#467bd9', fillOpacity: .67, interactive: false }).addTo(layer);
    }
  }, [network, result, showFinal, step]);
  useEffect(() => {
    const layer = routeLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showFinal || !result?.path.length) return;
    const coords = result.path.map((point) => point.coords);
    L.polyline(coords, { color: '#fff', weight: 9, interactive: false }).addTo(layer);
    L.polyline(coords, { color: '#1748bf', weight: 5.5, opacity: 1 }).addTo(layer);
    result.path.slice(1, -1).forEach((point, index) => {
      const title = document.createElement('span');
      title.textContent = `Vị trí ${index + 1} · ${point.coords.map((value) => value.toFixed(6)).join(', ')}`;
      L.circleMarker(point.coords, { radius: 4, stroke: false, fillOpacity: .08 }).bindPopup(title).addTo(layer);
    });
  }, [network, result, showFinal]);
  return <div className="map" role="region" aria-label="Bản đồ tương tác khuôn viên Stanford" ref={node} />;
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
    const radius = Math.max(4, Math.min(9, unit / 2));
    ctx.fillStyle = m === 0 && n === 0 ? '#534693' : '#007654';
    ctx.beginPath(); ctx.arc(cx(0), cy(0), radius, 0, 2 * Math.PI); ctx.fill();
    if (m !== 0 || n !== 0) {
      ctx.fillStyle = '#a5294a';
      ctx.fillRect(cx(m) - radius, cy(n) - radius, 2 * radius, 2 * radius);
    }
  }, [result, step, m, n]);
  return <canvas className="grid-map" ref={ref} width={900} height={450} role="img" aria-label="Tìm đường trên lưới và các trạng thái UCS đã khảo sát" />;
}

const GRID_OBSERVATIONS = [
  ['UCS có thể dừng trên lưới vô hạn', 'Chỉ có hữu hạn chuỗi bước với chi phí không vượt chi phí đích vì mỗi bước tốn ít nhất 1.'],
  ['UCS có thể khảo sát tọa độ âm', 'Một số trạng thái ngoài hình chữ nhật từ điểm đầu tới đích có chi phí tích lũy thấp.'],
  ['Các trạng thái đã khảo sát có chi phí không vượt chi phí đích tối ưu', 'UCS lấy trạng thái có chi phí tích lũy nhỏ nhất ra trước.'],
  ['Thêm cạnh có thể giữ nguyên hoặc giảm chi phí tối ưu', 'Các đường đi cũ vẫn còn hợp lệ.'],
  ['Giảm chi phí cạnh có thể chưa đổi đường tối ưu', 'Cạnh đó có thể nằm ngoài các tuyến khả thi tới đích.'],
  ['Tăng tất cả chi phí cạnh có thể đổi đường tối ưu', 'Đường nhiều cạnh chịu mức tăng tổng chi phí lớn hơn.'],
];

function GridDemo({ ready }: { ready: boolean }) {
  const [m, setM] = useState('4');
  const [n, setN] = useState('3');
  const request = useRequest<GridResult>();
  const result = request.result;
  const playback = usePlayback(result);
  const canSearch = [m, n].every((value) => value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 12);
  useEffect(() => {
    if (ready && canSearch) void request.run('/api/route/grid', { m: Number(m), n: Number(n) });
    else request.clear();
  }, [ready]);
  return <div className="route-layout">
    <Panel title="Thiết lập lưới">
      <p>UCS tìm đường từ (0, 0) tới tọa độ bạn chọn.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (ready && canSearch && !request.busy) void request.run('/api/route/grid', { m: Number(m), n: Number(n) });
      }}>
        <div className="form-row">
          <label>Hoành độ đích m<input type="number" min={0} max={12} value={m} required
            onChange={(event) => { request.clear(); setM(event.target.value); }} /></label>
          <label>Tung độ đích n<input type="number" min={0} max={12} value={n} required
            onChange={(event) => { request.clear(); setN(event.target.value); }} /></label>
        </div>
        <button className="primary" disabled={!ready || !canSearch || request.busy}>{request.busy ? 'Đang tìm đường…' : 'Chạy UCS'}</button>
      </form>
      {request.error && <Notice type="error">{request.error}</Notice>}
      <details className="secondary-details"><summary>Chi tiết thuật toán</summary>
        <p>Chi phí mỗi bước từ hoành độ x là <code>1 + max(x, 0)</code>.</p>
        <div className="formula"><MathText latex={String.raw`C^* = n + \frac{m(m+1)}{2}`} /></div>
        <p>Với đích không âm, đi Bắc n bước tại x = 0 rồi đi Đông m bước cho chi phí tối ưu.</p>
        <Table heads={['Nhận định', 'Giải thích']} rows={GRID_OBSERVATIONS} />
      </details>
    </Panel>
    <Panel title="Mô phỏng tìm đường trên lưới">
      {result && <div className="metrics"><Metric title="Chi phí đường đi">{number(result.cost)}</Metric>
        <Metric title="Số trạng thái đã khảo sát">{number(result.states, 0)}</Metric>
        <Metric title="Thời gian tìm kiếm">{number(result.elapsed_ms)} ms</Metric></div>}
      <GridMap result={result} step={playback.step} m={canSearch ? Number(m) : 0} n={canSearch ? Number(n) : 0} />
      <MapLegend />
      <Playback values={playback} length={result?.expanded.length ?? 0} />
    </Panel>
  </div>;
}

function RouteResult({ result }: { result: Result }) {
  if (!result.found) return <Notice>Không tìm được tuyến thỏa điểm đến và các điểm trung gian đã chọn.</Notice>;
  return <div className="route-result">
    <h3>Kết quả tìm đường</h3>
    <div className="metrics">
      <Metric title="Quãng đường">{result.cost == null ? '—' : `${number(result.cost)} m`}</Metric>
      <Metric title="Số trạng thái đã khảo sát">{number(result.states, 0)}</Metric>
      <Metric title="Thời gian tìm kiếm">{number(result.elapsed_ms)} ms</Metric>
    </div>
    {!result.valid && <Notice type="error">Tuyến tìm được chưa thỏa các điểm đã chọn.</Notice>}
  </div>;
}

function RouteStops({ result, end }: { result: Result; end: string }) {
  const destination = result.path.at(-1);
  const name = end.startsWith('landmark=') ? end : destination?.tags.find((tag) => tag.startsWith('landmark=')) ?? end;
  const visited = Object.entries(result.waypoint_indices).sort(([, a], [, b]) => a - b).map(([tag]) => label(tag));
  return <div className="route-stops">
    <p>Điểm đến tìm được <strong>{label(name)}</strong></p>
    {visited.length > 0 && <p>Điểm trung gian đã đi qua <strong>{visited.join(' → ')}</strong></p>}
  </div>;
}

function ComparisonPanel({ comparison }: { comparison: Comparison }) {
  const { ucs, astar } = comparison;
  const comparable = ucs.found && astar.found && ucs.valid && astar.valid && ucs.states > 0;
  const difference = comparable ? (ucs.states - astar.states) / ucs.states * 100 : 0;
  const states = difference > 0 ? `A* khảo sát ít hơn UCS ${number(difference)}% số trạng thái.` :
    difference < 0 ? `A* khảo sát nhiều hơn UCS ${number(-difference)}% số trạng thái.` :
    'Hai thuật toán khảo sát cùng số trạng thái.';
  const time = astar.elapsed_ms < ucs.elapsed_ms ? 'Ở lần chạy này, A* dùng ít thời gian hơn UCS.' :
    astar.elapsed_ms > ucs.elapsed_ms ? 'Ở lần chạy này, UCS dùng ít thời gian hơn A*.' :
    'Thời gian của hai thuật toán bằng nhau ở lần chạy này.';
  return <Panel title="So sánh UCS và A*">
    <Table heads={['Thuật toán', 'Tổng chi phí đường đi', 'Số trạng thái đã khảo sát', 'Thời gian xử lý', 'Tuyến hợp lệ']}
      rows={Object.values(comparison).map((entry) => [entry.algorithm === 'astar' ? 'A*' : 'UCS',
        entry.cost == null ? '—' : `${number(entry.cost)} m`, number(entry.states, 0),
        `${number(entry.elapsed_ms)} ms`, entry.valid ? 'Có' : 'Không'])} />
    {comparable ? <>
      <div className="comparison-bars" role="group" aria-label="So sánh số trạng thái đã khảo sát">
        {[ucs, astar].map((entry) => <div key={entry.algorithm}>
          <strong>{entry.algorithm === 'astar' ? 'A*' : 'UCS'}</strong>
          <span className="progress-bar" aria-hidden="true"><span style={{ width: `${entry.states / Math.max(ucs.states, astar.states) * 100}%` }} /></span>
          <span>{number(entry.states, 0)}</span>
        </div>)}
      </div>
      <p className="comparison-note">{states} {time}</p>
    </> :
      <p className="muted">Cần hai tuyến hợp lệ để đối chiếu mức giảm số trạng thái.</p>}
  </Panel>;
}

function AlgorithmDetails({ result, mode }: { result: Result; mode: Mode }) {
  return <Panel className="secondary-details">
    <details>
      <summary>Chi tiết thuật toán</summary>
      <p className="muted">Số cạnh (đoạn đường) <strong>{result.edges}</strong>. Quãng đường là tổng khoảng cách của các đoạn.</p>
      {mode !== 'ucs' && <>
        <div className="formula"><MathText latex={String.raw`f(n)=g(n)+h(n)\qquad c^{\prime}(u,v)=c(u,v)+h(v)-h(u)`} /></div>
        <p>g(n) là chi phí tích lũy; h(n) ước lượng chi phí còn lại. Thời gian tìm kiếm A* gồm cả khởi tạo hàm ước lượng.</p>
      </>}
      {result.waypoint_tags.length > 0 && <Table heads={['Điểm trung gian', 'Chỉ số trong tuyến', 'Mặt nạ bit (Bitmask) sau khi ghé']}
        rows={result.waypoint_tags.map((tag) => {
          const index = result.waypoint_indices[tag];
          return [label(tag), index ?? '—', index == null ? '—' : result.path[index].mask];
        })} />}
      {result.waypoint_tags.length > 0 && <p className="muted">Mỗi bit đánh dấu việc đã ghé một điểm trung gian.</p>}
    </details>
  </Panel>;
}

function StanfordDemo({ topic, locations, network, ready }: {
  topic: Exclude<Topic, 'grid'>; locations: Locations; network: Network; ready: boolean;
}) {
  const presetIndex = topic === 'shortest' ? 0 : 2;
  const presetConfig = (index: number): Config => {
    const { start, end, waypoints } = locations.presets[index];
    return { start, end, waypoints, mode: topic === 'astar' ? 'compare' : 'ucs',
      heuristic: topic === 'astar' ? 'no-waypoints' : 'straight-line' };
  };
  const [config, setConfig] = useState(() => presetConfig(presetIndex));
  const [selected, setSelected] = useState(String(presetIndex));
  const [draft, setDraft] = useState('');
  const output = useRequest<Result | Comparison>();
  const comparison = output.result && 'ucs' in output.result ? output.result : undefined;
  const result = output.result && 'ucs' in output.result ? output.result.astar : output.result;
  const playback = usePlayback(result);
  const landmarks = useMemo(() => [...new Set(locations.landmarks.flatMap((item) => item.tags.filter((tag) => tag.startsWith('landmark='))))].sort(), [locations]);

  function run(next: Config) {
    if (!ready) return;
    const { mode, ...parameters } = next;
    void output.run(mode === 'compare' ? '/api/route/compare' : '/api/route/search', {
      ...parameters, algorithm: mode === 'ucs' ? 'ucs' : 'astar',
    });
  }

  useEffect(() => {
    if (ready) run(config);
    else output.clear();
  }, [ready]);

  function edit(patch: Partial<Config>) {
    output.clear();
    setConfig({ ...config, ...patch });
    setSelected('custom');
  }

  function choose(value: string) {
    const next = presetConfig(Number(value));
    setConfig(next);
    setSelected(value);
    setDraft('');
    run(next);
  }

  return <>
    <div className="route-layout">
      <Panel title="Thiết lập hành trình">
        <label><span id="route-example">Hành trình mẫu</span><select aria-labelledby="route-example" value={selected} onChange={(event) => choose(event.target.value)}>
          <option value="custom" disabled>Hành trình tùy chỉnh</option>
          {locations.presets.map((item, index) => <option value={index} key={item.title}>{item.title}</option>)}
        </select></label>
        <form onSubmit={(event) => { event.preventDefault(); if (!output.busy) run(config); }}>
          <div className="form-row">
            <label><span id="route-start">Điểm xuất phát</span><select aria-labelledby="route-start" value={config.start} onChange={(event) => edit({ start: event.target.value })}>
              {landmarks.map((tag) => <option key={tag} value={tag}>{label(tag)}</option>)}
            </select></label>
            <label><span id="route-end">Điểm đến</span><select aria-labelledby="route-end" value={config.end} onChange={(event) => edit({ end: event.target.value })}>
              {locations.tags.map((tag) => <option key={tag} value={tag}>{label(tag)}</option>)}
            </select></label>
          </div>
          <label><span id="route-waypoint">Điểm trung gian</span><select aria-labelledby="route-waypoint" value={draft} onChange={(event) => setDraft(event.target.value)}>
            <option value="">Chọn điểm trung gian</option>
            {landmarks.map((tag) => <option key={tag} value={tag} disabled={config.waypoints.includes(tag)}>{label(tag)}</option>)}
          </select></label>
          <button type="button" className="secondary" disabled={!draft || config.waypoints.includes(draft) || config.waypoints.length >= 5}
            onClick={() => { edit({ waypoints: [...config.waypoints, draft] }); setDraft(''); }}>Thêm điểm trung gian</button>
          {config.waypoints.length > 0 && <div className="chips">{config.waypoints.map((tag) => <button type="button" key={tag} aria-label={`Xóa ${label(tag)}`}
            onClick={() => edit({ waypoints: config.waypoints.filter((item) => item !== tag) })}>{label(tag)} ×</button>)}</div>}
          <label className="route-mode">Thuật toán<select value={config.mode} onChange={(event) => edit({ mode: event.target.value as Mode })}>
            <option value="ucs">UCS · Tìm kiếm chi phí đồng nhất</option><option value="astar">A*</option><option value="compare">So sánh UCS và A*</option>
          </select></label>
          {config.mode !== 'ucs' && <label><span id="route-heuristic">Hàm ước lượng (Heuristic)</span><select aria-labelledby="route-heuristic" value={config.heuristic} onChange={(event) => edit({ heuristic: event.target.value as Heuristic })}>
            <option value="straight-line">Khoảng cách đường chim bay</option>
            <option value="no-waypoints">Ước lượng không xét điểm trung gian</option>
          </select></label>}
          {config.mode !== 'ucs' && config.heuristic === 'no-waypoints' &&
            <p className="muted">Hàm ước lượng chỉ tính đường đến đích. Tuyến trả về vẫn phải đi qua mọi điểm trung gian đã chọn.</p>}
          <div className="actions">
            <button className="primary" disabled={!ready || output.busy}>{output.busy ? 'Đang tìm đường…' : config.mode === 'compare' ? 'So sánh UCS và A*' : 'Tìm đường'}</button>
            {config.mode !== 'compare' && <button type="button" className="secondary" disabled={!ready || output.busy} onClick={() => {
              const next = { ...config, mode: 'compare' as const };
              edit(next);
              run(next);
            }}>So sánh UCS và A*</button>}
          </div>
        </form>
        {output.error && <Notice type="error">{output.error}</Notice>}
      </Panel>
      <Panel title="Bản đồ Stanford">
        {result ? <RouteResult result={result} /> :
          <Notice>{output.busy ? 'Đang tìm tuyến phù hợp…' : 'Chọn hành trình và nhấn nút tìm đường để xem kết quả.'}</Notice>}
        <Playback values={playback} length={result?.expanded.length ?? 0} />
        <CampusMap network={network} landmarks={locations.landmarks} config={config} result={result} step={playback.step} />
        <MapLegend campus />
        {result?.found && <RouteStops result={result} end={config.end} />}
        {comparison && result?.found && <p className="muted">Bản đồ và mô phỏng hiển thị tuyến A*.</p>}
      </Panel>
    </div>
    {comparison && <ComparisonPanel comparison={comparison} />}
    {result?.found && <AlgorithmDetails result={result} mode={config.mode} />}
  </>;
}

export function Route({ ready }: { ready: boolean }) {
  const [topic, setTopic] = useState<Topic>('shortest');
  const locations = useRequest<Locations>();
  const network = useRequest<Network>();
  function loadMap() {
    if (!locations.result && !locations.busy) void locations.run('/api/route/locations');
    if (!network.result && !network.busy) void network.run('/api/route/network');
  }
  useEffect(() => { if (ready) loadMap(); }, [ready]);
  const mapError = locations.error || network.error;
  return <>
    <div className="page-head"><h1>Tìm đường</h1><p>Khám phá UCS và A* trên lưới và bản đồ Stanford</p></div>
    <Tabs items={TOPICS} value={topic} onChange={setTopic} label="Bài toán tìm đường" />
    {topic === 'grid' ? <GridDemo ready={ready} /> : locations.result && network.result ?
      <StanfordDemo key={topic} topic={topic} locations={locations.result} network={network.result} ready={ready} /> :
      mapError ? <Panel title="Bản đồ Stanford">
        <Notice type="error">{mapError}</Notice>
        <button className="secondary" disabled={!ready || locations.busy || network.busy} onClick={loadMap}>Tải lại bản đồ</button>
      </Panel> : <Panel title="Bản đồ Stanford"><Notice>{ready ? 'Đang tải dữ liệu bản đồ…' : 'Đang chờ dịch vụ tìm đường.'}</Notice></Panel>}
  </>;
}
