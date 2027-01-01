/**
 * The style pack: everything about this world that is a matter of looks. Nothing else in alive/ names a colour or a shape.
 *
 * ground     cream paper by day, navy by night; felt characters stand on a flat tint of their family's colour
 * renderer   2D canvas for marks, CSS for bodies; the characters are pictures of the sewn felt models
 * line       1.8 px ink outline, no wobble: felt has no boiling line, and is plain at rest
 * fill       flat, ink outline
 * shapes     heart, star, drop, bolt, cloud, blossom, leaf, moon, swirl, bulb, crown, check, plane, confetti
 * lettering  none: a mark is a picture, words are text in the page
 * motion     a soft toy on a spring: quick to answer, a little overshoot, a real jump, always lands and settles
 * sound      one pentatonic scale, a wordless voice per kind (sound.ts), off until asked
 * voice      the person is «вы»; a character speaks in short first-person lines (cast.ts)
 * art        poses are sewn from the character's own seed, so only the face changes
 * forbidden  impact lettering, speed-line screens, smoke, gradients, emoji as marks, loops
 */
const INK = '#1A1A1A';
export const C = { ink: INK, paper: '#FFFFFF', yellow: '#FBE047', coral: '#F7826E', pink: '#F5A3C7', rose: '#FBD3E0', lilac: '#B39DFA', mist: '#D3C6FC', sky: '#8AC8FA', green: '#68C87A' };
export const CONFETTI = [C.lilac, C.pink, C.green, C.yellow, C.sky, C.coral];
export const LINE = 1.8;
/** A bare line has no fill to stand out by, so at night it is drawn light. */
export const bareLine = (): string => (document.querySelector<HTMLElement>('.phone')?.dataset.theme === 'dark' ? '#F7F4EA' : INK);
