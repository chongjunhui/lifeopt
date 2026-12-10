import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1366, 'height': 768}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await pg.goto('file:///home/claude/lifeopt/dist/lifeopt-presenter.html'); await pg.wait_for_timeout(1200)
        ap = lambda: pg.evaluate("frame.contentWindow.eval('App.page')")
        cur = lambda: pg.evaluate("cur")
        # jump straight to slide 8 via dot: app should play itself forward to 'change'
        await pg.evaluate("show(7)"); await pg.wait_for_timeout(2500); print('jump to slide 8 ->', await ap(), 'slide', await cur())
        # go back to slide 6 -> app goes back to standing
        await pg.evaluate("show(5)"); await pg.wait_for_timeout(500); print('back to slide 6 ->', await ap())
        # key forwarded from inside the app (click in the app, then arrow)
        fr = pg.frame_locator('#app'); await fr.locator('#pg-next').click(); await pg.wait_for_timeout(300)
        print('clicked Plan my future inside app ->', await ap())
        await fr.locator('body').click(position={'x': 5, 'y': 400}); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1800)
        print('arrow pressed with focus in app -> slide', await cur(), 'app', await ap())
        # full app mode
        await pg.keyboard.press('f'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/p_full.png')
        w = await pg.evaluate("[document.getElementById('appwrap').style.width, document.getElementById('app').style.width, document.getElementById('app').style.height]"); print('full mode sizes', w)
        await pg.keyboard.press('f')
        # notes drawer
        await pg.keyboard.press('n'); await pg.wait_for_timeout(150); await pg.screenshot(path='/tmp/p_notes.png'); await pg.keyboard.press('n')
        # restart + profile
        await pg.select_option('#b-prof', 'low'); await pg.wait_for_timeout(2500)
        print('after profile=low restart -> app', await ap(), 'slide', await cur(), 'income', await pg.evaluate("frame.contentWindow.eval('App.young.cfg.familyIncome')"))
        # presenter popup
        async with ctx.expect_page() as pop: await pg.keyboard.press('p')
        pp = await pop.value; await pp.wait_for_timeout(400); print('presenter window title:', await pp.title(), '|', (await pp.inner_text('#c')).strip())
        await pp.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1500); print('presenter -> next: slide', await cur())
        await pp.screenshot(path='/tmp/p_presenter.png')
        print('errors', errs); await b.close()
asyncio.run(main())
