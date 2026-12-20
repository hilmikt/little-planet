import Phaser from "phaser";

import { GestureTracker } from "../core/input/gesture-tracker.js";
import type { PlatformAdapter } from "../core/platform.js";
import { canCarry } from "../core/world/behaviors/index.js";
import type { World } from "../core/world/world.js";
import { playCue } from "../game/audio-cues.js";
import {
  newGame,
  saveGame,
  savePreferences,
  type LoadedGame,
} from "../game/save-game.js";
import { Hud } from "../ui/hud.js";
import { PlanetStage, type Touched } from "../view/planet-stage.js";

const AUTOSAVE_SECONDS = 3;
/** Left alone this long, the planet starts turning by itself. */
const IDLE_SECONDS = 12;
const IDLE_TURN = 0.022;
/** Pixels a press may wander before it is a drag; fingers are less steady. */
const SLOP = { mouse: 6, touch: 12 } as const;

/** Something in the player's hand, and where they took hold of it. */
interface Carried {
  readonly id: number;
  /** Height of the gripped point above the ground, in planet radii. */
  readonly height: number;
  readonly gripX: number;
  readonly gripY: number;
}

/** Connects the player, the world, the picture and the sound. */
export class MainScene extends Phaser.Scene {
  private world!: World;
  private stage!: PlanetStage;
  private hud!: Hud;
  private readonly gesture = new GestureTracker();
  private touched: Touched = { kind: "sky" };
  private carried: Carried | null = null;
  private pinch: number | null = null;
  private pointerX = 0;
  private pointerY = 0;
  /** Rotation speed in radians per second, kept up after letting go. */
  private spinYaw = 0;
  private spinPitch = 0;
  private quietFor = 0;
  private beckonIn = 4;
  private saveIn = AUTOSAVE_SECONDS;
  private hasChanges = false;
  private pixelRatio = 1;
  private readonly keys = new Set<string>();

  public constructor(private readonly platform: PlatformAdapter) {
    super("MainScene");
  }

  public create(game: LoadedGame): void {
    const { audio, storage, lifecycle, soundToggle } = this.platform;
    this.world = game.world;
    this.stage = new PlanetStage(this);
    Object.assign(this.stage.camera, game.view);
    this.hud = new Hud(
      document.body,
      {
        onMute: (muted) => {
          audio.setMuted(muted);
          savePreferences(storage, muted);
        },
        onReset: () => this.startOver(),
        onClick: () => audio.play("click"),
      },
      { soundToggle },
    );
    if (soundToggle) {
      audio.setMuted(game.muted);
      this.hud.setMuted(game.muted);
    }
    this.presentWorld();
    this.hud.showTitle(
      game.returning ? "" : "Touch anything. Drag to look around.",
    );
    if (game.returning) {
      this.time.delayedCall(2600, () => this.hud.hideTitle());
    }

    this.bindInput();
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout());
    lifecycle.onPause(() => this.save());

