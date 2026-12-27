import type { Aim } from '../hit';
import { shareOf } from '../heat';
import { directionTo, prospect } from './attack';
import { giveOrder, movesFor, type Event } from './battle';
import { isWading, type Point } from './field';
import { distance } from './sight';
import {
  mounted,
  otherSide,
  sideOf,
  WATER_COOLING,
  type Battle,
  type Mech,
  type Mounted,
  type Order,
  type Side,
} from './state';

/**
 * The computer's pilot. It uses the same orders, odds and rules as a player and sees nothing extra. For each mech
 * it weighs every place it could stand by the damage it could do from there, against the damage it might take.
 */

/** How much it minds being hit, as a percentage of how much it likes hitting. */
const CAUTION = 55;
const APPROACH = 60;

interface Volley {
  target: Mech;
  guns: { gun: Mounted; aim: Aim }[];
  /** Average damage, in hundredths, with a bonus for finishing a mech off. */
  worth: number;
}

const torsoLeft = ({ condition }: Mech) => condition.armour.torso + condition.structure.torso;

/** Aiming for the torso pays off once a volley could end the fight, or when the target cannot dodge. */
const aimAt = (target: Mech, gun: Mounted): Aim =>
  target.shutDown || torsoLeft(target) <= gun.weapon.battle.damage * gun.weapon.battle.shots * 2 ? 'torso' : 'any';

function bestVolley(battle: Battle, mech: Mech, actions: number): Volley | null {
  // It will run hot, but not so hot that it shuts down.
  const cooling = mech.stats.cooling + (isWading(battle.field, mech.at, mech.size) ? WATER_COOLING : 0);
  const spare = mech.stats.heatLimit + cooling - mech.heat;
  let best: Volley | null = null;
  for (const target of sideOf(battle, otherSide(mech.side))) {
    const choices = mounted(mech, battle.catalogue)
      .filter(({ key }) => !mech.fired.includes(key))
      .flatMap((gun) => {
        const aim = aimAt(target, gun);
        const odds = prospect(battle, mech, target, gun.weapon, aim);
        return typeof odds === 'string' ? [] : [{ gun, aim, average: odds.average }];
      })
      .sort((a, b) => b.average * a.gun.weapon.battle.actions - a.average * b.gun.weapon.battle.actions);
    const guns: Volley['guns'] = [];
    let [left, heat, worth] = [actions, 0, 0];
    for (const { gun, aim, average } of choices) {
      if (gun.weapon.battle.actions > left || heat + gun.weapon.heat > spare) continue;
      guns.push({ gun, aim });
      left -= gun.weapon.battle.actions;
      heat += gun.weapon.heat;
      worth += average;
    }
    if (guns.length === 0) continue;
    // Prefer targets that are close to falling, so that a side works together.
    worth += Math.floor((worth * 40) / Math.max(20, torsoLeft(target)));
    if (!best || worth > best.worth) best = { target, guns, worth };
  }
  return best;
}

/** The average damage the other side could do to a mech standing here, from where they are now. */
function danger(battle: Battle, mech: Mech): number {
  let sum = 0;
  for (const foe of sideOf(battle, otherSide(mech.side))) {
    if (foe.shutDown) continue;
    for (const { weapon } of mounted(foe, battle.catalogue)) {
      const odds = prospect(battle, foe, mech, weapon, 'any');
      if (typeof odds !== 'string') sum += odds.average;
    }
  }
  return sum;
}

interface Plan {
  to: Point | null;
  volley: Volley | null;
}

const withMech = (battle: Battle, mech: Mech): Battle => ({
  ...battle,
  mechs: battle.mechs.map((other) => (other.id === mech.id ? mech : other)),
});

function choose(battle: Battle, mech: Mech): Plan {
  const foes = sideOf(battle, otherSide(mech.side));
  const options = [{ at: mech.at, actions: 0, path: [] as readonly Point[] }, ...movesFor(battle, mech)];
  let best: Plan & { score: number } = { to: null, volley: null, score: -Infinity };
  for (const { at, actions, path } of options) {
    const moved: Mech = { ...mech, at, moved: mech.moved + path.length };
    const nearest = foes.reduce((a, b) => (distance(moved, b) < distance(moved, a) ? b : a), foes[0] as Mech);
    const there: Mech = { ...moved, facing: path.length > 0 ? directionTo(moved, nearest) : mech.facing };
    const then = withMech(battle, there);
    const volley = bestVolley(then, there, mech.actions - actions);
    // With nothing to shoot at, it closes in. Otherwise it only cares a little about distance.
    const away = distance(there, nearest) * (volley ? 4 : APPROACH);
    const score = (volley?.worth ?? 0) - Math.floor((danger(then, there) * CAUTION) / 100) - away - actions;
    if (score > best.score) best = { to: path.length > 0 ? at : null, volley, score };
  }
  return best;
}

export interface Step {
  order: Order;
  battle: Battle;
  events: readonly Event[];
}

/** Plays a whole turn for the side whose turn it is, ending with the end of the turn. */
export function playTurn(start: Battle): Step[] {
  const steps: Step[] = [];
  let battle = start;
  const give = (order: Order) => {
    const outcome = giveOrder(battle, order);
    if (!outcome.ok) return false;
    battle = outcome.battle;
    steps.push({ order, battle, events: outcome.events });
    return true;
  };
  const current = (id: string) => battle.mechs.find((mech) => mech.id === id) as Mech;

  for (const { id } of sideOf(start, start.turn)) {
    if (battle.winner) break;
    if (current(id).shutDown) continue;
    const plan = choose(battle, current(id));
    if (plan.to) give({ type: 'move', mech: id, to: plan.to });
    // Think again after each shot, because the target may have fallen.
    for (let shot = 0; shot < 6 && !battle.winner; shot += 1) {
      const mech = current(id);
      const volley = bestVolley(battle, mech, mech.actions);
      const next = volley?.guns[0];
      if (!volley || !next) break;
      if (!give({ type: 'fire', mech: id, target: volley.target.id, slot: next.gun.slot, aim: next.aim })) break;
    }
    if (battle.winner) break;
    // Use what is left to duck out of danger, then to cool down.
    const mech = current(id);
    if (mech.actions > 0) {
      const here = danger(battle, mech);
      let safest: { to: Point; risk: number } | null = null;
      for (const { at, path } of movesFor(battle, mech)) {
        const moved = { ...mech, at, moved: mech.moved + path.length };
        const risk = danger(withMech(battle, moved), moved);
        if (risk < (safest?.risk ?? Math.floor((here * 3) / 4))) safest = { to: at, risk };
      }
      if (safest && plan.volley) give({ type: 'move', mech: id, to: safest.to });
    }
    while (current(id).actions > 0 && current(id).heat > shareOf(current(id).stats.heatLimit, 25)) {
      if (!give({ type: 'vent', mech: id })) break;
    }
  }
  if (!battle.winner) give({ type: 'end' });
  return steps;
}

/** Plays a battle to the end with the computer on both sides. */
export function playOut(start: Battle, pilots: Partial<Record<Side, typeof playTurn>> = {}): Battle {
  let battle = start;
  while (!battle.winner) battle = (pilots[battle.turn] ?? playTurn)(battle).at(-1)?.battle ?? battle;
  return battle;
}
