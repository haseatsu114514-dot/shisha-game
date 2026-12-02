// AbortSignal.any が無いブラウザ向けの代わり（#4612）が、どちらの signal の停止も伝えること
import assert from "node:assert/strict";
import test from "node:test";
import { anySignal } from "../js/core/abort-signal.js";

function withoutNativeAny(fn) {
  const native = AbortSignal.any;
  delete AbortSignal.any;
  try { return fn(); } finally { AbortSignal.any = native; }
}

test("uses the native AbortSignal.any when the browser has it", () => {
  const a = new AbortController(), b = new AbortController();
  const signal = anySignal([a.signal, b.signal]);
  assert.equal(signal.aborted, false);
  b.abort("timeout");
  assert.equal(signal.aborted, true);
  assert.equal(signal.reason, "timeout");
});

test("fallback aborts when either source aborts and keeps the reason", () => withoutNativeAny(() => {
  for (const which of [0, 1]) {
    const sources = [new AbortController(), new AbortController()];
    const signal = anySignal(sources.map(source => source.signal));
    let fired = 0;
    signal.addEventListener("abort", () => fired++);
    assert.equal(signal.aborted, false);
    sources[which].abort("stop-" + which);
    assert.equal(signal.aborted, true);
    assert.equal(signal.reason, "stop-" + which);
    sources[1 - which].abort("late");
    assert.equal(fired, 1, "the combined signal aborts once");
    assert.equal(signal.reason, "stop-" + which);
  }
}));

test("fallback starts aborted when a source is already aborted", () => withoutNativeAny(() => {
  const done = new AbortController(); done.abort("already");
  const live = new AbortController();
  const signal = anySignal([live.signal, done.signal]);
  assert.equal(signal.aborted, true);
  assert.equal(signal.reason, "already");
}));

test("fallback signal cancels a fetch-like consumer", () => withoutNativeAny(async () => {
  const lifetime = new AbortController(), timeout = new AbortController();
  const signal = anySignal([lifetime.signal, timeout.signal]);
  const pending = new Promise((resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  timeout.abort(new DOMException("timed out", "AbortError"));
  await assert.rejects(pending, { name: "AbortError" });
}));
