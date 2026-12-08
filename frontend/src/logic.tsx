import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { label } from './api'
import { Metric, Notice, Panel, ProcessPipeline, Table, Tabs } from './ui'
import { useRequest } from './use-request'

type Topic = 'prop' | 'family' | 'liar' | 'parity' | 'parse' | 'explain';
const TOPICS: [Topic, string][] = [
  ['prop', 'Logic mệnh đề'], ['family', 'Logic vị từ'], ['liar', 'Câu đố người nói dối'],
  ['parity', 'Suy luận số chẵn và số lẻ'], ['parse', 'Phân tích ngôn ngữ (Semantic Parsing)'], ['explain', 'Giải thích suy luận'],
];

type Problem = '1a' | '1b' | '1c';
type Truth = { values: Record<string, boolean>; result: boolean; or?: boolean };
type Propositions = { atoms: string[]; english: string; vietnamese: string; formula: string; table: Truth[] };
type Reply = { status: 'ENTAILMENT' | 'CONTRADICTION' | 'CONTINGENT' };
type FamilyResult = {
  formulas: { id: string; formula: string; description: string }[];
  facts?: ({ fact: string } & Reply)[]; query?: string; result?: Reply;
};
type LiarResult = {
  culprits: string[]; truth_tellers: string[]; statements: Record<string, string>; formulas: string[];
  cases: { candidate: string; truth: Record<string, boolean>; checks: boolean[]; valid: boolean }[]; solutions: number;
};
type ParityResult = {
  laws: string[]; formulas: string[]; query: string; result: Reply;
  domains: { size: number; models: number; counterexamples: number }[];
};
type Parsed = { sentence: string; mode: 'tell' | 'ask'; formula: string };
type SemanticResult = Parsed & Reply & { facts: string[] };

const VERDICTS = {
  ENTAILMENT: 'Suy ra được',
  CONTRADICTION: 'Mâu thuẫn với cơ sở tri thức',
  CONTINGENT: 'Chưa đủ thông tin để kết luận',
};
const truth = (value: boolean) => <span className={value ? 'truth yes' : 'truth no'}>{value ? 'Đúng' : 'Sai'}</span>;
const ATOMS: Record<string, string> = {
  Summer: 'Đang là mùa hè', California: 'Đang ở California', Rain: 'Trời mưa', Wet: 'Mặt đất ướt',
  Sprinklers: 'Vòi tưới đang bật', Day: 'Ban ngày', Night: 'Ban đêm',
};
const atomName = (atom: string) => `${ATOMS[atom]} (${atom})`;

function ReasoningNotice({ reply, mode = 'ask' }: { reply: Reply; mode?: 'ask' | 'tell' }) {
  const { status } = reply;
  const title = mode === 'tell' && status === 'CONTINGENT' ? 'Đã thêm dữ kiện' :
    mode === 'tell' && status === 'ENTAILMENT' ? 'Dữ kiện đã suy ra được' : VERDICTS[status];
  return <Notice type={status === 'CONTRADICTION' ? 'error' : status === 'ENTAILMENT' || mode === 'tell' ? 'success' : 'info'}>
    <strong>{title}</strong>
    <div>{mode === 'tell' && status === 'CONTRADICTION' ? 'Hệ thống giữ lại các dữ kiện hiện có.' :
      status === 'CONTINGENT' && mode === 'ask' ? 'Các dữ kiện hiện tại chưa xác định truy vấn đúng hay sai.' : null}</div>
  </Notice>;
}

function subexpressions(problem: Problem, values: Truth['values']): { steps: [string, boolean][]; explanation: string } {
  if (problem === '1a') {
    const premise = values.Summer && values.California;
    return {
      steps: [['Summer ∧ California', premise], ['¬Rain', !values.Rain]],
      explanation: !premise ? 'Tiền đề sai nên phép kéo theo đúng.' :
        values.Rain ? 'Tiền đề đúng và vế “trời không mưa” sai, nên phép kéo theo sai.' :
        'Tiền đề và vế “trời không mưa” đều đúng, nên phép kéo theo đúng.',
    };
  }
  if (problem === '1b') {
    const right = values.Rain || values.Sprinklers;
    return { steps: [['Rain ∨ Sprinklers', right]], explanation: values.Wet === right ?
      'Hai vế có cùng giá trị nên phép tương đương đúng.' : 'Hai vế có giá trị khác nhau nên phép tương đương sai.' };
  }
  return {
    steps: [['Day ∨ Night', values.Day || values.Night], ['Day ∧ ¬Night', values.Day && !values.Night],
      ['¬Day ∧ Night', !values.Day && values.Night]],
    explanation: values.Day && values.Night ? 'Cả hai biến đều đúng nên phép hoặc loại trừ sai.' :
      !values.Day && !values.Night ? 'Cả hai biến đều sai nên phép hoặc loại trừ sai.' :
      'Chỉ một trong hai biến đúng nên phép hoặc loại trừ đúng.',
  };
}

