import { useEffect, useRef } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

export function MathText({ latex }: { latex: string }) {
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (node.current) katex.render(latex, node.current, { throwOnError: false, trust: false });
  }, [latex]);
  return <span ref={node} className="math-text" />;
}
