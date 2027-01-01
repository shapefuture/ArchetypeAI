import { useEffect, useState } from 'react';
import type { Pose } from '../alive/cast';
import { glowOf, worldOf } from '../cosmos/who';
import type { Part, Traits } from './traits';

type Who = Partial<Part> & { id: string };
/** The picture of a part's character (cosmos/who.ts says who that is). Give it the part; looks alone are enough for a draft. */
export function Character({ part, traits, pose = 'idle', close = false, dead = false, className, showShadow = true }: {
  part?: Who; traits?: Traits; pose?: Pose; /** Nearer, for a face. */ close?: boolean; dead?: boolean; className?: string; lite?: boolean; showShadow?: boolean;
}) {
  const who = part ?? { id: '', traits };
  const world = worldOf(who);
  const glow = glowOf(who);
  const key = `${JSON.stringify(world)}|${glow}|${pose}|${close}`;
  const [image, setImage] = useState<{ key: string; src: string } | null>(null);
  useEffect(() => {
    let active = true;
    import('../cosmos/studio').then(({ pictureOf }) => pictureOf(world, glow, { pose, close })).then((src) => { if (active) setImage({ key, src }); }, () => { /* the soft shape stays */ });
    return () => { active = false; };
  }, [key]);
  // flow-root: the soft shape's margin stays inside, or the card would be taller until its picture comes.
  return <span className={className} data-character={world.kind} style={{ display: 'flow-root', width: '100%', aspectRatio: '360 / 368', filter: [dead ? 'grayscale(1)' : '', showShadow ? 'drop-shadow(0 6px 5px #0003)' : ''].join(' ') }}>
    {image ? <img src={image.src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
      : <span aria-hidden="true" className="character-wait" />}
  </span>;
}
