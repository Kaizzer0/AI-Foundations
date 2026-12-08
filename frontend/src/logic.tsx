import { useEffect, useState } from 'react'
import { api, label, message } from './api'
import { Metric, Notice, Panel, Table, Tabs } from './ui'

type Topic = 'prop' | 'family' | 'liar' | 'parity' | 'parse' | 'explain';
const TOPICS: [Topic, string][] = [['prop', 'Mệnh đề'], ['family', 'Vị từ'], ['liar', 'Liar Puzzle'],
  ['parity', 'Chẵn và lẻ'], ['parse', 'Semantic Parsing'], ['explain', 'Giải thích suy luận']];
const BOOLEAN = (value: boolean) => <span className={value ? 'truth yes' : 'truth no'}>{value ? 'Đúng' : 'Sai'}</span>;

type Truth = { values: Record<string, boolean>; result: boolean; or?: boolean };
type Propositions = { atoms: string[]; english: string; vietnamese: string; formula: string; table: Truth[]; selected: Truth };
type Reply = { status: string; message: string; explanation: string };
type FamilyResult = { formulas: { id: string; formula: string; description: string }[];
  facts?: ({ fact: string } & Reply)[]; query?: string; result?: Reply };
type LiarResult = { culprits: string[]; truth_tellers: string[]; statements: Record<string, string>; formulas: string[];
  cases: { candidate: string; truth: Record<string, boolean>; checks: boolean[]; valid: boolean }[]; solutions: number; engine: string };
type ParityResult = { laws: string[]; formulas: string[]; query: string; result: Reply; engine: string;
  domains: { size: number; models: number; counterexamples: number }[] };
type Parsed = { sentence: string; mode: 'tell' | 'ask'; formula: string; rule: string };
type SemanticResult = Parsed & Reply & { facts: string[] };

function useData<T>() {
  const [result, setResult] = useState<T>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (path: string, data: object, signal?: AbortSignal) => {
    setBusy(true); setError('');
    try {
      const next = await api<T>(path, data, signal);
      setResult(next);
      return next;
    } catch (err) { if (!signal?.aborted) setError(message(err)); }
    finally { if (!signal?.aborted) setBusy(false); }
  };
  return { result, setResult, busy, error, run, clear: () => { setResult(undefined); setError(''); } };
}

function Proposition() {
  const [problem, setProblem] = useState('1a');
  const [values, setValues] = useState<Record<string, boolean>>({});
  const state = useData<Propositions>();
  useEffect(() => {
    const ctl = new AbortController();
    void state.run('/api/logic/propositional', { problem, values }, ctl.signal);
    return () => ctl.abort();
  }, [problem, values]);
  const result = state.result;
  return <div className="split">
    <Panel title="Công thức logic">
      <label>Câu hỏi<select value={problem} onChange={(event) => { setProblem(event.target.value); setValues({}); }}>
        <option value="1a">1a · Phép kéo theo</option><option value="1b">1b · Phép tương đương</option><option value="1c">1c · Phép XOR</option>
      </select></label>
      {state.error && <Notice type="error">{state.error}</Notice>}
      {result && <>
        <blockquote lang="en">{result.english}</blockquote><p>{result.vietnamese}</p><div className="formula">{result.formula}</div>
        <div className="toggle-group">{result.atoms.map((atom) => <label key={atom} className="toggle">
          <input type="checkbox" checked={values[atom] ?? false} onChange={(event) => setValues({ ...values, [atom]: event.target.checked })} />{atom}
        </label>)}</div>
        <p>Giá trị công thức {BOOLEAN(result.selected.result)} {result.selected.or != null && <>· OR {BOOLEAN(result.selected.or)}</>}</p>
      </>}
    </Panel>
    <Panel title="Bảng chân trị">
      {result ? <Table heads={[...result.atoms, ...(problem === '1c' ? ['OR'] : []), 'Công thức']} rows={result.table.map((row) =>
        [...result.atoms.map((atom) => BOOLEAN(row.values[atom])), ...(row.or != null ? [BOOLEAN(row.or)] : []), BOOLEAN(row.result)])}
      /> : <Notice>Đang tính bảng chân trị…</Notice>}
      {problem === '1c' && <p className="muted">Gạt cả Day và Night để đối chiếu hai cột cuối.</p>}
    </Panel>
  </div>;
}

