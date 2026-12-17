import test from "node:test";
import assert from "node:assert/strict";

test("sinais locais, sincronização, nova renderização e retorno à sessão", async () => {
  const hooks = {};
  globalThis.CONST = {USER_ROLES: {GAMEMASTER: 4}};
  let now = 0;
  let wake;
  globalThis.performance = {now: () => now};
  globalThis.setTimeout = fn => { wake = fn; };
  const sounds = [];
  const ctx = {
    currentTime: 0, gainNode: {gain: {value: 1}},
    createOscillator: () => ({
      frequency: {}, connect() {}, start() { sounds.push(this.frequency.value); }, stop() {}
    }),
    createGain: () => ({connect() {}, gain: {
      setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}
    }}),
    async resume() { this.state = "running"; }
  };
  globalThis.Hooks = { on: (k, f) => hooks[k] = f, once: (k, f) => hooks[k] = f };
  const user = {
    getFlag() { return this.signal; },
    async setFlag(scope, key, value) { this[key] = value; },
    async unsetFlag(scope, key) { delete this[key]; }
  };
  const other = { id: "b", getFlag: () => "away" };
  globalThis.game = { audio: {interface: ctx}, user, users: new Map([["a", user], ["b", other]]) };
  globalThis.document = {
    createElement: () => ({
      querySelector() { return this.children.find(c => c.className === "vmc-test"); },
      children: [], dataset: {}, classList: { add() {} },
      setAttribute(k, v) { this[k] = v; },
      removeAttribute(k) { delete this[k]; },
      addEventListener(k, fn) { this[k] = fn; },
      append(...items) { this.children.push(...items); }
    })
  };
  const rows = ["a", "b"].map(userId => ({
    dataset: {userId},
    querySelector() { return this.badge; },
    append(el) { this.badge = el; el.remove = () => delete this.badge; }
  }));
  let bar;
  const panel = {
    querySelector: s => s === ".players-list" ? { after: el => bar = el } : bar,
    querySelectorAll: () => rows
  };
  const element = {querySelector: () => panel};
  globalThis.ui = { players: {element} };
  await import("../scripts/main.mjs");
  hooks.renderPlayers({}, element);
  const [hand, away] = bar.children;
  await hand.click();
  assert.equal(rows[0].badge.dataset.signal, "hand");
  assert.equal(hand["aria-pressed"], "true");
  await away.click();
  assert.equal(rows[0].badge.dataset.signal, "away");
  assert.equal(hand["aria-pressed"], "false");
  await away.click();
  assert.equal(rows[0].badge, undefined);
  assert.equal(rows[1].badge.dataset.signal, "away");
  other.getFlag = () => "hand";
  hooks.updateUser(other);
  assert.equal(rows[1].badge.dataset.signal, "hand");
  hooks.renderPlayers({}, element);
  assert.equal(bar.children[0], hand);
  await hand.click();
  assert.equal(user.signal, undefined);
  assert.equal(hand.disabled, true);
  now += 3001;
  wake();
  assert.equal(hand.disabled, false);
  await hand.click();
  assert.equal(user.signal, "hand");
  await hooks.ready();
  assert.equal(user.signal, undefined);
  const raise = {flags: {"vmc-signals": {signal: "hand"}}};
  other.id = "b";
  for (user.role of [1, 2, 3]) hooks.updateUser(other, raise);
  assert.equal(sounds.length, 0);
  user.role = 4;
  hooks.updateUser(other, {name: "Ana"});
  assert.equal(sounds.length, 0);
  function cycle() {
    other.getFlag = () => "away";
    hooks.updateUser(other);
    other.getFlag = () => "hand";
    hooks.updateUser(other, {"flags.vmc-signals.signal": "hand"});
  }
  cycle();
  cycle();
  assert.deepEqual(sounds, [660, 880]);
  hooks.updateUser({...other, id: "c"}, raise);
  assert.equal(sounds.length, 4);
  now += 10000;
  hooks.updateUser(other, {name: "Ana"});
  assert.equal(sounds.length, 4);
  cycle();
  assert.equal(sounds.length, 6);
  await hand.click();
  hooks.updateUser(user, raise);
  assert.equal(sounds.length, 8);
  ctx.state = "suspended";
  await bar.children[2].click();
  assert.equal(sounds.length, 10);
  ctx.gainNode.gain.value = 0;
  let warning;
  ui.notifications = {warn: msg => warning = msg};
  await bar.children[2].click();
  assert.match(warning, /Interface/);
  assert.equal(sounds.length, 10);
});
