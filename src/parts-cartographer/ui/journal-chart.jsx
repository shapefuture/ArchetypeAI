import React, { useMemo, useState } from 'react';
import { useApp } from '../app.jsx';
import { Seg } from './ui.jsx';
import { journalInsights } from '../core/journal.ts';

/** Which parts the person has written about, counted. No score and no verdict. */
export function JournalChart({ entries }) {
  const { t } = useApp();
  const [period, setPeriod] = useState('month');
  const data = useMemo(() => journalInsights(entries, period), [entries, period]);
  const top = Math.max(1, ...data.bars.map((bar) => bar.count));
  const label = (bar) => (data.by === 'kind' ? t(bar.label) : bar.label);
  return (
    <section className="mt24" aria-labelledby="journal-chart-title">
      <div className="section-title" id="journal-chart-title" style={{ marginTop: 0 }}>{t(data.by === 'part' ? 'jChartPart' : 'jChartKind')}</div>
      <Seg options={[{ v: 'week', l: t('jWeek') }, { v: 'month', l: t('jMonth') }, { v: 'all', l: t('jAll') }]} value={period} onChange={setPeriod} />
      <div className="card frame journal-chart">
        {data.bars.length ? (
          <ul key={period} className="jc-bars">
            {data.bars.map((bar, i) => (
              <li key={bar.key} className={`c${i}`} style={{ '--h': bar.count / top, '--i': i }}>
                <span className="jc-column"><span className="jc-count">{bar.count}</span><i aria-hidden="true" /></span>
                <span className="jc-name">{label(bar)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="sub center" style={{ padding: '28px 0' }}>{t('jChartNone')}</p>}
        {data.by === 'part' && data.unnamed > 0 && <p className="faint mt12" style={{ fontSize: 12.5 }}>{t('jChartUnnamed')}: {data.unnamed}</p>}
      </div>
    </section>
  );
}
