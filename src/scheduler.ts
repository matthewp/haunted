import { State } from "./state";
import { generationOf, invalidate } from "./lifecycle";
import {
  commitSymbol,
  phaseSymbol,
  updateSymbol,
  effectsSymbol,
  Phase,
  layoutEffectsSymbol,
  EffectsSymbols,
} from "./symbols";
import { GenericRenderer, ComponentOrVirtualComponent } from "./core";
import { ChildPart } from "lit/html";

const defer = Promise.resolve().then.bind(Promise.resolve());

function runner() {
  let tasks: VoidFunction[] = [];
  let id: Promise<void> | null;

  function runTasks() {
    id = null;
    let t = tasks;
    tasks = [];
    for (var i = 0, len = t.length; i < len; i++) {
      t[i]();
    }
  }

  return function (task: VoidFunction) {
    tasks.push(task);
    if (id == null) {
      id = defer(runTasks);
    }
  };
}

const read = runner();
const write = runner();

abstract class BaseScheduler<
  P extends object,
  T extends HTMLElement | ChildPart,
  R extends GenericRenderer<T, P>,
  H extends ComponentOrVirtualComponent<T, P>
> {
  renderer: R;
  host: H;
  state: State<H>;
  [phaseSymbol]: Phase | null;
  _updateQueued: boolean;

  constructor(renderer: R, host: H) {
    this.renderer = renderer;
    this.host = host;
    this.state = new State(this.update.bind(this), host);
    this[phaseSymbol] = null;
    this._updateQueued = false;
  }

  update(): void {
    if (this._updateQueued) return;
    // A queued phase can outlive a disconnect and even a subsequent reconnect.
    const generation = generationOf(this.state);
    read(() => {
      if (generation !== generationOf(this.state)) return;
      let result = this.handlePhase(updateSymbol);
      if (generation !== generationOf(this.state)) return;
      write(() => {
        if (generation !== generationOf(this.state)) return;
        this.handlePhase(commitSymbol, result);

        write(() => {
          if (generation !== generationOf(this.state)) return;
          this.handlePhase(effectsSymbol);
        });
      });
      this._updateQueued = false;
    });
    this._updateQueued = true;
  }

  handlePhase(phase: typeof commitSymbol, arg: unknown): void;
  handlePhase(phase: typeof updateSymbol): unknown;
  handlePhase(phase: typeof effectsSymbol): void;
  handlePhase(phase: Phase, arg?: unknown) {
    this[phaseSymbol] = phase;
    switch (phase) {
      case commitSymbol: {
        const generation = generationOf(this.state);
        this.commit(arg);
        if (generation === generationOf(this.state)) {
          this.runEffects(layoutEffectsSymbol);
        }
        return;
      }
      case updateSymbol:
        return this.render();
      case effectsSymbol:
        return this.runEffects(effectsSymbol);
    }
  }

  render(): unknown {
    return this.state.run(() => this.renderer.call(this.host, this.host));
  }

  runEffects(phase: EffectsSymbols): void {
    this.state._runEffects(phase);
  }

  abstract commit(result: unknown): void;

  teardown(): void {
    invalidate(this.state);
    this._updateQueued = false;
    this.state.teardown();
  }
}

export { BaseScheduler };
