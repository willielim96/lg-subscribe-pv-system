import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePV } from '../lib/pv.mjs';
const base = { sale_type: 'subscribe', monthly_fee: 70, years: 7, offer: 'half', category: 'Water purifier', installed_on: '2026-11-14' };
test('half price uses normal fee and adds water bonus', () => assert.equal(calculatePV(base), 1700));
test('pending earns nothing', () => assert.equal(calculatePV({...base, installed_on: null}), 0));
test('bundle deducts RM10', () => assert.equal(calculatePV({...base, offer: 'bundle'}), 1500));
test('water bonus continues until owner ends the promotion', () => {
  for (const installed_on of ['2026-12-31', '2027-01-01', '2028-06-01']) {
    assert.equal(calculatePV({ ...base, installed_on }), 1700);
  }
});
test('five years and special price', () => assert.equal(calculatePV({...base, years: 5, monthly_fee: 80, offer: 'special', category: 'Washer'}), 1360));
test('water purifier bonus follows the installation date, once per unit', () => {
  const unit = { ...base, offer: 'normal', monthly_fee: 100 };
  assert.equal(calculatePV({ ...unit, installed_on: '2026-12-31' }), 2300);
  assert.equal(calculatePV({ ...unit, installed_on: '2027-01-01' }), 2300);
  assert.equal(calculatePV({ ...unit, installed_on: '' }), 0);
  assert.equal(calculatePV({ ...unit, category: 'Washer' }), 2000);
});
test('cash water purifiers add 300 once to manual base PV across years', () => {
  const cash = { ...base, sale_type: 'cash', manual_pv: 1700 };
  for (const installed_on of ['2026-12-31', '2027-01-01']) {
    assert.equal(calculatePV({ ...cash, installed_on }), 2000);
  }
  assert.equal(calculatePV({ ...cash, installed_on: null }), 0);
  assert.equal(calculatePV({ ...cash, category: 'Washer' }), 1700);
  assert.equal(calculatePV({ ...cash, manual_pv: '1700' }), 2000);
});
