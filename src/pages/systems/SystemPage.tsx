import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { money } from '../../lib/core/format'
import { fetchSystems, fetchSystemItems, unlinkItem } from '../../lib/systems/systems'
import ItemDialog from '../items/ItemDialog'
import LinkDialog from './LinkDialog'
import SystemDialog from './SystemDialog'

/** One system: its details and its items, grouped by category, with today's price. */
export default function SystemPage({ id }: { id: string }) {
  const { can } = useAuth()
  const canEdit = can('systems', 'edit')
  const systems = useAsync(fetchSystems)
  const items = useAsync(useCallback(() => fetchSystemItems(id), [id]))
  const [dialog, setDialog] = useState<'edit' | 'link' | 'new' | null>(null)
  const system = (systems.data ?? []).find((s) => s.id === id)
  const rows = items.data ?? []
  const groups = [...new Set(rows.map((i) => i.category_name))]
  const refresh = () => {
    setDialog(null)
    systems.reload()
    items.reload()
  }

  if (systems.loading) return <p className="muted">بيحمّل...</p>
  if (!system) return <p className="empty">النظام ده مش موجود</p>
  return (
    <div className="page-stack">
      <PageHead
        title={system.name}
        note={[system.family_name, system.maker, system.notes].filter(Boolean).join(' · ')}
        actions={
          canEdit && (
            <>
              <button className="btn btn-ghost" onClick={() => setDialog('edit')}>
                تعديل النظام
              </button>
              <button className="btn btn-ghost" onClick={() => setDialog('link')}>
                ربط / نسخ أصناف
              </button>
              <button className="btn btn-primary" onClick={() => setDialog('new')}>
                <Plus size={18} aria-hidden="true" /> صنف جديد
              </button>
            </>
          )
        }
      />
      <a href="#/systems">← كل الأنظمة</a>
      {rows.length === 0 ? (
        <p className="empty">لسه مفيش أصناف في النظام ده</p>
      ) : (
        groups.map((g) => (
          <section key={g} className="page-stack">
            <h2>{g}</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الكود</th>
                    <th>الاسم</th>
                    <th>الاستخدام</th>
                    <th>السعر الحالي</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .filter((i) => i.category_name === g)
                    .map((i) => (
                      <tr key={i.link_id} className={i.is_active ? undefined : 'row-off'}>
                        <td dir="ltr" className="cell-start">
                          {i.code}
                        </td>
                        <td>
                          {i.name}
                          {i.system_count > 1 && <span className="chip">مشترك في {i.system_count}</span>}
                        </td>
                        <td>{i.usage_unit}</td>
                        <td>
                          {i.current_price === null ? (
                            <span className="muted">مفيش سعر</span>
                          ) : (
                            `${money(i.current_price)} / ${i.purchase_unit}`
                          )}
                        </td>
                        <td className="row-actions">
                          {canEdit && (
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => void unlinkItem(i.link_id).then(refresh)}
                            >
                              فك الربط
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}
      {dialog === 'edit' && <SystemDialog system={system} onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === 'link' && (
        <LinkDialog
          systemId={id}
          linked={rows.map((r) => r.id)}
          onClose={() => setDialog(null)}
          onDone={() => {
            systems.reload()
            items.reload()
          }}
        />
      )}
      {dialog === 'new' && <ItemDialog item={null} systemId={id} onClose={() => setDialog(null)} onSaved={refresh} />}
    </div>
  )
}