type PropDraft = { problem: Problem; values: Record<string, boolean> };
function Proposition({ ready, draft, setDraft }: { ready: boolean; draft: PropDraft; setDraft: Dispatch<SetStateAction<PropDraft>> }) {
  const { problem, values } = draft;
  const state = useRequest<Propositions>();
  function run() { void state.run('/api/logic/propositional', { problem }); }
  useEffect(() => { if (ready) run(); else state.clear(); }, [problem, ready]);
  const result = state.result;
  const currentRow = result?.table.findIndex((row) => result.atoms.every((atom) => row.values[atom] === Boolean(values[atom])));
  const selected = currentRow == null ? undefined : result?.table[currentRow];
  const evaluation = selected && subexpressions(problem, selected.values);
  return <div className="split">
    <Panel title="Công thức logic">
      <label>Câu hỏi<select value={problem} onChange={(event) => {
        state.clear();
        setDraft({ problem: event.target.value as Problem, values: {} });
      }}>
        <option value="1a">1a · Phép kéo theo</option>
        <option value="1b">1b · Phép tương đương</option>
        <option value="1c">1c · Phép hoặc loại trừ (XOR)</option>
      </select></label>
      {result && selected && evaluation && <>
        <p>{result.vietnamese}</p>
        <div className="formula">{result.formula}</div>
        <div className="toggle-group">{result.atoms.map((atom) => <label key={atom} className="toggle">
          <input type="checkbox" checked={values[atom] ?? false} onChange={(event) => {
            const checked = event.target.checked;
            setDraft((previous) => ({ ...previous, values: { ...previous.values, [atom]: checked } }));
          }} />{atomName(atom)}
        </label>)}</div>
        <h3>Đánh giá biểu thức con</h3>
        <ol className="subexpressions">{evaluation.steps.map(([formula, value]) => <li key={formula}><code>{formula}</code> {truth(value)}</li>)}</ol>
        <Notice type={selected.result ? 'success' : 'info'}><strong>Giá trị công thức {truth(selected.result)}</strong><div>{evaluation.explanation}</div></Notice>
      </>}
    </Panel>
    <Panel title="Bảng chân trị">
      {result ? <>
        <p className="muted">Dòng có dấu ✓ tương ứng với lựa chọn hiện tại.</p>
        <Table currentRow={currentRow} heads={['Đang chọn', ...result.atoms, ...(problem === '1c' ? ['Phép hoặc (OR)'] : []), 'Công thức']}
          rows={result.table.map((row, index) => [index === currentRow ? <span aria-label="Lựa chọn hiện tại">✓</span> : '',
            ...result.atoms.map((atom) => truth(row.values[atom])), ...(row.or != null ? [truth(row.or)] : []), truth(row.result)])} />
      </> : state.error ? <><Notice type="error">{state.error}</Notice>
        <button className="secondary" onClick={run} disabled={!ready}>Tải lại bảng chân trị</button></> :
        <Notice>{ready ? 'Đang tải bảng chân trị…' : 'Đang chờ dịch vụ suy luận.'}</Notice>}
    </Panel>
  </div>;
}

