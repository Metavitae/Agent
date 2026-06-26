// ── Libre Group · AI Testing Agent ──────────────────────────────────────────
// Runs nightly via GitHub Actions · Tests all brand apps · Reports via console
// Zero cost · Uses Playwright for browser automation

const { chromium } = require('playwright');

// ── CONFIG ───────────────────────────────────────────────────────────────────
const URLS = [
  { name: 'MyLine',      url: 'https://metavitae.github.io/Myline' },
  { name: 'Libre',       url: 'https://metavitae.github.io/Libre' },
  { name: 'El Diablito', url: 'https://metavitae.github.io/El-Diablito' },
  { name: 'Pitch App',   url: 'https://metavitae.github.io/Pitch' },
];

const TWILIO_SIP = 'libregroup.sip.us1.twilio.com';

// ── RESULTS TRACKER ──────────────────────────────────────────────────────────
const results = [];
let passed = 0;
let failed = 0;

function log(name, test, ok, detail = '') {
  const status = ok ? '✅' : '❌';
  const msg = `${status} [${name}] ${test}${detail ? ' — ' + detail : ''}`;
  console.log(msg);
  results.push({ name, test, ok, detail });
  if (ok) passed++; else failed++;
}

// ── BRAND APP TESTS ──────────────────────────────────────────────────────────
async function testBrandApp(browser, { name, url }) {
  const page = await browser.newPage();
  try {
    // 1. Page loads
    const res = await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 15000
    });
    log(name, 'Page loads', res.status() === 200, `HTTP ${res.status()}`);

    // 2. Title present
    const title = await page.title();
    log(name, 'Has title', title.length > 0, title);

    // 3. Nav visible
    const nav = await page.$('nav');
    log(name, 'Navigation visible', !!nav);

    // 4. CTA button exists
    const cta = await page.$('nav button') || await page.$('.nav-cta');
    log(name, 'CTA button exists', !!cta);

    // 5. Click CTA — modal opens
    if (cta) {
      await cta.click();
      await page.waitForTimeout(500);
      const modal = await page.$('.modal-overlay.active') ||
                    await page.$('#modal.active');
      log(name, 'Modal opens on CTA click', !!modal);

      // 6. Close modal
      const closeBtn = await page.$('.modal-close');
      if (closeBtn) {
        await closeBtn.click();
        await page.waitForTimeout(300);
        const modalGone = await page.$('.modal-overlay.active') === null;
        log(name, 'Modal closes correctly', modalGone);
      }
    }

    // 7. Form inputs exist (brand apps)
    const nameInput = await page.$('#fname') ||
                      await page.$('input[type="text"]');
    log(name, 'Form input exists', !!nameInput);

    // 8. Email input exists
    const emailInput = await page.$('#femail') ||
                       await page.$('input[type="email"]');
    log(name, 'Email input exists', !!emailInput);

    // 9. Submit with empty fields shows alert
    if (name !== 'Pitch App') {
      const submitBtn = await page.$('.modal-submit') ||
                        await page.$('button[onclick*="submitForm"]');
      if (submitBtn) {
        let alertFired = false;
        page.on('dialog', async dialog => {
          alertFired = true;
          await dialog.dismiss();
        });
        // Open modal first
        if (cta) await cta.click();
        await page.waitForTimeout(300);
        if (submitBtn) await submitBtn.click();
        await page.waitForTimeout(500);
        log(name, 'Empty form validation works', alertFired);
      }
    }

    // 10. Page has footer
    const footer = await page.$('footer');
    log(name, 'Footer present', !!footer);

    // 11. No broken images
    const imgs = await page.$$('img');
    let brokenImgs = 0;
    for (const img of imgs) {
      const natural = await img.evaluate(el => el.naturalWidth);
      if (natural === 0) brokenImgs++;
    }
    log(name, 'No broken images', brokenImgs === 0,
      brokenImgs > 0 ? `${brokenImgs} broken` : 'all good');

    // 12. Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    log(name, 'No horizontal overflow on mobile',
      bodyWidth <= 420, `body width: ${bodyWidth}px`);

  } catch (err) {
    log(name, 'CRITICAL ERROR', false, err.message);
  } finally {
    await page.close();
  }
}

