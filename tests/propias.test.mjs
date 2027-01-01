import test from "node:test";
import assert from "node:assert/strict";
import { dividir } from "../js/propias.js";

test("fragmentos automáticos sin huecos ni restos pequeños", () => {
  for (let n = 1; n < 200; n++) {
    const f = dividir(n);
    assert.equal(f[0][0], 1);
    assert.equal(f.at(-1)[1], n);
    f.forEach(([a, b], i) => {
      assert.ok(b - a + 1 <= 11 && (f.length === 1 || b - a + 1 >= 4), `${n}: ${a}-${b}`);
      if (i) assert.equal(a, f[i - 1][1] + 1);
    });
  }
});
