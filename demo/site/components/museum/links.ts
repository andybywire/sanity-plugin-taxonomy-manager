import type {Only} from '../../lib/museum-find.ts'
import {exhibitionPath, placePath, roomPath, workPath} from '../../lib/museum-jsonld.ts'

export {
  COLLECTION_PATH,
  EXHIBITIONS_PATH,
  exhibitionPath,
  PLAN_PATH,
  placePath,
  roomPath,
  workPath,
} from '../../lib/museum-jsonld.ts'

/** Where the one thing a word can mean is. */
export const onlyPath = (only: Only): string => {
  switch (only.kind) {
    case 'theme':
      return roomPath(only.theme)
    case 'place':
      return placePath(only.place)
    case 'exhibition':
      return exhibitionPath(only.exhibition)
    case 'work':
      return workPath(only.work)
  }
}
