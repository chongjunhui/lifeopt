import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append('CONSOLE ' + m.text))
        await pg.goto('file:///home/claude/lifeopt/dist/lifeopt-presenter.html'); await pg.wait_for_timeout(1500)
        appPage = lambda: pg.evaluate("frame.contentWindow.eval('App.page')")
        for i in range(10):
            await pg.screenshot(path=f'/tmp/p_{i+1:02d}.png')
            print('slide', i + 1, 'app page:', await appPage(), '| sync badge:', await pg.evaluate("document.getElementById('sync').className"))
            if i == 9:
                await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/p_11_final.png')
            else:
                await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1400)
        print('errors', errs)
        await b.close()
asyncio.run(main())