const FAMILY_FACTS = 'Male(minh)\nParent(minh,lan)\nFemale(mai)\nChild(mai,lan)\nChild(lan,minh)';
const FAMILY_QUESTION = 'Granddaughter(mai,minh)';
type FamilyDraft = { facts: string; question: string };
function Family({ ready, draft, setDraft }: { ready: boolean; draft: FamilyDraft; setDraft: Dispatch<SetStateAction<FamilyDraft>> }) {
  const { facts, question } = draft;
  const rules = useRequest<FamilyResult>();
  const state = useRequest<FamilyResult>();
  function loadRules() { void rules.run('/api/logic/first-order', {}); }
  useEffect(() => {
    if (ready && !rules.result) loadRules();
    if (!ready) state.clear();
  }, [ready]);
  const factLines = facts.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const exceedsLimit = factLines.length > 20 || factLines.some((line) => line.length > 90);
  const rejected = state.result?.facts?.filter((item) => item.status === 'CONTRADICTION');
  function update(patch: Partial<FamilyDraft>) {
    state.clear();
    setDraft({ ...draft, ...patch });
  }
  return <div className="split">
    <Panel title="Truy vấn quan hệ gia đình">
      <p>Nhập tên vị từ và tên người trong ngoặc. Ví dụ <code>Parent(minh,lan)</code> nghĩa là Minh là cha hoặc mẹ của Lan.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (ready && !state.busy && !exceedsLimit && question.trim()) {
          void state.run('/api/logic/first-order', { facts: factLines, query: question.trim() });
        }
      }}>
        <label>Dữ kiện (mỗi dòng một vị từ)<textarea value={facts} rows={5} onChange={(event) => update({ facts: event.target.value })} /></label>
        <label>Truy vấn<input value={question} maxLength={90} required onChange={(event) => update({ question: event.target.value })} /></label>
        <div className="actions">
          <button className="primary" disabled={!ready || state.busy || exceedsLimit || !question.trim()}>{state.busy ? 'Đang suy luận…' : 'Truy vấn gia đình'}</button>
          <button type="button" className="secondary" onClick={() => update({ facts: FAMILY_FACTS, question: FAMILY_QUESTION })}>Khôi phục dữ liệu mẫu</button>
        </div>
      </form>
      {exceedsLimit && <Notice type="error">Nhập tối đa 20 dữ kiện, mỗi dòng tối đa 90 ký tự.</Notice>}
      {state.error && <Notice type="error">{state.error}</Notice>}
      {rejected && rejected.length > 0 && <Notice type="error">
        Dữ kiện mâu thuẫn bị loại <strong>{rejected.map((item) => item.fact).join(', ')}</strong>.
      </Notice>}
      {state.result?.result && <ReasoningNotice reply={state.result.result} />}
    </Panel>
    <Panel title="Cú pháp và công thức vị từ">
      <ul className="syntax-list">
        <li><code>Person(x)</code>, <code>Male(x)</code>, <code>Female(x)</code> mô tả một người.</li>
        <li><code>Parent(x,y)</code> và <code>Father(x,y)</code> đặt cha hoặc mẹ trước người con.</li>
        <li><code>Child(x,y)</code> đặt người con trước cha hoặc mẹ. <code>Granddaughter(x,y)</code> đặt cháu gái trước ông hoặc bà.</li>
        <li>Dùng <code>!</code> để phủ định, ví dụ <code>!Male(lan)</code>. Tên người bắt đầu bằng chữ thường, có thể chứa chữ số và dấu gạch dưới.</li>
      </ul>
      {rules.result && <details className="secondary-details"><summary>Xem bốn công thức quan hệ</summary>
        {rules.result.formulas.map((item) => <div className="law-item" key={item.id}>
          <h3>{item.description}</h3><div className="formula">{item.formula}</div>
        </div>)}
      </details>}
      {rules.error && <><Notice type="error">{rules.error}</Notice>
        <button className="secondary" onClick={loadRules} disabled={!ready}>Tải lại công thức</button></>}
      <p className="muted">Suy luận gia đình áp dụng các luật cho những người đã được nêu tên trong dữ kiện và truy vấn.</p>
    </Panel>
  </div>;
}

