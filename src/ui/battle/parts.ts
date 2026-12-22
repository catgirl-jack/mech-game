import { catalogue } from '../lab/builds';

export const partLabel = (id: string) =>
  [...catalogue.weapons, ...catalogue.systems].find((part) => part.id === id)?.name ?? id;
