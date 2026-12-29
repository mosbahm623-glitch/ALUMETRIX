import { useCallback } from 'react'
import Dialog from '../../components/Dialog'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, money, num, todayISO } from '../../lib/core/format'
import { NO_FACTOR, type Item } from '../../lib/items/items'
import { fetchCurrentPrices, fetchPrices, otherPrices } from '../../lib/items/prices'
import { changeLines, fetchChanges } from '../../lib/items/changes'
import PriceForm from './PriceForm'
import { useList } from '../../lib/lists/useList'

type Props = { item: Item; canPrice: boolean; onClose: () => void; onAdded: () => void }

/** One item: today's prices, the price history (staff add the next price) and everything that was ever changed on it. */
export default function ItemCard({ item, canPrice, onClose, onAdded }: Props) {
  const current = useAsync(useCallback(() => fetchCurrentPrices(item.id), [item.id]))
  const prices = useAsync(useCallback(() => fetchPrices(item.id), [item.id]))
  const changes = useAsync(useCallback(() => fetchChanges(item.id), [item.id]))
  const colors = useList('colors')
  const suppliers = useList('suppliers')
  const name = (list: { id: string; name: string }[] | null, id: string | null, none: string) =>
    id ? (list ?? []).find((x) => x.id === id)?.name : none

  const others = otherPrices(prices.data ?? [], current.data ?? [])
  const logged = (changes.data ?? []).filter((c) => c.action === 'insert' || changeLines(c).length > 0)
  const priceText = (p: { price: number; includes_tax: boolean }) =>
    `${money(p.price)}${p.includes_tax ? ' (شامل ضريبة)' : ''}`
  return (
    <Dialog title="بطاقة الصنف" subtitle={`${item.code} · ${item.name}`} onClose={onClose}>
      <p className="muted small">
        {item.category_name} · الشراء بـ{item.purchase_unit}، والاستخدام بـ{item.usage_unit}
        {item.conversion_factor !== null &&
          item.conversion_factor !== 1 &&
          ` (الواحدة = ${num(item.conversion_factor)})`}
      </p>
      {item.conversion_factor === null && (
        <p className="msg msg-error">{NO_FACTOR}: الصنف مش هيدخل العروض غير لما يتكتب من «تعديل».</p>
      )}
      {item.price_varies_by_color && item.missing_colors > 0 && (
        <p className="msg msg-error">فيه {item.missing_colors} لون مالوش سعر، والصنف مش هيتسعّر بيه.</p>
      )}
      <h3>الأسعار الحالية</h3>
      {(current.data ?? []).length === 0 ? (
        <p className="empty">لسه مفيش أسعار للصنف ده</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              {item.price_varies_by_color && <th>اللون</th>}
              <th>المورد</th>
              <th>السعر (لكل {item.purchase_unit})</th>
              <th>من تاريخ</th>
              <th>ملاحظة</th>
            </tr>
          </thead>
          <tbody>
            {(current.data ?? []).map((p) => (
              <tr key={p.price_id}>
                {item.price_varies_by_color && <td>{p.color_name}</td>}
                <td>{p.supplier_name ?? 'سعر عام'}</td>
                <td>{priceText(p)}</td>
                <td>{dateText(p.valid_from)}</td>
                <td>{p.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {canPrice && (
        <PriceForm
          item={item}
          current={current.data ?? []}
          onCancel={onClose}
          onAdded={() => {
            current.reload()
            prices.reload()
            onAdded()
          }}
        />
      )}
      {others.length > 0 && (
        <details>
          <summary>أسعار سابقة أو لسه مابدأتش ({others.length})</summary>
          <table className="table">
            <thead>
              <tr>
                <th>من تاريخ</th>
                {item.price_varies_by_color && <th>اللون</th>}
                <th>المورد</th>
                <th>السعر</th>
                <th>ملاحظة</th>
              </tr>
            </thead>
            <tbody>
              {others.map((p) => (
                <tr key={p.id}>
                  <td>
                    {dateText(p.valid_from)}
                    {p.valid_from > todayISO() && <span className="chip">لسه مابدأش</span>}
                  </td>
                  {item.price_varies_by_color && <td>{name(colors.data, p.color_id, '')}</td>}
                  <td>{name(suppliers.data, p.supplier_id, 'سعر عام')}</td>
                  <td>{priceText(p)}</td>
                  <td>{p.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      <h3>سجل التعديلات</h3>
      {logged.length === 0 ? (
        <p className="empty">مفيش تعديلات</p>
      ) : (
        <ul className="plain-list small">
          {logged.map((c) => (
            <li key={c.id}>
              <span className="muted">
                {dateText(c.changed_at.slice(0, 10))} · {c.changed_by_name ?? '—'}
              </span>{' '}
              {c.action === 'insert' ? 'اتضاف الصنف' : changeLines(c).join(' | ')}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}
