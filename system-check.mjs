import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import {chromium} from 'playwright';
import {checkPublicUI, checkDialogTyping} from './ui-check.mjs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const requireServer = createRequire(new URL('./server/package.json',import.meta.url));
const mongoose = requireServer('mongoose');
const express = requireServer('express');
const request = requireServer('supertest');
process.env.NODE_ENV='test';
process.env.JWT_SECRET=randomUUID();
process.env.GEMINI_API_KEY='';
process.env.REMOTE_AI_ENABLED='false';
const db = await MongoMemoryReplSet.create({replSet:{count:1}});
let browser, http;
async function run() {
 process.env.MONGO_URI=db.getUri('scratch');
 const site=express();
 if(process.argv.includes('--browser')){
  http=site.listen(0,'127.0.0.1');
  await new Promise(ok=>http.once('listening',ok));
  process.env.CLIENT_URL='http://127.0.0.1:'+http.address().port;
 }
 const {default:app}=await import('./server/src/server.js');
 await mongoose.connect(process.env.MONGO_URI);
 await Promise.all(Object.values(mongoose.models).map(m=>m.init()));
 const {PG,User,Room,Tenant,Invoice,Notification}=mongoose.models;
 const password=randomUUID();
 const pg=await PG.create({name:'Test StayDesk PG',code:'TEST01',memberSeq:3});
 const admin=await User.create({pgId:pg._id,pgCode:'TEST01',memberId:'TEST01-A001',name:'Test Admin',role:'admin',email:'admin@example.com',password});
 const staff=await User.create({pgId:pg._id,pgCode:'TEST01',memberId:'TEST01-S002',name:'Test Staff',role:'staff',email:'staff@example.com',password});
 const token = user=>requireServer('jsonwebtoken').sign({id:user._id,role:user.role,pgId:user.pgId,pgCode:user.pgCode},process.env.JWT_SECRET);
 async function call(path,method='get',body,user=admin,status=200){
  const r=await request(app)[method]('/api/'+path).set('Authorization','Bearer '+token(user)).send(body);
  if(!status) assert.ok([200,400,409].includes(r.status),path+' '+r.status);
  if(status) assert.equal(r.status,status,path+' '+r.body.message);
  return r.body.data;
 }
 const room=await Room.create({pgId:pg._id,roomNumber:'101',floor:1,type:'single',capacity:1,rent:8000,beds:[{bedNumber:'Bed A'}]});
 const resident={name:'Example Tenant',email:'tenant@example.com',phone:'1234567890',roomId:String(room._id),password};
 await call('tenants','post',resident,admin,201);
 const tenant=await User.findOne({email:resident.email});
 const stay=await Tenant.findOne({userId:tenant._id});
 await call('tenants/'+stay.id,'put',{status:'checked-out'},admin,400);
 await call('rooms/'+room.id,'put',{roomNumber:'102'});
 assert.equal((await User.findById(tenant.id)).roomNumber,'102');
 const bill={tenantId:tenant.id,baseRent:8000,month:'January 2026',dueDate:'2026-01-10'};
 const inv=await call('invoices','post',bill,admin,201);
 const path='invoices/'+inv._id;
 const proof={paymentMode:'UPI',transactionId:'ref1',amountPaid:2000,screenshotUrl:'data:image/png;base64,dGVzdA=='};
 await call(path+'/submit-proof','post',proof,tenant,400);
 const cash={amountPaid:3000,paymentMode:'Cash',requestId:'first'};
 const originalBulk=Notification.bulkWrite;
 Notification.bulkWrite=async()=>{throw new Error('Simulated outage')};
 await call(path+'/pay','patch',cash,staff,403);
 await call(path+'/pay','patch',cash,admin);
 Notification.bulkWrite=originalBulk;
 assert.equal(await mongoose.models.Outbox.countDocuments(),1);
 await call('notifications');
 assert.equal(await mongoose.models.Outbox.countDocuments(),0);
 console.log('PASS notification failure recovery');
 await call(path+'/pay','patch',cash,admin,400);
 assert.equal((await call('reports/financial')).totalRevenue,3000);
 const answer=await request(app).post('/api/ai/chat').set('Authorization','Bearer '+token(tenant)).send({message:'What is my rent balance?'});
 assert.match(answer.body.reply,/5,?000/);
 console.log('PASS local AI rent balance');
 assert.equal((await call('dashboard/stats','get',undefined,tenant)).invoiceSummary.totalPending,5000);
 await call(path+'/submit-proof','post',{...proof,amountPaid:5000},tenant);
 await call(path+'/review-proof','patch',{action:'approve'},staff,403);
 const reviews=await Promise.all([1,2].map(()=>call(path+'/review-proof','patch',{action:'approve'},admin,0)));
 assert.equal(reviews.filter(Boolean).length,1);
 const settled=await Invoice.findById(inv._id);
 assert.equal(settled.payments.length,2);
 assert.equal(settled.paidPaise,800000);
 await call(path,'delete',undefined,admin,409);
 await call('reports/financial','get',undefined,tenant,403);
 assert.equal((await call('reports/financial')).totalRevenue,8000);
 await Promise.all([1,2].map(()=>call('invoices/generate-monthly','post',{month:'February 2026'},admin,201)));
 assert.equal(await Invoice.countDocuments({period:'2026-02'}),1);
 await call('tenants/'+stay.id+'/checkout','post',{});
 await call('tenants/'+stay.id+'/checkout','post',{});
 await call('tenants','post',resident,admin,201);
 await call('tenants/'+stay.id,'delete');
 assert.equal((await User.findById(tenant.id)).isActive,true);
 assert.equal((await Room.findById(room.id)).occupiedBeds,1);
 console.log('PASS billing, concurrent reviews, batch, checkout, re-entry, rename');
 await Notification.insertMany(Array.from({length:105},(_,i)=>({pgId:pg._id,recipient:admin.id,title:'Notice '+i,message:'Message'})));
 assert.ok((await call('notifications?page=2&limit=100')).length>=5);
 const {reconcile}=await import('./server/src/utils/reconcile.js');
 assert.ok(Object.values(await reconcile(mongoose.connection.db)).every(n=>n===0));
 console.log('PASS read-only reconciliation');
 const shared={pgId:pg._id,tenantId:tenant.id,tenantName:'Example Tenant',roomNumber:'102'};
 await mongoose.models.Visitor.insertMany(Array.from({length:101},(_,i)=>({...shared,name:'Guest, '+i,phone:'1234567890'})));
 await mongoose.models.Complaint.insertMany(Array.from({length:101},(_,i)=>({...shared,ticketNumber:'issue-'+i,title:'Issue '+i,description:'Test repair'})));
 const archived=await mongoose.models.Visitor.findOne();
 await call('visitors/'+archived.id,'delete');
 assert.equal(await mongoose.models.Visitor.countDocuments(),100);
 assert.ok(await mongoose.models.Visitor.collection.findOne({_id:archived._id,archivedAt:{$ne:null}}));
 await mongoose.models.Visitor.create({...shared,name:'Last guest',phone:'1234567890'});
 const detail=await call('reports/financial');
 const overview=await call('reports/financial?view=dashboard');
 assert.deepEqual(Object.keys(overview),['monthlyBreakdown']);
 for (const period of detail.monthlyBreakdown) {
  const row=overview.monthlyBreakdown.find(r=>r.month===period.month);
  assert.equal(row.revenue,period.revenue);
  assert.equal(row.expenses,period.expenses);
 }
 assert.equal(overview.monthlyBreakdown.reduce((sum,r)=>sum+(r.pending||0),0),(await call('dashboard/stats')).financials.pendingDues);
 await call('reports/financial?view=dashboard','get',undefined,staff,403);
 await call('reports/financial?view=dashboard','get',undefined,tenant,403);
 console.log('PASS dashboard monthly receipts, expenses, dues and role permissions');
 assert.equal(detail.invoices.reduce((sum,row)=>sum+row.received,0),detail.totalRevenue);
 if(process.argv.includes('--browser')){
  site.use('/api',(req,res)=>{req.url='/api'+req.url;app(req,res)});
  site.use(express.static('client/dist'));
  site.get('*',(req,res)=>res.sendFile(resolve('client/dist/index.html')));
  browser=await chromium.launch({...(process.env.CI ? {} : {channel:'chrome'}),headless:true});
  if (process.argv.includes('--controls') || process.argv.includes('--dashboard')) {
    const {checkControls}=await import('./controls-check.mjs');
    const users = Object.fromEntries([admin,tenant,staff].map(u=>[u.role,{...u.toJSON(),token:token(u)}]));
    await call('mess/menu/seed-template','post',{},admin,201);
    await Room.create({pgId:pg._id,roomNumber:'204',floor:2,type:'single',capacity:1,rent:5000,beds:[{bedNumber:'Bed A'}]});
    const pending=await call('invoices','post',{...bill,month:'March 2026'},admin,201);
    await call('invoices/'+pending._id+'/submit-proof','post',{...proof,transactionId:'ui-check-02',amountPaid:8000},tenant);
    if (process.argv.includes('--dashboard')) {
      const {checkDashboards} = await import('./dashboard-check.mjs');
      return checkDashboards(browser,'http://127.0.0.1:'+http.address().port,users);
    }
    await checkControls(browser,'http://127.0.0.1:'+http.address().port,users);
    return;
  }
  const errors=[];
  const capture = process.argv.includes('--capture');
  await checkPublicUI(browser, 'http://127.0.0.1:' + http.address().port, capture);
  for(const [user,routes] of [[admin,'dashboard rooms tenants invoices expenses complaints notices mess visitors reports settings staff-management profile notifications'],[staff,'dashboard my-tasks'],[tenant,'dashboard invoices complaints mess profile']]){
   const page=await browser.newPage({viewport:{width:user===tenant?390:1366,height:850}});
   await page.addInitScript(data=>{localStorage.setItem('pg_auth_token',data.token);localStorage.setItem('pg_user_data',JSON.stringify(data));},{...user.toJSON(),token:token(user)});
   page.on('pageerror',err=>errors.push(err.message));
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
   for(const route of routes.split(' ')){
    await page.goto('http://127.0.0.1:'+http.address().port+'/'+route,{waitUntil:'networkidle'});
    assert.ok(page.url().endsWith('/'+route),page.url());
    assert.ok((await page.locator('body').innerText()).length>60,route);
    if (capture && ['dashboard','rooms','invoices'].includes(route)) {
      await page.screenshot({path:'../'+user.role+route+'.png',animations:'disabled'});
    }
    for (const width of [320, 390, 768, 1024, user===tenant ? 390 : 1366]) {
      await page.setViewportSize({width, height:850});
      const overflow = await page.locator('main').evaluate(el=>el.scrollWidth-el.clientWidth);
      assert.ok(overflow <= 1, user.role + ' ' + route + ' overflow at ' + width);
      const clipped = await page.locator('.status-filters').evaluateAll(groups =>
        groups.some(group => group.scrollWidth > group.clientWidth + 1));
      assert.ok(!clipped, route + ' clipped filters at ' + width);
      if (capture && user===admin && width===320 && ['dashboard','rooms','invoices'].includes(route)) {
        await page.screenshot({path:'../small-'+route+'.png',animations:'disabled'});
      }
    }
    if (user===admin) await checkDialogTyping(page, route);
    async function download(button) {
      const [file]=await Promise.all([page.waitForEvent('download',{timeout:10000}),button.click()]);
      assert.equal(await file.failure(),null);
      const bytes=await (await import('node:fs/promises')).readFile(await file.path());
      if(file.suggestedFilename().endsWith('.pdf')) assert.equal(bytes.subarray(0,4).toString(),'%PDF');
      return bytes.toString();
    }
    if(route==='invoices' && user===admin) await download(page.getByTitle('Download Official PDF Receipt').first());
    if(route==='reports'){
      await download(page.getByText('Download PDF Report'));
      for(const tab of ['Maintenance & SLA Tickets','Security & Gate Register']){
        await page.getByText(tab,{exact:true}).click();
        const csv=await download(page.getByText('Export CSV'));
        assert.equal(csv.split(/\r?\n/).length,102);
      }
      console.log('PASS receipt PDF, report PDF and two 101-row CSV exports');
    }
   }
   await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS browser smoke tests');
 }
 const current=await Tenant.findOne({status:'active'});
 await call('tenants/'+current.id,'put',{status:'notice-period'});
 await call('tenants/'+current.id,'delete');
 assert.equal((await Room.findById(room.id)).occupiedBeds,0);
 console.log('PASS notice-period archive');
 const applicants=['one','two'].map(name=>({...resident,email:name+'@example.com'}));
 const result=await Promise.all(applicants.map(data=>request(app).post('/api/tenants').set('Authorization','Bearer '+token(admin)).send(data)));
 assert.equal(result.filter(r=>r.status===201).length,1);
 assert.equal(await Tenant.countDocuments({status:'active'}),1);
 assert.equal(await User.countDocuments({email:{$in:applicants.map(a=>a.email)}}),1);
 console.log('PASS competing check-ins and transaction rollback');
 await Invoice.insertMany(Array.from({length:999},(_,i)=>({...shared,invoiceNumber:'sample-'+i,month:'Sample '+i,baseRent:10,totalAmount:10,dueDate:new Date()})));
 await mongoose.models.Expense.insertMany(Array.from({length:1001},()=>({
   pgId:pg._id,category:'other',description:'Pagination fixture',amount:1
 })));
 const full=await call('reports/financial');
 const tail=await call('reports/financial?page=2');
 assert.equal(full.pagination.pages,2);
 for(const [key,count] of [['invoices','invoiceCount'],['expenses','expenseCount']]) {
   const rows=[...full[key],...tail[key]];
   assert.equal(new Set(rows.map(r=>r._id)).size,full.pagination[count]);
   assert.equal(rows.length,full.pagination[count]);
 }
 assert.equal(full.pagination.invoiceCount,1001);
 assert.equal(full.pagination.expenseCount,1001);
 assert.equal(full.totalExpenses,1001);
 assert.equal(full.invoices.length,1000);
 assert.equal((await reconcile(mongoose.connection.db)).unknownPeriod,999);
 console.log('PASS 1001 invoices and expenses');
 if (browser) {
   const page=await browser.newPage();
   await page.addInitScript(data=>{
     localStorage.setItem('pg_auth_token',data.token);
     localStorage.setItem('pg_user_data',JSON.stringify({...data,pgId:'old-property'}));
   },{...admin.toJSON(),token:token(admin)});
   let releaseOld, started;
   const oldPending=new Promise(resolve=>{releaseOld=resolve});
   const requested=new Promise(resolve=>{started=resolve});
   let first=true;
   await page.route('**/api/auth/me',async route=>{await requested; await route.continue()});
   await page.route('**/api/settings',async route=>{
     const stale=first;
     first=false;
     if(stale){started(); await oldPending}
     await route.fulfill({json:{success:true,data:{hostelName:stale?'Old Property':'Current Property'}}});
   });
   await page.goto('http://127.0.0.1:'+http.address().port+'/reports',{waitUntil:'domcontentloaded'});
   await page.getByText('Current Property',{exact:true}).first().waitFor({state:'attached',timeout:10000});
   releaseOld();
   for(const label of ['Export CSV','Expenses CSV']){
     const [file]=await Promise.all([page.waitForEvent('download',{timeout:15000}),page.getByText(label,{exact:true}).click()]);
     const csv=await (await import('node:fs/promises')).readFile(await file.path(),'utf8');
     assert.equal(csv.split(/\r?\n/).length,1002);
   }
   assert.equal(await page.getByText('Old Property',{exact:true}).count(),0);
   assert.ok(await page.getByText('Current Property',{exact:true}).count());
   await page.close();
   console.log('PASS stale settings isolation and both full financial CSV downloads');
 }
 const candidates=await Invoice.find({invoiceNumber:/^sample-/}).limit(2);
 const responses=await Promise.all(candidates.map((row,i)=>request(app)
   .patch('/api/invoices/'+row.id+'/pay').set('Authorization','Bearer '+token(admin))
   .send({paymentMode:'UPI',transactionId:i?'Transfer-42':'TRANSFER-42',amountPaid:10})));
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
 assert.equal(await Invoice.countDocuments({paymentKeys:'TRANSFER-42'}),1);
 const payer=await User.findById((await Tenant.findOne({status:'active'})).userId);
 const [proofRow,manualRow]=await Invoice.find({invoiceNumber:/^sample-/,status:'pending'}).limit(2);
 proofRow.tenantId=payer._id;
 await proofRow.save();
 await call('invoices/'+proofRow.id+'/submit-proof','post',{...proof,transactionId:'Review-43',amountPaid:10},payer);
 const race=await Promise.all([
   call('invoices/'+proofRow.id+'/review-proof','patch',{action:'approve'},admin,0),
   call('invoices/'+manualRow.id+'/pay','patch',{paymentMode:'UPI',transactionId:'REVIEW-43',amountPaid:10},admin,0),
 ]);
 assert.equal(race.filter(Boolean).length,1);
 assert.equal(await Invoice.countDocuments({paymentKeys:'REVIEW-43'}),1);
 console.log('PASS concurrent manual and proof transfer uniqueness');
}
try {
 await run();
} finally {
 await browser?.close();
 http?.close();
 await mongoose.disconnect();
 await db.stop();
}
