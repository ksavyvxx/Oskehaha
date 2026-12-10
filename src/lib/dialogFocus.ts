const focusable =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function keepTabInsideDialog(event: KeyboardEvent, panel: HTMLElement) {
  if (event.key !== "Tab") return;

  const nodes = Array.from(panel.querySelectorAll<HTMLElement>(focusable)).filter(
    (node) => node.tabIndex >= 0 && node.getClientRects().length > 0 &&
      window.getComputedStyle(node).visibility === "visible",
  );
  const first = nodes[0];
  const last = nodes.at(-1);
  const active = document.activeElement;

  if (!first || !last) {
    event.preventDefault();
    panel.focus();
  } else if (active === panel || !panel.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
