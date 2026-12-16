
import { Entity } from "../objects/Entity";
import { BaseGround } from "../objects/BaseGround";
import { BaseEffect } from "../objects/BaseEffect";
import { Line } from "../objects/Line";
import { Curve } from "../objects/Curve";
import { Booster } from "../objects/Booster";
import { SpatialHashGrid } from "./SpatialHashGrid";

export class SpatialSystem {
  private entityGrid = new SpatialHashGrid<Entity>(32);
  private groundGrid = new SpatialHashGrid<BaseGround>(128);
  private effectGrid = new SpatialHashGrid<BaseEffect>(128);

  private entityCandidates: Entity[] = [];
  private groundCandidates: BaseGround[] = [];
  private effectCandidates: BaseEffect[] = [];

  private lastGroundCount = -1;
  private lastGroundSignature = 0;
  private lastEffectCount = -1;
  private lastEffectSignature = 0;

  public rebuildEntities(entities: Entity[]): void{
    let maxRadius = 16;
    for (let i = 0; i < entities.length; i++) {
      const r = entities[i].diameter / 2;
      if (r > maxRadius) maxRadius = r;
    }

    const desiredCellSize = Math.max(32, Math.ceil((maxRadius * 2) / 16) * 16);
    if (desiredCellSize !== this.entityGrid.cellSize) {
      this.entityGrid.setCellSize(desiredCellSize);
    } else {
      this.entityGrid.clear();
    }

    for(let i = 0; i < entities.length; i++){
      const entity = entities[i];
      const r = entity.diameter / 2;
      const p = entity.position;

      this.entityGrid.insert(
        p.x - r,
        p.y - r,
        p.x + r,
        p.y + r,
        entity
      );
    }
  }

  public rebuildGrounds(grounds: BaseGround[]): void{
    const len = grounds.length;
    let sig = len * 131;
    for (let i = 0; i < len; i++) {
      const g = grounds[i];
      if (g instanceof Line) {
        sig = sig * 1.000001 + g.start.x * 3 + g.start.y * 5 + g.end.x * 7 + g.end.y * 11 + g.width * 13;
      } else if (g instanceof Curve) {
        sig = sig * 1.000001 + g.start.x * 3 + g.start.y * 5 + g.middle.x * 7 + g.middle.y * 11 + g.end.x * 13 + g.end.y * 17 + g.width * 19;
      }
    }
    if (len === this.lastGroundCount && sig === this.lastGroundSignature) {
      return;
    }
    this.lastGroundCount = len;
    this.lastGroundSignature = sig;

    this.groundGrid.clear();

    for(let i = 0; i < len; i++){
      const ground = grounds[i];

      let minX: number;
      let minY: number;
      let maxX: number;
      let maxY: number;

      if(ground instanceof Line){
        minX = Math.min(ground.start.x, ground.end.x);
        minY = Math.min(ground.start.y, ground.end.y);
        maxX = Math.max(ground.start.x, ground.end.x);
        maxY = Math.max(ground.start.y, ground.end.y);
      }else if(ground instanceof Curve){
        minX = Math.min(
          ground.start.x,
          ground.middle.x,
          ground.end.x
        );

        minY = Math.min(
          ground.start.y,
          ground.middle.y,
          ground.end.y
        );

        maxX = Math.max(
          ground.start.x,
          ground.middle.x,
          ground.end.x
        );

        maxY = Math.max(
          ground.start.y,
          ground.middle.y,
          ground.end.y
        );
      }else{
        continue;
      }

      const padding = ground.width / 2;

      this.groundGrid.insert(
        minX - padding,
        minY - padding,
        maxX + padding,
        maxY + padding,
        ground
      );
    }
  }

  public rebuildEffects(effects: BaseEffect[]): void{
    const len = effects.length;
    let sig = len * 131;

    for (let i = 0; i < len; i++) {
      const effect = effects[i];
      if (effect instanceof Booster) {
        sig = sig * 1.000001 + effect.start.x * 3 + effect.start.y * 5 + effect.end.x * 7 + effect.end.y * 11;
      }
    }

    if (len === this.lastEffectCount && sig === this.lastEffectSignature) return;

    this.lastEffectCount = len;
    this.lastEffectSignature = sig;

    this.effectGrid.clear();

    for (let i = 0; i < len; i++) {
      const effect = effects[i];

      if (!(effect instanceof Booster)) continue;

      this.effectGrid.insert(
        Math.min(effect.start.x, effect.end.x),
        Math.min(effect.start.y, effect.end.y),
        Math.max(effect.start.x, effect.end.x),
        Math.max(effect.start.y, effect.end.y),
        effect
      );
    }
  }

  public queryEntities(entity: Entity): Entity[]{
    const p = entity.position;
    const r = entity.diameter / 2;

    this.entityGrid.query(
      p.x - r,
      p.y - r,
      p.x + r,
      p.y + r,
      this.entityCandidates
    );

    return this.entityCandidates;
  }

  public queryGrounds(entity: Entity): BaseGround[]{
    const p = entity.position;
    const r = entity.diameter / 2;

    this.groundGrid.query(
      p.x - r,
      p.y - r,
      p.x + r,
      p.y + r,
      this.groundCandidates
    );

    return this.groundCandidates;
  }

  public queryEffects(entity: Entity): BaseEffect[]{
    const p = entity.position;
    const r = entity.diameter / 2;

    this.effectGrid.query(
      p.x - r,
      p.y - r,
      p.x + r,
      p.y + r,
      this.effectCandidates
    );

    return this.effectCandidates;
  }
}
