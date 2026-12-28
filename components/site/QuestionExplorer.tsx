'use client';

import { useEffect, useState } from 'react';
import { CATEGORIES, COVERAGE_TEXT } from '@/lib/categories';
import { EXAMPLE } from './landing-data';

const PICKABLE = CATEGORIES.filter((c) => c.coverage !== 'custom');

/**
 * Pick a category, then a question: shows the kinds of questions shoppers ask in that category and what an
 * audit checks for each. These are question themes, not results. Only Skincare & Beauty has an illustrative
 * example answer to show, and it is labelled as such. Follows the category chosen in the audit form.
 */
export function QuestionExplorer() {
  const [cat, setCat] = useState(PICKABLE[0].id);
  const [sel, setSel] = useState(0);
  const category = PICKABLE.find((c) => c.id === cat) ?? PICKABLE[0];
  const q = category.examples[Math.min(sel, category.examples.length - 1)];
  const example = category.id === 'skincare' ? EXAMPLE.questions.find((x) => x.question === q && x.answered) : undefined;

  useEffect(() => {
    const onCat = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (PICKABLE.some((c) => c.id === id)) {
        setCat(id);
        setSel(0);
      }
    };
    window.addEventListener('si:category', onCat);
    return () => window.removeEventListener('si:category', onCat);
  }, []);

  return (
    <div className="si-wrap">
      <div className="si-qcats" role="radiogroup" aria-label="Category">
        {PICKABLE.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={c.id === cat}
            className={c.id === cat ? 'on' : ''}
            onClick={() => {
              setCat(c.id);
              setSel(0);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="si-qcov">
        <b>{COVERAGE_TEXT[category.coverage].label}.</b> {COVERAGE_TEXT[category.coverage].detail}
      </p>
      <div className="si-qx">
        <div className="si-ql">
          <p className="g small">What shoppers ask about: {category.themes.join(', ').toLowerCase()}</p>
          {category.examples.map((x, i) => (
            <button key={x} type="button" aria-pressed={i === sel} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>
              {x}
            </button>
          ))}
        </div>
        <div className="si-qr" aria-live="polite">
          <p className="g">{category.coverage === 'fixed' ? 'A question from the curated set' : 'An example of the questions this category gets'}</p>
          <h3>{q}</h3>
          {example ? (
            <>
              <p className="g small">Gemini&apos;s answer in the illustrative example, brands shown by role</p>
              <ol className="si-qa" key={q}>
                {example.brands.map((b, n) => (
                  <li key={b} className={b === 'Your brand' ? 'me' : ''} style={{ ['--d' as string]: `${n * 90}ms` }}>
                    <span>{b}</span>
                    <i style={{ ['--w' as string]: `${Math.max(34, 100 - n * 22)}%` }} />
                  </li>
                ))}
                {!example.brands.includes('Your brand') ? (
                  <li className="me miss" style={{ ['--d' as string]: `${example.brands.length * 90}ms` }}>
                    <span>Your brand</span>
                    <em>not named</em>
                  </li>
                ) : null}
              </ol>
            </>
          ) : (
            <ul className="si-qchecks" key={q}>
              <li>
                <b>Who Gemini names</b>
                <span>The brands recommended, in order, and where your brand places, if at all.</span>
              </li>
              <li>
                <b>Your own site</b>
                <span>Whether a page on your site answers this, quoted with the page.</span>
              </li>
              <li>
                <b>What people say</b>
                <span>Praise and complaints on this theme from reviews, Reddit and YouTube.</span>
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
