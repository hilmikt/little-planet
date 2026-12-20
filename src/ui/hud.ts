import "./hud.css";

import { DISCOVERIES, type DiscoveryId } from "../core/world/discoveries.js";

const ICONS = {
  star: '<path d="M12 2C12.700 8 16 11.300 22 12C16 12.700 12.700 16 12 22C11.300 16 8 12.700 2 12C8 11.300 11.300 8 12 2Z" fill="currentColor"/>',
  sound:
    '<path d="M4 9.500V14.500H7.500L12 18.500V5.500L7.500 9.500Z" fill="currentColor"/><path d="M15.500 9A4.300 4.300 0 0 1 15.500 15M18 6.500A8 8 0 0 1 18 17.500" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  muted:
    '<path d="M4 9.500V14.500H7.500L12 18.500V5.500L7.500 9.500Z" fill="currentColor"/><path d="M16 9.500L21 14.500M21 9.500L16 14.500" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  close:
    '<path d="M5 5L19 19M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
} as const;

const icon = (name: keyof typeof ICONS): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

export interface HudActions {
  readonly onMute: (muted: boolean) => void;
  readonly onReset: () => void;
  readonly onClick: () => void;
}

const TOAST_SECONDS = 2.8;

/**
 * The little interface there is, as DOM over the canvas so that text stays
 * crisp and controls work with keyboards and screen readers.
 */
export class Hud {
  private readonly root = document.createElement("div");
  private readonly title: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly count: HTMLElement;
  private readonly journalButton: HTMLButtonElement;
  private readonly soundButton: HTMLButtonElement | null;
  private readonly journal: HTMLDialogElement;
  private readonly footer: HTMLElement;
  private readonly waiting: string[] = [];
  private toasting = false;
  private muted = false;
  private found: ReadonlySet<DiscoveryId> = new Set();

  public constructor(
    parent: HTMLElement,
    private readonly actions: HudActions,
    options: { readonly soundToggle: boolean },
  ) {
    this.root.className = "hud";
    this.root.innerHTML = `
      <div class="hud-title is-hidden"><h1>Little Planet</h1><p></p></div>
      <div class="hud-toast" role="status" aria-live="polite"></div>
      <div class="hud-controls">
        <button type="button" class="hud-button" data-journal>${icon("star")}<span data-count>0</span></button>
      </div>
      <dialog class="journal" aria-labelledby="journal-title">
        <header>
          <div><h2 id="journal-title">Small wonders</h2><p></p></div>
          <button type="button" class="close" aria-label="Close">${icon("close")}</button>
        </header>
        <ul></ul>
        <footer></footer>
      </dialog>`;
    this.title = this.find(".hud-title");
    this.toast = this.find(".hud-toast");
    this.count = this.find("[data-count]");
    this.journalButton = this.find("[data-journal]");
    this.journal = this.find(".journal");
    this.footer = this.find(".journal footer");
    this.soundButton = options.soundToggle ? this.createSoundButton() : null;

    this.journalButton.addEventListener("click", () => this.openJournal());
    this.find(".journal .close").addEventListener("click", () =>
      this.journal.close(),
    );
    this.journal.addEventListener("click", (event) => {
      // A click on the dialog element itself is a click on the backdrop.
      if (event.target === this.journal) this.journal.close();
    });
    this.setMuted(false);
    parent.append(this.root);
  }

  public get isJournalOpen(): boolean {
    return this.journal.open;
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

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.soundButton === null) return;
    this.soundButton.innerHTML = icon(muted ? "muted" : "sound");
    this.soundButton.setAttribute("aria-label", "Sound");
    this.soundButton.setAttribute("aria-pressed", String(!muted));
  }

  public toggleMuted(): void {
    this.setMuted(!this.muted);
    this.actions.onMute(this.muted);
  }

  public setDiscoveries(found: ReadonlySet<DiscoveryId>): void {
    this.found = found;
    this.count.textContent = String(found.size);
    this.journalButton.setAttribute(
      "aria-label",
      `Small wonders, ${found.size} of ${DISCOVERIES.length} found`,
    );
  }

  public announce(id: DiscoveryId): void {
    const discovery = DISCOVERIES.find((candidate) => candidate.id === id);
    if (discovery === undefined) return;
    this.hideTitle();
    this.waiting.push(discovery.title);
    // When a lot happens at once, keep up with the present.
    if (this.waiting.length > 2) this.waiting.shift();
    this.journalButton.classList.remove("is-new");
    // Reading layout restarts the animation when two arrive in a row.
    void this.journalButton.offsetWidth;
    this.journalButton.classList.add("is-new");
    if (!this.toasting) this.nextToast();
  }

  private nextToast(): void {
    const text = this.waiting.shift();
    this.toasting = text !== undefined;
    if (text === undefined) return;
    this.toast.innerHTML = `${icon("star")}<span>${text}</span>`;
    this.toast.classList.add("is-shown");
    setTimeout(() => {
      this.toast.classList.remove("is-shown");
      setTimeout(() => this.nextToast(), 420);
    }, TOAST_SECONDS * 1000);
  }

  private openJournal(): void {
    this.actions.onClick();
    const complete = this.found.size === DISCOVERIES.length;
    this.find(".journal header p").textContent = complete
      ? "You have found every one. The planet is yours to wander."
      : `${this.found.size} of ${DISCOVERIES.length} found`;
    this.find(".journal ul").innerHTML = DISCOVERIES.map(
      ({ id, title, hint }) => {
        const found = this.found.has(id);
        return `<li class="${found ? "is-found" : ""}">${icon("star")}<span>${found ? title : hint}</span></li>`;
      },
    ).join("");
    this.showResetOffer();
    this.journal.showModal();
  }

  private showResetOffer(): void {
    this.footer.innerHTML = `<button type="button">Start a new planet</button>`;
    this.footer.querySelector("button")?.addEventListener("click", () => {
      this.actions.onClick();
      this.showResetConfirmation();
    });
  }

  private showResetConfirmation(): void {
    this.footer.innerHTML = `<span>This planet and its wonders will be gone.</span>
      <button type="button" data-keep>Keep it</button>
      <button type="button" class="is-strong" data-reset>Start over</button>`;
    const keep = this.footer.querySelector<HTMLElement>("[data-keep]");
    keep?.addEventListener("click", () => this.showResetOffer());
    keep?.focus();
    this.footer.querySelector("[data-reset]")?.addEventListener("click", () => {
      this.journal.close();
      this.actions.onReset();
    });
  }

  private createSoundButton(): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hud-button";
    button.addEventListener("click", () => this.toggleMuted());
    this.find(".hud-controls").append(button);
    return button;
  }

  private find<T extends HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (element === null) throw new Error(`HUD is missing ${selector}.`);
    return element;
  }
}
