import React from 'react';
import { useApp } from '../app.jsx';
import { energyKnown, energyText } from '../core/universe-controls.ts';
import { partName, useMapLinks } from '../core/use-part-links.ts';
import { worldOf } from '../cosmos/who.ts';

/** What in a part's looks says something about it, and what is only our drawing. Nothing here is a finding of its own. */
export function WhyItLooksSo({ part }) {
  const { t, lang, parts } = useApp();
  const { links } = useMapLinks(parts);
  const world = worldOf(part);
  const kept = links.filter((link) => link.kind === 'protects' && link.from === part.id).map((link) => parts.find((other) => other.id === link.to)).filter(Boolean)[0];
  const facts = [
    energyKnown(part) ? t('whyGlow').replace('{energy}', energyText(part, lang)) : t('whyGlowUnknown'),
    world.open < 0.985 && t(part.family === 'exile' ? 'whyBlanketExile' : 'whyBlanket'),
    kept && t('whyKeeps').replace('{name}', partName(kept, lang)),
    t(part.traits.world ? 'whyYours' : 'whyDrawn'),
  ].filter(Boolean);
  return (
    <details className="why-looks">
      <summary>{t('whyTitle')}</summary>
      <ul>{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
    </details>
  );
}
