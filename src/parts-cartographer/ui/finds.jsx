import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../app.jsx';
import { finds, onFinds, replay } from '../alive/finds.ts';
import { emblem } from '../alive/marks.ts';
import { move } from '../alive/body.ts';

function EmblemPicture({ name }) {
  const canvas = useRef(null);
  useEffect(() => {
    const g = canvas.current.getContext?.('2d');
    if (!g) return;
    g.setTransform(2, 0, 0, 2, 32, 32);
    g.clearRect(-16, -16, 32, 32);
    g.lineJoin = g.lineCap = 'round';
    emblem(g, name, 10);
  }, [name]);
  return <canvas ref={canvas} width="64" height="64" style={{ width: 32, height: 32 }} aria-hidden="true" />;
}
/** What was found by chance, kept to be played again. It is not here until there is something in it, and it counts nothing. */
export function Finds() {
  const { t } = useApp();
  const [list, setList] = useState(finds);
  useEffect(() => onFinds(() => setList(finds())), []);
  if (!list.length) return null;
  return (
    <section className="mt24 finds" aria-labelledby="finds-title">
      <h2 className="section-title" id="finds-title" style={{ marginTop: 0 }}>{t('findsT')}</h2>
      <p className="sub" style={{ marginBottom: 12 }}>{t('findsB')}</p>
      <div className="finds-grid">
        {list.map((find) => (
          <button key={find.id} type="button" className="find" onClick={(event) => { move(event.currentTarget, (m) => { m.r.v = 160; m.y.v = -150; }); replay(find); }}>
            <EmblemPicture name={find.emblem} /><span>{t(`find_${find.moment}`)}{find.who ? `: ${t(`kind_${find.who}`)}` : ''}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
