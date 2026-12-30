import { useEffect, useEffectEvent, useRef } from 'react';

const layers = [];
let overflow;
const controls = 'a[href], button, input, select, textarea, [tabindex]';

function focusable(panel) {
  return [...panel.querySelectorAll(controls)].filter(el =>
    el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length &&
    getComputedStyle(el).visibility !== 'hidden'
  );
}

// One focus lifecycle per opening. Only the top layer owns Escape and Tab.
export function useDialogFocus(open, onDismiss) {
  const ref = useRef(null);
  const dismiss = useEffectEvent(() => onDismiss?.());

  useEffect(() => {
    const panel = ref.current;
    if (!open || !panel) return;
    const previous = document.activeElement;
    if (!layers.length) overflow = document.body.style.overflow;
    layers.push(panel);
    document.body.style.overflow = 'hidden';

    function onKey(event) {
      if (layers.at(-1) !== panel || event.defaultPrevented || event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
      } else if (event.key === 'Tab') {
        const items = focusable(panel);
        const index = items.indexOf(document.activeElement);
        if (index < 0 || (event.shiftKey ? index === 0 : index === items.length - 1)) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    }
    document.addEventListener('keydown', onKey);
    if (!panel.contains(document.activeElement)) focusable(panel)[0]?.focus({preventScroll:true});
    return () => {
      document.removeEventListener('keydown', onKey);
      const top = layers.at(-1) === panel;
      layers.splice(layers.indexOf(panel), 1);
      if (!layers.length) document.body.style.overflow = overflow;
      if (top && previous?.isConnected) previous.focus({preventScroll:true});
    };
  }, [open]);
  return ref;
}
