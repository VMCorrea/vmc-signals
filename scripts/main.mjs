const ID = "vmc-signals";
const signals = {
  hand: { icon: "hand", label: "Mão", action: "Levantar a mão", clear: "Baixar a mão", status: "Quer falar" },
  away: { icon: "clock", label: "Já volto", action: "Avisar que já volto", clear: "Estou de volta", status: "Ausente, já volta" }
};
let pending = false;
const HAND_DELAY = 3000;
const SOUND_DELAY = 10000;
let nextHand = 0;
const lastSound = new Map();

const raised = new Set();
const isMaster = () => game.user.role === CONST.USER_ROLES.GAMEMASTER;

function playChime() {
  if (!isMaster()) return;
  const ctx = game.audio.interface;
  if (!ctx || ctx.state === "suspended") {
    ui.notifications.warn("VMC Signals • Clique no alto-falante da lista de jogadores para ativar o áudio.");
    return;
  }
  if (!ctx.gainNode.gain.value) {
    ui.notifications.warn("VMC Signals • Aumente o volume de Interface no Foundry.");
    return;
  }
  // Route both notes through Foundry's local interface volume control.
  const start = ctx.currentTime;
  for (const [offset, hz] of [[0, 660], [0.14, 880]]) {
    const tone = ctx.createOscillator();
    const envelope = ctx.createGain();
    const at = start + offset;
    tone.frequency.value = hz;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(0.18, at + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    tone.connect(envelope);
    envelope.connect(ctx.gainNode);
    tone.start(at);
    tone.stop(at + 0.43);
  }
}

function notifyGM(user) {
  if (!isMaster()) return;
  if (current(user) !== "hand") {
    raised.delete(user.id);
    return;
  }
  if (raised.has(user.id)) return;
  raised.add(user.id);
  const now = performance.now();
  if (now - (lastSound.get(user.id) ?? -Infinity) < SOUND_DELAY) return;
  lastSound.set(user.id, now);
  playChime();
}

function current(user) {
  const key = user?.getFlag(ID, "signal");
  return Object.hasOwn(signals, key) ? key : null;
}

async function change(key) {
  if (pending || (key === "hand" && performance.now() < nextHand)) return;
  pending = true;
  refresh();
  try {
    if (key) await game.user.setFlag(ID, "signal", key);
    else await game.user.unsetFlag(ID, "signal");
    notifyGM(game.user);
    if (key === "hand") {
      nextHand = performance.now() + HAND_DELAY;
      setTimeout(() => refresh(), HAND_DELAY + 1);
    }
  } catch (error) {
    console.error(ID, error);
    ui.notifications.error("Não foi possível atualizar seu sinal.");
  } finally {
    pending = false;
    refresh();
  }
}

function icon(key) {
  const el = document.createElement("i");
  el.className = "fa-solid fa-" + signals[key].icon;
  el.setAttribute("aria-hidden", "true");
  return el;
}

function refresh(root = ui.players?.element) {
  const panel = root?.querySelector("#players-active");
  if (!panel || !game.user) return;
  let bar = panel.querySelector(".vmc-signals");
  if (!bar) {
    bar = document.createElement("div");
    bar.className = "vmc-signals";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Meus sinais");
    for (const [key, signal] of Object.entries(signals)) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.signal = key;
      button.append(icon(key), signal.label);
      button.addEventListener("click", () => change(current(game.user) === key ? null : key));
      bar.append(button);
    }
    panel.querySelector(".players-list").after(bar);
  }
  let test = bar.querySelector(".vmc-test");
  if (!isMaster()) test?.remove();
  else if (!test) {
    test = document.createElement("button");
    test.type = "button";
    test.className = "vmc-test";
    test.title = "Testar som de mão levantada";
    test.setAttribute("aria-label", test.title);
    const speaker = document.createElement("i");
    speaker.className = "fa-solid fa-volume-high";
    test.append(speaker);
    test.addEventListener("click", async () => {
      try {
        await game.audio.interface?.resume();
        playChime();
      } catch (error) {
        console.error(ID, error);
        ui.notifications.warn("VMC Signals • Verifique a permissão de áudio do navegador.");
      }
    });
    bar.append(test);
  }
  for (const button of bar.children) {
    const key = button.dataset.signal;
    if (!key) continue;
    const active = current(game.user) === key;
    button.setAttribute("aria-pressed", String(active));
    const waiting = key === "hand" && !active && performance.now() < nextHand;
    button.disabled = waiting;
    button.setAttribute("aria-disabled", String(pending || waiting));
    button.title = waiting ? "Aguarde para levantar a mão novamente" :
      active ? signals[key].clear : signals[key].action;
    button.setAttribute("aria-label", button.title);
  }
  for (const row of panel.querySelectorAll(".player[data-user-id]")) {
    const key = current(game.users.get(row.dataset.userId));
    const old = row.querySelector(".vmc-signal");
    if (old?.dataset.signal === key) continue;
    old?.remove();
    if (!key) continue;
    const badge = icon(key);
    badge.classList.add("vmc-signal");
    badge.dataset.signal = key;
    badge.removeAttribute("aria-hidden");
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", signals[key].status);
    badge.dataset.tooltipText = signals[key].status;
    row.append(badge);
  }
}

Hooks.on("renderPlayers", (_app, element) => refresh(element));
Hooks.on("updateUser", user => {
  refresh();
  notifyGM(user);
});
Hooks.once("ready", () => {
  for (const user of game.users.values()) {
    if (user !== game.user && current(user) === "hand") raised.add(user.id);
  }
  // Clear the previous session's signal on entry, including after a lost connection.
  if (current(game.user)) return change(null);
  refresh();
});
