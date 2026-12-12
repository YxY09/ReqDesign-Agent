import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, examples } from "./model-cases.mjs";

const [borrow, cancel] = examples;
const good = {
  actors: [{ name: "读者" }], functions: [{ name: "借阅图书" }], entities: [{ name: "图书" }],
  constraints: [{ description: "每位读者最多同时借阅3本书" }],
  exceptions: [{ trigger: "达到上限", handling: "拒绝借阅" }],
};

test("require field-level evidence for all facts, including the exact limit", () => {
  assert.deepEqual(evaluate(borrow, good), []);
  assert.deepEqual(evaluate(borrow, { ...good, actors: [{ name: "Reader" }],
    functions: [{ name: "BorrowBook" }], entities: [{ name: "Book" }] }), []);
  assert.equal(evaluate(borrow, { ...good, actors: [{ name: "Student" }] }).length, 1);
  assert.equal(evaluate(borrow, { source_text: borrow.input }).length, 5);
  for (const description of ["最多30本", "至少3本", "最多2本"]) {
    const result = evaluate(borrow, { ...good, constraints: [{ description }] });
    assert.equal(result.length, 1);
    assert.match(result[0], /^constraints/);
  }
});

test("reversing a shipping condition or allowing cancellation must fail", () => {
  const order = {
    actors: [{ name: "顾客" }], functions: [{ name: "取消订单" }], entities: [{ name: "订单" }],
    constraints: [{ description: "只有未发货的订单可以取消" }],
    exceptions: [{ trigger: "订单已发货", handling: "拒绝取消并提示" }],
  };
  assert.deepEqual(evaluate(cancel, order), []);
  assert.equal(evaluate(cancel, { ...order, constraints: [{ description: "已发货可以取消" }] }).length, 1);
  assert.equal(evaluate(cancel, { ...order, exceptions: [{ trigger: "已发货", handling: "允许取消" }] }).length, 1);
});
