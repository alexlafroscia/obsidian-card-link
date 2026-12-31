import { afterEach, beforeEach, test } from "node:test";
import * as assert from "node:assert";
import globalJSDom from "global-jsdom";

import { findCardCallouts } from "./find-card-callouts";

let cleanup: () => void;

beforeEach(() => {
  cleanup = globalJSDom();
});

afterEach(() => {
  cleanup();
});

function findLinks(type: string, title: string, content = "") {
  const el = document.createElement("div");
  el.innerHTML = `
    <div class="callout" data-callout="${type}">
      <div class="callout-title">
        <div class="callout-title-inner">${title}</div>
      </div>
      <div class="callout-content">${content}</div>
    </div>
  `;

  return findCardCallouts(el).map(({ link }) => link);
}

const LINK = '<a class="internal-link" data-href="Note" href="Note">Alias</a>';

test("a `cardlink` callout with a link to a note", () => {
  assert.deepEqual(findLinks("cardlink", LINK), ["Note"]);
});

test("a different type of callout", () => {
  assert.deepEqual(findLinks("info", LINK), []);
});

test("a `cardlink` callout without a link to a note", () => {
  const external = '<a class="external-link" href="https://a.com">Link</a>';

  assert.deepEqual(findLinks("cardlink", "Cardlink"), []);
  assert.deepEqual(findLinks("cardlink", external), []);
});

test("a link outside of the callout title", () => {
  assert.deepEqual(findLinks("cardlink", "Cardlink", LINK), []);
});

test("a `cardlink` callout nested in another callout", () => {
  const nested = `
    <div class="callout" data-callout="cardlink">
      <div class="callout-title">${LINK}</div>
    </div>
  `;

  assert.deepEqual(findLinks("info", "Info", nested), ["Note"]);
});
