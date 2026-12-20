import { CHANGES, describePlanet, type Change } from "../core/world/changes.js";
import {
  CATEGORIES,
  DISCOVERIES,
  type DiscoveryId,
} from "../core/world/discoveries.js";
import { nameOf } from "../core/world/names.js";
import { describeWish, templateOf } from "../core/world/wishes.js";
import type { World } from "../core/world/world.js";
import type { Preferences } from "../game/save-game.js";
import { icon } from "./icons.js";
import {
  CHANGE_PICTURES,
  DISCOVERY_PICTURES,
  keepsakePicture,
  pictureHtml,
  WISH_PICTURES,
} from "./pictures.js";

export const PAGES = ["journal", "wishes", "planet", "settings"] as const;
export type Page = (typeof PAGES)[number];

const TITLES: Readonly<Record<Page, string>> = {
  journal: "Journal",
  wishes: "Wishes",
  planet: "Planet",
  settings: "Settings",
};

export interface BookActions {
  readonly onClick: () => void;
  readonly onPreferences: (change: Partial<Preferences>) => void;
  /** Asks for different wishes. */
  readonly onOtherWishes: () => void;
  readonly onNewPlanet: () => void;
  readonly onErase: () => void;
}

/** What the book is about. Read again every time a page is shown. */
export interface BookSource {
  readonly world: World;
  readonly preferences: Preferences;
  readonly calm: boolean;
}

/** The two ways to begin again, and what each of them costs. */
const RESETS = {
  planet: {
    question:
      "This planet will be gone for good. Your journal comes along to the next one.",
    yes: "Take me to a new planet",
  },
  erase: {
    question:
      "This planet and everything in your journal will be gone for good.",
    yes: "Erase everything",
  },
} as const;

/**
 * Journal, wishes, planet and settings in one dialog. Pages are rendered when
 * they are opened, so they are always up to date and cost nothing meanwhile.
 */
export class Book {
  public readonly dialog = document.createElement("dialog");
  private page: Page = "journal";
  private selected: DiscoveryId | null = null;
  /** Found since the journal was last looked at. */
  private readonly fresh = new Set<DiscoveryId>();

  public constructor(
    private readonly read: () => BookSource,
    private readonly actions: BookActions,
    private readonly soundControls: boolean,
  ) {
    const { dialog } = this;
    dialog.className = "book";
    dialog.setAttribute("aria-labelledby", "book-title");
    dialog.innerHTML = `
      <header>
        <nav role="tablist" aria-label="Pages">${PAGES.map(
          (page) =>
            `<button type="button" role="tab" id="tab-${page}" aria-controls="book-page" data-page="${page}">${TITLES[page]}</button>`,
        ).join("")}</nav>
        <button type="button" class="round" data-close aria-label="Close">${icon("close")}</button>
      </header>
      <section id="book-page" role="tabpanel" tabindex="-1"></section>`;
    dialog.addEventListener("click", (event) => this.onClick(event));
    dialog.addEventListener("input", (event) => this.onInput(event));
    dialog.addEventListener("keydown", (event) => this.onKey(event));
    dialog.addEventListener("close", () => {
      if (this.page === "journal") this.fresh.clear();
    });
  }

  public get isOpen(): boolean {
    return this.dialog.open;
  }

  public open(page: Page): void {
    this.selected = null;
    this.show(page);
    if (!this.dialog.open) this.dialog.showModal();
    // Not on a button: that would show a focus ring nobody asked for.
    this.body.focus();
  }

  /** Marks an entry as new until the journal has been opened and closed. */
  public markFresh(id: DiscoveryId): void {
    this.fresh.add(id);
  }

  public forget(): void {
    this.fresh.clear();
  }

  private get body(): HTMLElement {
    const body = this.dialog.querySelector<HTMLElement>("#book-page");
    if (body === null) throw new Error("The book has no page.");
    return body;
  }

  private show(page: Page): void {
    this.page = page;
    for (const tab of all(this.dialog, "[data-page]")) {
      const current = tab.dataset.page === page;
      tab.setAttribute("aria-selected", String(current));
      tab.tabIndex = current ? 0 : -1;
    }
    this.dialog.dataset.showing = page;
    const { body } = this;
    body.setAttribute("aria-labelledby", `tab-${page}`);
    body.innerHTML = this.render(page);
    body.scrollTop = 0;
  }

  private render(page: Page): string {
    const source = this.read();
    switch (page) {
      case "journal":
        return this.renderJournal(source);
      case "wishes":
        return renderWishes(source);
      case "planet":
        return renderPlanet(source);
      case "settings":
        return renderSettings(source, this.soundControls);
    }
  }

  // --- Journal --------------------------------------------------------------

