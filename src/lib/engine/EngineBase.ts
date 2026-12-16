import { EngineBaseOption, Target } from "./types";
import { Entity } from "./objects/Entity";
import { BaseGround } from "./objects/BaseGround";
import { Line } from "./objects/Line";
import { EngineError } from "./utils/EngineError";

export class EngineBase{
  public _pps: number;
  public _gravity: number;
  public _friction: number;
  public readonly CORRECTION_NUMBER: number = 0.00000001;
  public readonly FRICTION_STRENGTH: number = 0.1;
  private onChanged: () => void;

  constructor(option: EngineBaseOption,onChanged: () => void){
    this._pps = option.pps;
    this._gravity = option.gravity;
    this._friction = option.friction;
    this.onChanged = onChanged;
  }

  public get pps(): number{
    return this._pps;
  }

  public set pps(value: number) {
    if(value <= 0) throw new EngineError("PPSは0を超える必要があります");

    this._pps = value;
    this.onChanged();
  }

  public get gravity(): number{
    return this._gravity;
  }

  public set gravity(value: number) {
    if(value < 0) throw new EngineError("重力加速度は0を超える必要があります");

    this._gravity = value;
    this.onChanged();
  }

  public get friction(): number{
    return this._friction;
  }

  public set friction(value: number) {
    this._friction = value;
    this.onChanged();
  }

  public get deltaTime(): number{
    return 1/this.pps;
  }

  protected solvePosition(source: Entity,target: Entity): void{
    const totalInvMass = source.invMass + target.invMass;
    if(totalInvMass === 0) return;

    const diffX = target.position.x - source.position.x;
    const diffY = target.position.y - source.position.y;

    const totalRadius = source.radius + target.radius;

    if(
      Math.abs(diffX) >= totalRadius||
      Math.abs(diffY) >= totalRadius
    ) return;

    const distanceSquared = diffX*diffX + diffY*diffY;
    if(distanceSquared > totalRadius*totalRadius) return;

    const distance = Math.sqrt(distanceSquared);

    const move = (distance - totalRadius)/(distance*totalInvMass + this.CORRECTION_NUMBER) * source.stiffness;
    const correctionX = diffX*move;
    const correctionY = diffY*move;

    source.position.x += correctionX*source.invMass;
    source.position.y += correctionY*source.invMass;

    target.position.x -= correctionX*target.invMass;
    target.position.y -= correctionY*target.invMass;
  }

  protected solveGroundPosition(entity: Entity,ground: BaseGround): void{
    const invMass = entity.invMass;
    if(invMass === 0) return;

    let crossX: number;
    let crossY: number;

    if (ground instanceof Line) {
      const diffX = ground.end.x - ground.start.x;
      const diffY = ground.end.y - ground.start.y;
      const lengthSq = diffX * diffX + diffY * diffY;
      const flag = lengthSq > 0 ? ((entity.position.x - ground.start.x) * diffX + (entity.position.y - ground.start.y) * diffY) / lengthSq : 0;
      if (flag <= 0) {
        crossX = ground.start.x;
        crossY = ground.start.y;
      } else if (flag >= 1) {
        crossX = ground.end.x;
        crossY = ground.end.y;
      } else {
        crossX = ground.start.x + flag * diffX;
        crossY = ground.start.y + flag * diffY;
      }
    } else {
      const cross = ground.solvePosition(entity.position);
      crossX = cross.x;
      crossY = cross.y;
    }

    const diffX = crossX - entity.position.x;
    const diffY = crossY - entity.position.y;
    const minDist = entity.radius + ground.width * 0.5;
    const distanceSquared = diffX * diffX + diffY * diffY;
    if(distanceSquared > minDist * minDist) return;

    const distance = Math.sqrt(distanceSquared);

    const move = (distance - minDist) / (distance * invMass + this.CORRECTION_NUMBER) * entity.stiffness;
    entity.position.x = entity.position.x + diffX * move * invMass;
    entity.position.y = entity.position.y + diffY * move * invMass;
  }

  protected solveConnection(source: Entity,target: Entity,targetData: Target): void{
    const totalInvMass = source.invMass + target.invMass;
    if(totalInvMass === 0) return;

    const diffX = target.position.x - source.position.x;
    const diffY = target.position.y - source.position.y;

    const distance = Math.sqrt(diffX*diffX + diffY*diffY);

    const move = (distance - targetData.distance)/(distance*totalInvMass + this.CORRECTION_NUMBER) * targetData.stiffness;
    const correctionX = diffX*move;
    const correctionY = diffY*move;

    source.position.x += correctionX*source.invMass;
    source.position.y += correctionY*source.invMass;

    target.position.x -= correctionX*target.invMass;
    target.position.y -= correctionY*target.invMass;
  }

  protected solveVelocity(entity: Entity): void{
    const k = entity.mass*this.friction*this.FRICTION_STRENGTH;

    entity.velocity.x -= k*entity.velocity.x*this.deltaTime;
    entity.velocity.y -= k*entity.velocity.y*this.deltaTime;
  }

  protected updateVelocity(entity: Entity): void{
    entity.velocity.x = (entity.position.x - entity.prePosition.x)/(1/this.pps);
    entity.velocity.y = (entity.position.y - entity.prePosition.y)/(1/this.pps);

    if(entity.mass != 0){
      entity.velocity.y += this.gravity*this.deltaTime;
    }
  }

  protected updatePosition(entity: Entity): void{
    entity.savePosition();

    entity.position.x += entity.velocity.x*this.deltaTime;
    entity.position.y += entity.velocity.y*this.deltaTime;
  }
}