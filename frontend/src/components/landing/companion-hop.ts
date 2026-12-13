const active = new WeakMap<HTMLElement, Animation>();
const motionOK = "(prefers-reduced-motion: no-preference)";

/** Move the picture, never its hit area or the hero's scroll/hand-off geometry. */
export function hopCompanion(hitbox: HTMLElement, direction = 1, smaller = false) {
  if (!window.matchMedia(motionOK).matches) return;
  const portrait = hitbox.querySelector<HTMLElement>("[data-companion-hop]");
  if (!portrait?.animate || active.has(portrait)) return;

  const height = Math.round(Math.max(smaller ? 13 : 15, Math.min(smaller ? 27 : 52, hitbox.offsetHeight * (smaller ? .15 : .19))));
  const lean = direction * (smaller ? 5 : 7);
  const step = Math.round(height * .23) * direction;
  const pose = (x: number, y: number, angle: number, sx: number, sy: number) =>
    `translate(${x}px,${y}px) rotate(${angle}deg) scale(${sx},${sy})`;

  const animation = portrait.animate([
    { offset: 0, transform: pose(0, 0, 0, 1, 1), easing: "ease-out" },
    { offset: .13, transform: pose(0, 2, -lean * .22, 1.045, .94), easing: "cubic-bezier(.13,.6,.28,1)" },
    { offset: .43, transform: pose(step, -height, lean, .985, 1.025), easing: "cubic-bezier(.49,.03,.85,.42)" },
    { offset: .7, transform: pose(0, 1, -lean * .28, 1.032, .965), easing: "ease-out" },
    { offset: .83, transform: pose(-step * .22, -Math.round(height * .16), lean * .19, 1, 1.013), easing: "ease-in" },
    { offset: 1, transform: pose(0, 0, 0, 1, 1) },
  ], { duration: 680 });

  active.set(portrait, animation);
  hitbox.dataset.companionHopping = "true";
  const finish = () => {
    if (active.get(portrait) !== animation) return;
    active.delete(portrait);
    delete hitbox.dataset.companionHopping;
  };
  void animation.finished.then(finish, finish);
}
