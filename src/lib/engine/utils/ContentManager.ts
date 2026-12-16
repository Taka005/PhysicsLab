import { BaseBody } from "../objects/BaseBody";
import { BaseEffect } from "../objects/BaseEffect";
import { BaseGround } from "../objects/BaseGround";
import { BaseObject } from "../objects/BaseObject";
import { Booster } from "../objects/Booster";
import { Circle } from "../objects/Circle";
import { Curve } from "../objects/Curve";
import { Entity } from "../objects/Entity";
import { Line } from "../objects/Line";
import { BaseBodyOption, BaseEffectOption, BaseGroundOption } from "../types";
import { EngineError } from "./EngineError";
import { RingBuffer } from "./RingBuffer";

export class ContentManager {
  public bodies: BaseBody[] = [];
  public grounds: BaseGround[] = [];
  public effects: BaseEffect[] = [];
  private readonly trackBodies = new RingBuffer<BaseBody>(1);
  private cacheEntities: Entity[] | null = null;
  private cacheObjects: BaseObject[] | null = null;
  private bodiesById = new Map<string, BaseBody>();
  private groundsById = new Map<string, BaseGround>();
  private effectsById = new Map<string, BaseEffect>();
  private entitiesById = new Map<string, Entity>();

  public get objects(): BaseObject[] {
    if (this.cacheObjects !== null) return this.cacheObjects;

    this.cacheObjects = [...this.bodies, ...this.grounds,...this.effects];

    return this.cacheObjects;
  }

  public get bodiesCount(): number {
    return this.bodies.length;
  }

  public get groundsCount(): number {
    return this.grounds.length;
  }

  public get effectsCount(): number {
    return this.effects.length;
  }

  public get trackBodiesCount(): number {
    return this.trackBodies.getSize();
  }

  public get entitiesCount(): number {
    return this.entitiesById.size;
  }

  public get entities(): Entity[] {
    if(this.cacheEntities != null) return this.cacheEntities;

    this.cacheEntities = this.bodies.map(body=>body.entities).flat();

    return this.cacheEntities;
  }

  public setBodies(bodies: BaseBodyOption[]) {
    this.bodies = bodies
      .map(body=>{
        if(Circle.isCircleOption(body)){
          return Circle.from(body);
        }

        return null;
      })
      .filter(body=>body != null)

    this.buildBodiesById();
    this.buildEntitiesById();
    this.cacheEntities = null;
    this.cacheObjects = null;
  }

  public setGrounds(grounds: BaseGroundOption[]) {
    this.grounds = grounds
      .map(ground=>{
        if(Line.isLineOption(ground)){
          return Line.from(ground);
        }else if(Curve.isCurveOption(ground)){
          return Curve.from(ground);
        }

        return null;
      })
      .filter(ground=>ground != null);

    this.buildGroundsById();
    this.cacheObjects = null;
  }

  public setEffects(effects: BaseEffectOption[]) {
    this.effects = effects
      .map(effect=>{
        if(Booster.isBoosterOption(effect)){
          return Booster.from(effect);
        }

        return null;
      })
      .filter(effect=>effect != null);

    this.buildEffectsById();
    this.cacheObjects = null;
  }

  public getEntity(id: string): Entity | undefined{
    return this.entitiesById.get(id);
  }

  public getObject(id: string): BaseObject | undefined {
    return this.getBody(id) ?? this.getGround(id) ?? this.getEffect(id);
  }

  private isExistedId(id: string): boolean {
    return (
      this.bodiesById.has(id) ||
      this.groundsById.has(id) ||
      this.effectsById.has(id)
    );
  }

  public getBody(id: string): BaseBody | undefined {
    return this.bodiesById.get(id);
  }

  public getGround(id: string): BaseGround | undefined {
    return this.groundsById.get(id);
  }

  public getEffect(id: string): BaseEffect | undefined {
    return this.effectsById.get(id);
  }

  public addBody(body: BaseBody): void {
    if (this.isExistedId(body.id)) throw new EngineError("既に存在するIDが指定されています");

    this.bodies.push(body);
    this.bodiesById.set(body.id, body);
    this.addEntitiesToMap(body);

    if (this.cacheEntities !== null) {
      const entities = body.entities;
      for (let i = 0; i < entities.length; i++) {
        this.cacheEntities.push(entities[i]);
      }
    }
    this.cacheObjects = null;
  }