function Liar({ ready }: { ready: boolean }) {
  const state = useRequest<LiarResult>();
  const [count, setCount] = useState(0);
  function run() { void state.run('/api/logic/liar-puzzle', {}); }
  useEffect(() => { if (ready) run(); else { state.clear(); setCount(0); } }, [ready]);
  const result = state.result;
  const examined = result?.cases.slice(0, count) ?? [];
  const people = Object.keys(result?.statements ?? {});
  if (!result) return <Panel title="Câu đố người nói dối">
    {state.error ? <><Notice type="error">{state.error}</Notice>
      <button className="secondary" disabled={!ready} onClick={run}>Tải lại câu đố</button></> :
      <Notice>{ready ? 'Đang chuẩn bị các trường hợp…' : 'Đang chờ dịch vụ suy luận.'}</Notice>}
  </Panel>;
  return <>
    <Panel title="Đề bài và lời khai">
      <p>Một trong bốn người làm sập máy chủ và chỉ một người nói thật. Dựa vào các lời khai, hãy tìm thủ phạm và người nói thật.</p>
      <div className="suspects">{Object.entries(result.statements).map(([name, statement]) => <div key={name}>
        <strong>{label(name)}</strong><p>{statement}</p>
      </div>)}</div>
      <details className="secondary-details"><summary>Sáu công thức ràng buộc</summary>
        {result.formulas.map((formula) => <div className="formula" key={formula}>{formula}</div>)}
      </details>
    </Panel>
    <Panel title="Kiểm tra các trường hợp">
      <div className="actions">
        <button className="secondary" disabled={count >= result.cases.length} onClick={() => setCount((value) => value + 1)}>Từng trường hợp</button>
        <button className="primary" disabled={count >= result.cases.length} onClick={() => setCount(result.cases.length)}>Chạy toàn bộ</button>
        <button className="secondary" disabled={!count} onClick={() => setCount(0)}>Đặt lại bảng</button>
      </div>
      <div className="trace-progress"><progress aria-label="Số trường hợp đã xét" max={result.cases.length} value={count} /><span>{count}/{result.cases.length} tổ hợp</span></div>
      {count === result.cases.length && <div className="metrics">
        <Metric title="Thủ phạm">{result.culprits.map(label).join(', ')}</Metric>
        <Metric title="Người nói thật">{result.truth_tellers.map(label).join(', ')}</Metric>
        <Metric title="Số trường hợp hợp lệ">{result.solutions}</Metric>
      </div>}
      {examined.length > 0 && <div className="scroll-region"><Table heads={['Giả sử thủ phạm', ...people.map(label), 'Ràng buộc được thỏa', 'Kết luận']}
        rowClass={(index) => examined[index].valid ? 'valid-row' : undefined}
        rows={examined.map((row) => [label(row.candidate), ...people.map((name) => truth(row.truth[name])),
          `${row.checks.filter(Boolean).length}/${row.checks.length}`, row.valid ? '✓ Hợp lệ' : 'Vi phạm ràng buộc'])} /></div>}
      {!count && <p className="muted">Mỗi dòng thử một người làm thủ phạm và một cách gán đúng/sai cho bốn lời khai.</p>}
    </Panel>
  </>;
}

function Parity({ ready }: { ready: boolean }) {
  const state = useRequest<ParityResult>();
  function run() { void state.run('/api/logic/odd-even', {}); }
  useEffect(() => { if (ready) run(); else state.clear(); }, [ready]);
  const result = state.result;
  if (!result) return <Panel title="Suy luận số chẵn và số lẻ">
    {state.error ? <><Notice type="error">{state.error}</Notice>
      <button className="secondary" disabled={!ready} onClick={run}>Tải lại kiểm chứng</button></> :
      <Notice>{ready ? 'Đang kiểm chứng các mô hình hữu hạn…' : 'Đang chờ dịch vụ suy luận.'}</Notice>}
  </Panel>;
  return <>
    <div className="split">
      <Panel title="Đề bài và ràng buộc">
        <p>Với các quy tắc về chẵn, lẻ và phần tử kế tiếp, có thể suy ra rằng mỗi phần tử đều có một phần tử chẵn lớn hơn hay không?</p>
        <ol className="laws">{result.laws.map((law, index) => <li key={law}><details>
          <summary>{law.replaceAll('successor', 'phần tử kế tiếp').replace('Larger', 'Quan hệ lớn hơn (Larger)')}</summary>
          <div className="formula">{result.formulas[index]}</div>
        </details></li>)}</ol>
        <div className="formula">{result.query}</div>
      </Panel>
      <Panel title="Kiểm chứng hữu hạn">
        <p>Hệ thống kiểm tra các mô hình có 1 đến 3 phần tử. Bộ suy luận trả kết luận sau cho miền gồm 2 phần tử.</p>
        <ReasoningNotice reply={result.result} />
        <Table heads={['Số phần tử', 'Mô hình thỏa ràng buộc', 'Phản ví dụ']}
          rowClass={(index) => result.domains[index].models > 0 && result.domains[index].counterexamples === 0 ? 'valid-row' : undefined}
          rows={result.domains.map((domain) => [domain.size, domain.models, domain.counterexamples])} />
        <p className="muted">Miền có 0 mô hình thỏa ràng buộc chưa có trường hợp để đối chiếu. Chứng minh tổng quát dùng lập luận bên dưới.</p>
      </Panel>
    </div>
    <Panel title="Lập luận tổng quát">
      <p>Chọn phần tử bất kỳ x và gọi y là phần tử kế tiếp của x.</p>
      <ol className="syntax-list">
        <li>Nếu y chẵn, ràng buộc về phần tử kế tiếp cho y lớn hơn x.</li>
        <li>Nếu y lẻ, phần tử kế tiếp z của y là chẵn và lớn hơn y. Tính bắc cầu cho z lớn hơn x.</li>
      </ol>
    </Panel>
  </>;
}

