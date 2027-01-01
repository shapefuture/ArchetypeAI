/** A part's character as a node of the 3D map. */
import * as THREE from 'three';
import { Being } from '../cosmos/being';
import { footOf } from '../cosmos/bodies';
import { lookOf, tiltOf } from '../cosmos/studio';
import { glowOf, worldOf } from '../cosmos/who';
import type { Part } from '../pal/traits';

export interface MapBeing {
  group: THREE.Object3D;
  /** What a finger has to hit. The wool itself is made on the graphics card, where a ray cannot find it. */
  target: THREE.Mesh;
  /** How clearly it is seen in the space around it: 1 near, 0 gone. */
  distance(space: THREE.ColorRepresentation, clear: number): void;
  /** Turns its face to somebody at this place. `now` is how far of the way it goes in this frame, up to 1. */
  lookAt(x: number, y: number, z: number, now: number): void;
  dispose(): void;
}
export async function worldGroup(part: Part): Promise<MapBeing> {
  const world = worldOf(part); const look = lookOf(world, glowOf(part)); const being = new Being('map');
  being.set(look, { turn: -0.12, nod: 0.06, roll: tiltOf(world) });
  being.group.position.y = -footOf(look.kinds) * look.size; // its middle, and not its foot, is on its place
  const ball = new THREE.SphereGeometry(1, 12, 8); const nothing = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const target = new THREE.Mesh(ball, nothing); target.scale.setScalar(Math.max(1, look.size * 1.2)); // the small ones are as easy to touch as the big ones
  target.userData = { partId: part.id, shared: true };
  const group = new THREE.Group(); group.add(being.group, target);
  const at = new THREE.Vector3();
  const lookAt = (x: number, y: number, z: number, now: number) => {
    group.getWorldPosition(at); const turn = Math.atan2(x - at.x, z - at.z); const nod = -Math.atan2(y - at.y, Math.hypot(x - at.x, z - at.z)) * 0.5;
    const round = ((((turn - group.rotation.y) % 6.2832) + 9.4248) % 6.2832) - 3.1416; // the short way
    group.rotation.set(group.rotation.x + (nod - group.rotation.x) * now, group.rotation.y + round * now, 0, 'YXZ');
  };
  return { group, target, lookAt, distance: (space, clear) => being.distance(space, clear), dispose: () => { being.dispose(); ball.dispose(); nothing.dispose(); group.removeFromParent(); } };
}
