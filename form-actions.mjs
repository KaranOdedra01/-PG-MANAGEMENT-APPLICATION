import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

// Real submissions, isolated per viewport in the system-check disposable database.
export async function checkActions(browser, origin) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const failures=[];
  async function device(width) {
    const mobile=width<600;
    const code='HOME'+width;
    const uid=width+'@example.com';
    const password=randomUUID();
    const page=await browser.newPage({viewport:{width,height:800},hasTouch:mobile,isMobile:mobile});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>failures.push(e.message));
    const click=el=>mobile?el.tap():el.click();
    const button=(name,root=page)=>root.getByRole('button',{name,exact:typeof name==='string'}).first();
    const press=(name,root)=>click(button(name,root));
    const modal=page.locator('[aria-modal=true]');
    const go=async path=>{await page.goto(origin+'/'+path,{waitUntil:'networkidle',timeout:20000});};
    const fill=async (re,v,root=page)=>root.getByLabel(re).first().fill(v);
    async function write(el,method='POST') {
      const [resp]=await Promise.all([
        page.waitForResponse(r=>r.request().method()===method&&r.url().startsWith(origin+'/api/')),
        click(el)
      ]);
      assert.ok(resp.ok(),method+' '+new URL(resp.url()).pathname+' '+resp.status());
      return (await resp.json()).data;
    }
    const submit=async(method='POST')=>{
      const data=await write(modal.locator('[type=submit]'),method);
      await modal.waitFor({state:'detached'});
      return data;
    };
    async function run(label,fn) {
      try {await fn();console.log('PASS',width,label);}
      catch(e) {
        const msg=label+' '+e.message.split('\n')[0];
        failures.push(msg);
        console.log('ISSUE',width,msg,e.stack.split('\n').filter(l=>l.includes('form-actions.mjs:')).slice(0,3).map(l=>l.split('mjs:')[1]));
      }
    }
    async function register(owner) {
      await go('register'+(owner?'?mode=owner':''));
      if (owner) await fill(/Hostel Name/,'Test Property');
      await fill(/PG Code/,code);
      await fill(/Full Name/,owner?'Test Owner':'Test Resident');
      await fill(/Email Address/,(owner?'owner':'resident')+uid);
      await fill(/^Password/,password);
      await fill(/^Confirm Password/,password);
      await write(page.locator('button[type=submit]'));
      await page.waitForURL(origin+'/dashboard');
    }
    await register(true);
    console.log('PASS',width,'create property');
    await run('global navigation and command search',async()=>{
      await go('dashboard');
      if (mobile) {
        await press('Open navigation menu');
        await press('Close navigation menu');
        assert.ok(await button('Open navigation menu').evaluate(el=>el===document.activeElement));
      } else {
        await press('Collapse sidebar');
        await press('Expand sidebar');
      }
      const opener=button(mobile?'Open quick search':'Open command palette');
      await click(opener);
      await page.keyboard.type('rooms');
      assert.equal(await page.getByLabel('Command search').inputValue(),'rooms');
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'detached'});
      assert.ok(await opener.evaluate(el=>el===document.activeElement));
      await click(opener);
      await page.keyboard.type('rooms');
      await page.keyboard.press('Enter');
      await page.waitForURL(origin+'/rooms');
    });
    await run('room validation, cancel, create, edit and status',async()=>{
      await go('rooms');
      await press('Add New Room');
      await press('Create Room');
      assert.ok(await modal.locator('input:invalid').count());
      await press('Cancel');
      await modal.waitFor({state:'detached'});
      await press('Add New Room');
      await fill(/^Room Number/,'101');
      await fill(/^Monthly Rent/,'8950.75');
      for(const option of await modal.locator('button[aria-pressed]').all()) await click(option);
      await submit();
      await press('Edit Room 101');
      assert.equal(await modal.getByLabel(/^Monthly Rent/).inputValue(),'8950.75');
      await fill(/^Floor Level/,'2');
      await submit('PUT');
      await write(button('Maintenance'),'PATCH');
      await write(button('Set Available'),'PATCH');
    });
    let temporary;
    await run('onboard and edit resident',async()=>{
      await go('tenants');
      await press('Onboard Tenant');
      await fill(/^Full Name/,'Sample Resident');
      await fill(/^Email Address/,'sample'+uid);
      await fill(/^Phone Number/,'9876543210');
      await fill(/^Security Deposit/,'1234.50');
      temporary=(await submit()).temporaryPassword;
      await press('Edit Sample Resident');
      assert.equal(Number(await modal.getByLabel(/^Security Deposit/).inputValue()),1234.5);
      await fill(/^Name$/,'Family Name',modal);
      await submit('PUT');
    });
    await run('check in, check out and archive visitor',async()=>{
      await go('visitors');
      await press('Check-In Visitor');
      await fill(/^Visitor Full Name/,'Test Guest');
      await fill(/^Phone Number/,'9876543210');
      await modal.getByLabel(/^Room Number/).selectOption('101');
      await submit();
      await write(button('Check-Out'),'PATCH');
      await press(/Delete visitor entry/);
      await write(button('Delete Entry',modal),'DELETE');
    });
    await run('expense create, edit, delete',async()=>{
      await go('expenses');
      await press('Log Expense');
      await fill(/^Amount/,'125.75');
      await fill(/^Description/,'Monthly electricity');
      await submit();
      await press('Edit expense');
      await fill(/^Description/,'Monthly lighting');
      await submit('PUT');
      await press('Delete expense');
      await write(button('Delete Expense',modal),'DELETE');
    });
    await run('notice create, edit and delete',async()=>{
      await go('notices');
      await press('Broadcast Notice');
      await fill(/^Announcement Title/,'Test Notice');
      await fill(/^Message/,'Routine maintenance');
      await submit();
      await press(/^Edit notice/);
      await fill(/^Message/,'Updated schedule');
      await submit('PUT');
      await press(/^Delete notice/);
      await write(button('Delete',modal),'DELETE');
    });
    await run('staff provisioning and access toggles',async()=>{
      await go('staff-management');
      await press('Add Staff Member');
      await fill(/^Full Name/,'Test Staff');
      await fill(/^Official Email/,'staff'+uid);
      await submit();
      for(const action of ['Deactivate','Reactivate']) {
        await press(mobile ? action+' Account' : action);
        await write(button(action,modal),'PATCH');
        await modal.waitFor({state:'detached'});
      }
    });
    await run('create, assign, start and resolve complaint',async()=>{
      await go('complaints');
      await press('Raise Complaint');
      await fill(/^Issue Title/,'Leaky tap');
      await fill(/^Room Number/,'101');
      await fill(/^Detailed Description/,'Replace broken seal');
      await submit();
      await go('complaints');
      await press('Assign Staff');
      await modal.waitFor();
      await modal.getByLabel(/^Verified Personnel/).selectOption({index:1});
      await submit('PATCH');
      await go('complaints');
      await write(button('Start Progress'),'PATCH');
      await go('complaints');
      await press('Mark Resolved');
      await fill(/^Resolution Summary/,'Changed seal');
      await submit('PATCH');
    });
    await run('create invoice, record payment, get receipt',async()=>{
      await go('invoices');
      await press('Single Invoice');
      await fill(/^Base Rent/,'1450.25');
      await submit();
      await press('Record Payment');
      await submit('PATCH');
      await go('invoices');
      const [file]=await Promise.all([page.waitForEvent('download'),press('PDF Receipt')]);
      assert.equal(await file.failure(),null);
    });
    await run('menu template and menu edit',async()=>{
      await go('mess');
      await write(button('Load Starter 7-Day Menu'));
      await press('Edit Menu');
      await fill(/^Lunch/,'Dal and rice');
      await submit('PUT');
    });
    await run('settings, rules, discard, save',async()=>{
      await go('settings');
      await fill(/^Tagline/,'Local changes');
      await press('Discard');
      await fill(/^New house rule/,'Test rule');
      await press('Add Rule');
      await page.getByText('Test rule',{exact:true}).waitFor();
      const saved=await write(button('Save All'),'PUT');
      assert.ok(saved.generalRules.includes('Test rule'));
      await go('settings');
      await page.getByText('Test rule',{exact:true}).waitFor();
    });
    await run('profile updates and password toggles',async()=>{
      await go('profile');
      await fill(/^Full Display Name/,'Updated Owner');
      await write(button('Save Profile Changes'),'PATCH');
      for(const name of ['current','new','confirm']) {
        await press('Show '+name+' password');
        await press('Hide '+name+' password');
      }
      await fill(/^Current Password/,password);
      const next=randomUUID();
      await fill(/^New Password/,next);
      await fill(/^Confirm New Password/,next);
      await write(button('Update Password'));
    });
    await run('temporary login and required password change',async()=>{
      assert.ok(temporary);
      await go('login');
      await fill(/^Email Address/,'sample'+uid);
      await fill(/^Password/,temporary);
      await write(button('Sign In to Portal'));
      await modal.waitFor();
      await page.keyboard.press('Escape');
      assert.ok(await modal.isVisible());
      const fields=modal.locator('input');
      for (const [index,value] of [temporary,password,password].entries()) {
        await click(fields.nth(index));
        await page.keyboard.type(value);
        assert.ok(await fields.nth(index).evaluate(el=>el===document.activeElement));
      }
      await submit();
    });
    await run('resident registration',()=>register(false));
    await page.close();
  }
  await Promise.all([device(1366),device(390)]);
  assert.equal(failures.length,0);
}
