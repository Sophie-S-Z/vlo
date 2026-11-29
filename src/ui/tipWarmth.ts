/** Set on the root while the tips are warm: the first tip showed, and the pointer is still among the tips. */
const WARM = 'data-tips-warm';

/**
 * Tooltips (`.vlo-tip`, index.css) wait 400 ms before the first one shows. After that, the next tip shows at
 * once, until the pointer rests away from the tips for 300 ms.
 */
export function warmTips(root: HTMLElement = document.documentElement): void {
  let timer = 0;
  document.addEventListener('pointerover', (event) => {
    const onTip = event.target instanceof Element && event.target.closest('.vlo-tip') !== null;
    window.clearTimeout(timer);
    if (onTip === root.hasAttribute(WARM)) return;
    timer = window.setTimeout(
      () => {
        root.toggleAttribute(WARM, onTip);
      },
      onTip ? 400 : 300,
    );
  });
}
