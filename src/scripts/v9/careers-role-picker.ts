export function initializeRolePicker() {
  const root = document.querySelector<HTMLElement>('[data-role-picker]');
  const select = root?.querySelector<HTMLSelectElement>('#roleSel');
  const trigger = root?.querySelector<HTMLButtonElement>('#roleTrigger');
  const list = root?.querySelector<HTMLElement>('#roleOptions');
  const value = root?.querySelector<HTMLElement>('#roleValue');
  const label = root?.querySelector<HTMLLabelElement>('#roleLabel');
  if (!root || !select || !trigger || !list || !value || !label) return;
  const options = [...list.querySelectorAll<HTMLElement>('[role=option]')];
  if (!options.length) return;
  let active = select.selectedIndex;
  let search = '';
  let lastKeyTime = 0;
  const isOpen = () => !list.hidden;
  const highlight = (index: number, scroll = true) => {
    active = Math.max(0, Math.min(options.length - 1, index));
    options.forEach((option, i) => option.classList.toggle('is-active', i === active));
    trigger.setAttribute('aria-activedescendant', options[active].id);
    if (scroll) {
      const row = options[active].getBoundingClientRect();
      const frame = list.getBoundingClientRect();
      if (row.top < frame.top + 6) list.scrollTop -= frame.top + 6 - row.top;
      else if (row.bottom > frame.bottom - 6) list.scrollTop += row.bottom - frame.bottom + 6;
    }
  };
  const close = () => {
    list.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    search = '';
  };
  const position = () => {
    const box = trigger.getBoundingClientRect();
    const headerBottom = document.querySelector('.v9-nav')?.getBoundingClientRect().bottom || 0;
    const above = box.top - Math.max(12, headerBottom + 8);
    const below = window.innerHeight - box.bottom - 12;
    const opensAbove = below < 240 && above > below;
    root.dataset.side = opensAbove ? 'above' : 'below';
    root.style.setProperty('--role-trigger-height', box.height + 'px');
    list.style.maxHeight = Math.min(352, Math.max(44, opensAbove ? above : below)) + 'px';
  };
  const open = () => {
    trigger.focus({ preventScroll: true });
    position();
    list.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    highlight(select.selectedIndex);
  };
  const sync = () => {
    const selected = select.selectedIndex;
    value.textContent = select.options[selected].textContent;
    options.forEach((option, i) => option.setAttribute('aria-selected', String(i === selected)));
  };
  const commit = (restoreFocus = true) => {
    select.value = options[active].dataset.value || select.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    close();
    if (restoreFocus) trigger.focus({ preventScroll: true });
  };
  trigger.addEventListener('click', () => (isOpen() ? close() : open()));
  trigger.addEventListener('keydown', (event) => {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!isOpen()) open();
        else highlight(active + (event.key === 'ArrowDown' ? 1 : -1));
        return;
      }
      case 'Home':
      case 'End':
        event.preventDefault();
        if (!isOpen()) open();
        highlight(event.key === 'Home' ? 0 : options.length - 1);
        return;
      case ' ':
        if (search && performance.now() - lastKeyTime <= 600) break;
        event.preventDefault();
        if (isOpen()) commit();
        else open();
        return;
      case 'Enter':
        event.preventDefault();
        if (isOpen()) commit();
        else open();
        return;
      case 'Escape':
        if (isOpen()) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        return;
      case 'Tab':
        if (isOpen()) commit(false);
        return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!isOpen()) open();
      const now = performance.now();
      search = now - lastKeyTime > 600 ? event.key.toLowerCase() : search + event.key.toLowerCase();
      lastKeyTime = now;
      const term = [...search].every((char) => char === search[0]) ? search[0] : search;
      const start = term.length === 1 ? active + 1 : active;
      for (let offset = 0; offset < options.length; offset++) {
        const index = (start + offset) % options.length;
        if (options[index].textContent?.trim().toLowerCase().startsWith(term)) {
          highlight(index);
          break;
        }
      }
    }
  });
  // Keep focus on the combobox while choosing an option, including touch-generated mouse events.
  list.addEventListener('mousedown', (event) => event.preventDefault());
  options.forEach((option, index) => {
    option.addEventListener('pointermove', () => highlight(index, false));
    option.addEventListener('click', () => {
      active = index;
      commit();
    });
  });
  document.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && !root.contains(event.target)) close();
  });
  root.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node) || !root.contains(event.relatedTarget)) close();
  });
  window.addEventListener('resize', () => {
    if (isOpen()) position();
  });
  document.addEventListener(
    'scroll',
    () => {
      if (isOpen()) position();
    },
    { capture: true, passive: true }
  );
  select.addEventListener('change', sync);
  select.hidden = true;
  label.htmlFor = trigger.id;
  trigger.hidden = false;
  sync();
}
