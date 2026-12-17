
export class SpatialHashGrid<T extends object> {
  private _cellSize: number;

  private readonly cells = new Map<number, T[]>();

  private readonly activeCells: T[][] = [];

  private readonly queryStamps = new WeakMap<T, number>();

  private queryId: number = 0;

  private inverseCellSize: number;

  constructor(cellSize: number){
    if (!Number.isFinite(cellSize) || cellSize <= 0){
      throw new Error("Invalid cell size");
    }

    this._cellSize = cellSize;
    this.inverseCellSize = 1 / cellSize;
  }

  public get cellSize(): number {
    return this._cellSize;
  }

  public setCellSize(cellSize: number): void {
    if (!Number.isFinite(cellSize) || cellSize <= 0) {
      throw new Error("Invalid cell size");
    }
    if (this._cellSize === cellSize) return;

    this._cellSize = cellSize;
    this.inverseCellSize = 1 / cellSize;
    this.clear();
  }

  private getKey(x: number, y: number): number{
    if (x >= -16384 && x < 16384 && y >= -16384 && y < 16384) {
      return ((x + 16384) << 15) | (y + 16384);
    }
    return (x + 0x2000000) * 0x4000000 + (y + 0x2000000);
  }

  public clear(): void{
    const active = this.activeCells;
    for (let i = 0; i < active.length; i++){
      active[i].length = 0;
    }
    active.length = 0;
  }

  public insert(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    item: T
  ): void{
    const inv = this.inverseCellSize;
    const x0 = Math.floor(minX * inv);
    const y0 = Math.floor(minY * inv);
    const x1 = Math.floor(maxX * inv);
    const y1 = Math.floor(maxY * inv);

    for(let y = y0; y <= y1; y++){
      for(let x = x0; x <= x1; x++){
        const key = this.getKey(x, y);

        let cell = this.cells.get(key);

        if(!cell){
          cell = [];
          this.cells.set(key, cell);
        }

        if(cell.length === 0){
          this.activeCells.push(cell);
        }

        cell.push(item);
      }
    }
  }

  public query(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    output: T[]
  ): void{
    output.length = 0;

    const inv = this.inverseCellSize;
    const x0 = Math.floor(minX * inv);
    const y0 = Math.floor(minY * inv);
    const x1 = Math.floor(maxX * inv);
    const y1 = Math.floor(maxY * inv);

    if (x0 === x1 && y0 === y1) {
      const cell = this.cells.get(this.getKey(x0, y0));
      if (!cell) return;
      for (let i = 0; i < cell.length; i++) {
        output.push(cell[i]);
      }
      return;
    }

    let stamp = ++this.queryId;

    if(stamp >= Number.MAX_SAFE_INTEGER){
      this.queryId = stamp = 1;
    }

    for(let y = y0; y <= y1; y++){
      for(let x = x0; x <= x1; x++){
        const cell = this.cells.get(this.getKey(x, y));

        if(!cell || cell.length === 0) continue;

        for(let i = 0; i < cell.length; i++){
          const item = cell[i];

          if(this.queryStamps.get(item) === stamp){
            continue;
          }

          this.queryStamps.set(item, stamp);
          output.push(item);
        }
      }
    }
  }
}
