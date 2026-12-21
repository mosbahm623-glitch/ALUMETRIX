import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { money } from '../../lib/core/format'
import { fetchItems, type Item } from '../../lib/items/items'
import ItemDialog from './ItemDialog'
import ItemCard from './ItemCard'
import { useList } from '../../lib/lists/useList'

const where = (n: number) => (n === 0 ? 'مش مربوط بنظام' : n === 1 ? 'خاص بنظام' : `مشترك في ${n} أنظمة`)

/** The central item library: every item once, whatever systems use it. */
export default function Items() {
  const { can, isStaff } = useAuth()
  const canEdit = can('systems', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchItems)
  const categories = useList('item_categories')
  const [category, setCategory] = useState('')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Item | 'new' | null>(null)
  const [card, setCard] = useState<Item | null>(null)
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data ?? []).filter(
      (i) =>
        (!category || i.category_id === category) && (!t || i.code.toLowerCase().includes(t) || i.name.includes(t)),
    )
  }, [data, category, q])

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
        <label className="search">
          <Search size={18} aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر بالكود أو الاسم" />
        </label>
        <select aria-label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">كل التصنيفات</option>
          {(categories.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب الأصناف، جرّب تاني</p>
      ) : rows.length === 0 ? (
        <p className="empty">لسه مفيش أصناف</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الكود</th>
                <th>الاسم</th>
                <th>التصنيف</th>
                <th>الأنظمة</th>
                <th>السعر الحالي</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className={i.is_active ? undefined : 'row-off'}>
                  <td dir="ltr" className="cell-start wrap-long">
                    {i.code}
                  </td>
                  <td className="wrap-long">
                    {i.name}
                    {!i.is_active && <span className="chip">موقوف</span>}
                  </td>
                  <td>{i.category_name}</td>
                  <td>{where(i.system_count)}</td>
                  <td>
                    {i.current_price === null ? (
                      <span className="muted">مفيش سعر</span>
                    ) : (
                      `${money(i.current_price)} / ${i.purchase_unit}`
                    )}
                  </td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setCard(i)}>
                      البطاقة
                    </button>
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
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
      {card && <ItemCard item={card} canPrice={isStaff} onClose={() => setCard(null)} onAdded={reload} />}
    </div>
  )
}
