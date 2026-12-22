import { describe, expect, it } from 'vitest';
import { applyHit, isDestroyed, type Condition } from './damage';
import type { Random } from './random';

const mech: Condition = {
  armour: { head: 5, torso: 20, leftArm: 10, rightArm: 10, legs: 15 },
  structure: { head: 4, torso: 30, leftArm: 8, rightArm: 8, legs: 12 },
  equipment: { head: [], torso: ['sink'], leftArm: ['gun', 'laser'], rightArm: ['gun'], legs: [] },
};
/** Dice that always break equipment, or never do, and pick the last item. */
const dice = (breaks: boolean): Random => ({ chance: () => breaks, int: (_min, max) => max });

describe('a hit', () => {
  it('takes armour first', () => {
    const { condition, impacts } = applyHit(mech, 'torso', 20, dice(true));
    expect(condition.armour.torso).toBe(0);
    expect(condition.structure.torso).toBe(30);
    expect(impacts).toEqual([
      { location: 'torso', armourLost: 20, structureLost: 0, destroyed: false, broken: [] },
    ]);
  });

  it('then takes structure, and may break one item', () => {
    const hit = applyHit(mech, 'leftArm', 13, dice(true));
    expect(hit.condition.structure.leftArm).toBe(5);
    expect(hit.condition.equipment.leftArm).toEqual(['gun']);
    expect(hit.impacts[0]).toMatchObject({ armourLost: 10, structureLost: 3, broken: ['laser'] });
    expect(applyHit(mech, 'leftArm', 13, dice(false)).impacts[0]?.broken).toEqual([]);
  });

  it('destroys an arm with everything in it, and carries on into the torso', () => {
    const { condition, impacts } = applyHit(mech, 'leftArm', 25, dice(false));
    expect(condition.structure.leftArm).toBe(0);
    expect(condition.equipment.leftArm).toEqual([]);
    expect(condition.armour.torso).toBe(13);
    expect(impacts).toEqual([
      { location: 'leftArm', armourLost: 10, structureLost: 8, destroyed: true, broken: ['gun', 'laser'] },
      { location: 'torso', armourLost: 7, structureLost: 0, destroyed: false, broken: [] },
    ]);
  });

  it('on a missing limb goes straight to the torso', () => {
    const { condition } = applyHit(mech, 'legs', 27, dice(false));
    expect(applyHit(condition, 'legs', 5, dice(false)).impacts.map(({ location }) => location)).toEqual(['torso']);
  });

  it('on the head never carries on, however hard it is', () => {
    const { condition, impacts } = applyHit(mech, 'head', 100, dice(false));
    expect(impacts).toHaveLength(1);
    expect(condition.armour.torso).toBe(20);
    expect(isDestroyed(condition)).toBe(true);
  });

  it('ends the fight for a mech that loses its torso, but not one that loses its limbs', () => {
    expect(isDestroyed(applyHit(mech, 'torso', 50, dice(false)).condition)).toBe(true);
    expect(isDestroyed(applyHit(mech, 'torso', 49, dice(false)).condition)).toBe(false);
    const limbless = { ...mech, structure: { ...mech.structure, leftArm: 0, rightArm: 0, legs: 0 } };
    expect(isDestroyed(limbless)).toBe(false);
  });

  it('leaves the earlier condition alone, so that replays stay true', () => {
    const before = structuredClone(mech);
    applyHit(mech, 'leftArm', 60, dice(true));
    expect(mech).toEqual(before);
  });

  it('must do some damage', () => {
    for (const damage of [0, -1, 1.5]) expect(() => applyHit(mech, 'legs', damage, dice(false))).toThrow(RangeError);
  });
});
