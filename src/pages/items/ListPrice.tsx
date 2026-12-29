import { listPrice, NO_FACTOR, type Item } from '../../lib/items/items'

/** An item's price in a list, with the colour it is for under it, and a mark when it still needs its factor. */
export default function ListPrice({ item }: { item: Item }) {
  const price = listPrice(item)
  return (
    <>
      {price ? price.text : <span className="muted">مفيش سعر</span>}
      {price?.note && <div className="muted small">{price.note}</div>}
      {item.conversion_factor === null && <div className="price-change">{NO_FACTOR}</div>}
    </>
  )
}
