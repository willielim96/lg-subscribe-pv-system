import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateCommission } from '../lib/commission.mjs';
import { fromOrderRow, toOrderRow } from '../lib/order-mapping.mjs';
const order = {agent:'A', installed_on:'2026-11-14', cancelled:false, sale_type:'subscribe', pv:15000};
const calc = orders => calculateCommission(orders,'A','2026-11');
test('15000 PV pays full 15 percent basic and confirmed benefits', () => {
  const result = calc([order]);
  assert.equal(result.basic,2250); assert.equal(result.bonus,1200);
  assert.equal(result.allowance,2500); assert.equal(result.support,1000); assert.equal(result.total,6950);
});
test('cash contributes to targets and pays 15 percent of PV once', () => {
  const result=calc([{...order,sale_type:'cash',cash_price:5000}]);
  assert.equal(result.basic,0); assert.equal(result.cash,2250); assert.equal(result.bonus,1200); assert.equal(result.total,6950);
});
test('pending cancelled different agents and months excluded', () => {
  assert.equal(calc([{...order,cancelled:true},{...order,installed_on:null},{...order,agent:'B'},{...order,installed_on:'2026-10-14'}]).total,0);
});
test('tier boundaries and support expiration', () => {
  for(const [pv,rate,allowance,support] of [[4999,.05,0,0],[5000,.05,800,0],[5100,.06,800,0],[7500,.06,800,500],[8500,.06,1000,500],[10200,.08,1000,500],[12000,.08,1500,500],[15000,.08,2500,1000],[17000,.10,2500,1000],[20000,.10,3000,1000],[22100,.12,3000,1000],[30000,.12,4000,1000]]) {
    const r=calc([{...order,pv}]); assert.equal(r.bonusRate,rate);assert.equal(r.allowance,allowance);assert.equal(r.support,support);
  }
  assert.equal(calculateCommission([{...order,installed_on:'2027-01-01'}],'A','2027-01').support,0);
});
test('cash price never changes commission, including missing and zero prices', () => {
  for (const cash_price of [undefined, null, 0, 3200, 10000]) {
    const result = calc([{ ...order, sale_type: 'cash', pv: 1700, cash_price }]);
    assert.equal(result.cash, 255);
    assert.equal(result.total, 340);
  }
});
test('cash PV commission rounds to cents and excludes ineligible orders', () => {
  const cash = { ...order, sale_type: 'cash', pv: 1234.56 };
  assert.equal(calc([cash]).cash, 185.18);
  assert.equal(calc([{ ...cash, cancelled: true }, { ...cash, installed_on: null },
    { ...cash, agent: 'B' }, { ...cash, installed_on: '2026-10-01' }]).cash, 0);
});

test('cash water purifier bonus counts toward targets and 15 percent basic commission', () => {
  const cash = fromOrderRow(toOrderRow({
    customer: 'Test', phone: '', order_number: 'SOF', agent: 'A',
    category: 'Water purifier', model: '', sale_type: 'cash', years: 7,
    monthly_fee: '', offer: '', manual_pv: 1700, cash_price: 3200,
    installed_on: '2026-11-14', notes: '',
  }));
  const result = calc([cash]);
  assert.equal(result.totalPV, 2000);
  assert.equal(result.cash, 300);
  assert.equal(calc([{ ...cash, cash_price: 9999 }]).cash, 300);
});
