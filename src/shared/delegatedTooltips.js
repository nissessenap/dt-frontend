import Tooltip from 'bootstrap/js/src/tooltip.js';

const SELECTOR = '[data-bs-toggle="tooltip"]';

// Bootstrap's instance map keeps every tooltip element alive, so dispose on hidden.
// Elements removed while hovered never send hidden to body; sweep them on the next mouseover.
// A tooltip that is shown or fading out has a transition callback pending, which throws once
// disposed, so hide it first and dispose it on a later sweep.
export function installDelegatedTooltips() {
  new Tooltip(document.body, { selector: SELECTOR, trigger: 'hover' });
  const hovered = new Set();
  const dispose = (element) => {
    hovered.delete(element);
    Tooltip.getInstance(element)?.dispose();
  };
  document.body.addEventListener('mouseover', (event) => {
    for (const other of hovered) {
      if (other.isConnected) continue;
      if (other.hasAttribute('aria-describedby')) {
        Tooltip.getInstance(other)?.hide();
      } else {
        dispose(other);
      }
    }
    const element = event.target.closest(SELECTOR);
    if (!element || hovered.has(element)) return;
    hovered.add(element);
  });
  document.body.addEventListener('hidden.bs.tooltip', (event) =>
    dispose(event.target),
  );
}
