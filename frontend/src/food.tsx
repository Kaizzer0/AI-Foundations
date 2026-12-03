import { useEffect, useRef, useState } from 'react'
import { api, label, message, number } from './api'
import { Icon, Metric, Notice, Panel, Table } from './ui'

type Sample = { id: string; label: string; url: string; figure: string };
type Prediction = {
  top5: { label: string; score: number }[]; true_label: string | null;
  inference_ms: number; epoch: number; origin: string;
};
type Counts = { samples: number; top1: number; top5: number; macro_f1: number; loss: number; precision?: number; recall?: number };
type Epoch = { epoch: number; train: Counts; val: Counts };
type Evaluation = { metrics: Counts; classification: { label: string; precision: number; recall: number; f1: number; samples: number }[]; confusion: number[][] };
type Metrics = {
  reference: Record<string, Counts>; reference_epoch: number;
  actual: { origin: string; epoch: number; labels: string[]; splits: Record<string, Evaluation> } | null;
  status: { ready: boolean; message: string }; history: Epoch[]; report_curve: string;
};
const PERCENT = (value: number) => `${number(value * 100)}%`;
const origin = (value: string) => value === 'local_full' ? 'Huấn luyện lại trên toàn bộ dữ liệu'
  : value === 'local_subset' ? 'Huấn luyện kiểm thử trên một phần Food-101' : 'Checkpoint theo cấu hình cục bộ';

function Curve({ history, metric }: { history: Epoch[]; metric: 'loss' | 'top1' }) {
  const element = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = element.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !history.length) return;
    const width = canvas.width, height = canvas.height;
    const left = 56, top = 20, right = width - 22, bottom = height - 35;
    const scale = metric === 'top1' ? 1 : Math.max(...history.flatMap((row) => [row.train.loss, row.val.loss]));
    context.clearRect(0, 0, width, height);
    context.font = '14px system-ui';
    context.textAlign = 'right';
    for (let index = 0; index <= 4; index++) {
      const y = top + (bottom - top) * index / 4;
      context.strokeStyle = '#e1e7f1';
      context.beginPath(); context.moveTo(left, y); context.lineTo(right, y); context.stroke();
      context.fillStyle = '#53637b';
      const value = scale * (1 - index / 4);
      context.fillText(metric === 'top1' ? PERCENT(value) : number(value), left - 8, y + 5);
    }
    for (const [split, color] of [['train', '#2359dc'], ['val', '#d27529']] as const) {
      context.strokeStyle = color; context.lineWidth = 3; context.beginPath();
      history.forEach((row, index) => {
        const x = left + (right - left) * index / Math.max(1, history.length - 1);
        const y = bottom - (bottom - top) * row[split][metric] / scale;
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.stroke();
    }
    context.fillStyle = '#53637b'; context.textAlign = 'left';
    context.fillText(`Epoch ${history[0].epoch}`, left, height - 10);
    context.textAlign = 'right';
    context.fillText(String(history.at(-1)?.epoch), right, height - 10);
  }, [history, metric]);
  return <canvas className="chart" ref={element} width={480} height={220} role="img"
    aria-label={metric === 'loss' ? 'Biểu đồ loss theo epoch' : 'Biểu đồ Top-1 theo epoch'} />;
}

