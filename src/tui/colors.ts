import { theme } from 'herdr';
import { type Color } from 'gpui-kit';

type ColorName =
  | 'accent'
  | 'accent_foreground'
  | 'blocked'
  | 'border'
  | 'chrome'
  | 'dim'
  | 'done'
  | 'foreground'
  | 'hover'
  | 'idle'
  | 'muted'
  | 'raised'
  | 'selected'
  | 'working';

export type Colors = Record<ColorName, Color>;

// Every theme names these, light or dark, and each is a "#rrggbb" string.
export const colors = (): Colors => theme() as Colors;
