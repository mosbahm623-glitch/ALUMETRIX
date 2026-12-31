import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import PageHead from '../../components/PageHead'
import SearchBox from '../../components/SearchBox'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { matches } from '../../lib/core/search'
import { fetchItems, PRICE_TITLE, type Item } from '../../lib/items/items'
import ItemDialog from './ItemDialog'
import ItemCard from './ItemCard'
import ListPrice from './ListPrice'
import { useList } from '../../lib/lists/useList'

const where = (n: number) => (n === 0 ? 'مش مربوط بنظام' : n === 1 ? 'خاص بنظام' : `مشترك في ${n} أنظمة`)

/** The central item library: every item once, whatever systems use it. */
export default function Items() {
  const { can, isStaff, seesPrices } = useAuth()
  const canEdit = can('systems', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchItems)
  const categories = useList('item_categories')
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Item | 'new' | null>(null)
  const [cardId, setCardId] = useState<string | null>(null)
  const card = data?.find((i) => i.id === cardId)
  // the code of the item just saved: said at the top, and its row marked and brought into view
  const [saved, setSaved] = useState<string | null>(null)
  const showSaved = useRef(false)
  useEffect(() => {
    if (!showSaved.current || !data?.some((i) => i.code === saved)) return
    showSaved.current = false
    document.querySelector('.row-saved')?.scrollIntoView({ block: 'center' })
  }, [saved, data])
  // coming back to this window shows what other people saved meanwhile
  useEffect(() => {
    const onShow = () => {
      if (!document.hidden) reload()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [reload])
  const rows = useMemo(
    () => (data ?? []).filter((i) => (!category || i.category_id === category) && matches(q, [i.code, i.name])),
    [data, category, q],
  )

  return (
    <div className="page-stack">
      <PageHead
        title="مكتبة الأصناف"
        note="كل صنف بيتسجل مرة واحدة، وبعدين بيتربط بالأنظمة اللي بتستخدمه."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={18} aria-hidden="true" /> صنف جديد
            </button>
          )
        }
      />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="دوّر بالكود أو الاسم" />
        <select aria-label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">كل التصنيفات</option>
          {(categories.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {saved && (
        <p className="msg msg-ok" role="status">
          اتحفظ الصنف <span dir="ltr">{saved}</span>
        </p>
      )}
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <LoadFailed what="الأصناف" onRetry={reload} />
      ) : rows.length === 0 ? (
        <p className="empty">{q || category ? 'مفيش صنف بالبحث ده' : 'لسه مفيش أصناف'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الكود</th>
                <th>الاسم</th>
                <th>التصنيف</th>
                <th>الأنظمة</th>
                {seesPrices && <th>{PRICE_TITLE}</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={`${i.is_active ? '' : 'row-off'} ${i.code === saved ? 'row-saved' : ''}`}>
                  <td dir="ltr" className="cell-start wrap-long">
                    {i.code}
                  </td>
                  <td className="wrap-long">
                    {i.name}
                    {!i.is_active && <span className="chip">موقوف</span>}
                  </td>
                  <td>{i.category_name}</td>
                  <td>{where(i.system_count)}</td>
                  {seesPrices && (
                    <td>
                      <ListPrice item={i} />
                    </td>
                  )}
                  <td className="row-actions">
                    {/* the card is the item's prices and their history */}
                    {seesPrices && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setCardId(i.id)}>
                        البطاقة
                      </button>
                    )}
                    {canEdit && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(i)}>
                        تعديل
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <ItemDialog
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(code) => {
            setEditing(null)
            setSaved(code)
            showSaved.current = true
            // a search or filter must not hide the item just added
            setQ('')
            setCategory('')
            reload()
          }}
        />
      )}
      {card && <ItemCard item={card} canPrice={isStaff} onClose={() => setCardId(null)} onAdded={reload} />}
    </div>
  )
}
