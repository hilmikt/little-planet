import "./hud.css";

import { CHANGES, type Change, type ChangeId } from "../core/world/changes.js";
import { DISCOVERIES, type DiscoveryId } from "../core/world/discoveries.js";
import type { KeepsakeSpecies } from "../core/world/entities.js";
import { nameOf } from "../core/world/names.js";
import { describeWish, templateOf } from "../core/world/wishes.js";
import { Book, type BookActions, type BookSource } from "./book.js";
import { icon } from "./icons.js";
import {
  CHANGE_PICTURES,
  DISCOVERY_PICTURES,
  keepsakePicture,
  pictureHtml,
  WISH_PICTURES,
  type Picture,
} from "./pictures.js";

/** Something worth a moment's attention at the bottom of the screen. */
interface Message {
  readonly look: "found" | "change" | "wish";
  readonly picture: Picture;
  readonly label: string;
  readonly title: string;
  readonly text: string;
  readonly seconds: number;
}

/** Seconds a message stays when others are waiting behind it. */
const HURRIED_SECONDS = 2.2;
const MAX_WAITING = 4;

/**
 * The little interface there is, as DOM over the canvas so that text stays
 * crisp and controls work with keyboards and screen readers.
 */
export class Hud {
  private readonly root = document.createElement("div");
  private readonly book: Book;
  private readonly title: HTMLElement;
  private readonly card: HTMLElement;
  private readonly count: HTMLElement;
  private readonly wish: HTMLButtonElement;
  private readonly bookButton: HTMLButtonElement;
  private readonly soundButton: HTMLButtonElement | null;
  private readonly waiting: Message[] = [];
  private showing: Message | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private wishHtml = "";

  public constructor(
    parent: HTMLElement,
    private readonly read: () => BookSource,
    private readonly actions: BookActions,
    options: { readonly soundToggle: boolean },
  ) {
    this.book = new Book(read, actions, options.soundToggle);
    this.root.className = "hud";
    this.root.innerHTML = `
      <div class="hud-title is-hidden"><h1>Little Planet</h1><p></p></div>
      <div class="hud-card" role="status" aria-live="polite"></div>
      <div class="hud-top">
        <button type="button" class="hud-wish is-hidden"></button>
        <button type="button" class="hud-button" data-book>${icon("book")}<span data-count>0</span></button>
      </div>`;
    this.title = this.find(".hud-title");
    this.card = this.find(".hud-card");
    this.count = this.find("[data-count]");
    this.wish = this.find(".hud-wish");
    this.bookButton = this.find("[data-book]");
    this.soundButton = options.soundToggle ? this.createSoundButton() : null;
    this.bookButton.addEventListener("click", () => {
      this.actions.onClick();
      this.book.open("journal");
    });
    this.wish.addEventListener("click", () => {
      this.actions.onClick();
      this.book.open("wishes");
    });
    this.root.append(this.book.dialog);
    parent.append(this.root);
    this.refresh();
  }

  public get isBookOpen(): boolean {
    return this.book.isOpen;
  }

  public openBook(): void {
    this.book.open("journal");
  }

  public showTitle(caption: string): void {
    const line = this.title.querySelector("p");
    if (line !== null) line.textContent = caption;
    this.title.classList.remove("is-hidden");
  }

  public hideTitle(): void {
    this.title.classList.add("is-hidden");
  }

  public setNight(night: boolean): void {
    this.root.classList.toggle("hud-night", night);
  }

  /** Brings counters, the wish in view and the sound button up to date. */
  public refresh(): void {
    const { world, preferences } = this.read();
    const found = world.discoveries.size;
    this.count.textContent = String(found);
    this.bookButton.setAttribute(
      "aria-label",
      `Journal, ${found} of ${DISCOVERIES.length} found`,
    );
    if (this.soundButton !== null) {
      this.soundButton.innerHTML = icon(preferences.muted ? "muted" : "sound");
      this.soundButton.setAttribute("aria-pressed", String(!preferences.muted));
    }

    const wish = world.wishes.active[0];
    // Wishes make little sense before anything has been touched.
    const visible = preferences.showWish && found > 0 && wish !== undefined;
    this.wish.classList.toggle("is-hidden", !visible);
    this.wish.tabIndex = visible ? 0 : -1;
    if (!visible) return;
    const { text, have, need } = describeWish(wish, world);
    const picture = WISH_PICTURES[templateOf(wish)?.category ?? "wonder"];
    const html = `${pictureHtml(picture)}<span>${text}${need > 1 ? ` <b>${have}/${need}</b>` : ""}</span>`;
    if (html === this.wishHtml) return;
    this.wishHtml = html;
    this.wish.innerHTML = html;
    replay(this.wish, "is-new");
  }

