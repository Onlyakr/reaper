// The site's live demo: a scripted tour over the real UI, played inside an iframe on the landing
// page. A drawn cursor shows where each click lands; typing and ↓ go through the same handlers a
// person's keys would. The page starts and pauses it (postMessage) as the frame scrolls in and out.
import { resetDemo } from "../tauri-mock";

const SITE = "reaper-site";
const DEMO = "reaper-demo";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

let playing = false;
let resumers: (() => void)[] = [];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits `ms` of playing time: the clock stops while the page has the demo paused. */
async function wait(ms: number) {
  let left = ms;
  while (left > 0) {
    if (!playing) {
      await new Promise<void>((resolve) => resumers.push(resolve));
      continue;
    }
    const step = Math.min(left, 50);
    await sleep(step);
    left -= step;
  }
}

function setPlaying(next: boolean) {
  playing = next;
  if (!next) return;
  const waiting = resumers;
  resumers = [];
  waiting.forEach((resume) => resume());
}

const visible = (el: Element) => (el as HTMLElement).offsetParent !== null;

/** The first visible element that matches, waiting for it to render (null after ~3 s). */
async function find(selector: string, text?: (t: string) => boolean): Promise<HTMLElement | null> {
  for (let i = 0; i < 60; i++) {
    const match = [...document.querySelectorAll<HTMLElement>(selector)].find(
      (el) => visible(el) && (!text || text((el.textContent ?? "").trim())),
    );
    if (match) return match;
    await wait(50);
  }
  return null;
}

const cursor = document.createElement("div");
cursor.setAttribute("aria-hidden", "true");
cursor.innerHTML = `<svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M4 2.5v15.2l4.1-4 2.7 6.1 2.7-1.2-2.6-6h5.7L4 2.5Z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
Object.assign(cursor.style, {
  position: "fixed",
  left: "0",
  top: "0",
  zIndex: "2147483647",
  pointerEvents: "none",
  opacity: "0",
  filter: "drop-shadow(0 2px 3px rgb(0 0 0 / 0.5))",
  transition: `transform 650ms ${EASE}, opacity 300ms ease-out`,
  transform: "translate(70vw, 90vh)",
});

let at = { x: 0, y: 0 };

function place(x: number, y: number, scale = 1) {
  at = { x, y };
  cursor.style.transform = `translate(${x - 4}px, ${y - 2}px) scale(${scale})`;
}

async function moveTo(el: HTMLElement) {
  const box = el.getBoundingClientRect();
  cursor.style.opacity = "1";
  place(box.left + Math.min(box.width / 2, 28), box.top + box.height / 2);
  await wait(700);
}

function fire(el: HTMLElement) {
  const base = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: at.x,
    clientY: at.y,
    button: 0,
    view: window,
  };
  const pointer = { ...base, pointerId: 1, pointerType: "mouse", isPrimary: true };
  el.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, buttons: 1 }));
  el.dispatchEvent(new MouseEvent("mousedown", { ...base, buttons: 1 }));
  el.dispatchEvent(new PointerEvent("pointerup", pointer));
  el.dispatchEvent(new MouseEvent("mouseup", base));
  el.dispatchEvent(new MouseEvent("click", base));
}

async function click(el: HTMLElement | null) {
  if (!el) throw new Error("missing");
  await moveTo(el);
  cursor.style.transition = `transform 120ms ease-out`;
  place(at.x, at.y, 0.85);
  await wait(120);
  fire(el);
  place(at.x, at.y, 1);
  await wait(150);
  cursor.style.transition = `transform 650ms ${EASE}, opacity 300ms ease-out`;
}

// React tracks the field's value; the prototype's setter goes around that, so onChange fires.
const valueProperty = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;

function type(input: HTMLInputElement, value: string) {
  // oxlint-disable-next-line typescript/unbound-method -- called with the input as `this`
  Reflect.apply(valueProperty.set!, input, [value]);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press(key: string) {
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  target.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true, cancelable: true }));
}

const tab = (name: string) => find("[role='tab']", (t) => t === name);
const search = () => find("input[type='search']") as Promise<HTMLInputElement | null>;

async function freePort() {
  await click(await tab("Ports"));
  await wait(500);
  const input = await search();
  if (!input) throw new Error("missing");
  await click(input);
  input.focus({ preventScroll: true });
  for (let i = 1; i <= 4; i++) {
    type(input, "3000".slice(0, i));
    await wait(170);
  }
  await wait(450);
  press("ArrowDown");
  await wait(650);
  await click(await find("li[data-pid='4821'] [data-row-action='more']"));
  await wait(450);
  await click(await find("[role='menuitem']", (t) => t.startsWith("Kill")));
  await wait(700);
  await click(await find("[role='alertdialog'] button", (t) => t === "Kill"));
  await wait(2000);
  type(input, "");
  input.blur();
  await wait(600);
}

async function quitApps() {
  await click(await tab("Apps"));
  await wait(600);
  await click(await find("[aria-label='Select Music']"));
  await wait(250);
  await click(await find("[aria-label='Select Notes']"));
  await wait(700);
  await click(await find("button", (t) => t.startsWith("Quit 2")));
  await wait(2400);
}

async function tour() {
  for (;;) {
    try {
      await freePort();
      await quitApps();
    } catch {
      // A step did not find its control (a slow render): start the tour over.
    }
    cursor.style.opacity = "0";
    await wait(900);
    (document.activeElement as HTMLElement | null)?.blur();
    resetDemo();
    await wait(1200);
  }
}

export function startDriver() {
  document.body.append(cursor);
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.data?.source !== SITE) return;
    setPlaying(Boolean(event.data.play));
  });
  void (async () => {
    while (!document.querySelector("[data-row]")) await sleep(100);
    window.parent.postMessage({ source: DEMO, ready: true }, location.origin);
    await wait(600);
    await tour();
  })();
}
