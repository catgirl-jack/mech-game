const repository = 'https://github.com/catgirl-jack/mech-game';

export function App() {
  return (
    <main>
      <h1>Mech Game</h1>
      <p>Build a mech. Send it to fight. See exactly why it won or lost, then rebuild it.</p>
      <p>
        There is nothing to play yet. The first playable version will let you build a mech, fight and read the full
        battle report.
      </p>
      <p>
        <a href={`${repository}/milestones`}>Follow progress on GitHub</a>
      </p>
    </main>
  );
}