    document.body.classList.add("is-ready");
    lifecycle.gameReady();
    if (import.meta.env.DEV) {
      // A handle for poking at the running game from the browser console.
      Object.assign(window, { littlePlanet: this });
    }
  }

  public override update(_time: number, delta: number): void {
    // After a long stall, carry on from here instead of catching up.
    const dt = Math.min(delta / 1000, 0.1);
    this.world.tick(dt);
    this.carry(dt);
    this.turnPlanet(dt);
    this.beckon(dt);
    this.playEvents();
    this.stage.update(dt, this.world);

    this.saveIn -= dt;
    if (this.saveIn <= 0) {
      this.saveIn = AUTOSAVE_SECONDS;
      if (this.hasChanges) this.save();
    }
  }

  // --- World ----------------------------------------------------------------

  private presentWorld(): void {
    const { world, hud, stage, platform } = this;
    stage.show(world, true);
    hud.setNight(world.night);
    hud.setDiscoveries(world.discoveries);
    platform.audio.setMood(world.night ? "night" : "day");
  }

  private startOver(): void {
    const { world, view } = newGame();
    this.world = world;
    this.carried = null;
    Object.assign(this.stage.camera, view);
    this.presentWorld();
    this.hud.showTitle("Touch anything. Drag to look around.");
    this.platform.audio.play("dawn");
    this.save();
  }

  private playEvents(): void {
    for (const event of this.world.drainEvents()) {
      this.stage.react(event, this.world);
      playCue(event, this.world, this.platform.audio);
      if (event.type === "discovered") {
        this.hud.setDiscoveries(this.world.discoveries);
        this.hud.announce(event.discovery);
      } else if (event.type === "day-changed") {
        this.hud.setNight(event.night);
      }
      this.hasChanges = true;
    }
  }

  private save(): void {
    this.hasChanges = false;
    saveGame(this.platform.storage, this.world, this.stage.camera);
  }

  /** Until the first touch, something now and then catches the eye. */
  private beckon(dt: number): void {
    if (this.world.discoveries.size > 0) return;
    this.beckonIn -= dt;
    if (this.beckonIn > 0) return;
    this.beckonIn = 4.5;
    this.stage.beckon(this.world);
  }

  // --- Turning --------------------------------------------------------------

  private turnPlanet(dt: number): void {
    const { camera } = this.stage;
    const held = this.gesture.isDragging || this.pinch !== null;
    this.quietFor = this.gesture.isActive ? 0 : this.quietFor + dt;

    const steer = (minus: string, plus: string): number =>
      Number(this.keys.has(plus)) - Number(this.keys.has(minus));
    const yaw = steer("ArrowRight", "ArrowLeft");
    const pitch = steer("ArrowDown", "ArrowUp");
    if (yaw !== 0 || pitch !== 0) {
      this.quietFor = 0;
      this.spinYaw += (yaw * 1.5 - this.spinYaw) * Math.min(1, dt * 8);
      this.spinPitch += (pitch * 0.9 - this.spinPitch) * Math.min(1, dt * 8);
    }
    if (!held) {
      camera.rotate(this.spinYaw * dt, this.spinPitch * dt);
      const slow = Math.exp(-2.8 * dt);
      this.spinYaw *= slow;
      this.spinPitch *= slow;
    }
    const idle = Math.min(1, Math.max(0, this.quietFor - IDLE_SECONDS) / 3);
    camera.rotate(IDLE_TURN * idle * dt, 0);
  }

  private carry(dt: number): void {
    if (this.carried === null) return;
    const { camera } = this.stage;
    const { id, height, gripX, gripY } = this.carried;
    if (this.world.get(id) === undefined) {
      this.carried = null;
      return;
    }
    // Reaching for the edge brings the far side round.
    const reach = (this.pointerX - camera.centerX) / camera.radius;
    const beyond = Math.max(0, Math.abs(reach) - 0.8);
    camera.rotate(-Math.sign(reach) * Math.min(1, beyond * 3.5) * 1.1 * dt, 0);
    const x = this.pointerX - gripX;
    const y = this.pointerY - gripY;
    this.world.carryTo(id, camera.pickAtAltitude(x, y, height));
  }

  // --- Pointer and keyboard -------------------------------------------------

  private bindInput(): void {
    const { input, platform } = this;
    const { Events } = Phaser.Input;
    input.on(Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => this.onDown(p));
    input.on(Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => this.onMove(p));
    input.on(Events.POINTER_UP, (p: Phaser.Input.Pointer) => this.onUp(p));
    input.on(Events.POINTER_UP_OUTSIDE, (p: Phaser.Input.Pointer) =>
      this.onUp(p),
    );
    input.on(
      Events.POINTER_WHEEL,
      (_p: unknown, _o: unknown, _dx: number, dy: number) =>
        this.stage.zoomBy(Math.exp(-dy * 0.0012)),
    );

    // Browsers only allow sound after a gesture. Capturing means the context
    // exists by the time the very first tap wants to make a noise.
    const unlock = (): void => platform.audio.unlock();
    window.addEventListener("pointerup", unlock, true);
    window.addEventListener("touchend", unlock, true);
    window.addEventListener("keydown", unlock, true);
    // If the browser takes the touch away, let go of whatever was held.
    window.addEventListener("pointercancel", () => this.release());

    window.addEventListener("keydown", (event) => {
      if (this.hud.isJournalOpen) return;
      if (event.key.startsWith("Arrow")) this.keys.add(event.key);
      if (event.key === "m" && platform.soundToggle) this.hud.toggleMuted();
    });
    window.addEventListener("keyup", (event) => this.keys.delete(event.key));
    window.addEventListener("blur", () => this.keys.clear());
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    const { pointer1, pointer2 } = this.input;
    if (pointer1.isDown && pointer2.isDown) {
      // A second finger turns whatever was going on into a pinch.
      this.release();
      this.pinch = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2);
      return;
    }
    this.pointerX = pointer.x;
    this.pointerY = pointer.y;
    this.spinYaw = 0;
    this.spinPitch = 0;
    this.quietFor = 0;
    this.gesture.down(pointer.x, pointer.y, secondsOf(pointer));
    this.touched = this.stage.pick(pointer.x, pointer.y, this.world);
    if (this.touched.kind === "entity") this.stage.press(this.touched.id);
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (this.pinch !== null) {
      const { pointer1, pointer2 } = this.input;
      const distance = Phaser.Math.Distance.BetweenPoints(pointer1, pointer2);
      if (this.pinch > 0) this.stage.zoomBy(distance / this.pinch);
      this.pinch = distance;
      return;
    }
    if (!this.gesture.isActive) {
      if (!pointer.wasTouch) this.updateCursor(pointer);
      return;
    }
    this.pointerX = pointer.x;
    this.pointerY = pointer.y;
    const slop = SLOP[pointer.wasTouch ? "touch" : "mouse"] * this.pixelRatio;
    const gesture = this.gesture.move(
      pointer.x,
      pointer.y,
      secondsOf(pointer),
      slop,
    );
    if (gesture.type === "drag-start") {
      this.input.setDefaultCursor("grabbing");
      this.hud.hideTitle();
      this.pickUp();
    } else if (gesture.type === "drag" && this.carried === null) {
      const { radius } = this.stage.camera;
      this.stage.camera.rotate(gesture.dx / radius, gesture.dy / radius);
      this.hasChanges = true;
    }
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const { pointer1, pointer2 } = this.input;
    if (this.pinch !== null) {
      if (!pointer1.isDown && !pointer2.isDown) this.pinch = null;
      return;
    }
    const gesture = this.gesture.up(secondsOf(pointer));
    this.input.setDefaultCursor("");
    if (gesture.type === "tap") {
      this.hud.hideTitle();
      this.tap(this.touched);
    } else if (gesture.type === "drag-end") {
      if (this.carried !== null) {
        this.putDown();
        return;
      }
      const { radius } = this.stage.camera;
      this.spinYaw = Phaser.Math.Clamp(gesture.vx / radius, -5, 5);
      this.spinPitch = Phaser.Math.Clamp(gesture.vy / radius, -2, 2);
    }
  }

  private release(): void {
    this.gesture.cancel();
    this.putDown();
  }

  private tap(touched: Touched): void {
    if (touched.kind === "entity") this.world.tap(touched.id);
    else if (touched.kind === "ground") this.world.touchGround(touched.at);
    else if (touched.kind === "light") this.world.toggleNight();
  }

  private pickUp(): void {
    if (this.touched.kind !== "entity") return;
    const entity = this.world.get(this.touched.id);
    if (entity === undefined || !canCarry(entity)) return;
    const { x, y, height } = this.stage.gripOf(entity.id);
    this.carried = {
      id: entity.id,
      height,
      gripX: this.pointerX - x,
      gripY: this.pointerY - y,
    };
    this.world.lift(entity.id);
  }

  private putDown(): void {
    if (this.carried === null) return;
    this.world.drop(this.carried.id);
    this.carried = null;
  }

  private updateCursor(pointer: Phaser.Input.Pointer): void {
    const { kind } = this.stage.pick(pointer.x, pointer.y, this.world);
    const cursors = {
      entity: "pointer",
      light: "pointer",
      ground: "grab",
      sky: "",
    } as const;
    this.input.setDefaultCursor(cursors[kind]);
  }

  private layout(): void {
    this.pixelRatio = 1 / this.scale.zoom;
    this.stage.layout(this.scale.width, this.scale.height, this.pixelRatio);
  }
}

/**
 * When the finger actually moved, not when we got round to handling it, so that
 * a slow frame does not swallow a flick.
 */
const secondsOf = (pointer: Phaser.Input.Pointer): number =>
  pointer.event.timeStamp / 1000;
