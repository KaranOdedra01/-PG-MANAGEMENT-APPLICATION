import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPayment, balance, period } from '../src/utils/billing.js';

test('normalize monthly periods without merging years',()=>{
  assert.equal(period('Mar 2026'),period('2026-03'));
  assert.notEqual(period('March 2025'),period('March 2026'));
  assert.equal(period('2026-13'),null);
});
test('reject invalid amounts before appending',()=>{
  for(const amount of [0,-1,0.001,Infinity,NaN,12]) {
    const bill={totalAmount:10,status:'pending'};
    assert.ok(applyPayment(bill,amount,'staff','A','Cash'));
    assert.equal(balance(bill),10);
  }
});
test('preserve verified legacy installments as an opening balance',()=>{
  const bill={totalAmount:500,status:'partially_paid',amountPaid:250,paidDate:new Date()};
  assert.equal(balance(bill),250);
  assert.equal(applyPayment(bill,250,'staff','B','Cash'),null);
  assert.deepEqual(bill.payments.map(p=>p.paise),[25000,25000]);
  assert.equal(bill.status,'paid');
});
test('do not guess missing historical payments',()=>{
  assert.ok(applyPayment({totalAmount:500,status:'partially_paid'},250,'staff','C','Cash'));
  assert.equal(balance({totalAmount:500,status:'cancelled'}),0);
});
