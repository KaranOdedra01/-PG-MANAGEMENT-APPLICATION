import { period } from './billing.js';
import { reconcile } from './reconcile.js';
import PG from '../models/PG.js';
import User from '../models/User.js';
import Invoice, { paymentKeys } from '../models/Invoice.js';
import Tenant from '../models/Tenant.js';
import { isDeepStrictEqual } from 'node:util';
import { demoEmails } from './sampleAccounts.js';

export async function topology(db) {
  const hello = await db.command({hello:1});
  if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('REPLICA_SET_REQUIRED');
}

export async function verifyTarget(db, { deep = true } = {}) {
  await topology(db);
  if (await db.collection('users').findOne({email:{$in:demoEmails}},{projection:{_id:1}}))
    throw new Error('DEMO_USERS_PRESENT');
  for (const model of [Invoice,Tenant,PG,User]) {
    const actual = await db.collection(model.collection.name).indexes();
    for (const [key,options] of model.schema.indexes()) {
      if (!options.unique) continue;
      if (!actual.some(index => index.unique && !!index.sparse === !!options.sparse && isDeepStrictEqual(index.key,key) &&
          isDeepStrictEqual(index.partialFilterExpression,options.partialFilterExpression)))
        throw new Error('MISSING_UNIQUE_INDEX');
    }
  }
  if (await db.collection('invoices').findOne({status:{$ne:'cancelled'},period:null},{projection:{_id:1}}))
    throw new Error('BILLING_PERIOD_MIGRATION_REQUIRED');
  if (!deep) {
    if (!await db.collection('schemaVersions').findOne({_id:'pg-ledger-v1'}))
      throw new Error('PREPARATION_REQUIRED');
    return;
  }
  const flags = await reconcile(db);
  if (flags.invalidMembership || flags.invalidProperty) throw new Error('PROPERTY_MIGRATION_REQUIRED');
  await synchronizeReferences(db, false);
}

async function synchronizeReferences(db, apply) {
  const invoices = db.collection('invoices');
  const projection = { payments:1, paymentKeys:1, transactionId:1, paymentMode:1, amountPaid:1, paidPaise:1, status:1 };
  for await (const row of invoices.find({}, {projection})) {
    const keys = paymentKeys(row);
    if (new Set(keys).size !== keys.length) throw new Error('DUPLICATE_PAYMENT_REFERENCE');
    if (isDeepStrictEqual(keys, row.paymentKeys ?? [])) continue;
    if (!apply) throw new Error('PAYMENT_MIGRATION_REQUIRED');
    await invoices.updateOne({_id:row._id}, keys.length ? {$set:{paymentKeys:keys}} : {$unset:{paymentKeys:1}});
  }
}

// Run explicitly before cutover with application writes paused.
export async function prepareTarget(db) {
  await topology(db);
  if (await db.collection('users').findOne({email:{$in:demoEmails}},{projection:{_id:1}}))
    throw new Error('DEMO_USERS_PRESENT');
  const flags = await reconcile(db);
  if (Object.values(flags).some(Boolean)) throw new Error('RECONCILIATION_REQUIRED');
  for (const [collection, field] of [['users','email'],['rooms','roomNumber'],['messmenus','day']]) {
    if (!await db.listCollections({name:collection}, {nameOnly:true}).hasNext()) continue;
    const indexes = await db.collection(collection).indexes();
    if (indexes.some(i => i.unique && isDeepStrictEqual(i.key, {[field]:1})))
      throw new Error('LEGACY_GLOBAL_INDEX');
  }
  await normalizePeriods(db);
  await synchronizeReferences(db, true);
  await PG.createIndexes();
  await User.createIndexes();
  await Invoice.createIndexes();
  await Tenant.createIndexes();
  await verifyTarget(db);
  await db.collection('schemaVersions').updateOne({_id:'pg-ledger-v1'},
    {$setOnInsert:{preparedAt:new Date()}}, {upsert:true});
}

export async function normalizePeriods(db) {
  const invoices=db.collection('invoices');
  const updates=[];
  const seen=new Set();
  for await (const row of invoices.find({status:{$ne:'cancelled'}},{projection:{tenantId:1,month:1,period:1}})) {
    const value=period(row.month || '');
    if (!value || row.month==='Current Month' || (row.period != null && row.period!==value))
      throw new Error('INVALID_PERIOD');
    const key=String(row.tenantId)+'/'+value;
    if (seen.has(key)) throw new Error('DUPLICATE_PERIOD');
    seen.add(key);
    if (row.period == null) updates.push({updateOne:{
      filter:{_id:row._id,period:null,month:row.month},update:{$set:{period:value}}
    }});
  }
  if (updates.length) {
    const result=await invoices.bulkWrite(updates);
    if(result.modifiedCount!==updates.length) throw new Error('CONCURRENT_CHANGE');
  }
  return updates.length;
}
