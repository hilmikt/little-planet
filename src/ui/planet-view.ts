import Phaser from "phaser";

import type {
  InteractiveEntityId,
  InteractionEffect,
} from "../core/entities/interactive-entity.js";
import type { GameState } from "../core/game-state.js";

interface PlanetViewCallbacks {
  readonly onInteract: (target: InteractiveEntityId) => void;
  readonly onRotate: (deltaRadians: number) => void;
  readonly onPlanetTap: () => void;
}

interface ObjectView {
  readonly id: InteractiveEntityId;
  readonly container: Phaser.GameObjects.Container;
  readonly art: Phaser.GameObjects.Graphics;
  readonly longitude: number;
  readonly altitude: number;
}

const OBJECT_SIZE = 180;

export class PlanetView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly surface: Phaser.GameObjects.Graphics;
  private readonly terrain: Phaser.GameObjects.Graphics;
  private readonly stars: Phaser.GameObjects.Graphics;
  private readonly objects = new Map<InteractiveEntityId, ObjectView>();
  private radius = 160;
  private dragging = false;
  private lastPointerX = 0;

  public constructor(
    private readonly scene: Phaser.Scene,
    private readonly callbacks: PlanetViewCallbacks,
  ) {
    this.stars = this.scene.add.graphics();
    this.root = this.scene.add.container(0, 0);
    this.glow = this.scene.add.graphics();
    this.shadow = this.scene.add.graphics();
    this.surface = this.scene.add.graphics();
    this.terrain = this.scene.add.graphics();

    this.root.add([this.glow, this.shadow, this.surface, this.terrain]);
    this.createObjects();
    this.drawStars();
    this.bindPointerInput();
  }

  public layout(): void {
    const width = this.scene.scale.width;
    const height = this.scene.scale.height;
    this.radius = Phaser.Math.Clamp(
      Math.min(width * 0.29, height * 0.3),
      72,
      250,
    );
    this.root.setPosition(width / 2, height * 0.56);
    this.drawStars();
    this.drawPlanet();
  }

  public render(state: GameState): void {
    this.updateObjectPositions(state);
    this.redrawFlower(state.flower.growth);
  }

  public playEffects(effects: readonly InteractionEffect[]): void {
    effects.forEach((effect) => {
      switch (effect) {
        case "flower-bloom":
          this.animateFlowerBloom();
          break;
        case "flower-rain":
          this.animateFlowerRain();
          break;
        case "cloud-rain":
          this.animateCloudRain();
          break;
        case "tree-sway":
          this.animateTreeSway();
          break;
      }
    });
  }

  public pulsePlanet(): void {
    this.scene.tweens.add({
      targets: this.root,
      scaleX: 1.018,
      scaleY: 0.985,
      duration: 110,
      yoyo: true,
      ease: "Sine.Out",
    });
  }

  public reset(): void {
    this.objects.forEach((view) =>
      this.scene.tweens.killTweensOf(view.container),
    );
    this.root.setScale(1);
  }

  private createObjects(): void {
    this.objects.set("flower", this.createFlower());
    this.objects.set("cloud", this.createCloud());
    this.objects.set("tree", this.createTree());
  }

  private createFlower(): ObjectView {
    const container = this.createInteractiveContainer("flower");
    const art = this.scene.add.graphics();
    container.add(art);
    this.root.add(container);
    return { id: "flower", container, art, longitude: 0.78, altitude: 0 };
  }

  private createCloud(): ObjectView {
    const container = this.createInteractiveContainer("cloud");
    const art = this.scene.add.graphics();
    art.fillStyle(0xeaf8ff, 0.96);
    art.fillCircle(-32, 4, 24);
    art.fillCircle(-5, -10, 31);
    art.fillCircle(27, 1, 24);
    art.fillRoundedRect(-55, 0, 108, 30, 15);
    art.fillStyle(0xc8e7f7, 0.7);
    art.fillCircle(-25, 18, 11);
    art.fillCircle(12, 20, 12);
    container.add(art);
    this.root.add(container);
    return {
      id: "cloud",
      container,
      art,
      longitude: -0.52,
      altitude: -0.28,
    };
  }

  private createTree(): ObjectView {
    const container = this.createInteractiveContainer("tree");
    const art = this.scene.add.graphics();
    art.fillStyle(0x81533a, 1);
    art.fillRoundedRect(-11, -4, 22, 62, 8);
    art.fillStyle(0x486d3b, 1);
    art.fillCircle(-24, -24, 30);
    art.fillCircle(12, -38, 36);
    art.fillCircle(38, -16, 26);
    art.fillStyle(0x6f9c4b, 1);
    art.fillCircle(-8, -45, 24);
    art.fillCircle(25, -39, 22);
    art.fillStyle(0xa9cc68, 0.8);
    art.fillCircle(5, -58, 10);
    container.add(art);
    this.root.add(container);
    return { id: "tree", container, art, longitude: 2.65, altitude: 0.03 };
  }

  private createInteractiveContainer(
    id: InteractiveEntityId,
  ): Phaser.GameObjects.Container {
    const container = this.scene.add.container(0, 0);
    container.setName(id);
    container.setSize(OBJECT_SIZE, OBJECT_SIZE);
    container.setInteractive({ useHandCursor: true });
    container.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.callbacks.onInteract(id);
    });
    return container;
  }

  private drawStars(): void {
    const { width, height } = this.scene.scale;
    this.stars.clear();
    this.stars.fillStyle(0xd8e8ff, 0.75);
    const positions = [
      [0.08, 0.13, 1.6],
      [0.18, 0.3, 1],
      [0.3, 0.08, 1.2],
      [0.74, 0.14, 1.4],
      [0.9, 0.29, 1],
      [0.83, 0.67, 1.6],
      [0.12, 0.74, 1.2],
      [0.28, 0.88, 1],
      [0.68, 0.86, 1.1],
    ] as const;
    positions.forEach(([x, y, radius]) => {
      this.stars.fillCircle(width * x, height * y, radius);
    });
  }

  private drawPlanet(): void {
    const r = this.radius;
    this.glow.clear();
    this.glow.fillStyle(0x4dd2f0, 0.05);
    this.glow.fillCircle(0, 0, r * 1.22);
    this.glow.fillStyle(0x67d4e9, 0.1);
    this.glow.fillCircle(0, 0, r * 1.1);

    this.shadow.clear();
    this.shadow.fillStyle(0x020611, 0.32);
    this.shadow.fillEllipse(0, r * 0.84, r * 1.5, r * 0.28);

    this.surface.clear();
    this.surface.fillStyle(0x42b8c3, 1);
    this.surface.fillCircle(0, 0, r);
    this.surface.fillStyle(0x7ed9cf, 0.84);
    this.surface.fillCircle(-r * 0.22, -r * 0.3, r * 0.74);
    this.surface.fillStyle(0xb0ead7, 0.42);
    this.surface.fillCircle(-r * 0.33, -r * 0.43, r * 0.42);
    this.surface.lineStyle(Math.max(2, r * 0.018), 0xd4fff0, 0.65);
    this.surface.strokeCircle(0, 0, r);

    this.terrain.clear();
    this.terrain.fillStyle(0x6fae5a, 0.92);
    this.terrain.fillEllipse(-r * 0.28, r * 0.15, r * 0.8, r * 0.38);
    this.terrain.fillEllipse(r * 0.35, -r * 0.18, r * 0.58, r * 0.3);
    this.terrain.fillStyle(0x90c967, 0.85);
    this.terrain.fillEllipse(r * 0.08, r * 0.48, r * 0.75, r * 0.22);
    this.terrain.lineStyle(Math.max(1.5, r * 0.012), 0xd8f28d, 0.7);
    this.terrain.beginPath();
    this.terrain.arc(-r * 0.24, r * 0.05, r * 0.43, 0.2, 2.2, false);
    this.terrain.strokePath();
  }

  private updateObjectPositions(state: GameState): void {
    const scale = this.radius / OBJECT_SIZE;
    this.objects.forEach((view) => {
      const angle = view.longitude + state.planetRotation;
      const depth = (Math.sin(angle) + 1) / 2;
      const objectScale = scale * (0.72 + depth * 0.28);
      view.container.setPosition(
        Math.cos(angle) * this.radius * 0.7,
        Math.sin(angle) * this.radius * 0.22 + view.altitude * this.radius,
      );
      view.container.setScale(objectScale);
      view.container.setAlpha(0.68 + depth * 0.32);
      this.root.bringToTop(view.container);
    });
  }

  private redrawFlower(growth: number): void {
    const flower = this.objects.get("flower");
    if (flower === undefined) {
      return;
    }

    const { art } = flower;
    const bloom = 0.62 + growth * 0.52;
    art.clear();
    art.lineStyle(9, 0x48784a, 1);
    art.lineBetween(0, 54, 0, 4);
    art.lineStyle(6, 0x67a05a, 1);
    art.lineBetween(0, 30, -26, 15);
    art.lineBetween(0, 38, 24, 23);
    art.fillStyle(0x77ad61, 1);
    art.fillEllipse(-27, 15, 28, 14);
    art.fillEllipse(25, 23, 28, 14);
    art.fillStyle(0xff8fb2, 0.95);
    const petals: ReadonlyArray<readonly [number, number]> = [
      [0, -26],
      [25, -2],
      [16, 23],
      [-16, 23],
      [-25, -2],
    ];
    petals.forEach(([x, y]) =>
      art.fillCircle(x * bloom, y * bloom, 18 * bloom),
    );
    art.fillStyle(0xffdc65, 1);
    art.fillCircle(0, 0, 15 * bloom);
    art.fillStyle(0xfff4a0, 0.8);
    art.fillCircle(-4, -4, 5 * bloom);
  }

  private animateFlowerBloom(): void {
    const flower = this.requireObject("flower");
    this.burst(flower, 0xffc4d5, 9, -48);
    this.scene.tweens.add({
      targets: flower.container,
      scaleX: flower.container.scaleX * 1.16,
      scaleY: flower.container.scaleY * 0.9,
      duration: 120,
      yoyo: true,
      ease: "Back.Out",
    });
  }

  private animateCloudRain(): void {
    const cloud = this.requireObject("cloud");
    const flower = this.requireObject("flower");
    const start = this.worldPosition(cloud);
    const end = this.worldPosition(flower);
    this.scene.tweens.add({
      targets: cloud.container,
      x: cloud.container.x + 14,
      duration: 130,
      yoyo: true,
      repeat: 1,
      ease: "Sine.InOut",
    });
    for (let index = 0; index < 11; index += 1) {
      const drop = this.scene.add.circle(
        start.x + (index % 4) * 9 - 14,
        start.y + 24 + (index % 3) * 5,
        3,
        0x8ce4f4,
        0.92,
      );
      this.scene.tweens.add({
        targets: drop,
        x: end.x + ((index * 13) % 32) - 16,
        y: end.y + 10 + ((index * 7) % 22),
        alpha: 0,
        duration: 380 + index * 20,
        ease: "Quad.In",
        onComplete: () => drop.destroy(),
      });
    }
  }

  private animateFlowerRain(): void {
    const flower = this.requireObject("flower");
    this.burst(flower, 0x9cf2df, 7, -34);
    this.scene.tweens.add({
      targets: flower.container,
      y: flower.container.y - 7,
      duration: 120,
      yoyo: true,
      ease: "Sine.Out",
    });
  }

  private animateTreeSway(): void {
    const tree = this.requireObject("tree");
    this.burst(tree, 0xb7dc7a, 6, -38);
    this.scene.tweens.add({
      targets: tree.container,
      angle: 7,
      duration: 180,
      yoyo: true,
      repeat: 1,
      ease: "Sine.InOut",
    });
  }

  private burst(
    view: ObjectView,
    color: number,
    count: number,
    rise: number,
  ): void {
    const position = this.worldPosition(view);
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const particle = this.scene.add.circle(
        position.x,
        position.y - 12,
        3,
        color,
        0.9,
      );
      this.scene.tweens.add({
        targets: particle,
        x: position.x + Math.cos(angle) * (18 + (index % 3) * 7),
        y: position.y + rise + Math.sin(angle) * 12,
        scale: 0.2,
        alpha: 0,
        duration: 430 + index * 18,
        ease: "Sine.Out",
        onComplete: () => particle.destroy(),
      });
    }
  }

  private worldPosition(view: ObjectView): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      this.root.x + view.container.x,
      this.root.y + view.container.y,
    );
  }

  private requireObject(id: InteractiveEntityId): ObjectView {
    const view = this.objects.get(id);
    if (view === undefined) {
      throw new Error(`Planet view is missing the ${id} object.`);
    }

    return view;
  }

  private bindPointerInput(): void {
    this.scene.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (
        pointer: Phaser.Input.Pointer,
        currentlyOver: Phaser.GameObjects.GameObject[],
      ) => {
        if (
          currentlyOver.some((object) =>
            this.objects.has(object.name as InteractiveEntityId),
          )
        ) {
          return;
        }

        if (
          Phaser.Math.Distance.Between(
            pointer.x,
            pointer.y,
            this.root.x,
            this.root.y,
          ) <= this.radius
        ) {
          this.dragging = true;
          this.lastPointerX = pointer.x;
          this.callbacks.onPlanetTap();
        }
      },
    );
    this.scene.input.on(
      Phaser.Input.Events.POINTER_MOVE,
      (pointer: Phaser.Input.Pointer) => {
        if (!this.dragging || !pointer.isDown) {
          return;
        }

        const deltaX = pointer.x - this.lastPointerX;
        this.lastPointerX = pointer.x;
        this.callbacks.onRotate(deltaX * 0.012);
      },
    );
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.dragging = false;
    });
  }
}
