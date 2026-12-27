import { useEffect, useRef } from 'react';
import { SIZES, type SizeClass } from '../engine/battle/sight';

const CELLS: Record<SizeClass, [width: number, height: number]> = { light: [72, 80], medium: [96, 112], heavy: [176, 160] };

const load = async (name: string) => {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}art/mechs/${name}.webp`;
  await image.decode();
  return image;
};

/** A still picture of a mech, cut from the same sheet the battle uses. */
export function Portrait({ sizeClass, side = 'player' }: { sizeClass: SizeClass; side?: 'player' | 'enemy' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, height] = CELLS[sizeClass];
  useEffect(() => {
    let gone = false;
    const letter = SIZES[sizeClass].letter.toLowerCase();
    Promise.all([load(`${letter}-colour-${side === 'player' ? 1 : 2}`), load(`${letter}-material`)]).then(
      ([colour, material]) => {
        const pen = canvas.current?.getContext('2d', { willReadFrequently: true });
        if (gone || !pen) return;
        const read = (image: HTMLImageElement) => {
          pen.clearRect(0, 0, width, height);
          // The second column faces the viewer.
          pen.drawImage(image, -width, 0);
          return pen.getImageData(0, 0, width, height);
        };
        const [mask, paint] = [read(material), read(colour)];
        for (let at = 0; at < paint.data.length; at += 4) {
          const edge = mask.data[at + 2] ?? 128;
          const shade = edge < 25 ? 0.12 : edge < 110 ? 0.6 : edge > 170 ? 1.12 : 1;
          for (let channel = 0; channel < 3; channel += 1) paint.data[at + channel] = (paint.data[at + channel] ?? 0) * shade;
          paint.data[at + 3] = mask.data[at] === 0 ? 0 : 255;
        }
        pen.putImageData(paint, 0, 0);
      },
      // The name and numbers beside it say everything the picture does.
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [sizeClass, side, width, height]);
  return <canvas ref={canvas} className={`portrait ${side}`} width={width} height={height} style={{ width: width * 1.5, height: height * 1.5 }} aria-hidden="true" />;
}