  public announceDiscovery(id: DiscoveryId): void {
    const entry = DISCOVERIES.find((one) => one.id === id);
    if (entry === undefined) return;
    this.book.markFresh(id);
    replay(this.bookButton, "is-new");
    this.announce({
      look: "found",
      picture: DISCOVERY_PICTURES[id],
      label: "Found",
      title: entry.title,
      text: entry.note,
      seconds: 4.2,
    });
  }

  public announceChange(id: ChangeId): void {
    const change = (CHANGES as readonly Change[]).find((one) => one.id === id);
    if (change === undefined) return;
    this.announce({
      look: "change",
      picture: CHANGE_PICTURES[id],
      label: "Your planet has changed",
      title: change.title,
      text: change.story,
      seconds: 6.5,
    });
  }

  public announceWish(text: string): void {
    this.announce({
      look: "wish",
      picture: "environment/heart",
      label: "Wish granted",
      title: text,
      text: "",
      seconds: 3,
    });
  }

  public announceGift(species: KeepsakeSpecies): void {
    this.announce({
      look: "change",
      picture: keepsakePicture(species),
      label: "A gift from the planet",
      title: `A ${nameOf(species)}`,
      text: "Pick it up, put it where you like, and give it a tap.",
      seconds: 5.5,
    });
  }

  /** Clears everything that belonged to the planet that was just left. */
  public reset(): void {
    clearTimeout(this.timer);
    this.waiting.length = 0;
    this.showing = null;
    this.card.classList.remove("is-shown");
    this.book.forget();
    this.refresh();
  }

  private announce(message: Message): void {
    this.hideTitle();
    // Changes are rare and matter most, so they go to the front.
    if (message.look === "change") {
      const at = this.waiting.findIndex(({ look }) => look !== "change");
      this.waiting.splice(at < 0 ? this.waiting.length : at, 0, message);
    } else {
      this.waiting.push(message);
    }
    while (this.waiting.length > MAX_WAITING) {
      // When a lot happens at once, keep up with the present. The journal
      // marks whatever was skipped as new.
      const skip = this.waiting.findIndex(({ look }) => look !== "change");
      this.waiting.splice(Math.max(0, skip), 1);
    }
    if (this.showing === null) this.next();
    else if (this.showing.look !== "change") {
      this.leaveAfter(HURRIED_SECONDS);
    }
  }

  private next(): void {
    const message = this.waiting.shift() ?? null;
    this.showing = message;
    if (message === null) return;
    const { look, picture, label, title, text, seconds } = message;
    this.card.dataset.look = look;
    this.card.innerHTML = `${pictureHtml(picture)}<div><small>${label}</small><strong>${title}</strong>${text === "" ? "" : `<p>${text}</p>`}</div>`;
    this.card.classList.add("is-shown");
    const hurried = this.waiting.length > 0 && look !== "change";
    this.leaveAfter(hurried ? HURRIED_SECONDS : seconds);
  }

  private leaveAfter(seconds: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.card.classList.remove("is-shown");
      this.timer = setTimeout(() => this.next(), 380);
    }, seconds * 1000);
  }

  private createSoundButton(): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hud-button";
    button.setAttribute("aria-label", "Sound");
    button.addEventListener("click", () => {
      const { muted } = this.read().preferences;
      this.actions.onPreferences({ muted: !muted });
    });
    this.find(".hud-top").append(button);
    return button;
  }

  private find<T extends HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (element === null) throw new Error(`HUD is missing ${selector}.`);
    return element;
  }
}

/** Restarts a one-shot CSS animation, even when it is still running. */
function replay(element: HTMLElement, name: string): void {
  element.classList.remove(name);
  // Reading layout in between is what makes the browser start over.
  void element.offsetWidth;
  element.classList.add(name);
}
