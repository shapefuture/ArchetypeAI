import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEED_PARTS } from '../pal/traits';
import { worldGroup } from './world-group';

const weak = vi.hoisted(() => ({ now: false }));
vi.mock('../cosmos/studio', async (original) => ({ ...(await original<typeof import('../cosmos/studio')>()), isWeak: () => weak.now, pictureOf: async () => 'data:image/webp;base64,' }));
afterEach(() => { weak.now = false; vi.restoreAllMocks(); });

describe('a character on the map', () => {
  for (const without of [false, true]) {
    it(`can be touched, turns to the person the short way and leaves nothing behind, ${without ? 'without' : 'with'} a graphics chip`, async () => {
      weak.now = without;
      const texture = new THREE.Texture(); const freed = vi.spyOn(texture, 'dispose'); vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValue(texture);
      const scene = new THREE.Scene(); const being = await worldGroup(SEED_PARTS[0]); scene.add(being.group); scene.updateMatrixWorld(true);
      expect(being.target.userData.partId).toBe('seed-planner');
      expect(new THREE.Raycaster(new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, -1)).intersectObject(being.target)).not.toHaveLength(0);
      being.lookAt(-1, 0, -10, 1); expect(being.group.rotation.y).toBeCloseTo(Math.atan2(-1, -10));
      const from = being.group.rotation.y; being.lookAt(1, 0, -10, 0.5); // just past the back: a fifth of a radian, and not almost a full turn
      expect(Math.abs(being.group.rotation.y - from)).toBeLessThan(0.2);
      being.distance(0x0d0b1a, 0.5);
      being.dispose(); expect(scene.children).toHaveLength(0);
      expect(freed).toHaveBeenCalledTimes(without ? 1 : 0);
    });
  }
});
