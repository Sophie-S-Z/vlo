/* The small drawing helpers of the buddy's picture. One unit is one pixel of the art. */

export type Pen = CanvasRenderingContext2D;
/** A color for each character of a grid. A character with no color stays clear. */
export type Colors = Readonly<Record<string, string>>;
export type Grid = readonly string[];

/**
 * The pen of a buddy's canvas. `willReadFrequently` keeps the canvas in memory. Chrome puts other canvases on
 * the graphics card, and each restart of the graphics process, such as after sleep, made them blank.
 */
export const penOf = (canvas: HTMLCanvasElement): Pen | null =>
  canvas.getContext('2d', { willReadFrequently: true });

export function box(ctx: Pen, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export const dot = (ctx: Pen, x: number, y: number, color: string): void => {
  box(ctx, x, y, 1, 1, color);
};

/** Draws a grid with its top left corner at x and y. `flip` mirrors it. */
export function sprite(ctx: Pen, grid: Grid, x: number, y: number, colors: Colors, flip = false): void {
  grid.forEach((row, r) => {
    for (let i = 0; i < row.length; i += 1) {
      const color = colors[row[flip ? row.length - 1 - i : i] ?? ''];
      if (color) dot(ctx, x + i, y + r, color);
    }
  });
}

/** Draws `paint` over the fill ('o') of `grid` only, so a pattern stays inside the line. */
export function paintOver(ctx: Pen, grid: Grid, paint: Grid, x: number, y: number, colors: Colors): void {
  paint.forEach((row, r) => {
    for (let i = 0; i < row.length; i += 1) {
      const color = colors[row[i] ?? ''];
      if (color && grid[r]?.[i] === 'o') dot(ctx, x + i, y + r, color);
    }
  });
}
