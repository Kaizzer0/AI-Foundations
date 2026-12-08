import { useEffect, useRef, useState } from 'react'
import { label, number } from './api'
import { Icon, Metric, Notice, Panel, ProcessPipeline, Table } from './ui'
import { useRequest } from './use-request'

type Sample = { id: string; label: string; url: string };
type Selection = { sample: Sample } | { file: File };
type Prediction = {
  top5: { label: string; score: number }[];
  true_label: string | null;
  inference_ms: number;
};
type Counts = { samples: number; top1: number; top5: number; macro_f1: number; loss: number; precision?: number; recall?: number };
type Epoch = { epoch: number; train: Counts; val: Counts };
type Evaluation = { metrics: Counts; classification: { label: string; precision: number; recall: number; f1: number; samples: number }[]; confusion: number[][] };
type Metrics = { actual: { epoch: number; splits: Record<string, Evaluation> } | null; history: Epoch[] };

const FORMATS = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_PIXELS = 16_000_000;
const STEPS = [
  { icon: 'food', title: 'Ảnh đầu vào', description: 'Đọc ảnh mẫu hoặc ảnh bạn tải lên.' },
  { icon: 'adjust', title: 'Tiền xử lý ảnh', description: 'Chuyển sang RGB, đổi kích thước, cắt giữa và chuẩn hóa.' },
  { icon: 'feature', title: 'Trích xuất đặc trưng', description: 'EfficientNet-B0 nhận diện các đặc điểm thị giác.' },
  { icon: 'vector', title: 'Vector đặc trưng (1.280 chiều)', description: 'Gộp trung bình các bản đồ đặc trưng thành vector.' },
  { icon: 'classify', title: 'Bộ phân loại tuyến tính', description: 'Tính điểm thô cho 101 loại món ăn (Linear Classifier).' },
  { icon: 'result', title: 'Kết quả Top-5', description: 'Áp dụng softmax và chọn năm nhãn có điểm cao nhất.' },
];
const DISHES: Record<string, string> = {
  pho: 'Phở', seaweed_salad: 'Salad rong biển', macaroni_and_cheese: 'Mì ống phô mai',
  chocolate_mousse: 'Mousse sô-cô-la', waffles: 'Bánh waffle', french_fries: 'Khoai tây chiên',
  fried_rice: 'Cơm chiên', chicken_wings: 'Cánh gà', ice_cream: 'Kem', spring_rolls: 'Chả giò (Spring rolls)',
  hot_and_sour_soup: 'Canh chua cay (Hot and sour soup)', dumplings: 'Bánh bao và há cảo (Dumplings)',
  beef_carpaccio: 'Carpaccio bò', caesar_salad: 'Salad Caesar', club_sandwich: 'Sandwich kẹp nhiều lớp (Club sandwich)',
};
const dish = (key: string) => DISHES[key] ?? label(key);
const percent = (value: number) => `${number(value * 100)}%`;
const splitName = (key: string) => key === 'val' ? 'Tập xác thực' : key === 'test' ? 'Tập kiểm tra' : 'Tập đánh giá';

function Curve({ history, metric }: { history: Epoch[]; metric: 'loss' | 'top1' }) {
  const element = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = element.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !history.length) return;
    function draw() {
      if (!canvas || !context || !canvas.clientWidth) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const left = 49, top = 16, right = width - 19, bottom = height - 35;
      const scale = metric === 'top1' ? 1 : Math.max(0.01, ...history.flatMap((row) => [row.train.loss, row.val.loss]));
      context.font = '14px system-ui';
      context.textAlign = 'right';
      for (let index = 0; index <= 4; index++) {
        const y = top + (bottom - top) * index / 4;
        context.strokeStyle = '#d9e3f3';
        context.beginPath(); context.moveTo(left, y); context.lineTo(right, y); context.stroke();
        context.fillStyle = '#3b506e';
        const value = scale * (1 - index / 4);
        context.fillText(metric === 'top1' ? percent(value) : number(value), left - 7, y + 5);
      }
      for (const [split, color] of [['train', '#2255d7'], ['val', '#a85616']] as const) {
        context.strokeStyle = color; context.lineWidth = 2.5;
        context.setLineDash(split === 'val' ? [6, 4] : []);
        context.beginPath();
        history.forEach((row, index) => {
          const x = left + (right - left) * index / Math.max(1, history.length - 1);
          const y = bottom - (bottom - top) * row[split][metric] / scale;
          if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
        });
        context.stroke();
      }
      context.fillStyle = '#3b506e';
      context.textAlign = 'left';
      context.fillText(`Vòng ${history[0].epoch}`, left, height - 10);
      context.textAlign = 'right';
      context.fillText(String(history.at(-1)?.epoch), right, height - 10);
    }
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [history, metric]);
  return <canvas className="chart" ref={element} role="img"
    aria-label={metric === 'loss' ? 'Hàm mất mát theo vòng huấn luyện' : 'Độ chính xác Top-1 theo vòng huấn luyện'} />;
}

