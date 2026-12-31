import {openBrowser, site} from '../browser.ts'

/**
 * How soon the year shows its first pictures, and what it fetches to do that, on a wide screen and
 * a phone, over a slow connection as well as this one. **It fails** if a picture comes from
 * anywhere but Sanity, if more than the screens near the first are fetched, or if any is much
 * larger than it's drawn. The times are for reading: they depend on the connection.
 */
const problems: string[] = []
const browser = await openBrowser()
for (const [size, viewport] of Object.entries({
  desktop: {width: 1440, height: 900},
  phone: {width: 375, height: 812},
}))
  for (const [connection, speed] of Object.entries({
    here: undefined,
    // Fast 4G, by Chrome's own figures.
    '4G': {latency: 60, down: (9 * 1024 * 1024) / 8},
  })) {
    const context = await browser.newContext({viewport})
    const page = await context.newPage()
    const wire = await context.newCDPSession(page)
    await wire.send('Network.enable')
    if (speed)
      await wire.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: speed.latency,
        downloadThroughput: speed.down,
        uploadThroughput: speed.down / 4,
      })
    const kinds = new Map<string, string>()
    let bytes = 0
    wire.on('Network.responseReceived', ({requestId, type, response}) => {
      if (type === 'Image' && response.url.startsWith('http')) kinds.set(requestId, response.url)
    })
    wire.on('Network.loadingFinished', ({requestId, encodedDataLength}) => {
      if (kinds.has(requestId)) bytes += encodedDataLength
    })
    const start = Date.now()
    await page.goto(site, {waitUntil: 'domcontentloaded'})
    await page.waitForFunction(
      () => {
        const near = [...document.images].filter((one) => {
          const {top, bottom} = one.getBoundingClientRect()
          return one.checkVisibility() && bottom > 0 && top < innerHeight
        })
        return near.length > 0 && near.every((one) => one.complete && one.naturalWidth > 0)
      },
      undefined,
      {polling: 20, timeout: 8000},
    )
    const shown = Date.now() - start
    await page.waitForLoadState('networkidle')
    const drawn = await page.evaluate(() => {
      const visible = [...document.images].filter((one) => one.checkVisibility())
      const got = visible.filter((one) => one.complete && one.naturalWidth > 0)
      return {
        all: visible.length,
        got: got.length,
        reach: Math.max(...got.map((one) => one.getBoundingClientRect().top)) / innerHeight,
        large: got
          .map((one) => {
            const {width, height} = one.getBoundingClientRect()
            const [, w] = one.currentSrc.match(/[?&]w=(\d+)/) ?? []
            // What covers the box, at the picture's own shape.
            const needs = Math.max(width, (height * one.naturalWidth) / one.naturalHeight)
            return {url: one.currentSrc, times: Number(w) / needs}
          })
          .filter(({times}) => times > 2.2),
      }
    })
    const urls = [...kinds.values()]
    const elsewhere = urls.filter((url) => !url.startsWith('https://cdn.sanity.io/'))
    const at = `${size}, ${connection}`
    console.log(
      `${at}: first screen's pictures in ${shown} ms. ${urls.length} fetched, ${Math.round(bytes / 1024)} KB, as far as ${drawn.reach.toFixed(1)} screens down, of ${drawn.all}`,
    )
    if (elsewhere.length > 0) problems.push(`${at}: asks ${elsewhere[0]} for a picture`)
    if (drawn.reach > 4)
      problems.push(`${at}: fetches pictures ${drawn.reach.toFixed(1)} screens down`)
    for (const {url, times} of drawn.large)
      problems.push(`${at}: fetches ${times.toFixed(1)} times what it draws: ${url}`)
    await context.close()
  }
await browser.close()
console.log(problems.length > 0 ? problems.slice(0, 20).join('\n') : 'Small, near, and from Sanity')
process.exitCode = problems.length > 0 ? 1 : 0
