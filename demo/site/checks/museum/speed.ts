import {openBrowser, site} from '../browser.ts'

/**
 * How soon the plan can be read, and how soon a large room has its first pictures, on a wide
 * screen and a phone, over a slow connection as well as this one. Then what it fetched to do that.
 * **It fails** if a picture is fetched far from the screen, or is much larger than it's drawn. The
 * times are for reading: they depend on the connection, and on whether the site's server has made
 * a picture's copy before.
 */
const PAGES = {
  home: '/?work=coronation-of-the-virgin-1944-79',
  'home, a wing open': '/?work=irises-1954-603-1&wing=natural-world',
  collection: '/collection',
  plan: '/plan',
  'large room': '/rooms/portraits?why=on&judge=on&tags=autotag',
  'large room, relative size': '/rooms/portraits?why=on&judge=on&tags=autotag&wall=relative',
}
const problems: string[] = []
const browser = await openBrowser()
for (const [name, path] of Object.entries(PAGES))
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
      let pageBytes = 0
      wire.on('Network.responseReceived', ({requestId, type}) => kinds.set(requestId, type))
      wire.on('Network.loadingFinished', ({requestId, encodedDataLength}) => {
        if (kinds.get(requestId) === 'Image') bytes += encodedDataLength
        if (kinds.get(requestId) === 'Document') pageBytes += encodedDataLength
      })
      const start = Date.now()
      await page.goto(site + path, {waitUntil: 'domcontentloaded'})
      await page.evaluate(() => document.fonts.ready)
      const read = Date.now() - start
      await page.waitForFunction(
        () =>
          [...document.images]
            .filter((one) => {
              const {top, bottom} = one.getBoundingClientRect()
              return one.checkVisibility() && bottom > 0 && top < innerHeight
            })
            .every((one) => one.complete && one.naturalWidth > 0),
        undefined,
        {polling: 20, timeout: 20_000},
      )
      const shown = Date.now() - start
      await page.waitForLoadState('networkidle')
      const drawn = await page.evaluate(() => {
        const got = [...document.images].filter((one) => one.complete && one.naturalWidth > 0)
        return {
          all: document.images.length,
          got: got.length,
          reach: Math.max(0, ...got.map((one) => one.getBoundingClientRect().top)) / innerHeight,
          large: got
            .map((one) => {
              const {width: across, height} = one.getBoundingClientRect()
              // One that covers its place is drawn as wide as its shape needs, and cropped.
              const shape = one.naturalWidth / one.naturalHeight
              const width = one.matches('.cover') ? Math.max(across, height * shape) : across
              const asked = Number(new URL(one.currentSrc).searchParams.get('w'))
              // The server's smallest is wide enough for anything small.
              return {url: one.currentSrc, times: asked / Math.max(width, 32), by: asked - width}
            })
            .filter(({times, by}) => times > 2.4 && by > 60),
        }
      })
      const at = `${name}, ${size}, ${connection}`
      console.log(
        `${at}: read in ${read} ms, pictures in ${shown} ms. ${drawn.got} of ${drawn.all} pictures, ${Math.round(bytes / 1024)} KB, as far as ${drawn.reach.toFixed(1)} screens down. The page is ${Math.round(pageBytes / 1024)} KB`,
      )
      if (drawn.reach > 4)
        problems.push(`${at}: fetches pictures ${drawn.reach.toFixed(1)} screens down`)
      for (const {url, times} of drawn.large)
        problems.push(`${at}: fetches ${times.toFixed(1)} times what it draws: ${url}`)
      await context.close()
    }
await browser.close()
console.log(problems.length > 0 ? problems.slice(0, 20).join('\n') : 'Small, and near the screen')
process.exitCode = problems.length > 0 ? 1 : 0
