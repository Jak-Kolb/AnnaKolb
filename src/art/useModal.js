import { useLayoutEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input, [tabindex="0"]';

// Opens the <dialog> in ref for as long as its component is on the page. Render the dialog
// straight into document.body (with createPortal), so that browsers without showModal can hide
// everything else. Focus starts on the element marked data-autofocus.
export function useModal(ref, onDismiss) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useLayoutEffect(() => {
    const dialog = ref.current;
    const page = document.documentElement;
    const overflow = page.style.overflow;
    page.style.overflow = 'hidden';

    const cancel = (event) => {
      event.preventDefault();
      dismiss.current();
    };
    const closed = () => dismiss.current();

    const focusStart = () => {
      const start = dialog.querySelector('[data-autofocus]') || dialog.querySelector(FOCUSABLE);
      if (start) start.focus();
    };

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
      focusStart();
      dialog.addEventListener('cancel', cancel);
      dialog.addEventListener('close', closed); // some browsers close on a second Escape regardless
      return () => {
        dialog.removeEventListener('cancel', cancel);
        dialog.removeEventListener('close', closed);
        dialog.close();
        page.style.overflow = overflow;
      };
    }

    const others = [...document.body.children].filter((node) => node !== dialog);
    const trap = (event) => {
      if (event.key === 'Escape') cancel(event);
      if (event.key !== 'Tab') return;
      const stops = [...dialog.querySelectorAll(FOCUSABLE)];
      const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge || !dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    };
    dialog.setAttribute('open', '');
    dialog.setAttribute('aria-modal', 'true');
    others.forEach((node) => {
      node.inert = true;
      node.setAttribute('aria-hidden', 'true');
    });
    document.addEventListener('keydown', trap);
    focusStart();
    return () => {
      document.removeEventListener('keydown', trap);
      others.forEach((node) => {
        node.inert = false;
        node.removeAttribute('aria-hidden');
      });
      dialog.removeAttribute('open');
      page.style.overflow = overflow;
    };
  }, [ref]);
}
