#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const selectionSrc = fs
  .readFileSync(path.join(root, "selection.js"), "utf8")
  .replace(/^\.pragma library\s*/, "");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(selectionSrc, ctx);

const {
  filterProcessRows,
  findSelectedIndex,
  selectedTargetPresent,
  reconcileSelection,
  sameProcessInstance,
} = ctx;

function row(pid, name, starttime, cpu) {
  return { pid, name, starttime, cpu: cpu || 0, cpu_txt: "0", rss_txt: "1M" };
}

const chrome = row(100, "chrome", 1111, 40);
const editor = row(200, "editor", 2222, 20);
const music = row(300, "music", 3333, 10);
const snapshot = [chrome, editor, music];

function test(name, fn) {
  try {
    fn();
    console.log("ok  " + name);
  } catch (err) {
    console.error("not ok  " + name);
    throw err;
  }
}

test("filter-out clears the saved termination target", () => {
  const visible = filterProcessRows(snapshot, "music");
  assert.strictEqual(visible.length, 1);
  assert.strictEqual(visible[0].pid, 300);
  const next = reconcileSelection(visible, 100, 1111);
  assert.strictEqual(next.cleared, true);
  assert.strictEqual(next.present, false);
  assert.strictEqual(next.selectedPid, -1);
  assert.strictEqual(next.selectedStart, -1);
  assert.strictEqual(next.currentIndex, -1);
  assert.strictEqual(selectedTargetPresent(visible, 100, 1111), false);
});

test("filter that still shows the target keeps it selected", () => {
  const visible = filterProcessRows(snapshot, "chr");
  const next = reconcileSelection(visible, 100, 1111);
  assert.strictEqual(next.cleared, false);
  assert.strictEqual(next.present, true);
  assert.strictEqual(next.selectedPid, 100);
  assert.strictEqual(next.selectedStart, 1111);
  assert.strictEqual(next.currentIndex, 0);
});

test("refresh-reorder keeps the same instance and updates the index", () => {
  const reordered = [music, chrome, editor];
  const next = reconcileSelection(reordered, 100, 1111);
  assert.strictEqual(next.cleared, false);
  assert.strictEqual(next.present, true);
  assert.strictEqual(next.selectedPid, 100);
  assert.strictEqual(next.selectedStart, 1111);
  assert.strictEqual(next.currentIndex, 1);
  assert.strictEqual(findSelectedIndex(reordered, 100, 1111), 1);
});

test("process-exit clears the saved termination target", () => {
  const afterExit = [editor, music];
  const next = reconcileSelection(afterExit, 100, 1111);
  assert.strictEqual(next.cleared, true);
  assert.strictEqual(next.selectedPid, -1);
  assert.strictEqual(next.selectedStart, -1);
  assert.strictEqual(next.currentIndex, -1);
  assert.strictEqual(selectedTargetPresent(afterExit, 100, 1111), false);
});

test("PID reuse with a different starttime clears the target", () => {
  const reused = [row(100, "other", 9999, 5), editor];
  const next = reconcileSelection(reused, 100, 1111);
  assert.strictEqual(sameProcessInstance(reused[0], 100, 1111), false);
  assert.strictEqual(next.cleared, true);
  assert.strictEqual(next.selectedPid, -1);
  assert.strictEqual(next.selectedStart, -1);
  assert.strictEqual(next.currentIndex, -1);
  assert.strictEqual(selectedTargetPresent(reused, 100, 1111), false);
});

test("End process guard refuses a target that is not in the displayed model", () => {
  const visible = filterProcessRows(snapshot, "editor");
  assert.strictEqual(selectedTargetPresent(visible, 200, 2222), true);
  assert.strictEqual(selectedTargetPresent(visible, 100, 1111), false);
  assert.strictEqual(selectedTargetPresent(visible, 200, 1), false);
  assert.strictEqual(selectedTargetPresent([], 200, 2222), false);
  assert.strictEqual(selectedTargetPresent(visible, -1, -1), false);
});

const panel = fs.readFileSync(path.join(root, "Panel.qml"), "utf8");

test("Panel.qml rebuilds then reconciles the kill target", () => {
  assert.match(panel, /import\s+"selection\.js"\s+as\s+Selection/);
  assert.match(panel, /function rebuildProcessModel\(\)[\s\S]*reconcileSelectedTarget\(\)/);
  assert.match(panel, /onSnapshotChanged:\s*rebuildProcessModel\(\)/);
  assert.match(panel, /onFilterTextChanged:\s*rebuildProcessModel\(\)/);
});

test("Panel.qml highlights by pid and starttime and guards End process", () => {
  assert.match(
    panel,
    /Selection\.sameProcessInstance\(modelData,\s*root\.selectedPid,\s*root\.selectedStart\)/
  );
  assert.match(panel, /function confirmSelectedTarget\(\)/);
  const click = panel.match(
    /text: "End process"[\s\S]*?onClicked:\s*\{([\s\S]*?)\n\s*\}/
  );
  assert.ok(click, "End process onClicked block missing");
  assert.match(click[1], /confirmSelectedTarget\(\)/);
  assert.match(click[1], /killProc\.command/);
});

test("Panel.qml stays brace-balanced", () => {
  let depth = 0;
  for (const ch of panel) {
    if (ch === "{") depth += 1;
    if (ch === "}") depth -= 1;
    assert.ok(depth >= 0, "unbalanced closing brace");
  }
  assert.strictEqual(depth, 0);
});

console.log("all selection tests passed");
