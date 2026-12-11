const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

class Element {
  constructor() {
    this.children = [];
    this.listeners = {};
    this.value = "";
    this.classList = { add() {}, remove() {} };
  }

  set innerHTML(value) {
    this.html = value;
    this.children = [];
    this.participantsList = value.includes('class="participants-list"') ? new Element() : null;
  }

  get innerHTML() {
    return this.html;
  }

  appendChild(child) {
    this.children.push(child);
  }

  append(...children) {
    this.children.push(...children);
  }

  querySelector() {
    return this.participantsList;
  }

  setAttribute() {}

  addEventListener(event, callback) {
    this.listeners[event] = callback;
  }
}

function setup(fetch) {
  const elements = Object.fromEntries(
    ["activities-list", "activity", "signup-form", "message", "email"].map(
      (id) => [id, new Element()]
    )
  );
  elements["signup-form"].reset = () => {
    elements.activity.value = "";
    elements.email.value = "";
  };
  const document = {
    getElementById: (id) => elements[id],
    createElement: () => new Element(),
    addEventListener: (event, callback) => callback(),
  };
  vm.runInNewContext(readFileSync(join(__dirname, "../src/static/app.js"), "utf8"), {
    document,
    fetch,
    console,
    setTimeout() {},
  });
  return elements;
}

const response = (data) => ({ ok: true, json: async () => data });
const activity = (participants) => ({
  "Chess Club": {
    description: "Chess",
    schedule: "Friday",
    max_participants: 2,
    participants,
  },
});
const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

test("signup refreshes the card with fresh participant data", async () => {
  let signedUp = false;
  const requests = [];
  const elements = setup(async (url, options = {}) => {
    requests.push({ url, options });
    if (options.method === "POST") {
      signedUp = true;
      return response({ message: "Signed up" });
    }
    return response(activity(signedUp && options.cache === "no-store" ? ["new@example.com"] : []));
  });
  await nextTurn();

  elements.activity.value = "Chess Club";
  elements.email.value = "new@example.com";
  await elements["signup-form"].listeners.submit({ preventDefault() {} });

  const card = elements["activities-list"].children[0];
  assert.match(card.innerHTML, /1 spots left/);
  assert.match(card.innerHTML, /1\/2/);
  assert.equal(card.participantsList.children[0].children[0].textContent, "new@example.com");
  assert.equal(requests.filter(({ url }) => url === "/activities").length, 2);
  assert.equal(requests.at(-1).options.cache, "no-store");
});

test("an older activity response cannot overwrite a signup refresh", async () => {
  let resolveInitial;
  let getCount = 0;
  const elements = setup((url, options = {}) => {
    if (options.method === "POST") return Promise.resolve(response({ message: "Signed up" }));
    getCount += 1;
    if (getCount === 1) {
      return new Promise((resolve) => { resolveInitial = resolve; });
    }
    return Promise.resolve(response(activity(["new@example.com"])));
  });

  elements.activity.value = "Chess Club";
  elements.email.value = "new@example.com";
  await elements["signup-form"].listeners.submit({ preventDefault() {} });
  resolveInitial(response(activity([])));
  await nextTurn();

  const card = elements["activities-list"].children[0];
  assert.match(card.innerHTML, /1\/2/);
  assert.equal(card.participantsList.children[0].children[0].textContent, "new@example.com");
});
