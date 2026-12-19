"use strict";
const assert = require("node:assert/strict");
const { handler } = require("../recovery");
const origin = "https://haseatsu114514-dot.github.io";

// 実際の利用者データに触れず、同時更新はトランザクション単位で直列化する。
function fixture() {
  const docs = new Map();
  const reads = [];
  const doc = path => ({ path, collection: name => ({ doc: id => doc([path, name, id].join("/")) }) });
  let tail = Promise.resolve();
  const db = {
    doc,
    runTransaction(fn) {
      const result = tail.then(async () => {
        const writes = [];
        async function get({ path }) {
          assert.equal(writes.length, 0);
          reads.push(path);
          return { exists: docs.has(path), data: () => structuredClone(docs.get(path)) };
        }
        const out = await fn({
          get,
          getAll: (...refs) => Promise.all(refs.map(get)),
          set: ({ path }, data) => writes.push(() => docs.set(path, data)),
          update: ({ path }, data) => writes.push(() => docs.set(path, { ...docs.get(path), ...data })),
          delete: ({ path }) => writes.push(() => docs.delete(path)),
          create: ({ path }, data) => {
            assert.ok(!docs.has(path));
            writes.push(() => docs.set(path, data));
          },
        });
        writes.forEach(write => write());
        return out;
      });
      tail = result.catch(() => {});
      return result;
    },
  };
  const run = handler(db);
  async function call(body, { site = origin, ip = "192.0.2.5", method = "POST", json = true } = {}) {
    const req = {
      method, ip, is: () => json, get: name => name === "Origin" ? site : undefined,
      body, rawBody: Buffer.from(JSON.stringify(body)),
    };
    const res = {
      code: 200, set() {}, vary() {}, end() { return this; },
      status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; },
    };
    const { code, data } = await run(req, res);
    return { code, data };
  }
  return { docs, reads, call };
}

module.exports = { fixture };
