/** A part's character as a node of the 3D map. */
import * as THREE from 'three';
import { Being } from '../cosmos/being';
import { footOf } from '../cosmos/bodies';
import { CARD, isWeak, lookOf, pictureOf, tiltOf, WHOLE } from '../cosmos/studio';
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
/** What is seen of it, standing with its foot at 0. */
interface Body { object: THREE.Object3D; distance: MapBeing['distance']; dispose(): void }

/**
 * Its card's picture, standing in space. On the map a character always faces the person, so this looks the same as the
 * character itself, and a device without a graphics chip can draw twenty of them.
 */
async function standing(part: Part): Promise<Body> {
  const map = await new THREE.TextureLoader().loadAsync(await pictureOf(worldOf(part), glowOf(part)));
  map.premultiplyAlpha = true; // else what is see-through leaves a white rim when the picture is made smaller
  const sheet = new THREE.PlaneGeometry((WHOLE.height * CARD.width) / CARD.height, WHOLE.height); sheet.translate(0, WHOLE.bottom + WHOLE.height / 2, 0);
  const paint = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, haze: { value: new THREE.Color(0, 0, 0) }, fade: { value: 1 } }, side: THREE.DoubleSide, transparent: true,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 haze; uniform float fade; varying vec2 at; void main() { vec4 c = texture2D(map, at); if (c.a < .2) discard; gl_FragColor = vec4(mix(haze, c.rgb / c.a, fade), c.a); }',
  });
  const object = new THREE.Mesh(sheet, paint); object.userData = { shared: true }; object.renderOrder = -1; // before the lines and the names, like everything solid
  return { object, distance: (space, clear) => { paint.uniforms.haze.value.set(space).convertLinearToSRGB(); paint.uniforms.fade.value = clear; }, dispose: () => { sheet.dispose(); paint.dispose(); map.dispose(); } };
}
function woolly(part: Part): Body {
  const world = worldOf(part); const being = new Being('map');
  being.set(lookOf(world, glowOf(part)), { turn: -0.12, nod: 0.06, roll: tiltOf(world) });
  return { object: being.group, distance: (space, clear) => being.distance(space, clear), dispose: () => being.dispose() };
}

export async function worldGroup(part: Part): Promise<MapBeing> {
  const look = lookOf(worldOf(part), 1); const body = isWeak() ? await standing(part) : woolly(part);
  body.object.position.y = -footOf(look.kinds) * look.size; // its middle, and not its foot, is on its place
  const ball = new THREE.SphereGeometry(1, 12, 8); const nothing = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const target = new THREE.Mesh(ball, nothing); target.scale.setScalar(Math.max(1, look.size * 1.2)); // the small ones are as easy to touch as the big ones
  target.userData = { partId: part.id, shared: true };
  const group = new THREE.Group(); group.add(body.object, target);
  const at = new THREE.Vector3();
  const lookAt = (x: number, y: number, z: number, now: number) => {
    group.getWorldPosition(at); const turn = Math.atan2(x - at.x, z - at.z); const nod = -Math.atan2(y - at.y, Math.hypot(x - at.x, z - at.z)) * 0.5;
    const round = ((((turn - group.rotation.y) % 6.2832) + 9.4248) % 6.2832) - 3.1416; // the short way
    group.rotation.set(group.rotation.x + (nod - group.rotation.x) * now, group.rotation.y + round * now, 0, 'YXZ');
  };
  return { group, target, lookAt, distance: body.distance, dispose: () => { body.dispose(); ball.dispose(); nothing.dispose(); group.removeFromParent(); } };
}
