// Run with node --test functions/arrivals.test.cjs after compiling functions.
const test = require("node:test");
const assert = require("node:assert/strict");
const {isLaunch} = require("./lib/arrivals");
const live = {status: "Active", reviewState: "Approved", checksComplete: true,
  ownerId: "seller", stock: 2};
const pending = {...live, status: "Pending", reviewState: "Pending"};
for (const [name, before, after, expected] of [
  ["staff approval", pending, live, true],
  ["owner launch", undefined, live, true],
  ["pending", undefined, pending, false],
  ["deleted", live, undefined, false],
  ["edit", live, live, false],
  ["rejected", pending, {...live, reviewState: "Rejected"}, false],
  ["incomplete", pending, {...live, checksComplete: false}, false],
  ["no stock", pending, {...live, stock: 0}, false],
  ["no sizes", pending, {...live, stockBySize: {M: 0}}, false],
  ["one size", pending, {...live, stockBySize: {M: 2}}, true],
  ["restock", {...live, status: "Out of Stock"}, live, false],
  ["wrong owner", pending, {...live, ownerId: "other"}, false],
]) {
  test(name, () => assert.equal(isLaunch(before, after), expected));
}
