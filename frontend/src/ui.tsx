import type { ReactNode } from 'react'

export function Icon({ name, size = 24 }: { name: string; size?: number }) {
  const chars: Record<string, string> = { home: '⌂', food: '▧', route: '↱', logic: '∴', screen: '⛶', reset: '↻', upload: '⇧', adjust: '≋', feature: '⊞', vector: '⋮', classify: '≡', result: '✓', text: 'Aa', formula: 'ƒ', knowledge: '▤', resolve: '⊢' };
  return <span className="icon" style={{ fontSize: size }} aria-hidden="true">{chars[name] || name}</span>;
}

export function Panel({ title, children, extra, className = '' }: {
  title?: string; children: ReactNode; extra?: ReactNode; className?: string;
}) {
  return <section className={`panel ${className}`}>
    {title && <div className="panel-header"><h2>{title}</h2>{extra}</div>}
    {children}
  </section>;
}

export function Notice({ type = 'info', children }: { type?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return <div className={`notice ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Tabs<T extends string>({ items, value, onChange, label }: {
  items: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void; label: string;
}) {
  return <div className="tabs" role="group" aria-label={label}>
    {items.map(([key, text]) => <button type="button" key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>)}
  </div>;
}

export function Table({ heads, rows, rowClass, currentRow }: {
  heads: ReactNode[]; rows: ReactNode[][]; rowClass?: (index: number) => string | undefined; currentRow?: number;
}) {
  return <div className="table-scroll"><table>
    <thead><tr>{heads.map((head, index) => <th scope="col" key={index}>{head}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index} className={rowClass?.(index)} aria-current={currentRow === index ? 'true' : undefined}>{row.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function Metric({ title, children }: { title: string; children: ReactNode }) {
  return <div className="metric"><strong>{children}</strong><span>{title}</span></div>;
}

export type ProcessStep = { icon: string; title: string; description: string };

export function ProcessPipeline({ steps }: { steps: readonly ProcessStep[] }) {
  return <ol className="process-pipeline">
    {steps.map((step, index) => <li key={step.title}>
      <div className="process-marker"><span aria-hidden="true">{index + 1}</span><Icon name={step.icon} size={21} /></div>
      <strong>{step.title}</strong><p>{step.description}</p>
      {index < steps.length - 1 && <span className="process-arrow" aria-hidden="true" />}
    </li>)}
  </ol>;
}
