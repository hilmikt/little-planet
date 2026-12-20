import { angleBetween, offset, type Vec3 } from "../math/vec3.js";
import { RADIANT } from "./behaviors/flower.js";
import { behaviorOf } from "./behaviors/index.js";
import type { DiscoveryId } from "./discoveries.js";
import {
  FLOWER_SPECIES,
  type Draft,
  type Entity,
  type EntityKind,
  type EntityOf,
  type TreeSpecies,
} from "./entities.js";
import type { WorldEvent } from "./events.js";
import { isLand, isWater } from "./terrain.js";

export type Random = () => number;

/** Ceilings that keep the planet pleasantly full, and cheap to draw. */
export const LIMITS = {
  flowers: 24,
  trees: 9,
  mushrooms: 6,
  butterflies: 4,
} as const;

const PATS_TO_SPROUT = 3;

/**
 * The living planet: everything on it and the rules that connect it. Knows
 * nothing about screens, sounds or platforms. Call the verbs (`tap`, `lift`,
 * `touchGround`...) and `tick`, then read what happened from `drainEvents`.
 */
export class World {
  public night = false;
  public time = 0;
  public readonly discoveries = new Set<DiscoveryId>();
  private readonly entities = new Map<number, Entity>();
  private events: WorldEvent[] = [];
  private nextId = 1;
  private patted: { readonly at: Vec3; count: number } | null = null;
  private rainbowRest = 0;
  private visitorTimer = 4;

  public constructor(public readonly random: Random = Math.random) {}

  // --- Things on the planet -------------------------------------------------

  public add<K extends EntityKind>(
    draft: Draft<EntityOf<K>> & { readonly kind: K },
  ): EntityOf<K> {
    const entity = { ...draft, id: this.nextId } as unknown as EntityOf<K>;
    this.nextId += 1;
    this.entities.set(entity.id, entity);
    return entity;
  }

  public remove(id: number): void {
    this.entities.delete(id);
  }

  public get(id: number): Entity | undefined {
    return this.entities.get(id);
  }

  public values(): IterableIterator<Entity> {
    return this.entities.values();
  }

  public all<K extends EntityKind>(kind: K): EntityOf<K>[] {
    const found: EntityOf<K>[] = [];
    for (const entity of this.entities.values()) {
      if (entity.kind === kind) found.push(entity as EntityOf<K>);
    }
    return found;
  }

  /** Entities of a kind within `radius` radians, nearest first. */
  public near<K extends EntityKind>(
    pos: Vec3,
    radius: number,
    kind: K,
  ): EntityOf<K>[] {
    return this.all(kind)
      .map((entity) => ({ entity, distance: angleBetween(pos, entity.pos) }))
      .filter(({ distance }) => distance <= radius)
      .sort((a, b) => a.distance - b.distance)
      .map(({ entity }) => entity);
  }

  // --- What the player can do -----------------------------------------------

  public tap(id: number): void {
    const entity = this.entities.get(id);
    if (entity !== undefined) behaviorOf(entity).tap(entity, this);
  }

  public lift(id: number): void {
    const entity = this.entities.get(id);
    if (entity !== undefined) behaviorOf(entity).carry?.lift(entity, this);
  }

  public carryTo(id: number, pos: Vec3): void {
    const entity = this.entities.get(id);
    if (entity !== undefined) entity.pos = pos;
  }

  public drop(id: number): void {
    const entity = this.entities.get(id);
    if (entity !== undefined) behaviorOf(entity).carry?.drop(entity, this);
  }

  public touchGround(at: Vec3): void {
    const water = isWater(at);
    this.emit({ type: "ground-touched", at, water, strength: 1 });
    if (water) {
      // Splashing about sprinkles whatever grows on the bank.
      this.water(at, 0.2, 0.5);
      return;
    }
    if (this.patted === null || angleBetween(this.patted.at, at) > 0.14) {
      this.patted = { at, count: 1 };
      return;
    }
    this.patted.count += 1;
    if (this.patted.count < PATS_TO_SPROUT) return;
    this.patted = null;
    if (this.plantSprout(at)) this.discover("buried");
  }

  public toggleNight(): void {
    this.night = !this.night;
    this.emit({ type: "day-changed", night: this.night });
    if (this.night) this.discover("night");
  }

  // --- How things affect each other -----------------------------------------

  public water(at: Vec3, radius: number, amount: number): void {
    for (const entity of [...this.entities.values()]) {
      const { drink } = behaviorOf(entity);
      if (drink !== undefined && angleBetween(at, entity.pos) <= radius) {
        drink(entity, amount, this);
      }
    }
  }

