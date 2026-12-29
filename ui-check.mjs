import assert from 'node:assert/strict';

export async function checkPublicUI(browser, origin, capture = false) {
  const errors = [];
  for (const width of [1366, 768, 390, 320]) {
    const mobile = width < 768;
    const page = await browser.newPage({
      viewport: { width, height: 860 },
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
    await page.getByRole('link',{name:'Sign In',exact:true}).click();
    await page.getByLabel(/Email Address or Member ID/).waitFor();
    await page.getByLabel(/^Password/).waitFor();
    await check('login');
    await page.close();
    console.log('PASS public UI at ' + width + 'px');
  }
  assert.deepEqual(errors, []);
}
