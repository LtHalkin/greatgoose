import type { ThemeName } from '../../../shared/types.ts';
export interface Theme { sky: [string, string, string]; far: string; mid: string; near: string; dirt: string; dirtD: string; dirtL: string; top: string; topL: string; topD: string; plat: string; platL: string; liquid: [string, string]; haze: string; stone?: boolean }
export const THEMES: Record<ThemeName, Theme> = {
  meadow: { sky: ['#58bfe6', '#a5e2ef', '#fdf2c8'], far: '#9fd6d2', mid: '#7ec98c', near: '#58b25c', dirt: '#a9683f', dirtD: '#8a5031', dirtL: '#c4844f', top: '#63c04b', topL: '#9be36b', topD: '#3f9639', plat: '#c98d4e', platL: '#e6b377', liquid: ['#48b9dc', '#1f7fb4'], haze: '#fdf2c8' },
  forest: { sky: ['#3f8f9e', '#9ed3b8', '#ffe2a4'], far: '#86bfa6', mid: '#4f9a78', near: '#2f7560', dirt: '#7d5238', dirtD: '#613c2b', dirtL: '#9a6b49', top: '#4aa556', topL: '#86d26a', topD: '#2d7a45', plat: '#a8703e', platL: '#cc9760', liquid: ['#3aa6b8', '#1b6a88'], haze: '#ffe2a4' },
  snow: { sky: ['#4a78c4', '#9dc7ee', '#fbe3ee'], far: '#b9d2f0', mid: '#93b4e0', near: '#6c93cc', dirt: '#6f84b4', dirtD: '#566797', dirtL: '#90a5d0', top: '#f6fbff', topL: '#ffffff', topD: '#bcd4f0', plat: '#8a9fce', platL: '#dcebfb', liquid: ['#7cc8ee', '#3c7fc0'], haze: '#fbe3ee' },
  marsh: { sky: ['#352b5e', '#6a5a93', '#c6a08e'], far: '#5e5588', mid: '#443f6d', near: '#2f3057', dirt: '#4e4358', dirtD: '#3a3146', dirtL: '#655874', top: '#6d8f4a', topL: '#a3bd62', topD: '#4a6a3b', plat: '#6d5668', platL: '#947889', liquid: ['#6fa05a', '#35593f'], haze: '#c6a08e' },
  castle: { sky: ['#1b1740', '#3d2f6d', '#83528a'], far: '#3a2f66', mid: '#2c2453', near: '#211b42', dirt: '#5c5b80', dirtD: '#454468', dirtL: '#77769c', top: '#8d8cb0', topL: '#b3b2d0', topD: '#65648a', plat: '#7a5f74', platL: '#a5869b', liquid: ['#8edb4a', '#3f8f34'], haze: '#83528a', stone: true },
  throne: { sky: ['#2a1238', '#57205a', '#a13d5e'], far: '#4b1f58', mid: '#3a1949', near: '#2a123a', dirt: '#6b4a70', dirtD: '#50355a', dirtL: '#87638c', top: '#c9a24a', topL: '#f2d277', topD: '#94702d', plat: '#8a5a3e', platL: '#c08a55', liquid: ['#8edb4a', '#3f8f34'], haze: '#a13d5e', stone: true },
};
/** Deterministic noise so scenery is identical for both players. */
export const hash = (a: number, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
