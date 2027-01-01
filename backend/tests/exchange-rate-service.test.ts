import test from "node:test";
import assert from "node:assert/strict";

import {
  createExchangeRateService,
  RATE_CACHE_MS,
  RATE_FALLBACK_MS,
  RATE_RETRY_MS
} from "../src/exchange-rate-service.js";

const initialTime = Date.parse(
  "2027-01-01T12:00:00.000Z"
);

const usd = {
  base: "INR",
  quote: "USD",
  rate: 0.011,
  date: "2026-12-31"
};

test("fresh exchange rates are cached and refreshed", async () => {
  let time = initialTime;
  let calls = 0;

  const service = createExchangeRateService(
    async () => {
      calls++;
      return [usd];
    },
    () => new Date(time)
  );

  const first = await service.getRates();

  assert.equal(first.stale, false);
  assert.equal(calls, 1);

  time += RATE_CACHE_MS - 1;

  const cached = await service.getRates();

  assert.deepEqual(cached, first);
  assert.equal(calls, 1);

  time += 1;

  const refreshed = await service.getRates();

  assert.equal(calls, 2);
  assert.equal(refreshed.stale, false);
  assert.notEqual(refreshed.retrievedAt, first.retrievedAt);
});

test("concurrent requests share one provider request", async () => {
  let calls = 0;

  const service = createExchangeRateService(
    async () => {
      calls++;
      await Promise.resolve();
      return [usd];
    },
    () => new Date(initialTime)
  );

  const results = await Promise.all(
    Array.from(
      { length: 10 },
      () => service.getRates()
    )
  );

  assert.equal(calls, 1);

  for (const result of results) {
    assert.deepEqual(result, results[0]);
  }
});

test("provider failures use cached rates and recover after cooldown", async () => {
  let time = initialTime;
  let calls = 0;
  let available = true;

  const service = createExchangeRateService(
    async () => {
      calls++;

      if (!available) {
        throw new Error("Provider unavailable");
      }

      return [usd];
    },
    () => new Date(time)
  );

  const first = await service.getRates();

  available = false;
  time += RATE_CACHE_MS;

  const fallback = await service.getRates();

  assert.equal(fallback.stale, true);
  assert.equal(fallback.retrievedAt, first.retrievedAt);
  assert.deepEqual(fallback.rates, first.rates);
  assert.equal(calls, 2);

  await service.getRates();

  assert.equal(calls, 2);

  available = true;
  time += RATE_RETRY_MS;

  const recovered = await service.getRates();

  assert.equal(recovered.stale, false);
  assert.equal(calls, 3);
  assert.notEqual(recovered.retrievedAt, first.retrievedAt);
});

test("expired fallback rates are rejected", async () => {
  let time = initialTime;
  let available = true;

  const service = createExchangeRateService(
    async () => {
      if (!available) {
        throw new Error("Offline");
      }

      return [usd];
    },
    () => new Date(time)
  );

  await service.getRates();

  available = false;
  time += RATE_FALLBACK_MS;

  await assert.rejects(
    service.getRates(),
    /Exchange rates unavailable/
  );
});

test("cold cache provider failures respect retry cooldown", async () => {
  let time = initialTime;
  let calls = 0;

  const service = createExchangeRateService(
    async () => {
      calls++;
      throw new Error("Offline");
    },
    () => new Date(time)
  );

  await assert.rejects(service.getRates());
  await assert.rejects(service.getRates());

  assert.equal(calls, 1);

  time += RATE_RETRY_MS;

  await assert.rejects(service.getRates());

  assert.equal(calls, 2);
});

test("outdated individual currencies are removed from fallback", async () => {
  let time = Date.parse("2027-01-01T23:30:00.000Z");
  let available = true;

  const service = createExchangeRateService(
    async () => {
      if (!available) {
        throw new Error("Offline");
      }

      return [
        usd,
        {
          ...usd,
          quote: "EUR",
          date: "2026-12-25"
        }
      ];
    },
    () => new Date(time)
  );

  const first = await service.getRates();

  assert.equal(first.rates.length, 2);

  available = false;
  time += RATE_CACHE_MS;

  const fallback = await service.getRates();

  assert.equal(fallback.stale, true);
  assert.equal(fallback.rates.length, 1);
  assert.equal(fallback.rates[0].currency, "USD");
});

test("malformed provider data cannot overwrite valid cache", async () => {
  let time = initialTime;
  let valid = true;

  const service = createExchangeRateService(
    async () => valid
      ? [usd]
      : [{ ...usd, rate: -1 }],
    () => new Date(time)
  );

  const first = await service.getRates();

  valid = false;
  time += RATE_CACHE_MS;

  const fallback = await service.getRates();

  assert.equal(fallback.stale, true);
  assert.deepEqual(fallback.rates, first.rates);
  assert.equal(fallback.retrievedAt, first.retrievedAt);
});