  private renderJournal({ world }: BookSource): string {
    const found = world.discoveries;
    const all = found.size === DISCOVERIES.length;
    const line = all
      ? "You have found everything there is. The planet is yours to wander."
      : `${found.size} of ${DISCOVERIES.length} found`;
    const sections = CATEGORIES.map(({ id: category, title }) => {
      const entries = DISCOVERIES.filter((one) => one.category === category);
      const count = entries.filter(({ id }) => found.has(id)).length;
      const tiles = entries
        .map(({ id, title: name }) => {
          const known = found.has(id);
          const state = known
            ? this.fresh.has(id)
              ? "is-new"
              : ""
            : "is-dark";
          return `<li><button type="button" class="tile ${state}" data-entry="${id}" aria-label="${known ? name : "Not found yet"}" aria-pressed="false">${pictureHtml(DISCOVERY_PICTURES[id])}<span>${known ? name : "?"}</span></button></li>`;
        })
        .join("");
      return `<h3>${title} <small>${count}/${entries.length}</small></h3><ul class="tiles">${tiles}</ul>`;
    }).join("");
    return `<h2 id="book-title">Small wonders</h2><p class="lead">${line}</p>${sections}<div class="detail" role="status" aria-live="polite" hidden></div>`;
  }

  private select(id: DiscoveryId): void {
    const entry = DISCOVERIES.find((one) => one.id === id);
    const detail = this.body.querySelector<HTMLElement>(".detail");
    if (entry === undefined || detail === null) return;
    this.selected = this.selected === id ? null : id;
    for (const tile of all(this.body, "[data-entry]")) {
      const chosen = tile.dataset.entry === this.selected;
      tile.setAttribute("aria-pressed", String(chosen));
    }
    detail.hidden = this.selected === null;
    const known = this.read().world.discoveries.has(id);
    detail.innerHTML = `<span class="${known ? "" : "is-dark"}">${pictureHtml(DISCOVERY_PICTURES[id])}</span>
      <div><strong>${known ? entry.title : "Not found yet"}</strong><p>${known ? entry.note : entry.hint}</p></div>`;
  }

  // --- Input ----------------------------------------------------------------

  private onClick(event: MouseEvent): void {
    // A click on the dialog element itself is a click on the backdrop.
    if (event.target === this.dialog) {
      this.dialog.close();
      return;
    }
    const button = (event.target as HTMLElement).closest("button");
    if (button === null) return;
    this.actions.onClick();
    const { page, entry, reset, confirm } = button.dataset;
    if ("close" in button.dataset) this.dialog.close();
    else if (page !== undefined) this.show(page as Page);
    else if (entry !== undefined) this.select(entry as DiscoveryId);
    else if ("others" in button.dataset) {
      this.actions.onOtherWishes();
      this.show("wishes");
    } else if (reset !== undefined) this.ask(reset as keyof typeof RESETS);
    else if ("keep" in button.dataset) this.show("settings");
    else if (confirm !== undefined) {
      this.dialog.close();
      if (confirm === "planet") this.actions.onNewPlanet();
      else this.actions.onErase();
    }
  }

  private ask(kind: keyof typeof RESETS): void {
    const { question, yes } = RESETS[kind];
    const area = this.body.querySelector<HTMLElement>(".resets");
    if (area === null) return;
    area.innerHTML = `<p>${question}</p>
      <button type="button" class="pill" data-keep>Stay here</button>
      <button type="button" class="pill is-strong" data-confirm="${kind}">${yes}</button>`;
    area.querySelector<HTMLElement>("[data-keep]")?.focus();
    area.scrollIntoView({ block: "nearest" });
  }

  private onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const { onPreferences } = this.actions;
    switch (input.name) {
      case "sound":
        onPreferences({ muted: !input.checked });
        break;
      case "volume":
        onPreferences({ volume: Number(input.value) / 100, muted: false });
        for (const sound of all(this.body, "[name=sound]")) {
          (sound as HTMLInputElement).checked = true;
        }
        break;
      case "calm":
        onPreferences({ calm: input.checked });
        break;
      case "showWish":
        onPreferences({ showWish: input.checked });
        break;
      default:
    }
  }

  /** Arrow keys move between tabs, as screen reader users expect. */
  private onKey(event: KeyboardEvent): void {
    if (!(event.target as HTMLElement).matches("[role=tab]")) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step === undefined) return;
    const index = PAGES.indexOf(this.page) + step + PAGES.length;
    const next = PAGES[index % PAGES.length];
    if (next === undefined) return;
    this.show(next);
    this.dialog.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  }
}

const all = (parent: HTMLElement, selector: string): HTMLElement[] =>
  Array.from(parent.querySelectorAll<HTMLElement>(selector));

// --- Wishes -----------------------------------------------------------------