  public afterShower(at: Vec3, seconds: number): void {
    if (seconds < 2) return;
    this.sproutMushroom(at);
    if (!this.night && this.rainbowRest <= 0 && seconds >= 3) {
      this.rainbowRest = 25;
      this.emit({ type: "rainbow" });
      this.discover("rainbow");
    }
  }

  public plantSprout(at: Vec3): boolean {
    const full = this.all("flower").length >= LIMITS.flowers;
    if (full || !isLand(at) || !this.isClear(at, 0.07)) return false;
    const pick = Math.floor(this.random() * FLOWER_SPECIES.length);
    const species = FLOWER_SPECIES[pick] ?? "daisy";
    const flower = this.add({ kind: "flower", species, pos: at, growth: 0 });
    this.emit({ type: "planted", id: flower.id });
    return true;
  }

  public plantSapling(at: Vec3, species: TreeSpecies): boolean {
    const full = this.all("tree").length >= LIMITS.trees;
    if (full || this.near(at, 0.24, "tree").length > 0) return false;
    const tree = this.add({
      kind: "tree",
      species,
      pos: at,
      growth: 0,
      fruit: 0,
      sap: 0,
    });
    this.emit({ type: "planted", id: tree.id });
    return true;
  }

  /** Random dry spot between `min` and `max` radians away, if there is one. */
  public findGround(from: Vec3, min: number, max: number): Vec3 | null {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const bearing = this.random() * Math.PI * 2;
      const spot = offset(from, bearing, this.between(min, max));
      if (isLand(spot)) return spot;
    }
    return null;
  }

  public nearestLand(from: Vec3): Vec3 {
    if (isLand(from)) return from;
    for (let distance = 0.03; distance < Math.PI; distance += 0.04) {
      for (let i = 0; i < 16; i += 1) {
        const spot = offset(from, (i / 16) * Math.PI * 2, distance);
        if (isLand(spot)) return spot;
      }
    }
    return from;
  }

  public between(min: number, max: number): number {
    return min + (max - min) * this.random();
  }

  // --- Time and events ------------------------------------------------------

  public tick(dt: number): void {
    this.time += dt;
    this.rainbowRest = Math.max(0, this.rainbowRest - dt);
    for (const entity of [...this.entities.values()]) {
      // Something earlier in this tick may have eaten it.
      if (!this.entities.has(entity.id)) continue;
      behaviorOf(entity).tick?.(entity, dt, this);
    }
    this.visitorTimer -= dt;
    if (this.visitorTimer <= 0) {
      this.visitorTimer = 6;
      this.inviteVisitor();
    }
  }

  public emit(event: WorldEvent): void {
    this.events.push(event);
  }

  public discover(discovery: DiscoveryId): void {
    if (this.discoveries.has(discovery)) return;
    this.discoveries.add(discovery);
    this.emit({ type: "discovered", discovery });
  }

  public drainEvents(): readonly WorldEvent[] {
    const drained = this.events;
    if (drained.length > 0) this.events = [];
    return drained;
  }

  private isClear(at: Vec3, radius: number): boolean {
    return (["flower", "tree", "mushroom"] as const).every(
      (kind) => this.near(at, radius, kind).length === 0,
    );
  }

  private sproutMushroom(at: Vec3): void {
    if (this.all("mushroom").length >= LIMITS.mushrooms) return;
    const tree = this.near(at, 0.55, "tree").find(({ growth }) => growth >= 1);
    if (tree === undefined) return;
    const spot = this.findGround(tree.pos, 0.1, 0.19);
    if (spot === null || !this.isClear(spot, 0.07)) return;
    const mushroom = this.add({ kind: "mushroom", pos: spot });
    this.emit({ type: "planted", id: mushroom.id });
    this.discover("mushrooms");
  }

  /** Glorious flowers attract butterflies, one for every couple of blooms. */
  private inviteVisitor(): void {
    if (this.night) return;
    const radiant = this.all("flower").filter(
      (flower) => flower.growth >= RADIANT,
    );
    const present = this.all("butterfly").length;
    const welcome = Math.min(LIMITS.butterflies, Math.ceil(radiant.length / 2));
    const host = radiant[Math.floor(this.random() * radiant.length)];
    if (present >= welcome || host === undefined) return;
    const butterfly = this.add({
      kind: "butterfly",
      hue: (present % 3) as 0 | 1 | 2,
      pos: offset(host.pos, this.random() * Math.PI * 2, 0.6),
      goal: host.id,
      rest: 0,
    });
    this.emit({ type: "planted", id: butterfly.id });
    this.discover("visitors");
  }
}
