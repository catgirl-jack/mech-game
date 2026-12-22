import { useState } from 'react';
import type { Build } from '../engine/build';
import { DEFAULT_ORDERS, type Orders } from '../engine/orders';
import { startingBuild } from './lab/builds';
import { MechLab } from './lab/MechLab';

const repository = 'https://github.com/catgirl-jack/mech-game';

export function App() {
  const [chassis, setChassis] = useState('drover');
  /** Each chassis keeps its own build, so switching back and forth loses nothing. */
  const [builds, setBuilds] = useState<Record<string, Build>>({});
  const [orders, setOrders] = useState<Orders>(DEFAULT_ORDERS);

  return (
    <>
      <header className="masthead">
        <h1>Mech Game</h1>
        <p>Early version. Nothing is saved yet.</p>
      </header>
      <main>
        <MechLab
          build={builds[chassis] ?? startingBuild(chassis)}
          orders={orders}
          onChassis={setChassis}
          onBuild={(build) => setBuilds({ ...builds, [build.chassis]: build })}
          onOrders={setOrders}
        />
      </main>
      <footer className="quiet">
        <a href={repository}>Source code and progress</a>
      </footer>
    </>
  );
}
