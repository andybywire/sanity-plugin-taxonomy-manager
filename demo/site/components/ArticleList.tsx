import Link from 'next/link'
import type {ReactNode} from 'react'

import type {Article} from '../lib/library.ts'
import {viewHref, type View} from '../lib/view.ts'
import {articlePath} from '../settings.ts'

export type ArticleItem = {
  article: Article
  /** Said to everyone, under the title. */
  reason?: ReactNode
  /** A yellow label, with "why" on. */
  why?: ReactNode
}

/** #### Article List: articles under heavy rules, each with its reasons. */
export function ArticleList({
  items,
  view,
  columns = 2,
  level = 3,
}: {
  items: readonly ArticleItem[]
  view: View
  columns?: 1 | 2
  level?: 2 | 3
}) {
  const Title = `h${level}` as const
  return (
    <ul className={`articles has-${columns}`}>
      {items.map(({article, reason, why}) => (
        <li key={article.id}>
          <Title>
            <Link href={viewHref(articlePath(article.slug), view)}>{article.title}</Link>
          </Title>
          {reason && <p className="article-reason">{reason}</p>}
          <p>{article.description}</p>
          {view.why && why && <p className="why-label">{why}</p>}
        </li>
      ))}
    </ul>
  )
}
