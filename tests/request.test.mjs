import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_JSON_BODY_BYTES,
  readJson,
  requireSameOrigin,
} from "../src/server/http/request.ts";

test("state-changing routes accept only requests from the same origin", async () => {
  const trusted = requireSameOrigin(
    new Request("https://school.example/api/account/password", {
      method: "POST",
      headers: { origin: "https://school.example" },
    }),
  );
  assert.equal(trusted, null);

  for (const origin of ["https://attacker.example", "not-a-url", null]) {
    const headers = new Headers();
    if (origin) headers.set("origin", origin);
    const result = requireSameOrigin(
      new Request("https://school.example/api/account/password", {
        method: "POST",
        headers,
      }),
    );
    assert.ok(result instanceof Response);
    assert.equal(result.status, 403);
    assert.equal((await result.json()).code, "INVALID_ORIGIN");
  }
});

test("JSON request parsing accepts normal payloads and rejects malformed JSON", async () => {
  const valid = await readJson(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Pelajaran" }),
    }),
  );
  assert.deepEqual(valid, { title: "Pelajaran" });

  const malformed = await readJson(
    new Request("http://localhost/api", { method: "POST", body: "{invalid" }),
  );
  assert.ok(malformed instanceof Response);
  assert.equal(malformed.status, 400);
});

test("JSON request parsing enforces the byte limit on streamed bodies", async () => {
  const request = new Request("http://localhost/api", {
    method: "POST",
    headers: { "content-type": "application/json", "content-length": "1" },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_JSON_BODY_BYTES));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    }),
    duplex: "half",
  });
  const result = await readJson(request);

  assert.ok(result instanceof Response);
  assert.equal(result.status, 413);
  assert.equal((await result.json()).code, "REQUEST_BODY_TOO_LARGE");
});
