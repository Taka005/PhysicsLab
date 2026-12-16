import { BaseGround } from "./BaseGround";
import { BaseCreateOption, BaseGroundOption, CurveCreateOption, CurveOption } from "../types";
import { Vector } from "../utils/Vector";
import { normalizeAngle } from "../utils/normalizeAngle";

export class Curve extends BaseGround {
  private _start: Vector;
  private _middle: Vector;
  private _end: Vector;
  public center: Vector;
  public radius: number;
  private startAngle: number = 0;
  private endAngle: number = 0;
  private isClockwise: boolean = false;

  constructor(option: CurveOption) {
    super(option);

    this._start = Vector.from(option.start);
    this._middle = Vector.from(option.middle);
    this._end = Vector.from(option.end);
    this.center = this.calcCenter();
    this.radius = Vector.distance(this.start,this.center);
    this.updateArcCache();
  }

  public get start(): Vector{
    return this._start;
  }

  public set start(value: Vector){
    this._start = value;

    this.center = this.calcCenter();
    this.radius = Vector.distance(this.start,this.center);
    this.updateArcCache();
  }

  public get middle(): Vector{
    return this._middle;
  }

  public set middle(value: Vector){
    this._middle = value;

    this.center = this.calcCenter();
    this.radius = Vector.distance(this.start,this.center);
    this.updateArcCache();
  }

  public get end(): Vector{
    return this._end;
  }

  public set end(value: Vector){
    this._end = value;

    this.center = this.calcCenter();
    this.radius = Vector.distance(this.start,this.center);
    this.updateArcCache();
  }

  private calcCenter(): Vector{
    const slope1 = (this.middle.x - this.start.x) / (this.start.y - this.middle.y);
    const slope2 = (this.end.x - this.middle.x) / (this.middle.y - this.end.y);
    const equat1 = (this.start.y + this.middle.y) / 2 - slope1 * ((this.start.x + this.middle.x) / 2);
    const equat2 = (this.middle.y + this.end.y) / 2 - slope2 * ((this.middle.x + this.end.x) / 2);
    const centerX = (equat2 - equat1) / (slope1 - slope2);
    const centerY = slope1 * centerX + equat1;

    return new Vector(centerX, centerY);
  }

  private updateArcCache(): void {
    const startAngle = normalizeAngle(Math.atan2(this._start.y - this.center.y, this._start.x - this.center.x));
    const midAngle = normalizeAngle(Math.atan2(this._middle.y - this.center.y, this._middle.x - this.center.x));
    const endAngle = normalizeAngle(Math.atan2(this._end.y - this.center.y, this._end.x - this.center.x));
    this.startAngle = startAngle;
    this.endAngle = endAngle;
    this.isClockwise = (startAngle > endAngle)
      ? (midAngle > startAngle || midAngle < endAngle)
      : (midAngle > startAngle && midAngle < endAngle);
  }

  public override solvePosition(position: Vector): Vector {
    const diffX = position.x - this.center.x;
    const diffY = position.y - this.center.y;

    const distance = Math.sqrt(diffX * diffX + diffY * diffY);
    if(distance === 0) return this._start;

    const crossAngle = normalizeAngle(Math.atan2(diffY, diffX));

    if(!Curve.IsAngleBetween(crossAngle, this.startAngle, this.endAngle, this.isClockwise)){
      const dsx = this._start.x - position.x;
      const dsy = this._start.y - position.y;
      const dex = this._end.x - position.x;
      const dey = this._end.y - position.y;

      return (dsx * dsx + dsy * dsy < dex * dex + dey * dey) ? this._start : this._end;
    }

    const scale = this.radius / distance;
    return new Vector(this.center.x + diffX * scale, this.center.y + diffY * scale);
  }

  public override equals(target: BaseGround): boolean {
    if(!(target instanceof Curve)) return false;

    return (
      this.id == target.id &&
      this.width == target.width &&
      this.start.equals(target.start) &&
      this.middle.equals(target.middle) &&
      this.end.equals(target.end)
    );
  }

  public override clone(): Curve {
    return new Curve(this.toJSON());
  }

  public override toJSON(): CurveOption {
    return {
      type: "curve",
      id: this.id,
      resource: this.resource.toJSON(),
      width: this.width,
      start: this.start,
      middle: this.middle,
      end: this.end,
      scriptId: this.scriptId
    }
  }

  public static IsAngleBetween(angle: number,startAngle: number,endAngle: number,isClockwise: boolean): boolean{
    if(isClockwise){
      return (angle >= startAngle && angle <= endAngle) || (startAngle > endAngle && (angle >= startAngle || angle <= endAngle));
    }else{
      return (angle <= startAngle && angle >= endAngle) || (startAngle < endAngle && (angle <= startAngle || angle >= endAngle));
    }
  }

  public static create(option: CurveCreateOption): Curve {
    return new Curve({
      type: option.type,
      id: option.id,
      resource: option.resource,
      width: option.width,
      start: option.start,
      middle: option.middle,
      end: option.end,
      scriptId: option.scriptId
    });
  }

  public static isCurveCreateOption(option: BaseCreateOption): option is CurveCreateOption {
    return option.type == "curve";
  }

  public static isCurveOption(option: BaseGroundOption): option is CurveOption {
    return option.type == "curve";
  }

  public static from(option: CurveOption): Curve {
    return new Curve(option);
  }
}