// ── PITCH APP SPECIFIC TESTS ─────────────────────────────────────────────────
async function testPitchApp(browser) {
  const page = await browser.newPage();
  const name = 'Pitch App';
  try {
    await page.goto('https://metavitae.github.io/Pitch', {
      waitUntil: 'domcontentloaded',
      timeout: 15000
    });

    // Mode select screen visible
    const modeSelect = await page.$('#mode-select');
    log(name, 'Mode select screen visible', !!modeSelect);

    // Three mode buttons exist
    const mikebtn = await page.$('.mode-btn.mike');
    const stdbtn  = await page.$('.mode-btn.standard');
    const quickbtn = await page.$('.mode-btn.quick');
    log(name, 'Mike mode button exists', !!mikebtn);
    log(name, 'Standard mode button exists', !!stdbtn);
    log(name, 'Quick mode button exists', !!quickbtn);

    // Start standard mode
    if (stdbtn) {
      await stdbtn.click();
      await page.waitForTimeout(500);

      // Pitch container visible
      const pitch = await page.$('#pitch');
      const pitchVisible = await pitch?.evaluate(el =>
        el.style.display !== 'none');
      log(name, 'Pitch starts on mode select', !!pitchVisible);

      // First slide active
      const activeSlide = await page.$('.slide.active');
      log(name, 'First slide is active', !!activeSlide);

      // Controls visible
      const controls = await page.$('#controls');
      const ctrlVisible = await controls?.evaluate(el =>
        el.style.display !== 'none');
      log(name, 'Controls visible', !!ctrlVisible);

      // Next button works
      const nextBtn = await page.$('#next-btn');
      if (nextBtn) {
        await nextBtn.click();
        await page.waitForTimeout(400);
        const counter = await page.$eval('#slide-counter',
          el => el.textContent);
        log(name, 'Next slide advances counter',
          counter.startsWith('2'), counter);
      }

      // Progress bar advances
      const progress = await page.$eval('#progress-bar',
        el => el.style.width);
      log(name, 'Progress bar advances', progress !== '0%', progress);

      // Exit button works
      const exitBtn = await page.$('#exit-btn');
      if (exitBtn) {
        await exitBtn.click();
        await page.waitForTimeout(400);
        const modeBack = await page.$('#mode-select');
        const modeVisible = await modeBack?.evaluate(el =>
          el.style.display !== 'none');
        log(name, 'Exit returns to mode select', !!modeVisible);
      }
    }

  } catch (err) {
    log(name, 'CRITICAL ERROR', false, err.message);
  } finally {
    await page.close();
  }
}

// ── SIP DOMAIN CHECK ─────────────────────────────────────────────────────────
async function checkSIPDomain() {
  const dns = require('dns').promises;
  try {
    await dns.lookup(TWILIO_SIP);
    log('Infrastructure', 'Twilio SIP domain resolves', true, TWILIO_SIP);
  } catch (err) {
    log('Infrastructure', 'Twilio SIP domain resolves', false, err.message);
  }
}

// ── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n' + '═'.repeat(60));
  console.log('  LIBRE GROUP · AI Testing Agent');
  console.log('  ' + new Date().toISOString());
  console.log('═'.repeat(60) + '\n');

  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  try {
    // Test brand apps
    for (const app of URLS.filter(u => u.name !== 'Pitch App')) {
      console.log(`\n── ${app.name} ──`);
      await testBrandApp(browser, app);
    }

    // Test pitch app
    console.log('\n── Pitch App ──');
    await testPitchApp(browser);

    // Infrastructure
    console.log('\n── Infrastructure ──');
    await checkSIPDomain();

  } finally {
    await browser.close();
  }

  // ── FINAL REPORT ───────────────────────────────────────────────────────────
  console.log('\n' + '═'.repeat(60));
  console.log(`  REPORT · ${new Date().toDateString()}`);
  console.log('═'.repeat(60));
  console.log(`  ✅ Passed: ${passed}`);
  console.log(`  ❌ Failed: ${failed}`);
  console.log(`  📊 Total:  ${passed + failed}`);

  if (failed === 0) {
    console.log('\n  🟢 ALL SYSTEMS GREEN · Everything working perfectly.\n');
  } else {
    console.log('\n  🔴 ATTENTION REQUIRED · Failed tests:\n');
    results.filter(r => !r.ok).forEach(r => {
      console.log(`  ❌ [${r.name}] ${r.test}${r.detail ? ' — ' + r.detail : ''}`);
    });
    console.log('');
    // Exit with error code so GitHub Actions marks run as failed
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Agent crashed:', err);
  process.exit(1);
});
