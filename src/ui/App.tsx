import { useEffect, useRef, useState } from 'react';
import { contracts } from '../content';
import type { Contract } from '../content/schema';
import type { Build } from '../engine/build';
import { checkEntry } from '../engine/contract';
import { fight, type Fight } from '../engine/fight';
import { DEFAULT_ORDERS, type Orders } from '../engine/orders';
import { Battle } from './battle/Battle';
import { Contracts } from './battle/Contracts';
import { catalogue, findChassis, startingBuild } from './lab/builds';
import { MechLab } from './lab/MechLab';

const repository = 'https://github.com/catgirl-jack/mech-game';

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

export function App() {
  const [contract, setContract] = useState<Contract>(contracts[0] as Contract);
  const [chassis, setChassis] = useState('drover');
  /** Each chassis keeps its own build, so switching back and forth loses nothing. */
  const [builds, setBuilds] = useState<Record<string, Build>>({});
  const [orders, setOrders] = useState<Orders>(DEFAULT_ORDERS);
  const [beaten, setBeaten] = useState<ReadonlySet<string>>(new Set());
  const [battle, setBattle] = useState<Fight | null>(null);
  const main = useRef<HTMLElement>(null);

  const build = builds[chassis] ?? startingBuild(chassis);
  const inBattle = battle !== null;

  // Changing screen starts at the top, for eyes and for screen readers.
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus();
  }, [inBattle]);

  const startFight = () =>
    setBattle(
      fight(
        {
          seed: newSeed(),
          distance: contract.distance,
          player: { name: `Your ${findChassis(chassis).name}`, build, orders },
          enemy: contract.enemy,
        },
        catalogue,
      ),
    );
  const finish = () => {
    if (battle?.winner === 'player') setBeaten(new Set([...beaten, contract.id]));
    setBattle(null);
  };

  return (
    <>
      <header className="masthead">
        <h1>Mech Game</h1>
        <p>Early version. Nothing is saved yet.</p>
      </header>
      <main ref={main} tabIndex={-1}>
        {battle ? (
          <Battle fight={battle} onFinish={finish} />
        ) : (
          <>
            <Contracts contract={contract} beaten={beaten} onChoose={setContract} />
            <MechLab
              build={build}
              orders={orders}
              refusals={checkEntry(build, contract, catalogue)}
              onChassis={setChassis}
              onBuild={(next) => setBuilds({ ...builds, [next.chassis]: next })}
              onOrders={setOrders}
              onFight={startFight}
            />
          </>
        )}
      </main>
      <footer className="quiet">
        <a href={repository}>Source code and progress</a>
      </footer>
    </>
  );
}