  public addGround(ground: BaseGround): void {
    if (this.isExistedId(ground.id)) throw new EngineError("既に存在するIDが指定されています");

    this.grounds.push(ground);
    this.groundsById.set(ground.id, ground);

    this.cacheObjects = null;
  }

  public addEffect(effect: BaseEffect): void {
    if (this.isExistedId(effect.id)) throw new EngineError("既に存在するIDが指定されています");

    this.effects.push(effect);
    this.effectsById.set(effect.id, effect);

    this.cacheObjects = null;
  }

  public addTrackBody(body: BaseBody): void {
    this.trackBodies.push(body);
  }

  public setTrackBodiesCapacity(capacity: number): void {
    this.trackBodies.resize(capacity);
  }

  public getTrackBodies(): BaseBody[] {
    return this.trackBodies.toArray();
  }

  public removeBody(id: string): void {
    const body = this.bodiesById.get(id);
    if (!body) return;

    this.bodiesById.delete(id);
    for (let i = 0; i < body.entities.length; i++) {
      this.entitiesById.delete(body.entities[i].id);
    }

    const idx = this.bodies.indexOf(body);
    if (idx !== -1) {
      const last = this.bodies.length - 1;
      if (idx !== last) {
        this.bodies[idx] = this.bodies[last];
      }
      this.bodies.pop();
    }

    this.cacheEntities = null;
    this.cacheObjects = null;
  }

  public removeBodiesBatch(ids: Set<string>): void {
    if (ids.size === 0) return;

    let write = 0;
    const bodies = this.bodies;
    for(let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (ids.has(body.id)) {
        this.bodiesById.delete(body.id);

        for (let j = 0; j < body.entities.length; j++) {
          this.entitiesById.delete(body.entities[j].id);
        }
      }else{
        bodies[write++] = body;
      }
    }

    bodies.length = write;

    this.cacheEntities = null;
    this.cacheObjects = null;
  }

  public removeGround(id: string): void {
    const ground = this.groundsById.get(id);
    if (!ground) return;

    this.groundsById.delete(id);
    const idx = this.grounds.indexOf(ground);
    if (idx !== -1) {

      const last = this.grounds.length - 1;
      if (idx !== last) {
        this.grounds[idx] = this.grounds[last];
      }

      this.grounds.pop();
    }

    this.cacheObjects = null;
  }

  public removeEffect(id: string): void {
    const effect = this.effectsById.get(id);
    if (!effect) return;

    this.effectsById.delete(id);
    const idx = this.effects.indexOf(effect);

    if (idx !== -1) {
      const last = this.effects.length - 1;
      if (idx !== last){
        this.effects[idx] = this.effects[last];
      }

      this.effects.pop();
    }

    this.cacheObjects = null;
  }

  public removeFirstTrackBody(){
    this.trackBodies.pop();
  }

  public removeAllBodies(){
    this.bodies = [];
    this.bodiesById.clear();
    this.entitiesById.clear();

    this.cacheEntities = null;
    this.cacheObjects = null;
  }

  public removeAllGrounds(){
    this.grounds = [];
    this.groundsById.clear();

    this.cacheObjects = null;
  }

  public removeAllEffects(){
    this.effects = [];
    this.effectsById.clear();

    this.cacheObjects = null;
  }

  public removeAllTrackBodies(){
    this.trackBodies.clear();
  }

  private buildBodiesById(): void {
    this.bodiesById.clear();
    for (const body of this.bodies) {
      if (!this.bodiesById.has(body.id)){
        this.bodiesById.set(body.id, body);
      }
    }
  }

  private buildGroundsById(): void {
    this.groundsById.clear();
    for (const ground of this.grounds) {
      if (!this.groundsById.has(ground.id)){
        this.groundsById.set(ground.id, ground);
      }
    }
  }

  private buildEffectsById(): void {
    this.effectsById.clear();
    for (const effect of this.effects) {
      if (!this.effectsById.has(effect.id)){
        this.effectsById.set(effect.id, effect);
      }
    }
  }

  private buildEntitiesById(): void {
    this.entitiesById.clear();
    for (const body of this.bodies) {
      this.addEntitiesToMap(body);
    }
  }

  private addEntitiesToMap(body: BaseBody): void {
    for (const entity of body.entities) {
      if (!this.entitiesById.has(entity.id)){
        this.entitiesById.set(entity.id, entity);
      }
    }
  }
}