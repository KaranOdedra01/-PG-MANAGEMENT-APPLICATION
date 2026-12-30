import assert from 'node:assert/strict';

export async function checkDashboards(browser,origin,users) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');

  const capture=process.argv.includes('--capture');
  const issues=[];
  async function check(role){
    const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>issues.push(role+' '+e.message));
    await page.addInitScript(data=>{
      localStorage.setItem('pg_auth_token',data.token);
      localStorage.setItem('pg_user_data',JSON.stringify(data));
    },users[role]);
    await page.goto(origin+'/dashboard',{waitUntil:'networkidle',timeout:30000});
    await page.locator('.welcome').waitFor();
    const load=await page.evaluate(()=>{
      const resources=performance.getEntriesByType('resource');
      return {js:resources.filter(r=>r.name.endsWith('.js')).reduce((a,r)=>a+r.decodedBodySize,0),
        css:resources.filter(r=>r.name.endsWith('.css')).reduce((a,r)=>a+r.decodedBodySize,0),
        api:resources.filter(r=>r.name.includes('/api/')).reduce((a,r)=>a+r.decodedBodySize,0),
        charts:resources.filter(r=>r.name.includes('/Charts-')).length,
        activities:resources.filter(r=>r.name.includes('dashboard/activities')).length};
    });
    console.log('LOAD',role,load);
    assert.equal(load.charts,0);
    assert.equal(load.activities,role==='admin'?1:0);
    await page.locator('.overview .metric').first().waitFor();
    for(const [width,height] of [[1366,768],[1024,768],[768,1024],[390,844],[360,740],[320,568],[844,390]]){
      await page.setViewportSize({width,height});
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))});
      if(capture&&[320,390,1366].includes(width)) await page.screenshot({path:'../'+'new'+role+width+'.png',animations:'disabled'});
      const check=async selector=>{
        const box=await page.locator(selector).first().boundingBox();
        if(!box || box.x< -1 || box.y< -1 || box.x+box.width>width+1 || box.y+box.height>height+1)
          issues.push(role+' '+width+' '+selector+' '+JSON.stringify(box));
      };
      const tooWide=await page.evaluate(()=>[...document.querySelectorAll('main,header,.welcome,.metric,.inventory-detail,main button,main a')].filter(el=>el.scrollWidth>el.clientWidth+2&&el.clientWidth>0).map(el=>el.tagName+' '+el.innerText.slice(0,15)));
      if(tooWide.length) issues.push(role+' '+width+' overflow '+tooWide.join(','));
      if([1366,390,320,844].includes(width)){
        const bell=page.locator('header button[aria-label^="Notifications"]');
        await bell.tap();
        await page.locator('header h4').waitFor();
        await page.waitForTimeout(280);
        await check('header .shadow-popover');
        await page.keyboard.press('Escape');
        await page.locator('header .shadow-popover').waitFor({state:'detached'});
        assert.ok(await bell.evaluate(el=>el===document.activeElement));
        const account=page.getByRole('button',{name:'Account menu'});
        await account.tap();
        await page.locator('.account-panel').waitFor();
        await page.waitForTimeout(240);
        await check('.account-panel');
        await page.keyboard.press('Escape');
        await page.locator('.account-panel').waitFor({state:'detached'});
        assert.ok(await account.evaluate(el=>el===document.activeElement));
        if (height>=568) {
          const last=await page.locator('.overview .metric').last().boundingBox();
          assert.ok(last.y+last.height<=height,role+' metrics below fold at '+width);
        }
        if (width===844 || width===320) {
          await page.getByLabel('Open quick search').tap();
          await page.getByLabel('Command search').waitFor();
          await page.waitForTimeout(350);
          await check('[aria-label="Command palette"]');
          await page.keyboard.press('Escape');
          await page.getByLabel('Command search').waitFor({state:'detached'});
        }
      }
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.locator('.metric').first().evaluate(el=>getComputedStyle(el).animationName==='none'));
    await page.getByLabel('Switch to dark mode').tap();
    await page.locator('html.dark').waitFor();
    await page.getByRole('button',{name:'Refresh'}).tap();
    await page.waitForLoadState('networkidle');
    if (capture) await page.screenshot({path:'../dark-'+role+'.png',animations:'disabled'});
    if (role==='admin') {
      const buttons=page.locator('.periods button');
      const select=page.getByLabel('Cashflow month');
      await buttons.first().tap();
      assert.equal(await buttons.first().getAttribute('aria-pressed'),'true');
      assert.equal(await select.inputValue(),'2026-02');
      await select.selectOption('2026-03');
      assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'true');
    }
    const jumps=role==='admin' ? ['Onboard Tenant','Post Notice'] : role==='tenant' ? ['Raise a ticket'] : [];
    for(const width of [390,1366]){
      await page.setViewportSize({width,height:800});
      const activate=el=>width===390?el.tap():el.click();
      for(const name of jumps){
        const link=page.getByRole('link',{name,exact:true});
        await activate(link);
        const dialog=page.getByRole('dialog');
        await dialog.waitFor();
        const field=dialog.locator('input[type=text],input:not([type]),textarea').first();
        await activate(field);
        await page.keyboard.type('Check typing');
        assert.ok(await field.evaluate(el=>el===document.activeElement),'Lost focus from '+name);
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'detached'});
        await page.goto(origin+'/dashboard',{waitUntil:'networkidle'});
      }
      if(role==='staff'){
        const task=page.locator('.task-row').first();
        const destination=await task.getAttribute('href');
        await activate(task);
        await page.waitForURL(origin+destination);
        await page.locator('main input').first().waitFor();
        assert.equal(await page.locator('main input').first().inputValue(),new URL(origin+destination).searchParams.get('search'));
        await page.goto(origin+'/dashboard',{waitUntil:'networkidle'});
      }
    }
    const destinations=await page.locator('.rail nav a').evaluateAll(links=>links.map(link=>link.pathname));
    for(const path of await page.locator('.dashboard a').evaluateAll(links=>links.map(link=>link.pathname))) {
      assert.ok(destinations.includes(path),role+' invalid shortcut '+path);
    }
    console.log('PASS',role,'dashboard layouts, menus, reduced motion and shortcuts');
    if(role==='admin') {
      const months=Array.from({length:8},(_,index)=>({month:'2025-0'+(index+1),revenue:index*1000,expenses:500}));
      await page.route('**/reports/financial?view=dashboard',route=>route.fulfill({json:{success:true,data:{monthlyBreakdown:months}}}));
      await page.setViewportSize({width:320,height:568});
      await page.reload({waitUntil:'networkidle'});
      const bars=page.locator('.periods button');
      assert.equal(await bars.count(),6);
      const labels=await bars.allTextContents();
      await bars.first().tap();
      assert.deepEqual(await bars.allTextContents(),labels);
      await page.getByLabel('Cashflow month').selectOption('2025-01');
      assert.equal(await bars.count(),2);
    }
    await page.close();
  }
  for(const role of ['admin','staff','tenant']) await check(role);
  for(const issue of issues) console.log('ISSUE',issue);
  assert.equal(issues.length,0);
}
