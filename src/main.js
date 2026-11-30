import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { singlePage } from './content.js';
import { getSceneManager } from './scene.js';

gsap.registerPlugin(ScrollTrigger);
const main = document.getElementById('main-content');
const header = document.getElementById('site-header');
const mobileMenu = document.getElementById('mobile-menu');
const menuButton = document.getElementById('menu-open');
const CAPTURE = new URLSearchParams(location.search).has('t');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const legacyRoute = location.hash.match(/^#\/(.*)$/);
if (legacyRoute) history.replaceState(null, '', `#${legacyRoute[1] || 'home'}`);
main.innerHTML = singlePage();
document.getElementById('year').textContent = new Date().getFullYear();

function closeMenu() {
  mobileMenu.hidden = true;
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
  header.classList.remove('menu-open');
}
function openMenu() {
  mobileMenu.hidden = false;
  menuButton.setAttribute('aria-expanded', 'true');
  menuButton.setAttribute('aria-label', 'Close navigation');
  header.classList.add('menu-open');
}
menuButton.addEventListener('click', () => mobileMenu.hidden ? openMenu() : closeMenu());
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileMenu.hidden) {
    closeMenu();
    menuButton.focus();
  }
});
addEventListener('resize', () => {
  if (innerWidth >= 1200) closeMenu();
  updateActive();
}, { passive: true });

function headerHeight() {
  return getComputedStyle(header).position === 'sticky' ? header.querySelector('.header-bar').getBoundingClientRect().height : 0;
}
function scrollToTarget(target, behavior = REDUCED ? 'auto' : 'smooth') {
  if (!target) return;
  const top = target.id === 'home' ? 0 : target.getBoundingClientRect().top + scrollY - (target.id === 'main-content' ? 0 : headerHeight());
  window.scrollTo({ top: Math.max(0, top), behavior });
}
function updateActive(explicitId) {
  const links = document.querySelectorAll('[data-section]');
  const sections = [...main.querySelectorAll('[data-nav-section]')];
  let current = explicitId || 'home';
  if (!explicitId) {
    const marker = scrollY + headerHeight() + innerHeight * .3;
    sections.forEach(section => {
      if (section.getBoundingClientRect().top + scrollY <= marker) current = section.id;
    });
  }
  links.forEach(link => {
    const active = link.dataset.section === current;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  header.classList.toggle('scrolled', scrollY > 24);
}
let activeFrame = 0;
addEventListener('scroll', () => {
  if (activeFrame) return;
  activeFrame = requestAnimationFrame(() => {
    updateActive();
    activeFrame = 0;
  });
}, { passive: true });

document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const id = decodeURIComponent(link.getAttribute('href').slice(1));
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  closeMenu();
  if (location.hash !== `#${id}`) history.pushState(null, '', `#${id}`);
  scrollToTarget(target);
  updateActive(id);
  if (id !== 'home') target.focus({ preventScroll: true });
});
function followHistory() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) requestAnimationFrame(() => scrollToTarget(document.getElementById(id), 'auto'));
}
addEventListener('popstate', followHistory);
addEventListener('hashchange', followHistory);
document.getElementById('back-to-top').addEventListener('click', () => {
  history.pushState(null, '', '#home');
  scrollToTarget(document.getElementById('home'));
  updateActive('home');
});

function splitTitle() {
  const title = main.querySelector('.hero-title');
  if (!title || REDUCED || CAPTURE) return [];
  const parts = title.innerHTML.split(/<br\s*\/?>/i);
  title.innerHTML = parts.map(part => `<span class="title-mask"><span class="title-line">${part}</span></span>`).join('');
  return title.querySelectorAll('.title-line');
}
const scene = getSceneManager();
scene.mountTo(main.querySelector('.scene-mount'), 'club');
scene.setProgress(0);
function initAnimations() {
  if (REDUCED || CAPTURE) return;
  const hero = main.querySelector('.hero');
  const context = gsap.context(() => {
    const lines = splitTitle();
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (lines.length) intro.from(lines, { yPercent: 110, duration: .85, stagger: .07 }, .08);
    intro.from(main.querySelector('.hero-intro'), { opacity: 0, duration: .45 }, .3)
      .from(main.querySelectorAll('.hero-copy .button'), { opacity: 0, duration: .35, stagger: .06 }, .45);
    const driver = { value: 0 };
    gsap.to(driver, {
      value: 1,
      ease: 'none',
      onUpdate: () => scene.setProgress(driver.value),
      scrollTrigger: { trigger: hero, start: () => `top top+=${headerHeight()}`, end: 'bottom top', scrub: .45, invalidateOnRefresh: true }
    });
    main.querySelectorAll('.reveal').forEach(element => {
      gsap.from(element, { opacity: 0, duration: .45, ease: 'power2.out', scrollTrigger: { trigger: element, start: 'top 94%', once: true } });
    });
  }, main);
  requestAnimationFrame(() => ScrollTrigger.refresh());
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  return context;
}
initAnimations();