function Assessment({ metrics }: { metrics: Metrics }) {
  const [split, setSplit] = useState('test');
  const [index, setIndex] = useState(0);
  const splits = metrics.actual?.splits ?? {};
  const active = splits[split] ?? splits.val;
  const choices = active?.classification ?? [];
  const row = choices[index];
  const ranking = row ? active.confusion[index].map((count, col) => ({ count, label: choices[col].label }))
    .filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count).slice(0, 10) : [];
  const values = (title: string, data: Counts) => [title, number(data.samples, 0), PERCENT(data.top1), PERCENT(data.top5),
    PERCENT(data.macro_f1), number(data.loss, 4), data.precision == null ? '—' : PERCENT(data.precision),
    data.recall == null ? '—' : PERCENT(data.recall)];
  return <Panel title="Huấn luyện và đánh giá">
    <Table heads={['Tập ảnh', 'Số ảnh', 'Top-1', 'Top-5', 'Macro-F1', 'Loss', 'Precision', 'Recall']}
      rows={[
        ...Object.entries(splits).map(([key, entry]) => values(`Chạy cục bộ · ${key === 'val' ? 'Validation' : 'Test'}`, entry.metrics)),
        ...Object.entries(metrics.reference).map(([key, entry]) => values(`Báo cáo · ${key === 'val' ? 'Validation' : 'Test'}`, entry)),
      ]} />
    {metrics.actual && <p className="muted">{origin(metrics.actual.origin)} · Checkpoint epoch {metrics.actual.epoch}.</p>}
    {metrics.history.length > 0 && <>
      <div className="legend"><span><i className="blue" />Training</span><span><i className="orange" />Validation</span></div>
      <div className="cols"><div><h3>Cross-entropy loss</h3><Curve history={metrics.history} metric="loss" /></div>
        <div><h3>Top-1 Accuracy</h3><Curve history={metrics.history} metric="top1" /></div></div>
    </>}
    {row && <details>
      <summary>Classification report và ma trận nhầm lẫn theo lớp</summary>
      <p className="muted">Năm lớp Recall thấp nhất trong tập đã chọn</p>
      <Table heads={['Lớp', 'Recall', 'F1']} rows={[...choices].sort((a, b) => a.recall - b.recall)
        .slice(0, 5).map((entry) => [label(entry.label), PERCENT(entry.recall), PERCENT(entry.f1)])} />
      <div className="form-row">
        <label>Tập đánh giá<select value={splits[split] ? split : 'val'} onChange={(event) => setSplit(event.target.value)}>
          {Object.keys(splits).map((key) => <option value={key} key={key}>{key === 'val' ? 'Validation' : 'Test'}</option>)}
        </select></label>
        <label>Nhãn thật<select value={index} onChange={(event) => setIndex(Number(event.target.value))}>
          {choices.map((entry, i) => <option key={entry.label} value={i}>{label(entry.label)}</option>)}
        </select></label>
      </div>
      <p>Precision {PERCENT(row.precision)} · Recall {PERCENT(row.recall)} · F1 {PERCENT(row.f1)} · {row.samples} ảnh</p>
      <Table heads={['Nhãn dự đoán nhiều nhất', 'Số ảnh']} rows={ranking.map((entry) => [label(entry.label), entry.count])} />
    </details>}
    <details><summary>Đường học tham chiếu của báo cáo · Epoch {metrics.reference_epoch} được chọn</summary>
      <img className="figure" src={metrics.report_curve} alt="Đường loss và accuracy trong 30 epoch theo báo cáo gốc" />
    </details>
  </Panel>;
}

