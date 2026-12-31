import { Hook, hook } from "./hook";
import { generationOf } from "./lifecycle";
import { State, Callable } from "./state";

type Effect = (this: State) => void | VoidFunction | Promise<void>;

function createEffect(setEffects: (state: State, cb: Callable) => void) {
  return hook(
    class extends Hook {
      callback!: Effect;
      lastValues?: unknown[];
      values?: unknown[];
      _teardown!: Promise<void> | VoidFunction | void;

      constructor(
        id: number,
        state: State,
        ignored1: Effect,
        ignored2?: unknown[]
      ) {
        super(id, state);
        setEffects(state, this);
      }

      update(callback: Effect, values?: unknown[]): void {
        this.callback = callback;
        this.values = values;
      }

      call(): void {
        const hasChanged = !this.values || this.hasChanged();
        this.lastValues = this.values;

        if (hasChanged) {
          this.run();
        }
      }

      run(): void {
        const generation = generationOf(this.state);
        this.cleanup();
        if (generation !== generationOf(this.state)) return;

        this._teardown = this.callback.call(this.state);
        // The callback can remove its own host before returning its cleanup.
        if (generation !== generationOf(this.state)) this.cleanup();
      }

      teardown(): void {
        this.lastValues = undefined;
        this.cleanup();
      }

      private cleanup(): void {
        const cleanup = this._teardown;
        this._teardown = undefined;
        if (typeof cleanup === "function") {
          cleanup.call(this);
        }
      }

      hasChanged(): boolean {
        return (
          !this.lastValues ||
          this.values!.some((value, i) => this.lastValues![i] !== value)
        );
      }
    }
  );
}

export { createEffect };
