import { Entity } from "./Entity";
import { Vector } from "../utils/Vector";
import type { EntityOption, BaseBodyOption } from "../types";
import { BaseObject } from "./BaseObject";

export abstract class BaseBody extends BaseObject{
  public readonly entities: Entity[] = [];

  constructor(option: BaseBodyOption) {
    super(option);

    this.addAllEntities(option.entities ?? []);
  }

  public get count(): number {
    return this.entities.length;
  }

  public get isStop(): boolean {
    return this.entities.every(entity => entity.isStop);
  }

  public get position(): Vector {
    const entityCount = this.entities.length;
    if (entityCount === 0) return new Vector(0, 0);
    if (entityCount === 1) return new Vector(this.entities[0].position.x, this.entities[0].position.y);

    let sumX = 0;
    let sumY = 0;
    for(let i = 0; i < entityCount; i++){
      const p = this.entities[i].position;
      sumX += p.x;
      sumY += p.y;
    }

    return new Vector(sumX / entityCount, sumY / entityCount);
  }

  public set position(value: Vector) {
    const diff = value.subtract(this.position);

    this.entities.forEach(entity => {
      entity.position.x += diff.x;
      entity.position.y += diff.y;
      entity.prePosition.x += diff.x;
      entity.prePosition.y += diff.y;
    });
  }

  public get velocity(): Vector {
    const entityCount = this.entities.length;
    if (entityCount === 0) return new Vector(0, 0);
    if (entityCount === 1) return new Vector(this.entities[0].velocity.x, this.entities[0].velocity.y);

    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < entityCount; i++) {
      const v = this.entities[i].velocity;
      sumX += v.x;
      sumY += v.y;
    }

    return new Vector(sumX / entityCount, sumY / entityCount);
  }

  public set velocity(value: Vector) {
    this.entities.forEach(entity => {
      entity.velocity = value;
    });
  }

  public get mass(): number {
    return this.entities.reduce((sum, entity) => sum + entity.mass, 0);
  }

  public set mass(value: number) {
    if(value === 0){
      this.velocity = new Vector(0,0);
    }

    this.entities.forEach(entity => {
      entity.mass = value / this.count;
    });
  }

  public get stiffness(): number {
    return this.entities.reduce((sum, entity) => sum + entity.stiffness, 0) / this.count;
  }

  public set stiffness(value: number) {
    this.entities.forEach(entity => {
      entity.stiffness = value;
    });
  }

  protected addEntity(entityOption: EntityOption): Entity {
    const entity = new Entity(entityOption);

    this.entities.push(entity);

    return entity;
  }

  protected addAllEntities(entityOptions: EntityOption[]): void {
    entityOptions.forEach(entityOption => {
      this.addEntity(entityOption);
    });
  }

  public abstract toJSON(): BaseBodyOption;
  public abstract clone(): BaseBody;
  public abstract equals(target: BaseBody): boolean;
}