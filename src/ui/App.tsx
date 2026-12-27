import { useEffect, useRef, useState } from 'react';
import { fields, missions } from '../content';
import type { Mission } from '../content/schema';
import { startBattle, type Entrant } from '../engine/battle/battle';
import type { Battle } from '../engine/battle/state';
import { summarise, type Entry, type Summary } from '../engine/battle/summary';
import type { Build } from '../engine/build';
import { BattleScreen } from './battle/BattleScreen';
import { Report } from './battle/Report';
import { Briefing } from './Briefing';
import { catalogue, findChassis, startingBuild } from './lab/builds';
import { MechLab } from './lab/MechLab';

const repository = 'https://github.com/catgirl-jack/mech-game';

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/** Two of the same chassis get numbers, so that every line in a battle says who it is about. */
export const nameSquad = (squad: readonly Build[]): Entrant[] =>
  squad.map((build, index) => {
    const { name } = findChassis(build.chassis);
    const twins = squad.filter(({ chassis }) => chassis === build.chassis).length > 1;
    return { name: twins ? `${name} ${index + 1}` : name, build };
  });

type View = { at: 'briefing' } | { at: 'refit'; slot: number } | { at: 'battle'; start: Battle } | { at: 'report'; summary: Summary };

export function App() {
  const [mission] = useState<Mission>(missions[0] as Mission);
  const [squad, setSquad] = useState<readonly Build[]>([startingBuild('drover'), startingBuild('tinker')]);
  const [view, setView] = useState<View>({ at: 'briefing' });
  const main = useRef<HTMLElement>(null);

  // Changing screen starts at the top, for eyes and for screen readers.
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus();
  }, [view.at]);

  const change = (slot: number, build: Build) => setSquad(squad.map((entry, index) => (index === slot ? build : entry)));
  const begin = () => {
    const field = fields.find(({ id }) => id === mission.field);
    if (!field) throw new Error(`There is no field called "${mission.field}"`);
    setView({ at: 'battle', start: startBattle({ field, seed: newSeed(), player: nameSquad(squad), enemy: mission.enemy }, catalogue) });
  };
  const finish = (start: Battle) => (entries: readonly Entry[]) => setView({ at: 'report', summary: summarise(start, entries) });

  const inBattle = view.at === 'battle';
  return (
    <div className={inBattle ? 'page in-battle' : 'page'}>
      <header className="masthead">
        <h1>Mech Game</h1>
        <p>{inBattle ? mission.name : 'Early version. Nothing is saved yet.'}</p>
      </header>
      <main ref={main} tabIndex={-1}>
        {view.at === 'briefing' ? (
          <Briefing mission={mission} squad={squad} onChange={change} onRefit={(slot) => setView({ at: 'refit', slot })} onStart={begin} />
        ) : null}
        {view.at === 'refit' ? (
          <MechLab build={squad[view.slot] as Build} onBuild={(build) => change(view.slot, build)} onDone={() => setView({ at: 'briefing' })} />
        ) : null}
        {view.at === 'battle' ? (
          <BattleScreen start={view.start} onOver={finish(view.start)} onLeave={() => setView({ at: 'briefing' })} />
        ) : null}
        {view.at === 'report' ? (
          <Report summary={view.summary} onAgain={begin} onBriefing={() => setView({ at: 'briefing' })} />
        ) : null}
      </main>
      {inBattle ? null : (
        <footer className="quiet">
          <a href={repository}>Source code and progress</a>
        </footer>
      )}
    </div>
  );
}
