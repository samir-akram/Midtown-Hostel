// Minimal DOM for the component tests: happy-dom registers the globals React and
// testing-library need. No other test setup is required.
import { Window } from 'happy-dom';

if (!globalThis.document) {
  const window = new Window({ url: 'https://midtown.test/' });
  // The handful of globals React and testing-library touch.
  Object.assign(globalThis, {
    window,
    document: window.document,
    navigator: window.navigator,
    HTMLElement: window.HTMLElement,
    Element: window.Element,
    Node: window.Node,
    Event: window.Event,
    CustomEvent: window.CustomEvent,
    MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id: number) => clearTimeout(id),
    IS_REACT_ACT_ENVIRONMENT: true,
  });
}
