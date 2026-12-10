const picker = document.getElementById('picker');
const jump = document.getElementById('jump');
const sections = document.querySelectorAll('.review-list details');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const transitions = new Map();

function setExpanded(section, expanded, animate = true) {
  const running = transitions.get(section);
  if ((running?.expanded ?? section.open) === expanded) return;
  const panel = section.querySelector('.route-panel');
  const summary = section.querySelector('summary');
  const height = section.open ? panel.getBoundingClientRect().height : 0;
  const opacity = section.open ? getComputedStyle(panel).opacity : '0';
  if (running) {
    running.animation.cancel();
    transitions.delete(section);
  }
  if (!expanded && panel.contains(document.activeElement)) summary.focus({preventScroll: true});
  panel.inert = !expanded;
  section.toggleAttribute('data-closing', !expanded);
  summary.setAttribute('aria-expanded', String(expanded));
  if (expanded) section.open = true;
  const target = expanded ? panel.scrollHeight : 0;

  function settle() {
    section.open = expanded;
    panel.inert = false;
    section.removeAttribute('data-closing');
    summary.removeAttribute('aria-expanded');
    transitions.delete(section);
  }
  if (!animate || document.hidden || reducedMotion.matches || !panel.animate || Math.abs(target - height) < 1) {
    settle();
    return;
  }
  const distance = Math.abs(target - height) / Math.max(panel.scrollHeight, 1);
  const animation = panel.animate([
    {height: height + 'px', opacity},
    {height: target + 'px', opacity: expanded ? 1 : 0}
  ], {
    duration: Math.round(130 + Math.min(distance, 1) * (expanded ? 200 : 150)),
    easing: 'cubic-bezier(.22,.72,.24,1)',
    fill: 'both'
  });
  function finish() {
    if (transitions.get(section)?.animation !== animation) return;
    settle();
    animation.cancel();
  }
  transitions.set(section, {expanded, animation, finish});
  animation.onfinish = finish;
}

for (const section of sections) {
  const summary = section.querySelector('summary');
  summary.addEventListener('click', event => {
    event.preventDefault();
    setExpanded(section, !(transitions.get(section)?.expanded ?? section.open));
  });
}
function finishTransitions() {
  for (const transition of transitions.values()) transition.finish();
}
reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) finishTransitions(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) finishTransitions(); });

function showMethod(section, {initial = false, focus = false} = {}) {
  if (!section?.matches('.review-list details')) return;
  picker.value = section.id;
  jump.hash = section.id;
  const summary = section.querySelector('summary');
  const bounds = summary.getBoundingClientRect();
  setExpanded(section, true, !initial && bounds.top < innerHeight && bounds.bottom > 0);
  if (focus) summary.focus({preventScroll: true});
  const align = () => {
    if (section.open && location.hash === '#' + section.id) {
      section.scrollIntoView({block: 'start', behavior: initial || reducedMotion.matches ? 'instant' : 'smooth'});
    }
  };
  // Near the bottom, the browser can reach the heading only after the new content has height.
  const opening = transitions.get(section);
  if (opening) opening.animation.finished.then(align, () => {});
  else align();
}
picker.addEventListener('change', () => { jump.hash = picker.value; });
jump.addEventListener('click', event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== jump.hash) history.pushState(null, '', jump.hash);
  showMethod(document.getElementById(picker.value), {focus: true});
});
window.addEventListener('hashchange', () => showMethod(document.getElementById(location.hash.slice(1))));
showMethod(document.getElementById(location.hash.slice(1)), {initial: true});
