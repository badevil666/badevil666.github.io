/**
 * Which design is the home page. Change the word on the last line, save, and that is the whole switch.
 *
 *   pinscreen   you, built from thousands of pins
 *   house       the sunlit 3D courtyard
 *   descent     the sky, down to a backwater at night
 *   stripes     your shirt's stripes, as op-art
 *   classic     the black React site from before (src/)
 *
 * To try one without changing this file:  DESIGN=house npm run dev
 * To put your choice on the live site:         npm run deploy   (pushing to main does not update it)
 */
export const DESIGNS = ['pinscreen', 'house', 'descent', 'stripes', 'classic'] as const;
export type Design = (typeof DESIGNS)[number];

export const design: Design = 'pinscreen';
