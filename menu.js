/* Mobile disclosure navigation. The desktop navigation stays in place. */
(() => {
  const header = document.querySelector('.header');
  const toggle = header && header.querySelector('.menu-toggle');
  const navigation = header && header.querySelector('.navigation');
  if (!toggle || !navigation) return;
  const mobile = window.matchMedia('(max-width: 700px)');
  let open = false;
  function setOpen(value, restoreFocus = false) {
    open = mobile.matches && value;
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    navigation.inert = mobile.matches && !open;
    if (restoreFocus && mobile.matches) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener('click', () => setOpen(!open));
  navigation.addEventListener('click', event => {
    if (event.target.closest('a[href]')) setOpen(false, true);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) setOpen(false, true);
  });
  document.addEventListener('click', event => {
    if (open && !header.contains(event.target)) setOpen(false);
  });
  header.addEventListener('focusout', event => {
    if (open && event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
  });
  mobile.addEventListener('change', () => setOpen(false));
  header.classList.add('menu-ready');
  setOpen(false);
})();
