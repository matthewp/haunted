import { component, html, useLayoutEffect, useState } from "../src/haunted.js";
import { fixture, expect, nextFrame } from "@open-wc/testing";

describe("useState", () => {
  it("defers detached updates and renders the latest state on reconnect", async () => {
    const renders: number[] = [];
    let setValue: (value: number) => void;
    function App() {
      const [value, set] = useState(0);
      setValue = set;
      renders.push(value);
      return html`${value}`;
    }

    customElements.define("detached-state-test", component(App));
    const el = await fixture<HTMLElement>(
      html`<detached-state-test></detached-state-test>`
    );
    const parent = el.parentNode!;
    setValue!(1);
    el.remove();
    await nextFrame();
    setValue!(2);
    await nextFrame();
    expect(renders).to.deep.equal([0]);

    parent.appendChild(el);
    await nextFrame();
    expect(renders).to.deep.equal([0, 2]);
  });

  it("skips a pending commit after a synchronous reconnect", async () => {
    const commits: number[] = [];
    let setValue: (value: number) => void;
    function App() {
      const [value, set] = useState(0);
      setValue = set;
      useLayoutEffect(() => {
        commits.push(value);
      });
      return html`${value}`;
    }

    customElements.define("reconnect-commit-test", component(App));
    const el = await fixture<HTMLElement>(
      html`<reconnect-commit-test></reconnect-commit-test>`
    );
    const parent = el.parentNode!;
    setValue!(1);
    await Promise.resolve(); // Render has run, but the write is still queued.
    el.remove();
    parent.appendChild(el);
    setValue!(2);
    await nextFrame();
    expect(commits).to.deep.equal([0, 2]);
  });

  it("Lazy callback", async () => {
    const tag = "use-state-callback";
    let setter;

    function App() {
      let [age, setAge] = useState(() => 8);
      setter = setAge;
      return html`<span>${age}</span>`;
    }

    customElements.define(tag, component(App));

    const el = await fixture<HTMLElement>(
      html`<use-state-callback></use-state-callback>`
    );

    let span = el.shadowRoot.firstElementChild;
    expect(span.textContent).to.equal("8");

    setter(33);

    await nextFrame();
    expect(span.textContent).to.equal("33");
  });

  it("Updater function should only trigger rerender if state has changed", async () => {
    const tag = "use-state-callback-two";
    let setter,
      runs = 0;

    function App() {
      runs++;
      let [age, setAge] = useState(() => 8);
      setter = setAge;
      return html`<span>${age}</span>`;
    }

    customElements.define(tag, component(App));

    const el = await fixture<HTMLElement>(
      html`<use-state-callback-two></use-state-callback-two>`
    );

    let span = el.shadowRoot.firstElementChild;
    expect(span.textContent).to.equal("8");

    setter(8);

    await nextFrame();

    expect(runs).to.equal(1);
  });
});