const FAMILY_FACTS = 'Male(minh)\nParent(minh,lan)\nFemale(mai)\nChild(mai,lan)\nChild(lan,minh)';
function Family() {
  const [facts, setFacts] = useState(FAMILY_FACTS);
  const [question, setQuestion] = useState('Granddaughter(mai,minh)');
  const state = useData<FamilyResult>();
  function run(query?: string) { return state.run('/api/logic/first-order', { facts: query ? facts.split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [], query }); }
  useEffect(() => { void run(); }, []);
  return <div className="split">
    <Panel title="Bốn công thức vị từ">
      {state.result?.formulas.map((item) => <div className="law-item" key={item.id}><h3>{item.id} · {item.description}</h3><div className="formula">{item.formula}</div></div>)}
      <p className="muted">Đối số thứ nhất của Parent là cha hoặc mẹ. Với Child, đối số thứ nhất là người con.</p>
    </Panel>
    <Panel title="Truy vấn quan hệ gia đình">
      <form onSubmit={(event) => { event.preventDefault(); void run(question); }}>
        <label>Dữ kiện, mỗi dòng một vị từ<textarea value={facts} rows={6} onChange={(event) => setFacts(event.target.value)} /></label>
        <label>Truy vấn<input value={question} maxLength={90} required onChange={(event) => setQuestion(event.target.value)} /></label>
        <div className="actions"><button className="primary" disabled={state.busy}>{state.busy ? 'Đang suy luận…' : 'Truy vấn gia đình'}</button>
          <button type="button" className="secondary" onClick={() => { setFacts(FAMILY_FACTS); setQuestion('Granddaughter(mai,minh)'); void run(); }}>Khôi phục mẫu</button></div>
      </form>
      {state.error && <Notice type="error">{state.error}</Notice>}
      {state.result?.result && <Notice type={state.result.result.status === 'ENTAILMENT' ? 'success' : 'info'}>
        <strong>{state.result.result.message}</strong> {state.result.result.explanation}
      </Notice>}
      {state.result?.facts?.some((item) => item.status === 'CONTRADICTION') && <Notice type="error">
        Dữ kiện mâu thuẫn bị loại {state.result.facts.filter((item) => item.status === 'CONTRADICTION').map((item) => item.fact).join(', ')}.
      </Notice>}
      <p className="muted">Suy luận gia đình dùng các chiều của định nghĩa áp dụng được cho dữ kiện có tên. Hệ thống kết luận quan hệ cháu gái khi có đủ mắt xích đã biết. Dùng <code>!</code> trước vị từ để nhập phủ định.</p>
    </Panel>
  </div>;
}

