import assert from 'node:assert/strict';

const routes = {
  public: ['home','login','register','register?mode=owner','unauthorized'],
  admin: 'dashboard rooms tenants invoices expenses complaints notices mess visitors reports settings staff-management profile notifications my-tasks'.split(' '),
  staff: 'dashboard rooms tenants invoices complaints notices mess visitors settings profile notifications my-tasks'.split(' '),
  tenant: 'dashboard invoices complaints notices mess settings profile notifications'.split(' '),
};

const dialogs = {
  rooms: ['Add New Room', /^Edit Room /, /^Delete Room /],
  tenants: ['Onboard Tenant', /^Edit Example Tenant/, /^Check.?Out$/i],
  invoices: ['Batch Generate', 'Single Invoice', 'Record Payment', 'Review Proof'],
  expenses: ['Log Expense'],
  complaints: ['Raise Complaint', 'Assign Staff', 'Mark Resolved'],
  notices: ['Broadcast Notice'],
  mess: ['Edit Menu'],
  visitors: ['Check-In Visitor'],
  'staff-management': ['Add Staff Member'],
};

const panel = '[role=dialog][aria-modal=true]';
const button = (root,name) => root.getByRole('button',{name,exact:typeof name==='string'}).first();

export async function checkControls(browser, origin, users) {
  assert.equal(new URL(origin).hostname, '127.0.0.1');
  if (process.argv.includes('--actions')) {
    const {checkActions} = await import('./form-actions.mjs');
    return checkActions(browser, origin);
  }
  const failures = [];
  async function device(width) {
    const touch = width < 600;
    const activate = el => touch ? el.tap() : el.click();
    let state;
    const totals = {routes:0, dialogs:0, fields:0, buttons:0, targets:0, tabs:0};
    function issue(message) {
      const error = width+' '+state+' '+message;
      console.log('ISSUE',error);
      failures.push(error);
    }
    async function check(name, run) {
      try { await run(); } catch(e) {issue(name+' '+e.message.split('\n')[0].slice(0,180));}
    }

    async function inspect(page,root) {
      const audit = await root.evaluate(el=>{
        const visible = n => n.checkVisibility() && n.getBoundingClientRect().width>0;
        const buttons = [...el.querySelectorAll('button,[role=button]')].filter(visible);
        const labels = [...el.querySelectorAll('label[for]')].filter(visible);
        return {
          buttons:buttons.length,
          broken:labels.filter(label=>!label.control).map(n=>n.innerText),
          unnamed:buttons.filter(n=>!(n.innerText.trim()||n.ariaLabel||n.title||n.getAttribute('aria-labelledby'))).length,
          nested:el.querySelectorAll('a button,button button,[role=button] button').length,
          missing:buttons.filter(b=>b.getAttribute('type')==='submit'&&!b.form).length,
        };
      });
      totals.buttons += audit.buttons;
      for (const key of ['broken','unnamed','nested','missing']) {
        if (Number(audit[key])>0 || audit[key].length) issue(key+' '+audit[key]);
      }
      // Check hit targets without triggering a save or a destructive action.
      const checked = new Set();
      for (const target of await root.locator('button:enabled:visible').all()) {
        const name = await target.evaluate(el => el.ariaLabel || el.title || el.innerText.trim());
        if (checked.has(name)) continue;
        checked.add(name);
        await check('hit target '+name, async () => {
          if (touch) await target.tap({trial:true,timeout:1700});
          else await target.click({trial:true,timeout:1700});
          totals.targets++;
        });
      }
      const fields = root.locator('input:visible:enabled:not([readonly]),textarea:visible:enabled:not([readonly]),select:visible:enabled');
      for (const field of await fields.all()) {
        const info = await field.evaluate(el=>({
          type:el.type, old:el.value, max:el.maxLength, label:el.labels?.[0]?.innerText||el.ariaLabel||el.placeholder,
          options:el.options ? [...el.options].filter(o=>!o.disabled).map(o=>o.value) : [],
        }));
        const {type,old,label} = info;
        totals.fields++;
        await check(label || type,async()=>{
          if (type==='select-one') {
            // Priority selectors persist immediately. Test the focus path without altering tickets.
            if (!label?.startsWith('Priority for ')) {
              const other=info.options.find(v=>v!==old && v);
              if (other) {
                await field.selectOption(other);
                assert.equal(await field.inputValue(),other);
                await field.selectOption(old);
              }
            }
            return;
          }
          if (type==='checkbox' || type==='radio') {
            const before=await field.isChecked();
            await activate(field);
            assert.equal(await field.isChecked(), type==='radio' || !before);
            if (type==='checkbox') await activate(field);
            return;
          }
          if (['date','time'].includes(type)) {
            const value=type==='date'?'2027-02-20':'10:35';
            await field.fill(value);
            assert.equal(await field.inputValue(),value);
            await field.fill(old);
            return;
          }
          if(type==='file') return;
          await activate(field);
          if (type==='number') await page.keyboard.press('Control+a');
          else await field.selectText();
          await page.keyboard.press('Backspace');
          if (await field.inputValue()!=='') issue('cannot clear '+label);
          const sample = type==='number'?'12':type==='tel'?'9123456789':type==='email'?'test@example.com':/PG Code/i.test(label)?'TEST01':'Alpha789';
          const text = info.max>0 ? sample.slice(0,info.max) : sample;
          await page.keyboard.type(text[0]);
          assert.ok(await field.evaluate(el=>el===document.activeElement),'lost focus');
          await page.keyboard.type(text.slice(1));
          assert.ok(await field.evaluate(el=>el===document.activeElement),'lost focus');
          assert.equal((await field.inputValue()).toUpperCase(),text.toUpperCase());
          await field.fill(old);
        });
      }
    }

    for (const [role, paths] of Object.entries(routes)) {
      const page = await browser.newPage({viewport:{width,height:touch?780:900},hasTouch:touch,isMobile:touch});
      page.setDefaultTimeout(6500);
      page.setDefaultNavigationTimeout(16000);
      page.on('pageerror',err=>issue(err.message));
      if (users[role]) await page.addInitScript(data=>{
        localStorage.setItem('pg_user_data',JSON.stringify(data));
        localStorage.setItem('pg_auth_token',data.token);
      },users[role]);
      for (const path of paths) {
        state=role+'/'+path;
        const url = origin+'/'+path;
        await check('route',async()=>{
          await page.goto(url,{waitUntil:'networkidle'});
          assert.equal(page.url(),url);
          totals.routes++;
          if (users[role]) {
            for (const size of touch ? [320,390] : [1024,1366]) {
              await page.setViewportSize({width:size,height:touch ? 780 : 900});
              const overflow=await page.locator('main').evaluate(main=>main.scrollWidth-main.clientWidth);
              if (overflow>1) issue('layout overflow '+overflow+'px at '+size);
            }
          }
          await inspect(page,page.locator('body'));
          const actions = role==='admin' ? dialogs[path] || [] : role==='tenant' && path==='invoices' ? ['Pay & Submit Proof'] : role==='tenant'&&path==='mess' ? ['Change Plan'] : [];
          for (const action of actions) {
            state=role+'/'+path+'/'+action;
            await check('dialog',async()=>{
              const opener=button(page,action);
              await activate(opener);
              const modal=page.locator(panel);
              await modal.waitFor();
              totals.dialogs++;
              await page.keyboard.press('Shift+Tab');
              assert.ok(await modal.evaluate(el=>el.contains(document.activeElement)),'Tab escaped the dialog');
              await page.keyboard.press('Tab');
              if (action==='Review Proof') {
                await activate(button(modal,'Inspect full-size payment screenshot'));
                await page.keyboard.press('Escape');
                await page.getByLabel('Payment screenshot preview').waitFor({state:'hidden'});
                await activate(button(modal,'Reject'));
              }
              if (action==='Pay & Submit Proof') {
                for (const mode of ['Cash','Bank Transfer','Card','UPI']) {
                  const choice=button(modal,mode);
                  await activate(choice);
                  assert.equal(await choice.getAttribute('aria-pressed'),'true');
                }
                await modal.locator('input[type=file]').setInputFiles({
                  name:'test.png',mimeType:'image/png',buffer:await page.screenshot()
                });
                await activate(button(modal,'Enlarge payment screenshot'));
                await activate(button(page,'Close fullscreen image'));
                await activate(button(modal,'Remove'));
              }
              if (action==='Batch Generate'||action==='Single Invoice') {
                const picker=button(modal,/billing month/i);
                await activate(picker);
                await activate(button(modal,'Next year'));
                await page.keyboard.press('Escape');
                await page.getByLabel('Choose month and year').waitFor({state:'hidden'});
                assert.ok(await picker.evaluate(el=>el===document.activeElement),'month picker focus lost');
                await activate(picker);
                await activate(button(modal,'Previous year'));
                await activate(button(modal,/^March /));
                await page.getByLabel('Choose month and year').waitFor({state:'hidden'});
                assert.match(await picker.innerText(), /Mar/);
              }
              await inspect(page,modal);
              await page.keyboard.press('Escape');
              await modal.waitFor({state:'detached'});
              assert.ok(await opener.evaluate(el=>el===document.activeElement),'focus not returned');
            });
            if (await page.locator(panel).count()) await page.goto(url,{waitUntil:'networkidle'});
          }
          state=role+'/'+path;
          // Exercise status filters before switching to views that hide them.
          for (const tab of (await page.getByRole('tab').all()).reverse()) {
            await check('tab',async()=>{
              await activate(tab);
              assert.equal(await tab.getAttribute('aria-selected'),'true');
              totals.tabs++;
            });
          }
        });
      }
      await page.close();
      console.log('CHECKED',width,role,JSON.stringify(totals));
    }
  }
  await Promise.all([device(1366),device(390)]);
  assert.equal(failures.length,0,'Control issues found. See ISSUE lines.');
}
