import type { Fight, Side } from '../../engine/fight';
import { lostShare, LOSSES, type BattleReport, type Cause, type Loss } from '../../engine/report';
import { number } from '../format';

export const LOSS_NAMES: Record<Loss, string> = {
  range: 'Out of range',
  heat: 'Held to stay cool',
  shutDown: 'Shut down',
  broken: 'Weapon lost',
  withdrawing: 'Withdrawing',
  power: 'Short of power',
  aim: 'Harder shots',
  luck: 'Luck',
  wasted: 'More than needed',
};

export const LOSS_HINTS: Record<Loss, string> = {
  range: 'The enemy was further away than the weapon reaches.',
  heat: 'The pilot held fire to follow the heat order.',
  shutDown: 'The mech was too hot to do anything.',
  broken: 'The weapon had been destroyed.',
  withdrawing: 'The mech was getting away.',
  power: 'A generator had been destroyed.',
  aim: 'Distance, speed, aiming or heat made shots harder than the listed accuracy.',
  luck: 'How far the hits were from what their chances suggest. A plus means the dice were kind.',
  wasted: 'Damage beyond what it took to finish the enemy.',
};

export const percent = (share: number) => `${Math.round(share * 100)}%`;

/** What to try next. Only shown after a loss. */
const ADVICE: Record<Cause, string> = {
  range: 'Fight closer, or carry weapons that reach further.',
  heat: 'Fit more heat sinks, or weapons that make less heat. Or accept running hotter.',
  shutDown: 'Lower the heat order, or fit more heat sinks.',
  broken: 'Put more armour where your weapons are, or spread them out.',
  withdrawing: 'Withdraw later, or not at all.',
  power: 'Protect your generator, or carry a second one.',
  aim: 'Fight at a range that suits your weapons, and aim less precisely against fast mechs.',
  luck: 'The plan may be sound. Look at how often this mech wins before changing it.',
  wasted: '',
  guns: 'Find room for more firepower, or make the enemy waste theirs.',
  armour: 'Add armour, or end the fight sooner.',
};

export interface Explanation {
  title: string;
  detail: string;
  advice: string | null;
}

export function explainCause({ setup, winner }: Fight, { sides, cause }: BattleReport): Explanation | null {
  if (!winner || !cause) return null;
  const loser: Side = winner === 'player' ? 'enemy' : 'player';
  const [won, lost] = [setup[winner].name, setup[loser].name];
  const advice = loser === 'player' ? ADVICE[cause] : null;

  if (cause === 'guns') {
    return {
      title: `${won} brought more firepower`,
      detail: `It could have done ${number(Math.round(sides[winner].possible))} damage in this fight. ${lost} could have done ${number(Math.round(sides[loser].possible))}.`,
      advice,
    };
  }
  if (cause === 'armour') {
    return {
      title: `${won} was tougher`,
      detail: `It started with ${sides[winner].toughness} armour and structure. ${lost} started with ${sides[loser].toughness}.`,
      advice,
    };
  }
  const titles: Record<Loss, string> = {
    range: `${lost} spent too long out of range`,
    heat: `${lost} held its fire to stay cool`,
    shutDown: `${lost} overheated and shut down`,
    broken: `${lost} lost its weapons`,
    withdrawing: `${lost} spent the fight getting away`,
    power: `${lost} ran short of power`,
    aim: `${lost} was taking harder shots`,
    luck: 'Luck decided it',
    wasted: '',
  };
  const [cost, other] = [lostShare(sides[loser], cause), lostShare(sides[winner], cause)];
  return {
    title: titles[cause],
    detail:
      cause === 'luck'
        ? `Judging by the odds of each shot, ${lost} should have done ${number(Math.round(sides[loser].done + sides[loser].lost.luck + sides[loser].lost.wasted))} damage. It did ${number(sides[loser].done)}.`
        : `That cost it ${percent(cost)} of the damage it could have done. ${won} lost ${percent(Math.max(0, other))} the same way.`,
    advice,
  };
}

/** The reasons worth showing: any that cost either side something. */
export const shownLosses = ({ sides }: BattleReport) =>
  LOSSES.filter((loss) => Math.round(sides.player.lost[loss]) !== 0 || Math.round(sides.enemy.lost[loss]) !== 0);
