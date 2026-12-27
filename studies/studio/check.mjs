import { strict as assert } from 'node:assert'
import { startChrome, VIEWPORTS } from '../../scripts/chrome-audit.mjs'
import { buildBrowserAuditExpression } from '../../scripts/unslop-probe.mjs'
import { mkdirSync } from 'node:fs'

const out = process.argv[2]
if (out) mkdirSync(out, {recursive:true})
const url = new URL('index.html', import.meta.url).href
const chrome = await startChrome()
try {
  for (const viewport of VIEWPORTS) {
    const page = await chrome.openPage(viewport)
    const evaluate = exp => page.evaluate(exp)
    const click = selector => evaluate(`document.querySelector('${selector}').click()`)
    const settle = () => evaluate('new Promise(done => requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
    const shot = name => out && page.screenshot(out+'/'+viewport.key+'-'+name+'.png')
    const errors = []
    page.events.set('Log.entryAdded',[({entry})=>{ if(entry.level==='error') errors.push(entry.text.slice(0,200)) }])
    await page.send('Log.enable')
    await page.goto(url)
    assert.equal(await evaluate('document.documentElement.dataset.mbTheme'), viewport.colorScheme)
    assert.equal(await evaluate('document.querySelectorAll("iframe").length'),0)
    assert.deepEqual(await evaluate('performance.getEntriesByType("resource").filter(r=>/^https?:/.test(r.name))'),[])
    async function inspect(name) {
      await settle()
      await shot(name)
      const sizes = await evaluate(`[...document.querySelectorAll('html, main, article:not([hidden]) .frame, dialog[open], dialog[open] #results')].map(el=>el.scrollWidth-el.clientWidth)`)
      const contrast = await evaluate(`(${buildBrowserAuditExpression()}).findings.filter(f => f.rule==='surface/contrast-and-edge-collapse' && f.severity==='error')`)
      console.log(viewport.key,name,'overflow',Math.max(...sizes),'contrast failures',contrast.length)
      assert.deepEqual(contrast,[])
      assert.equal(Math.max(...sizes),0)
    }
    for (const id of ['a','b','c','all']) {
      await click('.tools [data-view='+id+']')
      await inspect(id)
    }
    await click('#a .expand')
    await click('#a .find')
    await inspect('index')
    assert.equal(await evaluate('document.querySelectorAll("#results a").length'),87)
    for (const area of ['Components','Motion','Surfaces','Palettes','Docs']) {
      await click('[data-filter='+area+']')
      assert.equal(await evaluate('document.querySelector("dialog").open'),true)
      assert.equal(await evaluate('document.querySelector("#results a").pathname'),'/'+area.toLowerCase()+'/')
    }
    await click('#close')
    for (const id of ['a','b','c']) {
      await click('.tools [data-view='+id+']')
      await click('#'+id+' [data-index=Components]')
      assert.equal(await evaluate('document.querySelector("#results a").pathname'),'/components/')
      await evaluate(`(query.value='switch',query.dispatchEvent(new Event('input')))`)
      assert.equal(await evaluate('document.querySelector("#results a").hash'),'#switch')
      await click('#close')
    }

    await click('.dyes [data-mb-pair=orchid]')
    await click('#variant')
    await click('#reverse')
    await settle()
    await inspect('inverted')
    // Inspect the exact file passed to the browser without writing a download.
    const print = await evaluate(`(async () => {
      const proto = HTMLAnchorElement.prototype
      const original = proto.click
      let file
      try {
        proto.click = function () { file = this }
        document.querySelector('#download').click()
      } finally { proto.click = original }
      const image = new Image()
      image.src = file.href
      await image.decode()
      return [file.download, image.width, image.height]
    })()`)
    assert.deepEqual(print,['manaburn-orchid-2.png',1800,1800])
    await click('.tools [data-view=b]')
    await click('#replay')
    assert.equal(await evaluate('document.querySelector("#period [aria-selected=true]").textContent'),'Week')
    await evaluate(`(damp.value='0.8', damp.dispatchEvent(new Event('input')),damp.dispatchEvent(new Event('change')))`)
    await click('.tools [data-view=a]')
    await click('#hold')
    assert.equal(await evaluate('document.querySelector("#hold").ariaLabel'),'Play')
    await click('#forms button:nth-child(2)')
    await settle()
    assert.equal(await evaluate('document.querySelector("#forms [aria-selected=true]").textContent'),'Halo')
    await click('.tools [data-view=all]')
    await click('[data-theme='+ (viewport.colorScheme==='dark'?'light':'dark') +']')
    for (const device of ['desktop','phone']) {
      await click('[data-device='+device+']')
      await inspect('compare-'+device)
      assert.equal(await evaluate('document.querySelector(".frame").clientWidth'),device==='desktop'?1440:390)
      assert.equal(await evaluate('document.querySelector("#number").textContent'),'Orchid / 002')
      assert.equal(await evaluate('document.querySelector("output[for=damp]").value'),'0.8')
    }
    await click('#b .expand')
    await inspect('solo-phone')
    await click('[data-device=desktop]')
    await inspect('solo-desktop')
    await click('#restore')
    assert.equal(await evaluate('document.querySelector("output[for=damp]").value'),'0.36')
    await page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
    await settle()
    await click('.tools [data-view=a]')
    await click('#forms button:nth-child(3)')
    assert.equal(await evaluate('document.querySelector("#hold").ariaLabel'),'Play')
    assert.equal(await evaluate('document.querySelector("#forms [aria-selected=true]").textContent'),'Dunes')
    assert.deepEqual([...page.pageErrors,...page.consoleErrors,...page.failedRequests,...errors],[])
    await page.close()
  }
} finally { chrome.cleanup() }
