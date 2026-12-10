"""Model/consistency checks over the five-page journey."""
import asyncio, re
from playwright.async_api import async_playwright
def num(t): return int(re.sub(r'[^\d]', '', t))
async def run(pg, profile):
    await pg.goto('file:///home/claude/lifeopt/dist/lifeopt.html'); await pg.wait_for_selector('.p0 .demo-sel')
    await pg.click(f'.demo-sel .chip[data-s="{profile}"]'); await pg.click('#intro-start'); await pg.wait_for_selector('.p1-opt')
    for i in range(2): await pg.locator('.p1-opt.rec').click(); await pg.wait_for_timeout(80)
    await pg.wait_for_selector('.res-pts'); await pg.click('#pg-next'); await pg.wait_for_selector('.p2-hero')
    ls2 = num(await pg.inner_text('.p2-hero .big')); top2 = await pg.inner_text('.p2-hero .rank')
    await pg.click('#pg-next'); await pg.wait_for_selector('.p3-ladder .lad-row')
    ls3 = num(await pg.inner_text('.p3-me .ls b'))
    rows = [(await r.inner_text('.la b'), await r.inner_text('.lsc b'), await r.inner_text('.lsc .pill')) for r in await pg.query_selector_all('.lad-row')]
    return ls2, top2.strip(), ls3, rows
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        res = {}
        for prof in ['low', 'middle', 'high']:
            res[prof] = await run(pg, prof)
            ls2, top2, ls3, rows = res[prof]
            print(f'{prof:7s} LS@18 {ls2} {top2} | LS@25 {ls3} {"OK" if num(rows[0][1]) == ls3 else "MISMATCH"} | ladder ages {rows[0][0]}-{rows[-1][0]} ({len(rows)} rows) | at 35: {rows[-1][1]} {rows[-1][2]}')
        # life happens: past preserved + comparison + feasibility wording
        await pg.click('#pg-next'); await pg.wait_for_selector('.p4-opt')
        ev = await pg.inner_text('.p4-ev'); print('event:', ev.replace('\n', ' | ')[:160])
        rows = {}
        for i in range(3):
            await pg.locator('.p4-opt').nth(i).click(); await pg.wait_for_selector('.p4-cmp .rv')
            rows[i] = [await pg.inner_text(f'.p4-cmp tbody tr:nth-child({r}) td.rv') for r in range(1, 5)]
            print('option', i, rows[i])
        print('past note:', (await pg.inner_text('.p4-ev')).count('unchanged') > 0)
        await pg.click('#pg-next'); await pg.wait_for_selector('.p5-grid')
        you = await pg.inner_text('.you'); print('employment:', you.replace('\n', ' | '))
        yrow = await pg.inner_text('.app-tbl tr.me'); print('your row:', yrow.replace('\n', ' | '))
        gov = await pg.inner_text('.gv-out'); print('gov out:', gov.replace('\n', ' | ')[:140])
        await pg.click('#pg-next'); await pg.wait_for_selector('.closing')
        print('closing:', (await pg.inner_text('.closing')).replace('\n', ' | '))
        # restart + prev/next preserved state
        await pg.click('#pg-prev'); await pg.click('#pg-prev'); await pg.click('#pg-prev'); await pg.click('#pg-prev')
        await pg.wait_for_selector('.p2-hero'); print('revisit page2 LS:', num(await pg.inner_text('.p2-hero .big')))
        print('errors', errs)
        await b.close()
asyncio.run(main())
