export type CoinPose = 'turn' | 'signature' | 'circulation';

// The two enamel inlays share outlines between the die and the SVG first paint.
// Coordinates are in the 640-unit design space, with Y pointing down.
export type Outline = readonly (
  | readonly [number, number]
  | readonly [number, number, number, number]
  | readonly [number, number, number, number, number, number]
)[];
export const fairCoinDies: readonly { outline: Outline; base: string; light: string }[] = [
  {
    base: '#59ed30',
    light: '#c3ff80',
    outline: [
      [348, 161],
      [354, 164, 351, 176],
      [341, 221],
      [339, 229, 330, 230],
      [166, 259],
      [151, 262, 153, 279],
      [157, 308],
      [159, 323, 175, 319],
      [325, 289],
      [333, 287, 330, 296],
      [323, 323],
      [321, 330, 314, 332],
      [171, 363],
      [156, 367, 159, 382],
      [163, 409],
      [165, 425, 181, 421],
      [308, 391],
      [316, 389, 314, 396],
      [296, 479],
      [294, 489, 282, 490],
      [166, 497, 83, 437, 83, 331],
      [83, 216, 165, 147, 268, 147],
      [307, 147, 348, 161],
    ],
  },
  {
    base: '#cce1f1',
    light: '#ffffff',
    outline: [
      [397, 148],
      [566, 148],
      [576, 148, 573, 160],
      [562, 208],
      [560, 215, 552, 215],
      [457, 215],
      [444, 215, 441, 229],
      [431, 269],
      [427, 282, 441, 282],
      [531, 282],
      [542, 282, 539, 294],
      [528, 340],
      [526, 347, 517, 347],
      [421, 347],
      [409, 347, 406, 361],
      [380, 480],
      [378, 489, 369, 489],
      [328, 489],
      [314, 489, 317, 474],
      [385, 158],
      [387, 148, 397, 148],
    ],
  },
];
export const finish = {
  deep: '#003912',
  field: '#83f531',
  enamel: '#38af17',
  beam: '#e2ff9d',
  rim: '#b3ff72',
};

// Coordinates in units of the coin radius.
export const slotShape = {
  width: 1.17,
  height: 0.245,
  corner: 0.037,
  angle: 11.4,
  dx: 0.025,
  dy: 0.263,
};
