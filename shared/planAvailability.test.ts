import assert from 'node:assert/strict';
import test from 'node:test';
import { isDisplayablePlan, planAvailability } from './planAvailability';

const monthly = { id: 'monthly', isActive: true, priceMonthly: 1299 };
const free = { id: 'free', isActive: true, priceMonthly: 0 };

test('inactive plans take precedence over price and free status', () => {
  for (const plan of [monthly, free, { ...monthly, priceMonthly: 0 }]) {
    assert.equal(planAvailability({ ...plan, isActive: false }), 'inactive');
    assert.equal(isDisplayablePlan({ ...plan, isActive: null }), false);
  }
  assert.equal(planAvailability(undefined), 'inactive');
});

test('missing or invalid paid prices never imply free access', () => {
  for (const priceMonthly of [0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    const plan = { ...monthly, priceMonthly };
    assert.equal(planAvailability(plan), 'unconfigured');
    assert.equal(isDisplayablePlan(plan), false);
  }
});

test('only paid plans qualify for checkout; explicit free plans are display-only', () => {
  assert.equal(planAvailability(free), 'free');
  assert.equal(planAvailability(monthly), 'paid');
  assert.deepEqual([free, { ...monthly, priceMonthly: 0 }, monthly].filter(isDisplayablePlan), [free, monthly]);
});