function Assessment({ metrics }: { metrics: Metrics }) {
  const [split, setSplit] = useState('test');
  const [index, setIndex] = useState(0);
  const splits = metrics.actual?.splits ?? {};
  const activeKey = splits[split] ? split : Object.keys(splits)[0];
  const active = splits[activeKey];
  const choices = active?.classification ?? [];
  const row = choices[index];
  const ranking = row ? active.confusion[index].map((count, col) => ({ count, label: choices[col].label }))
    .filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count) : [];
  const values = (title: string, data: Counts) => [title, number(data.samples, 0), percent(data.top1), percent(data.top5),
    percent(data.macro_f1), number(data.loss, 4), data.precision == null ? '—' : percent(data.precision),
    data.recall == null ? '—' : percent(data.recall)];
  return <>
    {metrics.actual && <><p className="muted">Chỉ số đánh giá của mô hình Food-101 tại vòng huấn luyện {metrics.actual.epoch}.</p>
      <Table heads={['Tập ảnh', 'Số ảnh', 'Top-1', 'Top-5', 'Macro-F1', 'Hàm mất mát', 'Precision', 'Recall']}
        rows={Object.entries(splits).map(([key, entry]) => values(splitName(key), entry.metrics))} /></>}
    {metrics.history.length > 0 && <>
      <div className="legend training-legend"><span><i className="blue" />Huấn luyện (nét liền)</span><span><i className="orange" />Xác thực (nét đứt)</span></div>
      <div className="cols"><div><h3>Hàm mất mát (Cross-entropy)</h3><Curve history={metrics.history} metric="loss" /></div>
        <div><h3>Độ chính xác Top-1</h3><Curve history={metrics.history} metric="top1" /></div></div>
    </>}
    {row && <details>
      <summary>Báo cáo đánh giá phân loại và ma trận nhầm lẫn theo loại món</summary>
      <div className="form-row">
        <label>Tập đánh giá<select value={activeKey} onChange={(event) => { setSplit(event.target.value); setIndex(0); }}>
          {Object.keys(splits).map((key) => <option value={key} key={key}>{splitName(key)}</option>)}
        </select></label>
        <label>Tên món ăn thực tế<select value={index} onChange={(event) => setIndex(Number(event.target.value))}>
          {choices.map((entry, i) => <option key={entry.label} value={i}>{dish(entry.label)}</option>)}
        </select></label>
      </div>
      <p>Precision {percent(row.precision)} · Recall {percent(row.recall)} · F1 {percent(row.f1)} · {number(row.samples, 0)} ảnh</p>
      <Table heads={['Món ăn mô hình dự đoán', 'Số ảnh']} rows={ranking.map((entry) => [dish(entry.label), entry.count])} />
      <p className="muted">Năm loại món có Recall thấp nhất trong tập đã chọn</p>
      <Table heads={['Loại món', 'Recall', 'F1']} rows={[...choices].sort((a, b) => a.recall - b.recall)
        .slice(0, 5).map((entry) => [dish(entry.label), percent(entry.recall), percent(entry.f1)])} />
    </details>}
    {!metrics.actual && !metrics.history.length && <Notice>Chưa có dữ liệu đánh giá cho mô hình này.</Notice>}
  </>;
}

