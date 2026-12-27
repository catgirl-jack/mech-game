import type { MechRecord, Summary } from '../../engine/battle/summary';

interface Props {
  summary: Summary;
  onAgain: () => void;
  onBriefing: () => void;
}

const list = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

const KINDS = [
  ['moving', 'Moving'],
  ['firing', 'Firing'],
  ['cooling', 'Venting'],
  ['unused', 'Unused'],
] as const;

function Spent({ record }: { record: MechRecord }) {
  const all = Math.max(1, KINDS.reduce((sum, [kind]) => sum + record.actions[kind], 0));
  return (
    <div className="spent">
      <p><strong>{record.name}</strong> had {all} action points</p>
      <div className="spent-bar" aria-hidden="true">
        {KINDS.map(([kind]) => <i key={kind} className={kind} style={{ width: `${(record.actions[kind] * 100) / all}%` }} />)}
      </div>
      <p className="quiet">{KINDS.map(([kind, name]) => `${name} ${record.actions[kind]}`).join(', ')}</p>
    </div>
  );
}

function Side({ title, mechs }: { title: string; mechs: readonly MechRecord[] }) {
  return (
    <div className="scroller" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Mech</th>
            <th scope="col">Left</th>
            <th scope="col">Hits</th>
            <th scope="col">Damage done</th>
            <th scope="col">Damage taken</th>
            <th scope="col">Knocked out</th>
          </tr>
        </thead>
        <tbody>
          {mechs.map((mech) => (
            <tr key={mech.id}>
              <th scope="row">{mech.name}</th>
              <td>{mech.out ? 'Out' : `${mech.left}%`}</td>
              <td>{mech.hits} of {mech.shots}</td>
              <td>{mech.dealt}</td>
              <td>{mech.taken}</td>
              <td>{mech.knockouts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Report({ summary, onAgain, onBriefing }: Props) {
  const { winner, rounds, turning, luck, hurt, advice, mechs } = summary;
  const mine = mechs.filter(({ side }) => side === 'player');
  const theirs = mechs.filter(({ side }) => side === 'enemy');
  const gap = luck.dealt - luck.expected;
  const fortune = Math.abs(gap) * 10 <= luck.expected ? 'about average luck' : gap > 0 ? 'good luck' : 'bad luck';
  return (
    <div className={`report ${winner === 'player' ? 'player' : 'enemy'}`}>
      <header>
        <h2>{winner === 'player' ? 'Street cleared' : winner === 'enemy' ? 'Squad lost' : 'Nobody won'}</h2>
        <p>
          {rounds} {rounds === 1 ? 'round' : 'rounds'}. {mine.filter(({ out }) => !out).length} of your {mine.length} mechs still standing.
        </p>
      </header>
      <div className="buttons">
        <button type="button" className="main" onClick={onAgain}>Fight again</button>
        <button type="button" onClick={onBriefing}>Change the squad</button>
      </div>
      <section className="cause" aria-labelledby="turning-name">
        <h3 id="turning-name">What decided it</h3>
        {turning ? (
          <p>
            Round {turning.round} swung it {turning.side === 'player' ? 'your way' : 'against you'}
            {turning.knockouts.length > 0 ? `, when ${list(turning.knockouts)} went down` : ''}. {turning.side === 'player' ? 'They' : 'You'} lost {turning.lost} more armour and structure than {turning.side === 'player' ? 'you' : 'they'} did.
          </p>
        ) : <p>Neither side did any real damage.</p>}
        {hurt.open + hurt.flank > 0 ? <p>Of the damage you took, {hurt.open}% landed in the open and {hurt.flank}% came from the side or behind.</p> : null}
        <p>Your shots did {luck.dealt} damage. The same shots average {luck.expected}, so you had {fortune}.</p>
        {advice ? <p className="advice">{advice}</p> : null}
      </section>
      <section aria-labelledby="spent-name">
        <h3 id="spent-name">Where your action points went</h3>
        <div className="pair">{mine.map((record) => <Spent key={record.id} record={record} />)}</div>
      </section>
      <section aria-labelledby="numbers-name">
        <h3 id="numbers-name">The numbers</h3>
        <Side title="Your squad" mechs={mine} />
        <Side title="The enemy" mechs={theirs} />
      </section>
    </div>
  );
}