function renderWishes({ world }: BookSource): string {
  const { active, granted, nextGift } = world.wishes;
  const list = active
    .map((wish) => {
      const category = templateOf(wish)?.category ?? "wonder";
      const { text, have, need } = describeWish(wish, world);
      return `<li>${pictureHtml(WISH_PICTURES[category])}<div><strong>${text}</strong>${need > 1 ? progress(have, need) : ""}</div></li>`;
    })
    .join("");
  const body =
    active.length === 0
      ? `<p class="lead">The planet has nothing to ask for right now. Wander, and see what you find.</p>`
      : `<p class="lead">Only ideas, in case you would like one. There is no hurry, and nothing is lost by ignoring them.</p>
        <ul class="cards">${list}</ul>
        <button type="button" class="pill" data-others>Other ideas</button>`;
  const count = granted.size;
  const thanks =
    nextGift === null
      ? `<p>${count} wishes granted on this planet. It has run out of gifts, but not of gratitude.</p>`
      : `<span class="is-dark">${pictureHtml(keepsakePicture(nextGift.species))}</span><p>${count === 0 ? "Grant" : `${count} granted so far. Grant`} ${nextGift.left} ${count === 0 ? "" : "more "}${nextGift.left === 1 ? "wish" : "wishes"} and the planet has something for you.</p>`;
  return `<h2 id="book-title">Wishes</h2>${body}<div class="gift">${thanks}</div>`;
}

// --- Planet -----------------------------------------------------------------

function renderPlanet({ world }: BookSource): string {
  const rows = (CHANGES as readonly Change[]).map((change) => {
    const id = change.id as keyof typeof CHANGE_PICTURES;
    const done = world.changes.has(id);
    const [have, need] = change.needs?.(world) ?? [0, 1];
    return {
      done,
      html: `<li class="${done ? "is-done" : ""}"><span class="${done ? "" : "is-dark"}">${pictureHtml(CHANGE_PICTURES[id])}</span>
        <div><strong>${done ? change.title : change.hint}</strong>
        <p>${done ? change.story : `Brings: ${change.brings.charAt(0).toLowerCase()}${change.brings.slice(1)}`}</p>
        ${!done && need > 1 ? progress(Math.min(have, need), need) : ""}</div>${done ? `<em>${icon("check")}</em>` : ""}</li>`,
    };
  });
  // What has happened comes first, then what could.
  const list = [
    ...rows.filter(({ done }) => done),
    ...rows.filter(({ done }) => !done),
  ];
  const line =
    world.changes.size === CHANGES.length
      ? "It has become everything a little planet can be. It is yours to wander."
      : `${world.changes.size} of ${CHANGES.length} lasting changes`;
  return `<h2 id="book-title">${describePlanet(world.changes.size)}</h2>
    <p class="lead">${line}</p>
    <ul class="residents" aria-label="Living here">${residents(world)}</ul>
    <ul class="cards">${list.map(({ html }) => html).join("")}</ul>`;
}

/** Who and what lives here, with how many of each. */
function residents(world: World): string {
  const flowers = world.all("flower").filter(({ growth }) => growth >= 2);
  const species = [...new Set(world.all("creature").map((one) => one.species))];
  const entries = [
    ["plants/tulip", flowers.length, "in bloom"],
    ["plants/tree-round", world.all("tree").length, "trees"],
    ["plants/mushroom", world.all("mushroom").length, "mushrooms"],
    ...species.map((one) => {
      const count = world
        .all("creature")
        .filter((creature) => creature.species === one).length;
      return [`animals/${one}`, count, nameOf(one)] as const;
    }),
    ["animals/whale", world.all("whale").length, "whale"],
    ["animals/bird-0", world.all("bird").length, "songbirds"],
    ["animals/wing-0", world.all("butterfly").length, "butterflies"],
  ] as const;
  return entries
    .filter(([, count]) => count > 0)
    .map(
      ([picture, count, name]) =>
        `<li title="${name}" aria-label="${count} ${name}">${pictureHtml(picture)}<b>${count}</b></li>`,
    )
    .join("");
}

const progress = (have: number, need: number): string =>
  `<div class="progress"><progress max="${need}" value="${have}" aria-label="Progress"></progress><span>${have} of ${need}</span></div>`;

// --- Settings ---------------------------------------------------------------

function renderSettings(
  { preferences, calm }: BookSource,
  soundControls: boolean,
): string {
  const toggle = (
    name: string,
    label: string,
    note: string,
    checked: boolean,
  ): string =>
    `<label class="setting"><span><strong>${label}</strong><small>${note}</small></span><input type="checkbox" role="switch" name="${name}" ${checked ? "checked" : ""} /></label>`;
  const sound = soundControls
    ? `${toggle("sound", "Sound", "Also the M key", !preferences.muted)}
       <label class="setting"><span><strong>Volume</strong></span><input type="range" name="volume" min="0" max="100" step="5" value="${Math.round(preferences.volume * 100)}" /></label>`
    : "";
  return `<h2 id="book-title">Settings</h2>
    ${sound}
    ${toggle("showWish", "Keep a wish in view", "Otherwise they wait in this book", preferences.showWish)}
    ${toggle("calm", "Less movement", "No wind, lightning or bobbing", calm)}
    <h3>Beginning again</h3>
    <div class="resets">
      <button type="button" class="pill" data-reset="planet">Visit a new planet</button>
      <button type="button" class="pill is-quiet" data-reset="erase">Erase everything</button>
    </div>`;
}
