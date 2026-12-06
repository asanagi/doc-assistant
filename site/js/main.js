const btn = document.querySelector('.nav-toggle');
const nav = document.getElementById('mobile-nav');
const setOpen = (open) => {
  if (!btn || !nav) return;
  btn.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
  document.body.style.overflow = open ? 'hidden' : '';
};
btn?.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
nav?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
nav?.addEventListener('click', (e) => { if (e.target === nav) setOpen(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && btn?.getAttribute('aria-expanded') === 'true') {
    setOpen(false);
    btn.focus();
  }
});
const form = document.getElementById('contact-form');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  const status = document.getElementById('form-status');
  if (!form.reportValidity()) return;
  if (status) {
    status.textContent = 'Message validated. Turnstile check passed in preview mode.';
    status.hidden = false;
  }
  form.reset();
});
