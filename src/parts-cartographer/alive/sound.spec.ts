import { afterEach, describe, expect, it, vi } from 'vitest';
import { pitch, pluck, setSound, sfx, syllables } from './sound';

afterEach(() => { setSound(false); vi.unstubAllGlobals(); });

describe('sound', () => {
  it('is silent, and no audio is opened, until it is switched on', () => {
    const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    const node = () => { const made: Record<string, unknown> = { gain: param(), frequency: param(), threshold: param(), start: vi.fn(), stop: vi.fn() }; made.connect = vi.fn(() => made); return made; };
    const started = vi.fn();
    const audio = vi.fn(function AudioContextStub() {
      return { state: 'running', currentTime: 0, destination: {}, suspend: vi.fn(), createGain: node, createDynamicsCompressor: node, createOscillator: () => ({ ...node(), start: started }) };
    });
    vi.stubGlobal('AudioContext', audio);
    pluck(5); sfx.heart(3);
    expect(audio).not.toHaveBeenCalled();
    setSound(true);
    pluck(5);
    expect(audio).toHaveBeenCalledOnce();
    expect(started).toHaveBeenCalled();
  });
  it('has one scale: five steps are an octave, and steps only rise', () => {
    expect(pitch(5) / pitch(0)).toBeCloseTo(2);
    for (let i = -5; i < 15; i += 1) expect(pitch(i + 1)).toBeGreaterThan(pitch(i));
  });
  it('says a line with its length and its question mark', () => {
    expect(syllables('Это вам. Возьмёте?').rise).toBe(2);
    expect(syllables('Идите сюда!').rise).toBe(1);
    expect(syllables('Ой').count).toBe(2);
    expect(syllables('а'.repeat(90)).count).toBe(8);
  });
});