export function Food({ ready }: { ready: boolean }) {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [metrics, setMetrics] = useState<Metrics>();
  const [sample, setSample] = useState<Sample>();
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState('');
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Prediction>();
  const input = useRef<HTMLInputElement>(null);
  const prediction = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    api<Sample[]>('/api/food/samples', undefined, ctl.signal).then((items) => {
      setSamples(items); setSample(items[0]);
    }).catch((err) => { if (!ctl.signal.aborted) setError(message(err)); });
    return () => { ctl.abort(); prediction.current?.abort(); };
  }, []);
  useEffect(() => {
    const ctl = new AbortController();
    api<Metrics>('/api/food/metrics', undefined, ctl.signal).then(setMetrics)
      .catch((err) => { if (!ctl.signal.aborted) setError(message(err)); });
    return () => ctl.abort();
  }, [ready]);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function clearResult() {
    prediction.current?.abort();
    setBusy(false); setResult(undefined); setError('');
  }
  function select(next?: File) {
    if (!next) return;
    clearResult();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) { setError('Chọn tệp JPEG, PNG hoặc WebP.'); return; }
    if (next.size > 8 * 1024 * 1024) { setError('Kích thước tối đa là 8 MB.'); return; }
    setSample(undefined); setFile(next); setPreview('');
  }
  async function run() {
    clearResult(); setBusy(true);
    const ctl = new AbortController();
    prediction.current = ctl;
    const form = new FormData();
    if (file) form.set('file', file);
    else if (sample) form.set('sample_id', sample.id);
    try { setResult(await api<Prediction>('/api/food/predict', form, ctl.signal)); }
    catch (err) { if (!ctl.signal.aborted) setError(message(err)); }
    finally { if (!ctl.signal.aborted) setBusy(false); }
  }

  return <>
    <div className="page-head"><h1>Phân loại ảnh món ăn</h1><p>EfficientNet-B0 · 101 lớp Food-101</p></div>
    <div className="split">
      <Panel title="Ảnh đầu vào">
        <div className={`upload-preview ${drag ? 'dragging' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(event) => { event.preventDefault(); setDrag(false); select(event.dataTransfer.files[0]); }}>
          {sample || file && preview ? <img src={sample?.url ?? preview} alt={sample ? label(sample.label) : 'Xem trước ảnh tải lên'} />
            : <div><Icon name="upload" size={36} /><p>Kéo ảnh vào đây hoặc chọn tệp</p></div>}
        </div>
        <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => {
          select(event.target.files?.[0]); event.target.value = '';
        }} />
        <div className="actions">
          <button className="secondary" onClick={() => input.current?.click()}>Chọn tệp</button>
          <button className="primary" disabled={busy || !sample && !file} onClick={() => void run()}>{busy ? 'Đang phân loại…' : 'Phân loại ảnh'}</button>
        </div>
        <p className="muted">{file ? file.name : sample ? `Nhãn mẫu: ${label(sample.label)} · ${sample.figure}` : 'JPEG, PNG hoặc WebP · tối đa 8 MB'}</p>
        {error && <Notice type="error">{error}</Notice>}
      </Panel>
      <Panel title="Top-5 dự đoán">
        {result ? <>
          <div className="metrics"><Metric title="Thời gian suy luận">{number(result.inference_ms)} ms</Metric>
            <Metric title="Nhãn gốc">{result.true_label ? label(result.true_label) : 'Ảnh tải lên'}</Metric></div>
          <ol className="rank-list">{result.top5.map((item) => <li key={item.label}>
            <div><strong>{label(item.label)}</strong><span>{PERCENT(item.score)}</span></div>
            <div className="progress-bar"><span style={{ width: `${item.score * 100}%` }} /></div>
          </li>)}</ol>
          <p className="muted">{origin(result.origin)} · Epoch {result.epoch}</p>
          {result.true_label && <p>{result.true_label === result.top5[0].label ? 'Top-1 trùng nhãn gốc.' : 'Top-1 khác nhãn gốc.'}</p>}
        </> : <Notice>{busy ? 'Mô hình đang xử lý ảnh.' : ready ? 'Chọn ảnh và nhấn Phân loại ảnh để xem kết quả.' : 'Đang chờ checkpoint Food-101 sẵn sàng.'}</Notice>}
        <p className="muted">Mô hình luôn xếp hạng trong 101 lớp Food-101. Điểm softmax cao vẫn có thể đi kèm dự đoán sai.</p>
      </Panel>
    </div>
    <Panel title="Ảnh mẫu Food-101">
      {samples.length ? <div className="sample-grid">{samples.map((item) => <button key={item.id}
        className="sample" aria-pressed={sample?.id === item.id} onClick={() => {
          clearResult(); setFile(undefined); setPreview(''); setSample(item);
        }}>
        <img src={item.url} alt="" loading="lazy" /><span>{label(item.label)}</span>
      </button>)}</div> : <Notice>Chưa có ảnh mẫu. Bạn có thể tải ảnh từ máy tính.</Notice>}
      {samples.length > 0 && <p className="muted">Ảnh được cắt từ Hình 1.1 và 1.4. Nhãn mẫu lấy từ báo cáo. Dự đoán tính lại trên ảnh đã cắt.</p>}
    </Panel>
    <Panel title="Quy trình mô hình">
      <div className="flow">{['Ảnh đầu vào', 'Tiền xử lý', 'EfficientNet-B0', 'Vector 1.280 chiều', 'Linear Classifier', 'Top-5'].map((step) => <span key={step}>{step}</span>)}</div>
    </Panel>
    {metrics && <Assessment metrics={metrics} />}
  </>;
}