const testimonials = [
  { quote: '“Clean, neat, and fully equipped with modern workout gear. Excellent recovery setup featuring a recovery pool, ice bath, and sauna.”', name: 'Alen Capina' },
  { quote: '“They have a full gym, weights, machines, cross fit area, a sauna, a cold plunge, a pool, lockers, showers and even a cafe. The staff was so friendly.”', name: 'Lupita Barajas' },
  { quote: '“Access to the whole gym, cafe, as well as the sauna, ice bath and pool. A towel is given to you at check in also. Loved it.”', name: 'Julia Cois' }
];
function initTestimonials() {
  const quote = document.getElementById('testimonial-quote');
  const person = document.getElementById('testimonial-person');
  let index = 0;
  const show = next => {
    index = (next + testimonials.length) % testimonials.length;
    const update = () => {
      quote.textContent = testimonials[index].quote;
      person.textContent = `${testimonials[index].name} — Google review`;
    };
    if (REDUCED || CAPTURE) update();
    else gsap.to([quote, person], { opacity: 0, y: 8, duration: .14, onComplete: () => {
      update();
      gsap.fromTo([quote, person], { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .24, ease: 'power2.out' });
    } });
  };
  document.getElementById('testimonial-prev').addEventListener('click', () => show(index - 1));
  document.getElementById('testimonial-next').addEventListener('click', () => show(index + 1));
}
function initRates() {
  const buttons = main.querySelectorAll('[data-rate]');
  buttons.forEach(button => button.addEventListener('click', () => {
    const selected = button.dataset.rate;
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    main.querySelectorAll('[data-rate-panel]').forEach(panel => { panel.hidden = panel.dataset.ratePanel !== selected; });
    const visible = main.querySelector(`[data-rate-panel="${selected}"]`);
    if (!REDUCED && !CAPTURE) gsap.from(visible, { opacity: 0, y: 10, duration: .24, ease: 'power2.out' });
    ScrollTrigger.refresh();
  }));
}
function initMenuViewer() {
  const select = document.getElementById('menu-select');
  const img = document.getElementById('menu-image');
  const status = document.getElementById('menu-status');
  const prev = document.getElementById('menu-prev');
  const next = document.getElementById('menu-next');
  let page = 1;
  const show = number => {
    page = Math.max(1, Math.min(20, Number(number) || 1));
    select.value = String(page);
    img.src = `/menu/${page}.webp`;
    img.alt = `Compound Café menu, page ${page} of 20`;
    status.textContent = `Viewing page ${page} of 20`;
    prev.disabled = page === 1;
    next.disabled = page === 20;
    const adjacent = page < 20 ? page + 1 : page - 1;
    const preload = new Image();
    preload.src = `/menu/${adjacent}.webp`;
    if (!REDUCED && !CAPTURE) gsap.fromTo(img, { opacity: .25, scale: .99 }, { opacity: 1, scale: 1, duration: .22, ease: 'power2.out' });
  };
  select.addEventListener('change', () => show(select.value));
  prev.addEventListener('click', () => show(page - 1));
  next.addEventListener('click', () => show(page + 1));
  show(1);
}
function initFaq() {
  const input = document.getElementById('faq-input');
  const items = [...main.querySelectorAll('.faq-item')];
  const count = document.getElementById('faq-count');
  input.addEventListener('input', () => {
    const query = input.value.toLowerCase().trim();
    let visible = 0;
    items.forEach(item => {
      const match = !query || item.dataset.faq.includes(query);
      item.hidden = !match;
      if (match) visible++;
      else item.open = false;
    });
    count.textContent = visible === 0 ? 'No questions found — try a different word or chat with our team.' : query ? `Showing ${visible} matching question${visible === 1 ? '' : 's'}` : 'Showing all 33 questions';
    ScrollTrigger.refresh();
  });
}
initTestimonials();
initRates();
initMenuViewer();
initFaq();
updateActive();
followHistory();

const footer = document.querySelector('.site-footer');
const updateFooterHeight = () => document.documentElement.style.setProperty('--footer-h', `${footer.offsetHeight}px`);
new ResizeObserver(updateFooterHeight).observe(footer);
updateFooterHeight();
addEventListener('load', () => {
  updateFooterHeight();
  ScrollTrigger.refresh();
  followHistory();
}, { once: true });
