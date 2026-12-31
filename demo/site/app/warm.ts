import {coverSet, type Drawn} from '../lib/picture.ts'

const warmed = new Set<string>()

/**
 * #### Warm
 * Has the site's server make copies of pictures that someone may ask for next, once each. A copy
 * takes a second or more the first time, since the original is on its museum's own server. A few at
 * a time, so as not to press that server.
 */
export async function warm(
  /** Where this site is running. */
  host: string,
  pictures: readonly {url: string; width: number; height: number; drawn: Drawn}[],
): Promise<void> {
  const waiting = [
    ...new Set(
      pictures.flatMap(({drawn, ...picture}) =>
        coverSet(picture, drawn)
          .srcSet.split(', ')
          .map((one) => one.split(' ')[0]),
      ),
    ),
  ].filter((path) => !warmed.has(path))
  waiting.forEach((path) => warmed.add(path))
  await Promise.all(
    Array.from({length: 4}, async () => {
      for (let path = waiting.shift(); path; path = waiting.shift())
        await fetch(`http://${host}${path}`, {headers: {accept: 'image/webp,*/*'}})
          .then((response) => response.arrayBuffer())
          .catch(() => undefined)
    }),
  )
}