export function Food({ ready, connected }: { ready: boolean; connected: boolean }) {
  const samples = useRequest<Sample[]>();
  const metrics = useRequest<Metrics>();
  const prediction = useRequest<Prediction>();
  const [selection, setSelection] = useState<Selection | null>();
  const [preview, setPreview] = useState('');
  const [validImage, setValidImage] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const [showMetrics, setShowMetrics] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (connected && !samples.result) void samples.run('/api/food/samples');
  }, [connected]);
  useEffect(() => {
    if (!ready) prediction.clear();
  }, [ready]);
  const firstSample = samples.result?.[0];
  const chosen = selection === undefined && firstSample ? { sample: firstSample } : selection;
  const sample = chosen && 'sample' in chosen ? chosen.sample : undefined;
  const file = chosen && 'file' in chosen ? chosen.file : undefined;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function changeImage(next: Selection | null) {
    prediction.clear();
    setError('');
    setValidImage(false);
    setPreview('');
    setSelection(next);
  }

  function selectFile(next?: File) {
    if (!next) return;
    const supported = FORMATS.includes(next.type) || !next.type && /\.(jpe?g|png|webp)$/i.test(next.name);
    if (!supported || next.size === 0 || next.size > MAX_BYTES) {
      changeImage(null);
      setError(next.size > MAX_BYTES ? 'Ảnh vượt dung lượng tối đa 8 MB.' : 'Hãy chọn ảnh JPEG, PNG hoặc WebP hợp lệ.');
      return;
    }
    changeImage({ file: next });
  }

  function imageError(text: string) {
    prediction.clear();
    setValidImage(false);
    setError(text);
  }

  const canPredict = ready && validImage && Boolean(chosen) && !prediction.busy;
  function run() {
    if (!canPredict || !chosen) return;
    const form = new FormData();
    if ('file' in chosen) form.set('file', chosen.file);
    else form.set('sample_id', chosen.sample.id);
    void prediction.run('/api/food/predict', form);
  }

  const result = prediction.result;
  const top = result?.top5[0];
  return <>
    <div className="page-head"><h1>Phân loại món ăn</h1><p>Nhận diện 101 loại món ăn với EfficientNet-B0</p></div>
    <div className="split food-workspace">
      <Panel title="Ảnh đầu vào">
        <div className={`upload-preview ${drag ? 'dragging' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDrag(false); }}
          onDrop={(event) => { event.preventDefault(); setDrag(false); selectFile(event.dataTransfer.files[0]); }}>
          {(sample || preview) && !error ? <img key={sample?.id ?? preview} src={sample?.url ?? preview}
            alt={sample ? dish(sample.label) : 'Xem trước ảnh tải lên'}
            onLoad={(event) => {
              const image = event.currentTarget;
              if (image.naturalWidth * image.naturalHeight > MAX_PIXELS) imageError('Ảnh vượt giới hạn 16 megapixel.');
              else setValidImage(true);
            }} onError={() => imageError('Không đọc được ảnh. Hãy chọn một ảnh khác.')} />
            : <div><Icon name="upload" size={30} /><p>Kéo ảnh vào đây hoặc dùng nút Tải ảnh lên</p></div>}
        </div>
        <p className="upload-hint" id="image-formats">JPEG, PNG hoặc WebP · Tối đa 8 MB và 16 megapixel</p>
        <input ref={input} type="file" hidden accept={FORMATS.join(',')} onChange={(event) => {
          selectFile(event.target.files?.[0]); event.target.value = '';
        }} />
        <div className="actions">
          <button className="primary" disabled={!canPredict} onClick={run}>{prediction.busy ? 'Đang phân loại…' : 'Phân loại ảnh'}</button>
          <button className="secondary" aria-describedby="image-formats" onClick={() => input.current?.click()}>Tải ảnh lên</button>
        </div>
        {file && <p className="muted file-name">{file.name}</p>}
        {(error || prediction.error) && <Notice type="error">{error || prediction.error}</Notice>}
        <details className="samples" open>
          <summary>Ảnh mẫu Food-101</summary>
          {samples.result?.length ? <div className="sample-grid">{samples.result.map((item) => <button key={item.id}
            className="sample" aria-pressed={sample?.id === item.id} onClick={() => {
              if (sample?.id !== item.id || error) changeImage({ sample: item });
            }}>
            <img src={item.url} alt="" loading="lazy" /><span>{dish(item.label)}</span>
          </button>)}</div> : <Notice>{samples.busy ? 'Đang tải ảnh mẫu…' : 'Ảnh mẫu chưa có sẵn. Bạn có thể tải ảnh lên.'}</Notice>}
        </details>
      </Panel>
      <Panel title="Kết quả nhận diện">
        {result && top ? <>
          <ol className="rank-list">
            {result.top5.map((item, index) => <li className={index === 0 ? 'prediction-best' : undefined} key={item.label}>
              {index === 0 && <span className="prediction-label">Dự đoán đứng đầu</span>}
              <div className="prediction-row"><strong>{dish(item.label)}</strong><span>{percent(item.score)}</span></div>
              {index > 0 && <div className="progress-bar" aria-hidden="true"><span style={{ width: `${item.score * 100}%` }} /></div>}
            </li>)}
          </ol>
          <div className="metrics"><Metric title="Thời gian xử lý">{number(result.inference_ms)} ms</Metric>
            {result.true_label && <Metric title="Tên món ăn thực tế">{dish(result.true_label)}</Metric>}</div>
          {result.true_label && <Notice type={result.true_label === top.label ? 'success' : 'info'}>
            {result.true_label === top.label ? 'Dự đoán đứng đầu khớp với món ăn thực tế.' : 'Dự đoán đứng đầu khác với món ăn thực tế.'}
          </Notice>}
          <p className="muted">Thanh điểm thể hiện điểm softmax của từng dự đoán. Điểm cao vẫn có thể đi kèm dự đoán sai.</p>
        </> : <Notice>{prediction.busy ? 'Mô hình đang xử lý ảnh…' :
          !ready ? 'Mô hình phân loại chưa sẵn sàng.' : 'Chọn ảnh hợp lệ rồi nhấn Phân loại ảnh để xem kết quả.'}</Notice>}
      </Panel>
    </div>
    <Panel title="Quy trình mô hình"><ProcessPipeline steps={STEPS} /></Panel>
    <Panel className="secondary-details">
      <details onToggle={(event) => {
        const open = event.currentTarget.open;
        setShowMetrics(open);
        if (open && !metrics.result && !metrics.busy) void metrics.run('/api/food/metrics');
      }}>
        <summary>Thông tin và hiệu năng mô hình</summary>
        {showMetrics && <>
          {metrics.result && <Assessment metrics={metrics.result} />}
          {metrics.busy && <Notice>Đang tải dữ liệu đánh giá…</Notice>}
          {metrics.error && <><Notice type="error">{metrics.error}</Notice>
            <button className="secondary" onClick={() => void metrics.run('/api/food/metrics')}>Tải lại dữ liệu đánh giá</button></>}
        </>}
      </details>
    </Panel>
  </>;
}
