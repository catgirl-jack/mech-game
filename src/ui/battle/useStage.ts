import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { Battle } from '../../engine/battle/state';
import { Scene } from '../field/scene';
import { Stage, type Label } from '../field/stage';

export type StageState = { status: 'loading' } | { status: 'ready'; stage: Stage } | { status: 'failed'; reason: string };

/** Builds the picture inside a box, keeps it the right size, and clears it away afterwards. */
export function useStage(box: RefObject<HTMLDivElement | null>, start: Battle) {
  const [state, setState] = useState<StageState>({ status: 'loading' });
  const [labels, setLabels] = useState<readonly Label[]>([]);
  // The stage lives for one battle. Later turns reach it through its own methods.
  const first = useRef(start);

  const addLabel = useCallback((label: Label) => {
    // A new line pushes out older ones in the same place, so that two are never drawn on top of each other.
    const clear = (old: Label) => label.born - old.born < 150 || Math.abs(old.x - label.x) > 130 || Math.abs(old.y - label.y) > 70;
    setLabels((current) => [...current.filter(clear), label]);
    window.setTimeout(() => setLabels((current) => current.filter(({ id }) => id !== label.id)), 1500);
  }, []);

  useEffect(() => {
    const host = box.current;
    if (!host) return undefined;
    // A fresh canvas each time, because a browser never gives a used one a second drawing surface.
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    let stage: Stage | null = null;
    let gone = false;
    const { field, mechs } = first.current;
    const lost = () => setState({ status: 'failed', reason: 'The graphics chip stopped responding.' });
    canvas.addEventListener('webglcontextlost', lost);
    Scene.load(canvas, field, mechs, import.meta.env.BASE_URL).then(
      (scene) => {
        if (gone) {
          scene.dispose();
          return;
        }
        stage = new Stage(scene, canvas, field, addLabel);
        stage.sync(first.current);
        stage.resize(true);
        setState({ status: 'ready', stage });
      },
      (error: unknown) => {
        if (!gone) setState({ status: 'failed', reason: error instanceof Error ? error.message : 'The pictures did not load.' });
      },
    );
    const watcher = new ResizeObserver(() => stage?.resize());
    watcher.observe(host);
    return () => {
      gone = true;
      watcher.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      stage?.dispose();
      canvas.remove();
    };
  }, [box, addLabel]);

  return { state, labels };
}
