/**
 * Fights run in rounds. Both sides act at once in each round, based on how things stood when it began, so
 * neither gains from going first.
 */
export const ROUND_SECONDS = 5;

/** A fight this long is a draw. It stops two mechs that cannot hurt each other from fighting forever. */
export const MAX_ROUNDS = 60;

export interface FightClock<State> {
  /** Works out the next state. It must return a new state and leave the old one unchanged. */
  step: (state: State, round: number) => State;
  isOver: (state: State) => boolean;
  maxRounds?: number;
}

export interface Timeline<State> {
  /** The state before the fight, then after each round. The position in the list is the round number. */
  states: readonly State[];
  rounds: number;
  outOfTime: boolean;
}

export function runFight<State>(start: State, clock: FightClock<State>): Timeline<State> {
  const maxRounds = clock.maxRounds ?? MAX_ROUNDS;
  if (!Number.isInteger(maxRounds) || maxRounds < 1) throw new RangeError('A fight needs at least one round');

  const states = [start];
  let state = start;
  while (!clock.isOver(state) && states.length <= maxRounds) {
    state = clock.step(state, states.length);
    states.push(state);
  }
  return { states, rounds: states.length - 1, outOfTime: !clock.isOver(state) };
}
