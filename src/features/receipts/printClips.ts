/** Made by scripts/build-sounds.py. Where each piece of assets/sounds/printer.wav starts and ends. */
export const RATE = 44100;
/** The blade falls this many seconds after its piece starts. */
export const BLADE = 0.15;
export const LINES = [
  [0, 7497],
  [7497, 14994],
  [14994, 22491],
] as const;
export const GRAPHIC = [22491, 43659] as const;
export const CUT = [43659, 76734] as const;
