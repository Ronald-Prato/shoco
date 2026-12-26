/**
 * The agents SDK tells its steps with a CustomEvent, the one thing it needs that the
 * runtime of Convex does not have. With "use node" it would be there, but a Node action
 * takes longer to start, and somebody is waiting with a phone in the hand.
 */
class CustomEventShim<Detail> extends Event {
  readonly detail: Detail | null;
  constructor(type: string, init?: CustomEventInit<Detail>) {
    super(type, init);
    this.detail = init?.detail ?? null;
  }
}
globalThis.CustomEvent ??= CustomEventShim as unknown as typeof CustomEvent;
