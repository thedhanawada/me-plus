import { describe, expect, it } from 'vitest';
import { areaOf, tear, UNIT } from './tear';

const RATIO = 1.5;
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 13);

describe('tear', () => {
  it('tears the same way for the same seed', () => {
    expect(tear(42, RATIO, 6)).toEqual(tear(42, RATIO, 6));
    expect(tear(42, RATIO, 6)).not.toEqual(tear(43, RATIO, 6));
  });

  it('makes as many scraps as it was asked for', () => {
    for (const count of [2, 3, 4, 5, 6]) {
      for (const seed of SEEDS) expect(tear(seed, RATIO, count).scraps).toHaveLength(count);
    }
  });

  it('keeps the sheet the size it was', () => {
    for (const seed of SEEDS) {
      const torn = tear(seed, RATIO, 6);
      expect(torn.w).toBeCloseTo(UNIT);
      expect(torn.h).toBeCloseTo(UNIT / RATIO);
    }
  });

  it('loses no paper: the scraps add up to the sheet', () => {
    for (const seed of SEEDS) {
      const torn = tear(seed, RATIO, 6);
      const total = torn.scraps.reduce((sum, scrap) => sum + areaOf(scrap.paper), 0);
      expect(Math.abs(total / (torn.w * torn.h) - 1)).toBeLessThan(0.001);
    }
  });

  it('keeps every scrap on the sheet', () => {
    for (const seed of SEEDS) {
      const torn = tear(seed, RATIO, 6);
      const points = torn.scraps.flatMap((scrap) => [...scrap.paper, ...scrap.face]);
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.001);
      expect(Math.max(...xs)).toBeLessThanOrEqual(torn.w + 0.001);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.001);
      expect(Math.max(...ys)).toBeLessThanOrEqual(torn.h + 0.001);
    }
  });

  it('makes no slivers', () => {
    for (const seed of SEEDS) {
      const torn = tear(seed, RATIO, 6);
      for (const scrap of torn.scraps) {
        expect(areaOf(scrap.paper) / (torn.w * torn.h)).toBeGreaterThan(0.07);
      }
    }
  });

  it('prints almost all of each scrap, and never more than the paper', () => {
    for (const seed of SEEDS) {
      for (const scrap of tear(seed, RATIO, 6).scraps) {
        const share = areaOf(scrap.face) / areaOf(scrap.paper);
        expect(share).toBeLessThanOrEqual(1.0001);
        expect(share).toBeGreaterThan(0.95);
      }
    }
  });

  it('puts the middle of a scrap inside the sheet', () => {
    for (const seed of SEEDS) {
      const torn = tear(seed, RATIO, 5);
      for (const { centre } of torn.scraps) {
        expect(centre[0]).toBeGreaterThan(0);
        expect(centre[0]).toBeLessThan(torn.w);
        expect(centre[1]).toBeGreaterThan(0);
        expect(centre[1]).toBeLessThan(torn.h);
      }
    }
  });

  it('joins every scrap to the rest', () => {
    for (const count of [2, 4, 5, 6]) {
      for (const seed of SEEDS) {
        const torn = tear(seed, RATIO, count);
        for (const seam of torn.seams) {
          expect(seam.a).not.toBe(seam.b);
          expect(seam.line.length).toBeGreaterThan(1);
        }
        // Walk the joins from the first scrap: every scrap must be reachable.
        const reached = new Set([0]);
        let grew = true;
        while (grew) {
          grew = false;
          for (const { a, b } of torn.seams) {
            if (reached.has(a) !== reached.has(b)) {
              reached.add(a);
              reached.add(b);
              grew = true;
            }
          }
        }
        expect(reached.size).toBe(count);
      }
    }
  });

  it('never joins the same two scraps twice', () => {
    for (const seed of SEEDS) {
      const pairs = tear(seed, RATIO, 6).seams.map(({ a, b }) => `${Math.min(a, b)}-${Math.max(a, b)}`);
      expect(new Set(pairs).size).toBe(pairs.length);
    }
  });
});
