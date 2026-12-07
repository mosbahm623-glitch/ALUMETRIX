import { useState } from 'react'
import { Plus } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { dateText, num } from '../../lib/core/format'
import { fetchMaterials, KIND_LABEL, UNIT_LABEL, type Kind, type Material } from '../../lib/materials/materials'
import MaterialDialog from './MaterialDialog'
import PricesDialog from './PricesDialog'

const KINDS = Object.keys(KIND_LABEL) as Kind[]

export default function Materials() {
  const { can } = useAuth()
  const canEdit = can('materials', 'edit')
  const { data, loading, failed, reload } = useAsync(fetchMaterials)
  const [kind, setKind] = useState<Kind>('profile')
  const [editing, setEditing] = useState<Material | 'new' | null>(null)
  const [pricing, setPricing] = useState<Material | null>(null)
  const rows = (data ?? []).filter((m) => m.kind === kind)

  return (
    <div className="page-stack">
      <PageHead
        title="الخامات والأسعار"
        note="كل سعر جديد بيتسجّل بتاريخه، والأسعار القديمة بتفضل زي ما هي."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={18} aria-hidden="true" /> خامة جديدة
            </button>
          )
        }
      />
      <div className="segmented" role="tablist" aria-label="نوع الخامة">
        {KINDS.map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            className={kind === k ? 'on' : ''}
            onClick={() => setKind(k)}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب الخامات، جرّب تاني</p>
      ) : rows.length === 0 ? (
        <p className="empty">لسه مفيش {KIND_LABEL[kind]}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الكود</th>
                <th>الاسم</th>
                {kind === 'profile' && <th>طول العود (مم)</th>}
                {kind === 'profile' && <th>وزن المتر (كجم)</th>}
                <th>السعر الحالي</th>
                <th>من تاريخ</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className={m.is_active ? undefined : 'row-off'}>
                  <td dir="ltr" className="cell-start">
                    {m.code}
                  </td>
                  <td>
                    {m.name}
                    {!m.is_active && <span className="chip">موقوفة</span>}
                  </td>
                  {kind === 'profile' && <td>{m.bar_length_mm !== null && num(m.bar_length_mm)}</td>}
                  {kind === 'profile' && <td>{m.weight_kg_per_m !== null && num(m.weight_kg_per_m)}</td>}
                  <td>
                    {m.current_price === null ? (
                      <span className="muted">مفيش سعر</span>
                    ) : (
                      `${num(m.current_price)} / ${UNIT_LABEL[m.unit]}`
                    )}
                  </td>
                  <td>{m.price_from && dateText(m.price_from)}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => setPricing(m)}>
                      الأسعار
                    </button>
                    {canEdit && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(m)}>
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
        <MaterialDialog
          material={editing === 'new' ? null : editing}
          kind={kind}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
      {pricing && (
        <PricesDialog material={pricing} canEdit={canEdit} onClose={() => setPricing(null)} onAdded={reload} />
      )}
    </div>
  )
}
