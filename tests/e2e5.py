"""Walks the five-page journey. Env: W, H (viewport), THEME (pop|light|dark), PROFILE (low|middle|high|random)."""
import asyncio, os, time
from playwright.async_api import async_playwright
W = int(os.environ.get('W', 1440)); H = int(os.environ.get('H', 900)); PROFILE = os.environ.get('PROFILE', 'middle'); THEME = os.environ.get('THEME', 'pop')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': W, 'height': H})
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CONSOLE ' + m.text))
        await pg.add_init_script("try{localStorage.setItem('lifeopt-theme','%s')}catch(e){}" % THEME)
        metrics = []
        async def snap(name):
            await pg.wait_for_timeout(120)
            await pg.screenshot(path=f'/tmp/f_{name}.png', full_page=True)
            m = await pg.evaluate('({sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, ih: innerHeight})')
            metrics.append((name, m['sh'], m['ih'], m['sw']))
        t0 = time.time()
        await pg.goto('file:///home/claude/lifeopt/dist/lifeopt.html'); await pg.wait_for_selector('.p0 .demo-sel')
        await pg.click(f'.demo-sel .chip[data-s="{PROFILE}"]'); await pg.click('#intro-start'); await pg.wait_for_selector('.p1-opt')
        await snap('1a_decision1')
        await pg.locator('.p1-opt.rec').click(); await pg.wait_for_selector('.p1-opt'); await snap('1b_decision2')
        await pg.locator('.p1-opt.rec').click(); await pg.wait_for_selector('.res-pts'); await snap('1c_recorded'); await pg.click('#pg-next'); await pg.wait_for_selector('.p2-hero'); await snap('2_society')
        await pg.click('#pg-next'); await pg.wait_for_selector('.p3-ladder .lad-row'); await snap('3_optimise')
        await pg.click('#pg-next'); await pg.wait_for_selector('.p4-opt'); await snap('4a_before')
        await pg.locator('.p4-opt').nth(1).click(); await pg.wait_for_selector('.p4-cmp .rv'); await snap('4b_after')
        await pg.click('#pg-next'); await pg.wait_for_selector('.p5-grid'); await snap('5_society')
        await pg.click('#pg-next'); await pg.wait_for_selector('.closing'); await snap('5b_closing')
        print('clicks-only journey seconds: %.1f' % (time.time() - t0))
        print('errors', errs)
        for n, sh, ih, sw in metrics: print(f'{n:14s} scrollH {sh:5d} viewportH {ih}  {"FITS" if sh <= ih + 2 else "scrolls +" + str(sh - ih)}  scrollW {sw}{" OVERFLOW-X" if sw > W else ""}')
        await b.close()
asyncio.run(main())
