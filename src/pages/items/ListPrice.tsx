import { listPrice, type Item } from '../../lib/items/items'

/** An item's price in a list, with the colour it is for under it. */
export default function ListPrice({ item }: { item: Item }) {
  const price = listPrice(item)
  if (!price) return <span className="muted">مفيش سعر</span>
  return (
    <>
      {price.text}
      {price.note && <div className="muted small">{price.note}</div>}
    </>
  )
}