function Liar() {
  const state = useData<LiarResult>();
  const [count, setCount] = useState(0);
  useEffect(() => { void state.run('/api/logic/liar-puzzle', {}); }, []);
  const result = state.result;
  const examined = result?.cases.slice(0, count) ?? [];
  const people = Object.keys(result?.statements ?? {});
  return <>
    <Panel title="Lời khai">
      {result ? <div className="suspects">{Object.entries(result.statements).map(([name, statement]) => <div key={name}>
        <strong>{label(name)}</strong><p>{statement}</p>
      </div>)}</div> : <Notice>Đang chạy bộ suy luận và phép kiểm chứng độc lập…</Notice>}
      {state.error && <Notice type="error">{state.error}</Notice>}
      {result && <details><summary>Sáu công thức ràng buộc</summary>{result.formulas.map((formula) => <div className="formula" key={formula}>{formula}</div>)}</details>}
    </Panel>
    {result && <Panel title="Kiểm tra các trường hợp">
      <div className="actions">
        <button className="secondary" disabled={count >= result.cases.length} onClick={() => setCount(count + 1)}>Từng trường hợp</button>
        <button className="primary" onClick={() => setCount(result.cases.length)}>Chạy toàn bộ</button>
        <button className="secondary" onClick={() => setCount(0)}>Đặt lại bảng</button>
      </div>
      <div className="trace-progress"><progress aria-label="Số trường hợp đã xét" max={result.cases.length} value={count} /><span>{count}/{result.cases.length} tổ hợp</span></div>
      {examined.length > 0 && <div className="scroll-region"><Table heads={['Giả sử thủ phạm', ...people.map(label), 'Ràng buộc thỏa', 'Hợp lệ']}
        rows={examined.map((row) => [label(row.candidate), ...people.map((name) => BOOLEAN(row.truth[name])),
          `${row.checks.filter(Boolean).length}/${row.checks.length}`, BOOLEAN(row.valid)])} /></div>}
      {count === result.cases.length && <>
        <div className="metrics"><Metric title="Thủ phạm">{result.culprits.map(label).join(', ')}</Metric>
          <Metric title="Người nói thật">{result.truth_tellers.map(label).join(', ')}</Metric><Metric title="Số nghiệm">{result.solutions}</Metric></div>
        <p className="muted">Kết luận do {result.engine} tính. Bảng liệt kê phép kiểm chứng độc lập trên các giả thiết thủ phạm và lời khai.</p>
      </>}
    </Panel>}
  </>;
}

function Parity() {
  const state = useData<ParityResult>();
  useEffect(() => { void state.run('/api/logic/odd-even', {}); }, []);
  const result = state.result;
  return <>
    {state.error && <Notice type="error">{state.error}</Notice>}
    {!state.error && !result && <Notice>Đang kiểm chứng các mô hình hữu hạn…</Notice>}
    {result && <>
      <div className="split">
        <Panel title="Sáu ràng buộc">
          <ol className="laws">{result.laws.map((law, index) => <li key={law}><details><summary>{law}</summary>
            <div className="formula">{result.formulas[index]}</div></details></li>)}</ol>
          <div className="formula">{result.query}</div>
        </Panel>
        <Panel title="Kiểm chứng hữu hạn">
          <Table heads={['Kích thước miền', 'Mô hình', 'Phản ví dụ']}
            rows={result.domains.map((domain) => [domain.size, domain.models, domain.counterexamples])} />
          <Notice type="success">{result.result.message} {result.engine}.</Notice>
          <p className="muted">Larger có thể phản xạ ở các phần tử nằm trên chu trình. Bảng kiểm chứng chỉ áp dụng cho các miền đã liệt kê.</p>
        </Panel>
      </div>
      <Panel title="Lập luận tổng quát">
        <p>Chọn một phần tử bất kỳ x và gọi y là phần tử kế tiếp của x. Nếu y chẵn, y lớn hơn x theo ràng buộc về phần tử kế tiếp. Nếu y lẻ, phần tử kế tiếp z của y là chẵn và lớn hơn y. Tính bắc cầu cho z lớn hơn x.</p>
      </Panel>
    </>}
  </>;
}

