import { period, receivedPaise } from './billing.js';

// Native reads only. Never build indexes, update records, or print resident details.
export async function reconcile(db) {
  const flags = { duplicateRent:0, unknownPeriod:0, uncertainPayments:0, duplicateStays:0,
    unmatchedBeds:0, unmatchedStays:0, accountMismatch:0, occupancyMismatch:0 };
  const properties = new Map();
  for await (const pg of db.collection('pgs').find({}, {projection:{code:1}}))
    properties.set(String(pg._id), pg.code);
  flags.invalidMembership = 0;
  flags.invalidProperty = 0;
  const users = new Map();
  for await (const user of db.collection('users').find({}, {projection:{pgId:1,pgCode:1,memberId:1}})) {
    const code = properties.get(String(user.pgId));
    if (!code || user.pgCode !== code || !user.memberId?.startsWith(code + '-')) flags.invalidMembership++;
    users.set(String(user._id), String(user.pgId));
  }
  for (const name of ['rooms','tenants','invoices','expenses','pgsettings','complaints','visitors','notices','notifications','mealattendances','mealsubscriptions','messmenus']) {
    for await (const row of db.collection(name).find({}, {projection:{pgId:1,userId:1,tenantId:1}})) {
      const pg = String(row.pgId);
      if (!properties.has(pg) || (name === 'invoices' && users.get(String(row.tenantId)) !== pg) ||
          (name === 'tenants' && users.get(String(row.userId)) !== pg)) flags.invalidProperty++;
    }
  }
  const seen = new Set();
  const invoices = db.collection('invoices').find({status:{$ne:'cancelled'}},{
    projection:{pgId:1,tenantId:1,status:1,month:1,period:1,totalAmount:1,paidPaise:1,amountPaid:1,
      'paymentProof.amountPaid':1,'payments.paise':1}
  });
  for await (const row of invoices) {
    const month = row.period || period(row.month || '');
    if (!month) flags.unknownPeriod++;
    else {
      const key = (row.pgId || '') + '/' + row.tenantId + '/' + month;
      if (seen.has(key)) flags.duplicateRent++;
      seen.add(key);
    }
    const paid = receivedPaise(row);
    const billed = Math.round(row.totalAmount * 100);
    const ledger = row.payments?.reduce((sum,p)=>sum+p.paise,0);
    if ((row.status === 'paid' && (!paid || paid !== billed)) ||
        (row.status === 'partially_paid' && (!paid || paid >= billed)) ||
        (row.status === 'payment_under_review' && Math.round(row.paymentProof?.amountPaid*100) !== billed-paid) ||
        (ledger && ledger !== paid) || paid > billed) flags.uncertainPayments++;
  }
  const stays = new Map();
  for await (const t of db.collection('tenants').find({isActive:true,status:{$in:['active','notice-period']}},
      {projection:{pgId:1,userId:1,roomId:1,bedNumber:1}})) {
    if (stays.has(String(t.userId))) flags.duplicateStays++;
    stays.set(String(t.userId),t);
  }
  const linked = new Set();
  for await (const room of db.collection('rooms').find({}, {projection:{pgId:1,beds:1,occupiedBeds:1}})) {
    let occupied = 0;
    for (const bed of room.beds || []) {
      if (!bed.isOccupied && !bed.tenantId) continue;
      occupied++;
      const id = String(bed.tenantId);
      const stay = stays.get(id);
      if (!bed.isOccupied || !stay || String(stay.pgId)!==String(room.pgId) || String(stay.roomId)!==String(room._id) ||
          bed.bedNumber!==stay.bedNumber || linked.has(id)) flags.unmatchedBeds++;
      else linked.add(id);
    }
    if (occupied !== room.occupiedBeds) flags.occupancyMismatch++;
  }
  flags.unmatchedStays = stays.size-linked.size;
  const accounts = new Set();
  for await (const user of db.collection('users').find({role:'tenant'}, {projection:{roomId:1,isActive:1}})) {
    const id = String(user._id);
    const stay = stays.get(id);
    if (stay && user.isActive && String(user.roomId)===String(stay.roomId)) accounts.add(id);
    if (!stay && user.roomId) flags.accountMismatch++;
  }
  flags.accountMismatch += stays.size-accounts.size;
  return flags;
}
