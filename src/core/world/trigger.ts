import type { EventOf, EventType, WorldEvent } from "./events.js";
import type { World } from "./world.js";

/** "When this kind of event happens and the circumstances are right". */
export interface Trigger {
  readonly on: EventType;
  readonly matches: (
    event: WorldEvent,
    world: World,
    variant: string,
  ) => boolean;
}

/** Describes a trigger with the event type narrowed for the test. */
export function when<T extends EventType>(
  on: T,
  test: (event: EventOf<T>, world: World, variant: string) => boolean = () =>
    true,
): Trigger {
  return {
    on,
    matches: (event, world, variant) =>
      event.type === on && test(event as EventOf<T>, world, variant),
  };
}

/** Groups rules by the event they listen to, so that each event is cheap. */
export function indexByEvent<R>(
  rules: readonly R[],
  triggersOf: (rule: R) => readonly Trigger[],
): ReadonlyMap<EventType, readonly (readonly [R, Trigger])[]> {
  const index = new Map<EventType, (readonly [R, Trigger])[]>();
  for (const rule of rules) {
    for (const trigger of triggersOf(rule)) {
      const list = index.get(trigger.on) ?? [];
      list.push([rule, trigger]);
      index.set(trigger.on, list);
    }
  }
  return index;
}
