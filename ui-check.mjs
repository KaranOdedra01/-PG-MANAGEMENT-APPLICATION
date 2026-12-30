import assert from 'node:assert/strict';

const dialogChecks = {
  tenants: ['Onboard Tenant', [/^Full Name/, 'Test Resident'], [/^Email Address/, 'test@example.com'], [/^Phone Number/, '9876543210']],
  rooms: ['Add New Room', [/^Room Number/, '204A']],
  expenses: ['Log Expense', [/^Amount/, '123.45'], [/^Description/, 'Monthly electricity bill']],
  notices: ['Broadcast Notice', [/^Announcement Title/, 'Test notice'], [/^Message/, 'Maintenance tomorrow.']],
};

export async function checkDialogTyping(page, route) {
  if (!Object.hasOwn(dialogChecks, route)) return;
  const [action, ...fields] = dialogChecks[route];
  const opener = page.getByRole('button', {name: action, exact: true}).first();
  await opener.click();
  const dialog = page.getByRole('dialog');
  for (const [label, value] of fields) {
    const field = dialog.getByLabel(label);
    // Real keyboard events expose focus loss that a single fill() would hide.
    await field.click();
    await page.keyboard.type(value[0]);
    const focused = await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.tagName);
    assert.ok(await field.evaluate(el => el === document.activeElement), route + ' lost focus to ' + focused);
    await page.keyboard.type(value.slice(1));
    assert.equal(await field.inputValue(), value);
    assert.ok(await field.evaluate(el => el === document.activeElement));
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.ok(await opener.evaluate(el => el === document.activeElement), route + ' did not restore focus');
  console.log('PASS typing and Escape in ' + route);
}

async function checkRegistration(page, width) {
  const tabs = page.getByRole('tablist');
  const owner = page.getByRole('tab',{name:'Create New PG'});
  const resident = page.getByRole('tab',{name:'Join Existing PG'});
  const email = page.getByLabel(/Email Address/);
  const height = ({320:568,390:740,768:1024,1366:720})[width];
  await page.setViewportSize({width,height});
  await resident.click();
  await email.fill('register@example.com');
  const start = await tabs.boundingBox();
  async function fit(tab) {
    await tab.and(page.locator('[aria-selected=true]')).waitFor();
    assert.ok(Math.abs((await tabs.boundingBox()).y-start.y)<2, 'Tab bar moved at '+width);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'Form taller than '+height);
    assert.equal(await email.inputValue(),'register@example.com');
  }
  await fit(resident);
  if (width<768) {
    const session=await page.context().newCDPSession(page);
    async function swipe(from,to,dy=0) {
      const point = (x,y) => [{x:Math.round(x*width),y:Math.round(start.y+start.height+22+y)}];
      const send = (type,touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',point(from,0));
      await send('touchMove',point((from+to)/2,dy/2));
      await send('touchMove',point(to,dy));
      await send('touchEnd',[]);
    }
    await swipe(.75,.68,72);
    await fit(resident);
    await swipe(.8,.2);
    await page.getByLabel(/Hostel Name/).waitFor();
    await fit(owner);
    await page.getByLabel(/Custom PG Code/).fill('TEST99');
    await swipe(.2,.8);
    await page.getByLabel(/^PG Code/).waitFor();
    assert.equal(await page.getByLabel(/^PG Code/).inputValue(),'');
    await fit(resident);
    await session.detach();
  } else {
    await resident.press('ArrowRight');
    await fit(owner);
    await owner.press('ArrowLeft');
    await fit(resident);
  }
  await owner.click();
  await fit(owner);
  if (width<768) assert.equal(await page.getByLabel(/Custom PG Code/).inputValue(),'TEST99');
  const delay = await tabs.evaluate(el=>getComputedStyle(el,'::before').transitionDelay);
  assert.equal(delay==='0s',width===320);
}

export async function checkPublicUI(browser, origin, capture = false) {
  const errors = [];
  for (const width of [1366, 768, 390, 320]) {
    const mobile = width < 768;
    const page = await browser.newPage({
      viewport: { width, height: 860 },
      hasTouch: mobile,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => {
      if (res.status() >= 400 || res.url().includes('/auth/demo-accounts')) errors.push(res.url());
    });
    const check = async name => {
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (name === 'home' || name === 'night') {
        const ratios = await page.evaluate(() => {
          const luminance = color => color.match(/\d+/g).slice(0,3).reduce((sum, n, i) => {
            const c = n / 255;
            return sum + [0.2126,0.7152,0.0722][i] * (c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4);
          }, 0);
          const sky = getComputedStyle(document.querySelector('.intro')).backgroundColor;
          return ['h1','h1 em','.pitch p','.start','.entry','.join'].map(selector => {
            const style = getComputedStyle(document.querySelector(selector));
            const fg = luminance(style.color);
            const bg = luminance(style.backgroundColor === 'rgba(0, 0, 0, 0)' ? sky : style.backgroundColor);
            return (Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
          });
        });
        assert.ok(Math.min(...ratios) >= 4.5, 'Contrast ' + ratios);
      }
      if (capture && [1366,390].includes(width)) {
        await page.screenshot({ path: '../' + name + width + '.png', animations:'disabled' });
      }
      assert.ok(overflow <= 1, name + ' overflow at ' + width + ': ' + overflow);
    };
    await page.goto(origin + '/home');
    await page.getByRole('heading', {level:1}).waitFor();
    await check('home');
    const motion = page.locator('.clouds');
    if (width === 320) {
      assert.equal(await motion.evaluate(el=>getComputedStyle(el).animationName), 'none');
    } else {
      await page.getByRole('button',{name:'Pause animation'}).click();
      assert.equal(await motion.evaluate(el=>getComputedStyle(el).animationPlayState), 'paused');
      await page.getByRole('button',{name:'Play animation'}).click();
    }
    await page.locator('#features').evaluate(el=>el.scrollIntoView({behavior:'instant'}));
    await page.locator('#features .sample.arrived').waitFor();
    const animation = await page.locator('#features .sample').evaluate(el=>getComputedStyle(el).animationName);
    assert.equal(animation==='none',width===320);
    await page.getByRole('button',{name:'Residents'}).click();
    await page.getByText('My stay',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Staff'}).click();
    await page.getByText('My tasks',{exact:true}).waitFor();
    await page.locator('summary').first().click();
    assert.equal(await page.locator('details[open]').count(),1);
    await page.getByRole('button',{name:'Switch to dark mode'}).click();
    await page.getByRole('button',{name:'Switch to light mode'}).waitFor();
    await page.locator('html.dark').waitFor();
    await page.evaluate(async () => {
      await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a=>a.finished.catch(()=>{})));
    });
    await check('night');
    await page.getByRole('link',{name: mobile ? 'Join a PG' : 'Register your PG'}).first().click();
    await page.getByLabel(mobile ? /^PG Code/ : /Hostel Name/).waitFor();
    await check('register');
    await checkRegistration(page,width);
    await page.getByRole('link',{name:'Sign In',exact:true}).click();
    await page.getByLabel(/Email Address or Member ID/).waitFor();
    await page.getByLabel(/^Password/).waitFor();
    await check('login');
    await page.close();
    console.log('PASS public UI at ' + width + 'px');
  }
  assert.deepEqual(errors, []);
}
