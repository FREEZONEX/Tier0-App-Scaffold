import assert from "node:assert/strict";
import { test } from "node:test";
import {
  closeIncompleteMarkup,
  shouldSubmitComposerKey,
  sliceRevealedText,
} from "../src/lib/text-reveal";

test("composer sends on Enter, not Shift+Enter or IME", () => {
  assert.equal(shouldSubmitComposerKey({ key: "Enter", shiftKey: false }), true);
  assert.equal(shouldSubmitComposerKey({ key: "Enter", shiftKey: true }), false);
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false, isComposing: true }),
    false,
  );
  assert.equal(
    shouldSubmitComposerKey({ key: "Enter", shiftKey: false, keyCode: 229 }),
    false,
  );
  assert.equal(shouldSubmitComposerKey({ key: "a", shiftKey: false }), false);
});

test("reveal slice closes unfinished markdown markers", () => {
  assert.equal(closeIncompleteMarkup("**ALM"), "**ALM**");
  assert.equal(closeIncompleteMarkup("use `"), "use ");
  assert.equal(closeIncompleteMarkup("use `N"), "use `N`");
  assert.equal(closeIncompleteMarkup("use `N·m`"), "use `N·m`");
  assert.equal(sliceRevealedText("abcdefghij", 4), "abcd");
  assert.equal(sliceRevealedText("abcdefghij", 40), "abcdefghij");
  assert.equal(sliceRevealedText("**bold**", 0), "");
});

test("destructive chat commands require confirmation metadata", async () => {
  const { createElement } = await import("react");
  const { renderToString } = await import("react-dom/server");
  const { ChatActionPanel } = await import("../src/components/ui/chat-action-panel");
  const base = { title: "记录", primaryLabel: "撤销", onPrimary() {} };
  // @ts-expect-error Legacy JavaScript callers can omit the mandatory confirmation.
  const invalid = createElement(ChatActionPanel, { ...base, destructive: true });
  assert.match(renderToString(invalid), /<button[^>]* disabled=/);
  assert.match(renderToString(createElement(ChatActionPanel, {
    ...base, destructive: true, confirm: { title: "撤销记录？", description: " " },
  })), /<button[^>]* disabled=/);
  assert.doesNotMatch(renderToString(createElement(ChatActionPanel, base)), /<button[^>]* disabled=/);
});

test("a compact reply accepts a domain chart without requiring it or hiding zero", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ChatMetricCard } = await import("../src/components/ui/chat-metric");
  const metric = { label: "数量", value: 0, unit: "件" };
  const plain = renderToStaticMarkup(createElement(ChatMetricCard, metric));
  assert.match(plain, />0</);
  assert.doesNotMatch(plain, /<svg/);
  const chart = createElement("svg", { "aria-label": "每小时产量" });
  assert.match(renderToStaticMarkup(createElement(ChatMetricCard, { ...metric, visual: chart })), /每小时产量/);
});

test("the empty thread renders when all optional messages are absent", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ChatThread } = await import("../src/components/ui/chat-thread");
  const html = renderToStaticMarkup(createElement(ChatThread, { empty: "当前无消息" }, [], false, null));
  assert.match(html, /当前无消息/);
});
