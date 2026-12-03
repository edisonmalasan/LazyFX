export {};
const root = document.querySelector<HTMLElement>(".manager")!;
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
const products = {
  grid: {
    name: "LazyGrid",
    art: "phase",
    description:
      "Arrange six layers in a responsive grid. Adjust columns and spacing, then move a layer into a new position.",
  },
  echo: {
    name: "LazyEcho",
    art: "echo",
    description:
      "Build a layered motion trail. Change its spread and spacing, then play the composition to see the layers oscillate.",
  },
};
type Tool = keyof typeof products;
type View = "browse" | "library" | "settings";
const titles = {
  browse: "Plugin tools",
  library: "Your library",
  settings: "Settings",
};
const storageKey = "lazyfx.manager.preview.v1";
const owned = new Set<Tool>();
const guides = element<HTMLInputElement>("pm-guides");
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  for (const tool of Object.keys(products) as Tool[])
    if (saved.owned?.includes(tool)) owned.add(tool);
  guides.checked = saved.guides !== false;
} catch {
  /* Private browsing can use in-memory settings. */
}
function save() {
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ owned: [...owned], guides: guides.checked }),
    );
  } catch {
    /* Keep this session usable. */
  }
}
function applyGuides() {
  root.classList.toggle("guides", guides.checked);
}
guides.onchange = () => {
  applyGuides();
  save();
};
applyGuides();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function reveal(node: Element, distance = 8) {
  if (!reduced.matches)
    node.animate(
      [
        { opacity: 0.2, transform: "translateY(" + distance + "px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 300, easing: "cubic-bezier(.2,.75,.25,1)" },
    );
}
let view: View = "browse",
  tool: Tool = "grid",
  active: Tool = "grid",
  demo = false;
const dialog = element<HTMLDialogElement>("pm-detail");
const action = element<HTMLButtonElement>("pm-action");
const cards = Array.from(root.querySelectorAll<HTMLButtonElement>(".pm-card"));
let launchOrigin: HTMLElement | null = null;
function showView(next: View, animate = true) {
  view = next;
  root.dataset.view = view;
  const featured = root.querySelector<HTMLButtonElement>(".pm-lead button")!;
  featured.dataset.tool = active;
  featured.hidden = view !== "browse";
  root.querySelector(".pm-lead .pm-label")!.textContent =
    view === "browse" ? "FEATURED TOOL" : "SIGNED IN";
  root.querySelector(".pm-lead h3")!.textContent =
    view === "browse" ? products[active].name : "Studio";
  root.querySelector(".pm-lead p")!.textContent =
    view === "library"
      ? "Your tools, ready to launch."
      : view === "settings"
        ? "Set up your demo workspace."
        : active === "grid"
          ? "Turn a stack of layers into a perfectly spaced composition."
          : "Build a moving trail from a selection of layers.";
  element("pm-title").textContent = titles[view];
  element("pm-sub").textContent =
    view === "browse"
      ? "02 tools"
      : view === "library"
        ? owned.size + " owned"
        : "Studio profile";
  element("pm-count").textContent = String(owned.size);
  element("pm-settings").hidden = view !== "settings";
  element("pm-list").hidden = view === "settings";
  element("pm-empty").hidden = view !== "library" || owned.size > 0;
  root
    .querySelectorAll<HTMLButtonElement>(".pm-bar [data-view]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.view === view)),
    );
  cards.forEach((b) => {
    const has = owned.has(b.dataset.tool as Tool);
    b.hidden = view === "library" && !has;
    b.dataset.owned = String(has);
    b.querySelector("b")!.textContent = has ? "✓" : "↗";
    b.querySelector("small")!.textContent =
      (b.dataset.tool === "grid" ? "Layout" : "Motion") +
      (has ? " · Owned" : "");
  });
  if (animate) reveal(element("pm-title").parentElement!);
}
function populateDetails() {
  const product = products[tool],
    has = owned.has(tool);
  dialog.dataset.ready = String(has);
  element<HTMLImageElement>("pm-art").src = "/studio/" + product.art + ".svg";
  element("pm-detail-name").textContent = product.name;
  element("pm-description").textContent = product.description;
  element("pm-status").textContent = has
    ? "✓ OWNED · READY TO USE"
    : "PRODUCT PREVIEW";
  action.textContent = has ? "Launch demo →" : "Simulate purchase";
  element("pm-note").textContent = has
    ? "Available in your library on this browser."
    : "Demo purchase only. No payment required.";
}
root.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach(
  (b) =>
    (b.onclick = () => {
      launchOrigin = b;
      tool = b.dataset.tool as Tool;
      populateDetails();
      dialog.showModal();
      reveal(dialog);
    }),
);
root
  .querySelectorAll<HTMLButtonElement>("button[data-view]")
  .forEach((b) => (b.onclick = () => showView(b.dataset.view as View)));
action.onclick = () => {
  if (owned.has(tool)) {
    launch();
    return;
  }
  owned.add(tool);
  save();
  showView(view, false);
  populateDetails();
  reveal(element("pm-art"), -15);
  reveal(action);
  element("pm-message").textContent =
    products[tool].name + " added to your library.";
};
const composition = root.querySelector<SVGSVGElement>("#composition")!;
const pieces = Array.from(composition.querySelectorAll<SVGGElement>(".piece"));
const names = ["Phase", "Index", "Relay", "Fold", "Echo", "Field"];
function makeState(value: number) {
  return { value, gap: 12, selected: 0, order: [0, 1, 2, 3, 4, 5], phase: 0 };
}
const states = { grid: makeState(3), echo: makeState(56) };
const value = element<HTMLInputElement>("pm-value"),
  gap = element<HTMLInputElement>("pm-gap");
const layer = element<HTMLSelectElement>("pm-layer"),
  play = element<HTMLButtonElement>("pm-play");
let raf = 0,
  last = 0;
function render() {
  const s = states[active];
  const cols = active === "grid" ? s.value : 3;
  const rows = Math.ceil(6 / cols);
  const size =
    active === "grid"
      ? Math.min(
          156,
          (544 - (cols - 1) * s.gap) / cols,
          (340 - (rows - 1) * s.gap) / rows,
        )
      : 125;
  for (const [i, piece] of pieces.entries()) {
    const pos = s.order.indexOf(i),
      col = pos % cols,
      row = Math.floor(pos / cols);
    const phase = s.phase + pos * 0.65;
    const drift = Math.sin(phase) - Math.sin(pos * 0.65);
    const x =
      active === "grid"
        ? (600 - cols * size - (cols - 1) * s.gap) / 2 +
          col * (size + s.gap) +
          drift * 6
        : 300 - size / 2 + (pos - 2.5) * (30 + s.gap) + drift * 10;
    const y =
      active === "grid"
        ? (388 - rows * size - (rows - 1) * s.gap) / 2 + row * (size + s.gap)
        : 194 - size / 2 + Math.sin(phase) * s.value;
    piece.setAttribute(
      "transform",
      "translate(" + x + " " + y + ") scale(" + size / 128 + ")",
    );
    piece.classList.toggle("selected", demo && i === s.selected);
  }
  element("pm-read").textContent = String(s.value);
  element("pm-gap-read").textContent = s.gap + " px";
  layer.value = String(s.selected);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  play.textContent = "Play motion ▸";
  play.setAttribute("aria-pressed", "false");
}
function tick(time: number) {
  if (last) states[active].phase += Math.min(time - last, 100) * 0.002;
  last = time;
  render();
  raf = requestAnimationFrame(tick);
}
play.onclick = () => {
  if (raf) {
    stop();
    return;
  }
  play.textContent = "Pause motion Ⅱ";
  play.setAttribute("aria-pressed", "true");
  raf = requestAnimationFrame(tick);
};
value.oninput = () => {
  states[active].value = Number(value.value);
  render();
};
gap.oninput = () => {
  states[active].gap = Number(gap.value);
  render();
};
layer.onchange = () => {
  states[active].selected = Number(layer.value);
  render();
};
pieces.forEach((p, i) =>
  p.addEventListener("click", () => {
    if (demo) {
      states[active].selected = i;
      render();
    }
  }),
);
function moveLayer(j: number) {
  const s = states[active],
    i = s.order.indexOf(s.selected);
  [s.order[i], s.order[j]] = [s.order[j], s.order[i]];
  render();
  element("pm-message").textContent =
    names[s.selected] + " moved to position " + (j + 1) + ".";
}
element("pm-swap").onclick = () => {
  const s = states[active];
  moveLayer((s.order.indexOf(s.selected) + 1) % pieces.length);
};
composition.addEventListener("pointerdown", (event) => {
  const piece = (event.target as Element).closest<SVGGElement>("[data-piece]");
  if (!demo || !piece || !event.isPrimary || event.button !== 0) return;
  states[active].selected = Number(piece.dataset.piece);
  composition.setPointerCapture(event.pointerId);
  render();
});
composition.addEventListener("pointerup", (event) => {
  if (!demo || !composition.hasPointerCapture(event.pointerId)) return;
  const target = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<SVGGElement>("[data-piece]");
  if (target && target !== pieces[states[active].selected])
    moveLayer(states[active].order.indexOf(Number(target.dataset.piece)));
  composition.releasePointerCapture(event.pointerId);
});
function movePreview(to: string, from: DOMRect) {
  element(to).append(composition);
  const rect = composition.getBoundingClientRect();
  if (!reduced.matches && from.width && rect.width)
    composition.animate(
      [
        {
          transformOrigin: "top left",
          transform:
            "translate(" +
            (from.x - rect.x) +
            "px," +
            (from.y - rect.y) +
            "px) scale(" +
            from.width / rect.width +
            ")",
        },
        { transformOrigin: "top left", transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
}
function launch() {
  const from = composition.getBoundingClientRect();
  dialog.close();
  demo = true;
  active = tool;
  root.dataset.view = "demo";
  element("pm-home").hidden = true;
  element("pm-demo").hidden = false;
  movePreview("pm-screen", from);
  element("pm-plugin").textContent = products[active].name;
  element("pm-demo-name").textContent =
    products[active].name + " / Interactive demo";
  element("pm-param").textContent =
    active === "grid" ? "Columns" : "Wave amplitude";
  element("pm-help").textContent =
    "Select a layer or drag it onto another to swap positions.";
  value.min = active === "grid" ? "1" : "0";
  value.max = active === "grid" ? "6" : "98";
  value.value = String(states[active].value);
  gap.value = String(states[active].gap);
  render();
  reveal(root.querySelector(".pm-inspector")!);
  element("pm-exit").focus({ preventScroll: true });
}
element("pm-exit").onclick = () => {
  const from = composition.getBoundingClientRect();
  stop();
  demo = false;
  element("pm-demo").hidden = true;
  element("pm-home").hidden = false;
  showView(view, false);
  movePreview("pm-poster", from);
  render();
  launchOrigin?.focus({ preventScroll: true });
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) stop();
}).observe(root);
showView("browse", false);
render();