const EXAMPLES = [
  'Every person likes some cat.',
  'Every cat is a mammal.',
  'Every person likes some mammal?',
  'There is some cat that every person likes.',
  'If a person likes a cat then the former feeds the latter.',
];
function Semantic() {
  const [facts, setFacts] = useState<string[]>(EXAMPLES.slice(0, 2));
  const [sentence, setSentence] = useState(EXAMPLES[2]);
  const state = useData<SemanticResult>();
  const parser = useData<Parsed>();
  function reset(next: string[]) {
    setFacts(next); setSentence(EXAMPLES[2]); state.clear(); parser.clear();
  }
  async function submit() {
    parser.clear(); state.clear();
    const result = await state.run('/api/logic/query', { sentence, facts });
    if (result) setFacts(result.facts);
  }
  const result = parser.result ?? state.result;
  return <div className="split">
    <Panel title="Phân tích câu tiếng Anh">
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <label>Câu đầu vào<input lang="en" maxLength={160} value={sentence} onChange={(event) => setSentence(event.target.value)} required /></label>
        <div className="actions"><button className="primary" disabled={state.busy || parser.busy}>{state.busy ? 'Đang suy luận…' : 'Chạy suy luận'}</button>
          <button type="button" className="secondary" disabled={state.busy || parser.busy} onClick={() => {
            state.clear(); parser.clear(); void parser.run('/api/logic/parse', { sentence });
          }}>Chỉ phân tích</button></div>
      </form>
      <details><summary>Câu mẫu được hỗ trợ</summary>
        <div className="example-list">{EXAMPLES.map((item) => <button className="secondary" key={item} onClick={() => setSentence(item)}>{item}</button>)}</div>
      </details>
      {(parser.error || state.error) && !result && <Notice type="error">{parser.error || state.error}</Notice>}
      {result && <div className="parse-result">
        <p><strong>Luật văn phạm</strong> <code>{result.rule}</code></p><div className="formula">{result.formula}</div>
        {state.result && !parser.result && <Notice type={state.result.status === 'ENTAILMENT' ? 'success' : state.result.status === 'CONTRADICTION' ? 'error' : 'info'}>
          <strong>{state.result.message}</strong> {state.result.explanation}
        </Notice>}
      </div>}
    </Panel>
    <Panel title="Cơ sở tri thức">
      {facts.length ? <ol className="knowledge">{facts.map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ol>
        : <Notice>Cơ sở tri thức đang trống.</Notice>}
      <div className="actions"><button className="secondary" onClick={() => reset([])} disabled={state.busy}>Xóa cơ sở tri thức</button>
        <button className="secondary" onClick={() => reset(EXAMPLES.slice(0, 2))} disabled={state.busy}>Nạp ví dụ báo cáo</button></div>
      <p className="muted">Dấu chấm thêm dữ kiện. Dấu hỏi truy vấn hệ quả bằng Resolution. Từ vựng gồm person, cat, tabby, mammal, likes, feeds, Jon, Garfield và Pluto.</p>
    </Panel>
  </div>;
}

function Explain() {
  return <Panel title="Explainability, Soundness và Completeness">
    <div className="flow">{['Câu tiếng Anh', 'Công thức', 'Cơ sở tri thức', 'Dạng CNF', 'Resolution', 'Kết quả'].map((step) => <span key={step}>{step}</span>)}</div>
    <Table heads={['Khái niệm', 'Ý nghĩa trong demo']} rows={[
      ['Explainability', 'Có thể xem câu đã phân tích, công thức và dữ kiện. Phần giải thích dựa vào kết quả suy luận và dữ kiện hiển thị.'],
      ['Soundness', 'Kết luận do hệ thống suy ra phải là hệ quả logic của các tiền đề. Ưu tiên khi hậu quả của kết luận sai lớn.'],
      ['Completeness', 'Hệ thống tìm được mọi hệ quả thuộc phạm vi mà thủ tục bảo đảm. Ưu tiên khả năng bao phủ khi bỏ sót gây hậu quả lớn.'],
    ]} />
    <p>Độ tin cậy trong thực tế còn phụ thuộc vào độ chính xác của tiền đề. Truy vấn bậc nhất có thể cần giới hạn thời gian. Giao diện hiển thị trạng thái và công thức của bộ suy luận.</p>
  </Panel>;
}

export function Logic() {
  const [topic, setTopic] = useState<Topic>('prop');
  return <>
    <div className="page-head"><h1>Logic</h1><p>Stanford CS221 Spring 2025 · Từ công thức đến suy luận</p></div>
    <Tabs items={TOPICS} value={topic} onChange={setTopic} label="Bài toán Logic" />
    {topic === 'prop' && <Proposition />}
    {topic === 'family' && <Family />}
    {topic === 'liar' && <Liar />}
    {topic === 'parity' && <Parity />}
    {topic === 'parse' && <Semantic />}
    {topic === 'explain' && <Explain />}
  </>;
}
