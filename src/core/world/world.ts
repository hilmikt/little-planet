import {
  angleBetween,
  anyTangent,
  fromLatLon,
  offset,
  vec3,
  type Vec3,
} from "../math/vec3.js";
import { RADIANT } from "./behaviors/flower.js";
import { behaviorOf } from "./behaviors/index.js";
import { GROWN } from "./behaviors/tree.js";
import { biomeAt, COLD_REACH } from "./biomes.js";
import { CHANGES, type Change, type ChangeId } from "./changes.js";
import { DISCOVERIES, type DiscoveryId } from "./discoveries.js";
import type {
  CreatureSpecies,
  Draft,
  Entity,
  EntityKind,
  EntityOf,
  FlowerSpecies,
  Keepsake,
  KeepsakeSpecies,
  Tree,
  TreeSpecies,
} from "./entities.js";
import type { Origin, WorldEvent } from "./events.js";
import { LIMITS } from "./limits.js";
import { REACTIONS } from "./reactions.js";
import { Terrain } from "./terrain.js";
import { indexByEvent } from "./trigger.js";
import { WishList } from "./wishes.js";

export type Random = () => number;

const PATS_TO_SPROUT = 3;
/** Seconds of snowfall that cover the whole north. */
const SNOW_TO_COVER = 12;
const STAR_PAUSE = [26, 48] as const;

const reactionsTo = indexByEvent(REACTIONS, ({ on }) => [on]);
const discoveriesIn = indexByEvent(DISCOVERIES, ({ on }) => on);
const changes: readonly (Change & { readonly id: ChangeId })[] = CHANGES;

/**
 * The living planet: everything on it and the rules that connect it. Knows
 * nothing about screens, sounds or platforms. Call the verbs (`tap`, `lift`,
 * `touchGround`...) and `tick`, then read what happened from `drainEvents`.
 */
export class World {
  public night = false;
  public time = 0;
  /** How far snow has settled over the north, from 0 to 1. It stays. */
  public frost = 0;
  /** Seconds the windmill keeps blowing. */
  public gust = 0;
  /** The middle of what the player is looking at; new things appear there. */
  public focus: Vec3 = fromLatLon(22, 0);
  /** What the player has seen. Travels along to the next planet. */
  public readonly discoveries = new Set<DiscoveryId>();
  /** How this planet has changed for good. */
  public readonly changes = new Set<ChangeId>();
  public readonly wishes = new WishList();
  private readonly entities = new Map<number, Entity>();
  private events: WorldEvent[] = [];
  private nextId = 1;
  private patted: { readonly at: Vec3; count: number } | null = null;
  private rainbowRest = 0;
  private visitorTimer = 4;
  private starTimer = 10;
  private lookAround = 1;

  public constructor(
    public readonly random: Random = Math.random,
    public readonly terrain: Terrain = new Terrain(),
  ) {}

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

  public keepsakes(species: KeepsakeSpecies): Keepsake[] {
    return this.all("keepsake").filter((one) => one.species === species);
  }

  public has(species: CreatureSpecies): boolean {
    return this.all("creature").some((one) => one.species === species);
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
    const water = this.terrain.isWater(at);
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
    this.unearth(at);
  }

  public toggleNight(): void {
    this.night = !this.night;
    this.starTimer = 10;
    this.emit({ type: "day-changed", night: this.night });
  }

