import test from 'node:test';
import assert from 'node:assert/strict';
import { direction, resolveAirport } from '../packages/contracts/src/airport.ts';

const airport = {
  siteId: '1', code: 'AUH', publicHost: 'shop.example.test',
  currency: 'AED', timeZone: 'Asia/Dubai', locales: ['en', 'ar']
};

test('resolves only one explicitly configured host', () => {
  assert.equal(resolveAirport('SHOP.EXAMPLE.TEST', [airport]), airport);
  assert.equal(resolveAirport('other.example.test', [airport]), undefined);
  assert.equal(resolveAirport('shop.example.test', [airport, airport]), undefined);
  assert.equal(resolveAirport('shop.example.test@evil.test', [airport]), undefined);
});

test('Arabic uses RTL', () => {
  assert.equal(direction('ar'), 'rtl');
  assert.equal(direction('en'), 'ltr');
});
