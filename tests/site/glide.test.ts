import { describe, it, expect } from 'vitest';
import { springStep, type Spring } from '../../site/src/glide';

const FRAME = 1 / 60;

/** Runs the spring frame by frame until it settles, and returns every state. */
function run(from: Spring, target: number, frames = 600): Spring[] {
  const states = [from];
  let s = from;
  for (let i = 0; i < frames && !s.done; i++) {
    s = springStep(s, target, FRAME);
    states.push(s);
  }
  return states;
}

describe('springStep', () => {
  it('comes to rest exactly on the target, within about half a second', () => {
    const states = run({ pos: 0, vel: 0, done: false }, 600);
    expect(states.at(-1)).toEqual({ pos: 600, vel: 0, done: true });
    expect(states.length - 1).toBeLessThan(45);
  });

  it('never passes the target', () => {
    const states = run({ pos: 0, vel: 0, done: false }, 600);
    for (const s of states) expect(s.pos).toBeLessThanOrEqual(600);
    for (let i = 1; i < states.length; i++) expect(states[i].pos).toBeGreaterThanOrEqual(states[i - 1].pos);
  });

  it('speeds up from rest, then slows down as it nears the target', () => {
    const speeds = run({ pos: 0, vel: 0, done: false }, 600).map((s) => s.vel);
    const peak = speeds.indexOf(Math.max(...speeds));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(speeds.length / 2);
    expect(speeds[1]).toBeLessThan(speeds[peak]);
    expect(speeds.at(-2)!).toBeLessThan(speeds[peak] / 10);
  });

  it('keeps its speed when the target changes on the way', () => {
    const moving = run({ pos: 0, vel: 0, done: false }, 600, 5).at(-1)!;
    const turned = springStep(moving, 900, FRAME);
    expect(turned.vel).toBeGreaterThan(moving.vel * 0.8);
    expect(run(turned, 900).at(-1)!.pos).toBe(900);
  });

  it('does not pass a new target that lies behind it, nor one just ahead while it is moving fast', () => {
    const moving = run({ pos: 0, vel: 0, done: false }, 600, 6).at(-1)!;
    expect(moving.vel).toBeGreaterThan(1000);
    const back = moving.pos - 20;
    for (const s of run(moving, back)) expect(s.pos).toBeLessThanOrEqual(moving.pos + 0.001);
    expect(run(moving, back).at(-1)!.pos).toBe(back);
    const near = moving.pos + 5;
    for (const s of run(moving, near)) expect(s.pos).toBeLessThanOrEqual(near);
  });

  it('lands on the target without passing it, even after a long time between frames', () => {
    expect(springStep({ pos: 0, vel: 0, done: false }, 600, 5)).toEqual({ pos: 600, vel: 0, done: true });
  });

  it('stays put when already at rest on the target', () => {
    expect(springStep({ pos: 600, vel: 0, done: false }, 600, FRAME)).toEqual({ pos: 600, vel: 0, done: true });
  });
});
