import Link from 'next/link'
import type {ReactNode} from 'react'

import {contradictsItsList} from '../../lib/scents.ts'
import type {Guide, Product} from '../../lib/shop.ts'
import {viewHref, type View} from '../../lib/view.ts'
import {listed} from '../../lib/words-for.ts'
import {sites} from '../../settings.ts'
import {WhyLabel} from '../Why.tsx'
import {Drawing} from './Drawing.tsx'
import {guidePath, productPath} from './links.ts'

/** "$17", "$8.50". */
export const money = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: sites.shop.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount)

/** The label for a product whose own list says it isn't what its tag says. */
export function Contradiction({product, view}: {product: Product; view: View}) {
  const by = contradictsItsList(product)
  return view.why && by ? (
    <p className="why-label is-wrong">Tagged Fragrance-Free, but lists {listed(by)}</p>
  ) : null
}

/** A reason that names Fragrance-Free and no other tag. */
const ONLY_SCENT_FREE = /^Tagged Fragrance-Free(, by AutoTag|, and reviewed)?$/

/** #### Product Rows: products in black-ruled rows, each with its drawing. */
export function ProductRows({
  products,
  view,
  why,
  level = 3,
}: {
  products: readonly Product[]
  view: View
  /** The reason each is here, for its label. */
  why?: (product: Product) => ReactNode
  level?: 2 | 3
}) {
  const Title = `h${level}` as const
  return (
    <ul className="rows">
      {products.map((product) => {
        const given = view.why && why?.(product)
        // Said by the next label, with what's wrong about it.
        const said = contradictsItsList(product) && given && ONLY_SCENT_FREE.test(String(given))
        const reason = said ? undefined : given
        return (
          <li className="product-row" key={product.id}>
            <Drawing kind={product.kind} />
            <div className="row-name">
              <Title>
                <Link href={viewHref(productPath(product), view)}>{product.title}</Link>
              </Title>
              {reason && <WhyLabel view={view}>{reason}</WhyLabel>}
              <Contradiction product={product} view={view} />
            </div>
            <p className="row-text">{product.description}</p>
            <p className="row-price">
              {product.sizes && <span>from </span>}
              {money(product.price)}
            </p>
          </li>
        )
      })}
    </ul>
  )
}

/** #### Guide Rows: guides, with no drawing, so that they can't be taken for products. */
export function GuideRows({
  guides,
  view,
  why,
}: {
  guides: readonly Guide[]
  view: View
  why?: (guide: Guide) => ReactNode
}) {
  return (
    <ul className="rows">
      {guides.map((guide) => {
        const reason = view.why && why?.(guide)
        return (
          <li className="guide-row" key={guide.id}>
            <p className="row-kind">Guide</p>
            <div className="row-name">
              <h3>
                <Link href={viewHref(guidePath(guide), view)}>{guide.title}</Link>
              </h3>
              {reason && <WhyLabel view={view}>{reason}</WhyLabel>}
            </div>
            <p className="row-text">{guide.description}</p>
          </li>
        )
      })}
    </ul>
  )
}
