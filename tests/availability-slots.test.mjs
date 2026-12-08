
import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateSlotPeriod,
  maxBookableQuantity,
  slotsByDate,
  stockSlotKey,
} from "../src/lib/availability-slots.ts";

test("Return day: morning occupied, evening free", () => {
  const period = calculateSlotPeriod(
    "2027-02-01",
    2,
    "morning"
  );

  assert.equal(period.returnDate, "2027-02-03");

  assert.deepEqual(slotsByDate(period), {
    "2027-02-01": ["morning", "evening"],
    "2027-02-02": ["morning", "evening"],
    "2027-02-03": ["morning"],
  });

  assert.equal(
    period.returnDeadline,
    "2027-02-03T15:00:00.000Z"
  );
});

test("3 February: 3 units morning, 5 evening", () => {
  const first = calculateSlotPeriod(
    "2027-02-01",
    2,
    "morning"
  );

  const counts = new Map(
    first.occupiedSlots.map(({ date, slot }) => [
      stockSlotKey(date, slot),
      2,
    ])
  );

  const reserved = (date, slot) =>
    counts.get(stockSlotKey(date, slot)) ?? 0;

  assert.equal(
    maxBookableQuantity(
      5,
      calculateSlotPeriod("2027-02-03", 1, "morning"),
      reserved
    ),
    3
  );

  assert.equal(
    maxBookableQuantity(
      5,
      calculateSlotPeriod("2027-02-03", 1, "evening"),
      reserved
    ),
    5
  );
});

test("Evening pickup does not occupy start morning", () => {
  const period = calculateSlotPeriod(
    "2027-02-02",
    2,
    "evening"
  );

  assert.deepEqual(slotsByDate(period), {
    "2027-02-02": ["evening"],
    "2027-02-03": ["morning", "evening"],
    "2027-02-04": ["morning"],
  });
});

test("Morning and evening bookings cannot oversubscribe", () => {
  const morning = calculateSlotPeriod(
    "2027-02-03",
    1,
    "morning"
  );

  const booked = new Set(
    morning.occupiedSlots.map(({ date, slot }) =>
      stockSlotKey(date, slot)
    )
  );

  const evening = calculateSlotPeriod(
    "2027-02-03",
    1,
    "evening"
  );

  const remaining = maxBookableQuantity(
    1,
    evening,
    (date, slot) =>
      Number(booked.has(stockSlotKey(date, slot)))
  );

  assert.equal(remaining, 0);
});

test("Only 1-3 February can start a rental", () => {
  assert.throws(() =>
    calculateSlotPeriod("2027-02-04", 1, "morning")
  );

  assert.throws(() =>
    calculateSlotPeriod("2027-02-03", 2, "morning")
  );
});
