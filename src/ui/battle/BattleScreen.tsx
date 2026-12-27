import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { playTurn } from '../../engine/battle/ai';
import { prospect } from '../../engine/battle/attack';
import { giveOrder, movesFor, strideOf } from '../../engine/battle/battle';
import { covered, same, tileAt, type Point } from '../../engine/battle/field';
import { canSee, coverFrom } from '../../engine/battle/sight';
import { findMech, isOut, mounted, sideOf, type Battle, type Mech, type Order } from '../../engine/battle/state';
import type { Entry } from '../../engine/battle/summary';
import type { Aim } from '../../engine/hit';
import type { Mark } from '../field/scene';
import { catalogue } from '../lab/builds';
import { describeEvent } from './describe';
import { MechPanel } from './MechPanel';
import { TargetPanel } from './TargetPanel';
import { useStage } from './useStage';

interface Props {
  start: Battle;
  onOver: (entries: readonly Entry[]) => void;
  onLeave: () => void;
}

const weaponNamed = (id: string) => catalogue.weapons.find((weapon) => weapon.id === id);
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function BattleScreen({ start, onOver, onLeave }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const { state, labels } = useStage(box, start);
  const stage = state.status === 'ready' ? state.stage : null;

  const [battle, setBattle] = useState(start);
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  /** Battles that moves can be taken back to. Emptied by anything that rolls dice. */
  const [undo, setUndo] = useState<readonly { battle: Battle; entries: readonly Entry[] }[]>([]);
  const [chosen, setChosen] = useState(start.mechs[0]?.id ?? '');
  const [target, setTarget] = useState<string | null>(null);
  const [aim, setAim] = useState<Aim>('any');
  const [pointer, setPointer] = useState<Point | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [log, setLog] = useState<readonly string[]>([]);
  const [night, setNight] = useState(false);
  const [fast, setFast] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [touched, setTouched] = useState(false);

  const mech = findMech(battle, chosen) as Mech;
  const foe = target ? findMech(battle, target) : undefined;
  const mine = battle.turn === 'player' && !battle.winner && !busy;
  const moves = useMemo(() => (mine ? movesFor(battle, mech) : []), [battle, mech, mine]);

  // --- Playing out what happened ------------------------------------------------------------------------------

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const show = useCallback(
    async (steps: readonly Entry[]) => {
      for (const { battle: after, events } of steps) {
        for (const event of events) {
          const line = describeEvent(event, after);
          if (line) setLog((lines) => [line, ...lines].slice(0, 60));
          if (stage) await stage.play(event, after, weaponNamed);
          if (!alive.current) return;
        }
        stage?.sync(after);
        setBattle(after);
      }
    },
    [stage],
  );

  const finish = useCallback(
    (all: readonly Entry[]) => {
      if (all.at(-1)?.battle.winner) window.setTimeout(() => alive.current && onOver(all), 900);
    },
    [onOver],
  );

  const give = async (order: Order) => {
    if (!mine) return;
    const outcome = giveOrder(battle, order);
    if (!outcome.ok) {
      setNotice(outcome.reason);
      return;
    }
    setNotice('');
    setPointer(null);
    setBusy(true);
    setUndo(order.type === 'move' ? [...undo, { battle, entries }] : []);
    let all = [...entries, { battle: outcome.battle, events: outcome.events }];
    setEntries(all);
    if (order.type === 'end') setTarget(null);
    await show([{ battle: outcome.battle, events: outcome.events }]);
    if (!alive.current) return;

    if (order.type === 'end' && !outcome.battle.winner) {
      // Let the screen say whose turn it is before the computer starts to think.
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      const steps = playTurn(outcome.battle);
      all = [...all, ...steps];
      setEntries(all);
      await show(steps);
      if (!alive.current) return;
      const next = steps.at(-1)?.battle;
      const ready = next && sideOf(next, 'player').find(({ shutDown }) => !shutDown);
      if (ready) {
        setChosen((current) => (next && findMech(next, current)?.shutDown === false && !isOut(findMech(next, current) as Mech) ? current : ready.id));
        stage?.lookAt(ready.id);
      }
    }
    const last = all.at(-1)?.battle;
    if (order.type === 'fire' && last && target) {
      const hit = findMech(last, target);
      if (hit && isOut(hit)) setTarget(null);
    }
    setBusy(false);
    finish(all);
  };

  const takeBack = () => {
    const last = undo.at(-1);
    if (!last || busy) return;
    setBattle(last.battle);
    setEntries(last.entries);
    setUndo(undo.slice(0, -1));
    stage?.sync(last.battle);
    setNotice('Move taken back.');
  };

  const choose = (id: string) => {
    setChosen(id);
    setNotice('');
    stage?.lookAt(id);
  };

  const command = useRef<HTMLDivElement>(null);
  // On a small screen the orders sit under the field, so bring the target's sheet into sight.
  useEffect(() => {
    if (target && window.matchMedia('(max-width: 56rem)').matches) command.current?.querySelector('.sheet')?.scrollIntoView({ block: 'start' });
  }, [target]);

  const pick = (id: string) => {
    setPointer(null);
    setTarget(id);
    setNotice('');
    stage?.lookAt(id);
  };

  // --- The pointer and the keyboard ----------------------------------------------------------------------------

  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  /** The place a mech would stand to cover this tile. A large mech covers four, so any of them will do. */
  const standFor = (tile: Point | null) =>
    tile
      ? (moves.find(({ at }) => same(at, tile)) ??
        moves.filter(({ at }) => covered(at, mech.size).some((point) => same(point, tile))).sort((a, b) => a.cost - b.cost)[0])
      : undefined;

  const act = (tile: Point | null, id: string | null) => {
    const found = id ? findMech(battle, id) : undefined;
    if (found && found.side === 'enemy') pick(found.id);
    else if (found && found.id !== chosen) choose(found.id);
    else if (tile) {
      const move = standFor(tile);
      if (move) void give({ type: 'move', mech: chosen, to: move.at });
      else if (mine && !found) {
        setTarget(null);
        setNotice(tileAt(battle.field, tile.x, tile.y)?.obstacle ? 'Nothing can stand there.' : `${mech.name} cannot get there this turn.`);
      }
    }
  };

  const onDown = (event: PointerEvent) => {
    if ((event.target as HTMLElement).tagName !== 'CANVAS') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, moved: false };
  };
  const onMove = (event: PointerEvent) => {
    if (!stage) return;
    const from = drag.current;
    if (from) {
      const [dx, dy] = [event.clientX - from.x, event.clientY - from.y];
      if (from.moved || Math.hypot(dx, dy) > 8) {
        stage.pan(dx, dy);
        drag.current = { x: event.clientX, y: event.clientY, moved: true };
      }
    } else if (event.pointerType === 'mouse') {
      const { tile } = stage.under(event.clientX, event.clientY);
      setPointer((current) => (current && tile && same(current, tile) ? current : tile));
    }
  };
  const onUp = (event: PointerEvent) => {
    const from = drag.current;
    drag.current = null;
    if (!stage || !from || from.moved) return;
    const { mech: id, tile } = stage.under(event.clientX, event.clientY);
    // A finger cannot hover, so the first tap shows the move and the second one makes it.
    const move = id ? undefined : standFor(tile);
    if (event.pointerType === 'touch' && move && !(aimed && same(aimed.at, move.at))) {
      setPointer(tile);
      setNotice('');
      setTouched(true);
    } else act(tile, id);
  };

  const onKey = (event: KeyboardEvent) => {
    if (!stage) return;
    const arrows: Record<string, Point> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
    let step = arrows[event.key];
    if (step) {
      event.preventDefault();
      // Keep each arrow pointing roughly the same way on the screen after the view turns.
      for (let turn = 0; turn < stage.turn; turn += 1) step = { x: -step.y, y: step.x };
      const from = pointer ?? mech.at;
      const next = { x: from.x + step.x, y: from.y + step.y };
      const tile = tileAt(battle.field, next.x, next.y);
      if (tile) {
        setPointer(next);
        stage.look({ x: next.x + 0.5, y: next.y + 0.5, feet: tile.height });
      }
    } else if ((event.key === 'Enter' || event.key === ' ') && pointer) {
      event.preventDefault();
      const there = battle.mechs.find((entry) => !isOut(entry) && covered(entry.at, entry.size).some((point) => same(point, pointer)));
      act(pointer, there?.id ?? null);
    }
  };

  // --- What the field shows ------------------------------------------------------------------------------------

  const aimed = standFor(pointer);
  const threats = useMemo(() => {
    if (!aimed) return [];
    const there: Mech = { ...mech, at: aimed.at };
    return sideOf(battle, 'enemy')
      .filter((enemy) => canSee(battle.field, enemy, there))
      .map((enemy) => ({ name: enemy.name, cover: coverFrom(battle.field, enemy, there) }));
  }, [aimed, battle, mech]);
  /** The best shot at each enemy from there, with the action points that would be left. */
  const chances = useMemo(() => {
    if (!aimed) return [];
    const left = mech.actions - aimed.actions;
    const there: Mech = { ...mech, at: aimed.at };
    const guns = mounted(mech, catalogue).filter(({ key, weapon }) => !mech.fired.includes(key) && weapon.actions <= left);
    return sideOf(battle, 'enemy').flatMap((enemy) => {
      const best = Math.max(
        0,
        ...guns.map(({ weapon }) => {
          const odds = prospect(battle, there, enemy, weapon, 'any');
          return typeof odds === 'string' ? 0 : odds.chance.value;
        }),
      );
      return best > 0 ? [`${enemy.name} ${best}%`] : [];
    });
  }, [aimed, battle, mech]);

  useEffect(() => {
    if (!stage) return;
    const near: Point[] = [];
    const far: Point[] = [];
    const cheapest = Math.min(...mounted(mech, catalogue).map(({ weapon }) => weapon.actions), Infinity);
    for (const { at, actions } of moves) (mech.actions - actions >= cheapest ? near : far).push(...covered(at, mech.size));
    const marks: Mark[] = [
      { ink: 2, fill: 0.06, tiles: far },
      { ink: 1, fill: 0.14, tiles: near },
    ];
    if (foe && !isOut(foe)) marks.push({ ink: 4, fill: 0.42, tiles: covered(foe.at, foe.size) });
    if (aimed) {
      marks.push({ ink: 3, fill: 0.3, tiles: aimed.path.flatMap((at) => covered(at, mech.size)) });
      marks.push({ ink: 7, fill: 0.55, tiles: covered(aimed.at, mech.size) });
    } else if (pointer && mine) marks.push({ ink: 7, fill: 0.12, tiles: [pointer] });
    stage.marks = marks;
    stage.chosen = battle.turn === 'player' && !battle.winner ? chosen : null;
    stage.target = foe && !isOut(foe) ? foe.id : null;
    stage.night = night;
    stage.speed = fast ? 2.5 : 1;
  }, [stage, moves, aimed, pointer, foe, mech, chosen, battle, night, fast, mine]);

  const hint = () => {
    if (battle.winner) return battle.winner === 'player' ? 'The street is yours.' : 'The battle is over.';
    if (battle.turn === 'enemy') return 'Enemy turn';
    if (busy) return '';
    if (notice) return notice;
    if (aimed) {
      const cost = `${plural(aimed.path.length, 'tile')}, ${plural(aimed.actions, 'action point')}.`;
      const seen = threats.map(({ name, cover }) => (cover.hidden > 0 ? `${name} (${cover.hidden}% hidden)` : `${name} (in the open)`));
      const shots = chances.length > 0 ? ` You could then hit ${chances.join(', ')}.` : '';
      return `${cost}${shots} ${seen.length > 0 ? `Seen by ${seen.join(', ')}.` : 'Out of sight.'}${touched ? ' Tap again to go.' : ''}`;
    }
    if (mech.actions === 0) return `${mech.name} has no action points left.`;
    return `One action point carries ${mech.name} ${plural(strideOf(mech), 'tile')}. Choose a tile to move, or an enemy to shoot at.`;
  };

  const spent = sideOf(battle, 'player').every(({ actions, shutDown }) => actions === 0 || shutDown);
  const canFire = foe && mine && mounted(mech, catalogue).some(({ weapon }) => typeof prospect(battle, mech, foe, weapon, aim) !== 'string');

  return (
    <div className="battle">
      <div
        className="stage"
        ref={box}
        tabIndex={0}
        role="application"
        aria-label="Battlefield. Use the arrow keys to move the pointer, and Enter to walk there or choose a mech."
        aria-describedby="battle-hint"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={(event) => {
          // Lifting a finger also counts as leaving, and must not wipe the move it has just shown.
          if (event.pointerType === 'mouse' && !drag.current) setPointer(null);
        }}
        onWheel={(event) => (event.ctrlKey ? undefined : stage?.zoom(event.deltaY < 0 ? 1 : -1))}
        onKeyDown={onKey}
      >
        {state.status === 'loading' ? <p className="stage-note">Setting out the street</p> : null}
        {state.status === 'failed' ? (
          <div className="stage-note">
            <p>
              <strong>The battlefield could not be drawn.</strong> {state.reason}
            </p>
            <p>This game needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari.</p>
          </div>
        ) : null}
        {labels.map(({ id, text, tone, x, y }) => (
          <span key={id} className={`float ${tone}`} style={{ left: x, top: y }} aria-hidden="true">
            {text}
          </span>
        ))}
        <p className={battle.turn === 'player' ? 'round' : 'round enemy'}>
          Round {battle.round}. {battle.winner ? 'Battle over' : battle.turn === 'player' ? 'Your turn' : 'Enemy turn'}
        </p>
        <div className="view-tools" role="group" aria-label="View">
          <button type="button" aria-label="Turn the view left" onClick={() => void stage?.rotate(-1)}>⟲</button>
          <button type="button" aria-label="Turn the view right" onClick={() => void stage?.rotate(1)}>⟳</button>
          <button type="button" aria-label="Zoom in" onClick={() => stage?.zoom(1)}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => stage?.zoom(-1)}>−</button>
        </div>
        <p className="hint" id="battle-hint" role="status">{hint()}</p>
      </div>

      <div className="command" ref={command}>
        <div className="squad" role="group" aria-label="Your squad">
          {battle.mechs.filter(({ side }) => side === 'player').map((entry) => (
            <button key={entry.id} type="button" className="member" aria-pressed={entry.id === chosen} disabled={isOut(entry)} onClick={() => choose(entry.id)}>
              <strong>{entry.name}</strong>
              <span>{isOut(entry) ? 'Out of the fight' : entry.shutDown ? 'Shut down' : `${entry.actions} of 6 points`}</span>
              <span className="pips" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => <i key={index} className={index < entry.actions ? 'on' : ''} />)}
              </span>
            </button>
          ))}
        </div>

        {foe && !isOut(foe) ? (
          <TargetPanel
            battle={battle}
            mech={mech}
            foe={foe}
            aim={aim}
            ready={mine}
            onAim={setAim}
            onFire={(slot) => void give({ type: 'fire', mech: mech.id, target: foe.id, slot, aim })}
            onClose={() => setTarget(null)}
          />
        ) : (
          <MechPanel battle={battle} mech={mech} ready={mine} onTarget={pick} />
        )}

        <div className="orders-bar">
          <button type="button" disabled={!mine || mech.heat === 0 || mech.actions === 0 || mech.shutDown} onClick={() => void give({ type: 'vent', mech: mech.id })}>
            Vent heat
          </button>
          <button type="button" disabled={undo.length === 0 || !mine} onClick={takeBack}>
            Undo move
          </button>
          <button type="button" className={spent || !canFire ? 'main' : ''} disabled={!mine} onClick={() => void give({ type: 'end' })}>
            End turn
          </button>
        </div>

        <details className="log">
          <summary>What happened</summary>
          <ol>
            {log.map((line, index) => (
              <li key={log.length - index}>{line}</li>
            ))}
          </ol>
        </details>
        <div className="options">
          <label><input type="checkbox" checked={night} onChange={() => setNight(!night)} /> Night</label>
          <label><input type="checkbox" checked={fast} onChange={() => setFast(!fast)} /> Faster</label>
          {leaving ? (
            <span>
              Give up this battle?{' '}
              <button type="button" className="plain" onClick={onLeave}>Give up</button>{' '}
              <button type="button" className="plain" onClick={() => setLeaving(false)}>Keep fighting</button>
            </span>
          ) : (
            <button type="button" className="plain" onClick={() => setLeaving(true)}>Leave battle</button>
          )}
        </div>
      </div>
    </div>
  );
}
