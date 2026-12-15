'use client';

import { useState } from 'react';
import { EXAMPLE } from './landing-data';

/** Pick a question, see who gets named. Answers come from the illustrative example report. */
export function QuestionExplorer() {
  const qs = EXAMPLE.questions;
  const [sel, setSel] = useState(0);
  const q = qs[sel];
  const named = q.brands.includes(EXAMPLE.brand);
  return (
    <div className="si-qx si-wrap">
      <div className="si-ql">
        {qs.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === sel} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>
            {x.question}
          </button>
        ))}
      </div>
      <div className="si-qr" aria-live="polite">
        <p className="g">Gemini answer, example report</p>
        <h3>{q.question}</h3>
        {q.answered ? (
          <ol className="si-qa" key={q.id}>
            {q.brands.map((b, n) => (
              <li key={b} className={b === EXAMPLE.brand ? 'me' : ''} style={{ ['--d' as string]: `${n * 90}ms` }}>
                <span>{b}</span>
                <i style={{ ['--w' as string]: `${Math.max(34, 100 - n * 22)}%` }} />
              </li>
            ))}
            {!named ? (
              <li className="me miss" style={{ ['--d' as string]: `${q.brands.length * 90}ms` }}>
                <span>{EXAMPLE.brand}</span>
                <em>not named</em>
              </li>
            ) : null}
          </ol>
        ) : (
          <p className="si-qa-ex">This question had no usable answer, so it is not counted.</p>
        )}
      </div>
    </div>
  );
}
