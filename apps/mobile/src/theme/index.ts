/**
 * Theme access. Components call `useTheme()` and read semantic roles:
 *
 *   const t = useTheme();
 *   <View style={{ backgroundColor: t.colors.surface, padding: t.space.lg }} />
 *
 * Never import `palette` in screens; it exists for tokens.ts only.
 */
import {
  colors,
  fonts,
  gradients,
  motion,
  radius,
  shadows,
  space,
  touch,
  type,
  type ColorScheme,
  type Colors,
  type Gradients,
} from './tokens';

export interface Theme {
  scheme: ColorScheme;
  colors: Colors;
  gradients: Gradients;
  shadows: (typeof shadows)['light'];
  space: typeof space;
  radius: typeof radius;
  type: typeof type;
  fonts: typeof fonts;
  motion: typeof motion;
  touch: typeof touch;
}

export function themeFor(scheme: ColorScheme): Theme {
  return {
    scheme,
    colors: colors[scheme],
    gradients: gradients[scheme],
    shadows: shadows[scheme],
    space,
    radius,
    type,
    fonts,
    motion,
    touch,
  };
}

const light = themeFor('light');

/**
 * The Stitch screens are the light playful system (leaf paper, forest green
 * #2A6900). Following the phone's dark setting turns the header neon and lets
 * the wave picture show through a black page. The live session stays dark on
 * its own via the canvas gradient.
 */
export function useTheme(): Theme {
  return light;
}

export { colors, fonts, gradients, motion, radius, shadows, space, touch, type };
export type { ColorScheme, Colors, Gradients };