const EXAMPLES = [
  'Every person likes some cat.',
  'Every cat is a mammal.',
  'Every person likes some mammal?',
  'Every tabby is a cat.',
  'There is some cat that every person likes.',
  'If a person likes a cat then the former feeds the latter.',
];
const SEMANTIC_SAMPLE = { facts: EXAMPLES.slice(0, 2), sentence: EXAMPLES[2] };
type SemanticDraft = typeof SEMANTIC_SAMPLE;

function Semantic({ ready, draft, setDraft }: { ready: boolean; draft: SemanticDraft; setDraft: Dispatch<SetStateAction<SemanticDraft>> }) {
  const { facts, sentence } = draft;
  const state = useRequest<Parsed | SemanticResult>();
  const value = sentence.trim();
  const canSubmit = ready && !state.busy && Boolean(value);
  const isStatement = value.endsWith('.');
  const atCapacity = isStatement && facts.length >= 16;
  useEffect(() => { if (!ready) state.clear(); }, [ready]);

  function changeSentence(next: string) {
    state.clear();
    setDraft((previous) => ({ ...previous, sentence: next }));
  }

  function restore(next: SemanticDraft) {
    state.clear();
    setDraft(next);
  }

  async function submit(parseOnly: boolean) {
    if (!canSubmit || !parseOnly && atCapacity) return;
    const parsed = await state.run(parseOnly ? '/api/logic/parse' : '/api/logic/query',
      parseOnly ? { sentence: value } : { sentence: value, facts });
    if (parsed && 'facts' in parsed) setDraft((previous) => ({ ...previous, facts: parsed.facts }));
  }

  const result = state.result;
  return <div className="split">
    <Panel title="Phân tích câu tiếng Anh">
      <p>Câu kết thúc bằng dấu chấm để thêm dữ kiện, hoặc dấu hỏi để truy vấn. Hãy giữ đúng từ vựng và mẫu câu được hỗ trợ.</p>
      <form onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
        <label>Câu đầu vào<input lang="en" maxLength={160} value={sentence} onChange={(event) => changeSentence(event.target.value)} required /></label>
        <div className="actions">
          <button className="primary" disabled={!canSubmit || atCapacity}>{state.busy ? 'Đang xử lý…' : isStatement ? 'Thêm dữ kiện' : 'Chạy suy luận'}</button>
          <button type="button" className="secondary" disabled={!canSubmit} onClick={() => void submit(true)}>Chỉ phân tích</button>
        </div>
      </form>
      {atCapacity && <Notice>Cơ sở tri thức đã có 16 dữ kiện. Bạn vẫn có thể nhập câu hỏi hoặc dùng Chỉ phân tích.</Notice>}
      {state.error && <Notice type="error">{state.error}</Notice>}
      {result && <div className="parse-result">
        <h3>Công thức logic</h3><div className="formula">{result.formula}</div>
        {'status' in result ? <ReasoningNotice reply={result} mode={result.mode} /> :
          <p className="muted">Loại câu {result.mode === 'tell' ? '· Dữ kiện' : '· Truy vấn'}</p>}
      </div>}
      <details open>
        <summary>Câu mẫu được hỗ trợ</summary>
        <div className="example-list">{EXAMPLES.map((item) => <button type="button" className="secondary" lang="en" key={item}
          aria-pressed={sentence === item} title={item.includes(' that every ') ? 'Dùng Chỉ phân tích để xem công thức của câu có lượng từ lồng nhau' : undefined}
          onClick={() => changeSentence(item)}>{item}</button>)}</div>
      </details>
    </Panel>
    <Panel title="Cơ sở tri thức">
      {facts.length ? <ol className="knowledge" lang="en">{facts.map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ol> :
        <Notice>Cơ sở tri thức đang trống.</Notice>}
      <div className="actions">
        <button className="secondary" onClick={() => {
          if (window.confirm('Xóa tất cả dữ kiện trong cơ sở tri thức?')) restore({ ...SEMANTIC_SAMPLE, facts: [] });
        }} disabled={!facts.length}>Xóa cơ sở tri thức</button>
        <button className="secondary" onClick={() => restore(SEMANTIC_SAMPLE)}>Khôi phục dữ liệu mẫu</button>
      </div>
      <p className="muted">Từ vựng hỗ trợ có các từ person, cat, tabby, mammal, likes, feeds và tên Jon, Garfield, Pluto. Những câu khác cấu trúc mẫu có thể nằm ngoài văn phạm.</p>
    </Panel>
  </div>;
}

const STEPS = [
  { icon: 'text', title: 'Câu tiếng Anh', description: 'Nhập một dữ kiện hoặc một câu hỏi theo văn phạm hỗ trợ.' },
  { icon: 'formula', title: 'Công thức logic', description: 'Chuyển ý nghĩa của câu thành vị từ và quan hệ.' },
  { icon: 'knowledge', title: 'Cơ sở tri thức', description: 'Sử dụng các dữ kiện đã được chấp nhận.' },
  { icon: 'adjust', title: 'Chuẩn hóa CNF', description: 'Đưa công thức về dạng chuẩn hội để xử lý theo mệnh đề.' },
  { icon: 'resolve', title: 'Hợp giải', description: 'Kết hợp các mệnh đề qua cặp literal đối nhau.' },
  { icon: 'result', title: 'Kết luận', description: 'Suy ra được, mâu thuẫn hoặc chưa đủ thông tin.' },
];

function Explain() {
  return <Panel title="Quy trình suy luận">
    <ProcessPipeline steps={STEPS} />
    <h3 className="logic-concepts">Đặc tính của bộ suy luận</h3>
    <Table heads={['Khái niệm', 'Ý nghĩa']} rows={[
      ['Khả năng giải thích (Explainability)', 'Người dùng có thể đối chiếu câu đầu vào, công thức, dữ kiện và kết luận.'],
      ['Tính đúng đắn (Soundness)', 'Mọi kết luận suy ra đều là hệ quả logic của các tiền đề.'],
      ['Tính đầy đủ (Completeness)', 'Thủ tục có thể tìm ra mọi hệ quả thuộc phạm vi logic mà nó bảo đảm.'],
    ]} />
  </Panel>;
}

export function Logic({ ready }: { ready: boolean }) {
  const [topic, setTopic] = useState<Topic>('prop');
  const [propDraft, setPropDraft] = useState<PropDraft>({ problem: '1a', values: {} });
  const [familyDraft, setFamilyDraft] = useState<FamilyDraft>({ facts: FAMILY_FACTS, question: FAMILY_QUESTION });
  const [semanticDraft, setSemanticDraft] = useState<SemanticDraft>(SEMANTIC_SAMPLE);
  return <>
    <div className="page-head"><h1>Suy luận logic</h1><p>Từ bảng chân trị đến truy vấn cơ sở tri thức · Stanford CS221</p></div>
    <Tabs items={TOPICS} value={topic} onChange={setTopic} label="Bài toán suy luận logic" />
    {topic === 'prop' && <Proposition ready={ready} draft={propDraft} setDraft={setPropDraft} />}
    {topic === 'family' && <Family ready={ready} draft={familyDraft} setDraft={setFamilyDraft} />}
    {topic === 'liar' && <Liar ready={ready} />}
    {topic === 'parity' && <Parity ready={ready} />}
    {topic === 'parse' && <Semantic ready={ready} draft={semanticDraft} setDraft={setSemanticDraft} />}
    {topic === 'explain' && <Explain />}
  </>;
}
