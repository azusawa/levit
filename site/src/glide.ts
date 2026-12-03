// A critically damped spring: it pulls toward a target, speeds up from rest,
// slows down as it nears the target and stops there without bouncing. When the
// target moves on the way, it keeps the speed it has toward the new one, but
// drops any speed that would carry it away from it or past it, so it never
// passes a target either.

export interface Spring {
  /** Position, in pixels. */
  pos: number;
  /** Speed, in pixels per second. */
  vel: number;
  /** At rest on the target. */
  done: boolean;
}

/** How stiff the spring is (per second): higher arrives sooner. */
const STIFFNESS = 16;
/** Closer than this to the target, and slower than REST_SPEED, counts as there. */
const REST_DISTANCE = 0.5;
const REST_SPEED = 10;

/** Moves the spring on by `dt` seconds toward `target`. Exact for any `dt`,
 * so a slow frame does not make it overshoot. */
export function springStep(s: Spring, target: number, dt: number): Spring {
  const w = STIFFNESS;
  const d = s.pos - target;
  // A critically damped spring passes its target only when it heads there
  // faster than w * distance; from rest it never does. Cap the speed there.
  const toward = -Math.sign(d);
  const vel0 = toward * Math.min(Math.max(s.vel * toward, 0), w * Math.abs(d));
  const k = vel0 + w * d;
  const e = Math.exp(-w * dt);
  const pos = target + (d + k * dt) * e;
  const vel = (vel0 - w * k * dt) * e;
  if (Math.abs(pos - target) < REST_DISTANCE && Math.abs(vel) < REST_SPEED) return { pos: target, vel: 0, done: true };
  return { pos, vel, done: false };
}

export interface Glide {
  /** Glides the element's scroll position to `top`, from wherever it is, at the
   * speed it already has toward it. */
  to(top: number): void;
  /** Where the glide is heading, or the scroll position when at rest. */
  destination(): number;
}

/** Drives an element's vertical scroll with the spring. Moves at once when
 * `instant()` says so (reduced motion), and lets go as soon as anything else
 * scrolls the element: the reader's wheel, finger, pointer or keys, a dragged
 * scrollbar or a focused link. */
export function createGlide(el: HTMLElement, instant: () => boolean): Glide {
  let spring: Spring = { pos: el.scrollTop, vel: 0, done: true };
  let target = el.scrollTop;
  let frame = 0;
  let last = 0;
  /** The scroll position the glide last set, to notice anything else moving it. */
  let written = el.scrollTop;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    spring = { pos: el.scrollTop, vel: 0, done: true };
  };
  const tick = (now: number) => {
    if (Math.abs(el.scrollTop - written) > 1) {
      stop();
      return;
    }
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    spring = springStep(spring, target, dt);
    el.scrollTop = spring.pos;
    written = el.scrollTop;
    frame = spring.done ? 0 : requestAnimationFrame(tick);
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) {
    el.addEventListener(type, () => frame && stop(), { passive: true });
  }

  return {
    to(top) {
      target = Math.max(0, Math.min(top, el.scrollHeight - el.clientHeight));
      if (instant()) {
        stop();
        el.scrollTop = target;
        return;
      }
      if (frame) return;
      spring = { pos: el.scrollTop, vel: 0, done: false };
      written = el.scrollTop;
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    destination: () => (frame ? target : el.scrollTop),
  };
}