  public touchMoon(): void {
    if (this.changes.has("moon")) this.emit({ type: "moon-touched" });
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

  public settleSnow(seconds: number): void {
    this.frost = Math.min(1, this.frost + seconds / SNOW_TO_COVER);
  }

  /** At most one rainbow every so often, and never in the dark. */
  public raiseRainbow(at: Vec3): void {
    if (this.night || this.rainbowRest > 0) return;
    this.rainbowRest = 20;
    this.emit({ type: "rainbow", at });
  }

  /** Plants what the ground would grow here, or the species asked for. */
  public plantSprout(at: Vec3, by: Origin, species?: FlowerSpecies): boolean {
    const growing = new Set(this.all("flower").map((one) => one.species));
    const seeds = biomeAt(this, at).seeds(this);
    // What does not grow here yet comes first, and always finds a place.
    const missing = seeds.filter((seed) => !growing.has(seed));
    const pool = missing.length > 0 ? missing : seeds;
    const kind = species ?? pool[Math.floor(this.random() * pool.length)];
    if (kind === undefined || !this.isClear(at, 0.07)) return false;
    const lily = kind === "lily";
    if (lily ? !this.terrain.isPond(at) : !this.terrain.isLand(at)) {
      return false;
    }
    const rivals = this.all("flower").filter(
      (flower) => (flower.species === "lily") === lily,
    );
    const limit = lily
      ? LIMITS.lilies
      : kind === "starflower"
        ? LIMITS.withStarflowers
        : LIMITS.flowers;
    if (rivals.length >= limit && growing.has(kind)) return false;
    const flower = this.add({
      kind: "flower",
      species: kind,
      variant: "plain",
      pos: at,
      growth: 0,
    });
    this.emit({ type: "planted", id: flower.id, by });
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
    this.emit({ type: "planted", id: tree.id, by: "seed" });
    return true;
  }

  public plantMushroom(near: Vec3): boolean {
    if (this.all("mushroom").length >= LIMITS.mushrooms) return false;
    const spot = this.findGround(near, 0.1, 0.19);
    if (spot === null || !this.isClear(spot, 0.07)) return false;
    const mushroom = this.add({ kind: "mushroom", pos: spot });
    this.emit({ type: "planted", id: mushroom.id, by: "weather" });
    return true;
  }

  /** Only a few trees grow old, or the planet would disappear under them. */
  public mayGrowOld(tree: Tree): boolean {
    const others = this.all("tree").filter(
      ({ growth, id }) => growth > GROWN && id !== tree.id,
    );
    const old = others.filter(({ growth }) => growth >= GROWN + 1).length;
    return old < LIMITS.oldTrees;
  }

  /** Puts a keepsake on dry land at or near a place. */
  public leave(species: KeepsakeSpecies, near: Vec3): Keepsake {
    let pos = this.nearestLand(near);
    for (let tries = 0; tries < 8 && !this.isClear(pos, 0.1); tries += 1) {
      pos = this.findGround(near, 0.05, 0.3) ?? pos;
    }
    return this.add({
      kind: "keepsake",
      species,
      pos,
      lit: false,
      held: false,
    });
  }

  /** Somebody new comes to live on the planet. */
  public welcome(species: CreatureSpecies, near: Vec3): void {
    const pos = this.findGround(near, 0.05, 0.32) ?? this.nearestLand(near);
    const creature = this.add({
      kind: "creature",
      species,
      pos,
      heading: anyTangent(pos),
      mode: "idle",
      timer: 2.4,
      target: null,
      goal: null,
      stride: 0,
      social: 8,
    });
    this.emit({ type: "arrived", id: creature.id });
  }

  public welcomeBird(hue: 0 | 1): void {
    if (this.all("bird").length >= LIMITS.birds) return;
    const bird = this.add({
      kind: "bird",
      hue,
      pos: offset(this.focus, hue === 0 ? 1.2 : 4.6, 1.3),
      goal: null,
      rest: 0,
    });
    this.emit({ type: "arrived", id: bird.id });
  }

  public welcomeButterfly(goal: Entity): void {
    const present = this.all("butterfly").length;
    if (present >= LIMITS.butterflies) return;
    const butterfly = this.add({
      kind: "butterfly",
      hue: (present % 3) as 0 | 1 | 2,
      pos: offset(goal.pos, this.random() * Math.PI * 2, 0.6),
      goal: goal.id,
      rest: 0,
    });
    this.emit({ type: "arrived", id: butterfly.id });
  }

  /** Random dry spot between `min` and `max` radians away, if there is one. */
  public findGround(from: Vec3, min: number, max: number): Vec3 | null {
    return this.findSpot(from, min, max, (spot) => this.terrain.isLand(spot));
  }

  public findSpot(
    from: Vec3,
    min: number,
    max: number,
    suits: (spot: Vec3) => boolean,
  ): Vec3 | null {
    for (let attempt = 0; attempt < 14; attempt += 1) {
      const bearing = this.random() * Math.PI * 2;
      const spot = offset(from, bearing, this.between(min, max));
      if (suits(spot)) return spot;
    }
    return null;
  }

  public nearestLand(from: Vec3): Vec3 {
    if (this.terrain.isLand(from)) return from;
    for (let distance = 0.03; distance < Math.PI; distance += 0.04) {
      for (let i = 0; i < 16; i += 1) {
        const spot = offset(from, (i / 16) * Math.PI * 2, distance);
        if (this.terrain.isLand(spot)) return spot;
      }
    }
    return from;
  }

  /** A place in the snow on the side the player is looking at. */
  public northernSpot(): Vec3 {
    const longitude = Math.atan2(this.focus.x, this.focus.z);
    const angle = COLD_REACH * 0.62;
    return vec3(
      Math.sin(longitude) * Math.sin(angle),
      Math.cos(angle),
      Math.cos(longitude) * Math.sin(angle),
    );
  }

  public between(min: number, max: number): number {
    return min + (max - min) * this.random();
  }

  public isClear(at: Vec3, radius: number): boolean {
    return (
      ["flower", "tree", "mushroom", "boulder", "keepsake"] as const
    ).every((kind) => this.near(at, radius, kind).length === 0);
  }

  // --- Time and events ------------------------------------------------------

  public tick(dt: number): void {
    this.time += dt;
    this.rainbowRest = Math.max(0, this.rainbowRest - dt);
    this.gust = Math.max(0, this.gust - dt);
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
    if (this.night) this.watchTheSky(dt);
    this.lookAround -= dt;
    if (this.lookAround <= 0) {
      this.lookAround = 1;
      this.noticeChanges();
    }
    this.wishes.tick(dt, this);
  }

  /**
   * Announces an event and lets everything respond to it: the reactions
   * between things, the player's journal, and the wishes being worked on.
   */
  public emit(event: WorldEvent): void {
    this.events.push(event);
    for (const [{ id }, trigger] of discoveriesIn.get(event.type) ?? []) {
      if (!this.discoveries.has(id) && trigger.matches(event, this, "")) {
        this.discover(id);
      }
    }
    this.wishes.handle(event, this);
    for (const [reaction, trigger] of reactionsTo.get(event.type) ?? []) {
      if (trigger.matches(event, this, "")) reaction.then(event, this);
    }
  }

  /** Notes something in the journal. It can only be found once. */
  public discover(discovery: DiscoveryId): void {
    if (this.discoveries.has(discovery)) return;
    this.discoveries.add(discovery);
    this.emit({ type: "discovered", discovery });
  }

  /** Changes the planet for good, once. */
  public change(id: ChangeId): void {
    if (this.changes.has(id)) return;
    this.changes.add(id);
    this.emit({ type: "changed", change: id });
    changes.find((change) => change.id === id)?.bring?.(this);
  }

  public drainEvents(): readonly WorldEvent[] {
    const drained = this.events;
    if (drained.length > 0) this.events = [];
    return drained;
  }

  /** What three pats bring up depends on the ground. */
  private unearth(at: Vec3): void {
    const biome = biomeAt(this, at).id;
    const find =
      biome === "beach" && this.keepsakes("shell").length < LIMITS.shells
        ? "shell"
        : biome === "snow" && this.keepsakes("snowman").length === 0
          ? "snowman"
          : null;
    if (find === null || !this.isClear(at, 0.12)) {
      // Sand on its own grows nothing, but the grass behind it does.
      this.plantSprout(
        at,
        "pat",
        biome === "beach" && this.terrain.isLand(at) ? "daisy" : undefined,
      );
      return;
    }
    const { id } = this.leave(find, at);
    this.emit({ type: "planted", id, by: "pat" });
  }

  /** One change at a time, so that each gets its moment. */
  private noticeChanges(): void {
    const due = changes.find(({ id, needs }) => {
      if (needs === undefined || this.changes.has(id)) return false;
      const [have, need] = needs(this);
      return have >= need;
    });
    if (due === undefined) return;
    this.lookAround = 6;
    this.change(due.id);
  }

  /** Glorious flowers attract butterflies, one for every couple of blooms. */
  private inviteVisitor(): void {
    if (this.night) return;
    const radiant = this.all("flower").filter(
      ({ growth, species }) => growth >= RADIANT && species !== "lily",
    );
    const present = this.all("butterfly").length;
    const host = radiant[Math.floor(this.random() * radiant.length)];
    if (present < Math.ceil(radiant.length / 2) && host !== undefined) {
      this.welcomeButterfly(host);
    }
  }

  /** Now and then a star falls, where the player will see it. */
  private watchTheSky(dt: number): void {
    this.starTimer -= dt;
    if (this.starTimer > 0) return;
    this.starTimer = this.between(...STAR_PAUSE);
    if (this.keepsakes("star").length >= LIMITS.stars) return;
    const bearing = this.random() * Math.PI * 2;
    const star = this.leave("star", offset(this.focus, bearing, 0.3));
    this.emit({ type: "star-fell", id: star.id });
  }
}
