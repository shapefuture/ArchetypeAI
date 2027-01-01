export type MotionMode = 'still' | 'gentle' | 'lively';
export type SensoryPreset = MotionMode | 'custom';
export type SensoryPreferences = {
  preset: SensoryPreset;
  motion: MotionMode;
  sound: boolean;
  texture: boolean;
  density: 'open' | 'compact';
  /** The Sakuga pack on every control (services/press-fx.ts). Off unless chosen (owner decision, 2027-01-01). */
  comic: boolean;
};

export const SENSORY_PREFERENCES_KEY = 'ifs.sensory.v1';
/** New people start with the full animations (owner decision, 2027-01-01). System reduced motion still turns them off. */
export const DEFAULT_SENSORY_PREFERENCES: SensoryPreferences = {
  preset: 'lively', motion: 'lively', sound: false, texture: true, density: 'open', comic: false,
};

const PRESETS: Record<MotionMode, SensoryPreferences> = {
  still: { preset: 'still', motion: 'still', sound: false, texture: false, density: 'open', comic: false },
  gentle: { preset: 'gentle', motion: 'gentle', sound: false, texture: true, density: 'open', comic: false },
  lively: { preset: 'lively', motion: 'lively', sound: false, texture: true, density: 'open', comic: false },
};

export function selectSensoryPreset(preset: MotionMode): SensoryPreferences {
  return { ...PRESETS[preset] };
}

const SCENE_CLOCK_STEP: Record<MotionMode, number> = { still: 0, gentle: 0.002, lively: 0.006 };

/** Per-frame advance of the ambient scene clock. System reduced motion always stops it, whatever the preset. */
export function sceneClockStep(mode: MotionMode, systemReducedMotion: boolean): number {
  return systemReducedMotion ? 0 : SCENE_CLOCK_STEP[mode];
}

export function updateSensoryPreference<K extends keyof Pick<SensoryPreferences, 'motion' | 'sound' | 'texture' | 'density' | 'comic'>>(
  current: SensoryPreferences,
  key: K,
  value: SensoryPreferences[K],
): SensoryPreferences {
  return { ...current, [key]: value, preset: 'custom' };
}

export function normalizeSensoryPreferences(value: unknown): SensoryPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...DEFAULT_SENSORY_PREFERENCES };
  const candidate = value as Partial<SensoryPreferences>;
  return {
    preset: candidate.preset === 'still' || candidate.preset === 'gentle' || candidate.preset === 'lively' || candidate.preset === 'custom'
      ? candidate.preset : DEFAULT_SENSORY_PREFERENCES.preset,
    motion: candidate.motion === 'still' || candidate.motion === 'gentle' || candidate.motion === 'lively'
      ? candidate.motion : DEFAULT_SENSORY_PREFERENCES.motion,
    sound: typeof candidate.sound === 'boolean' ? candidate.sound : DEFAULT_SENSORY_PREFERENCES.sound,
    texture: typeof candidate.texture === 'boolean' ? candidate.texture : DEFAULT_SENSORY_PREFERENCES.texture,
    density: candidate.density === 'open' || candidate.density === 'compact' ? candidate.density : DEFAULT_SENSORY_PREFERENCES.density,
    comic: candidate.comic === true,
  };
}

function localStoragePort(): Pick<Storage, 'getItem' | 'setItem'> | undefined {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export function loadSensoryPreferences(storage = localStoragePort()): SensoryPreferences {
  try {
    const raw = storage?.getItem(SENSORY_PREFERENCES_KEY);
    return raw ? normalizeSensoryPreferences(JSON.parse(raw)) : { ...DEFAULT_SENSORY_PREFERENCES };
  } catch { return { ...DEFAULT_SENSORY_PREFERENCES }; }
}

/** Returns false when the choice could not be stored; the caller keeps it for this session only. */
export function saveSensoryPreferences(preferences: SensoryPreferences, storage = localStoragePort()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SENSORY_PREFERENCES_KEY, JSON.stringify(normalizeSensoryPreferences(preferences)));
    return true;
  } catch { return false; /* denied, unavailable, or full storage */ }
}
