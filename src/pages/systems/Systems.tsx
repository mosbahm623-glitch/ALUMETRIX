import { useState } from 'react'
import { Plus } from 'lucide-react'
import PageHead from '../../components/PageHead'
import { useAuth } from '../../auth/AuthProvider'
import { useAsync } from '../../lib/core/useAsync'
import { fetchSystems, makersOf } from '../../lib/systems/systems'
import SystemDialog from './SystemDialog'
import { useList } from '../../lib/lists/useList'

export default function Systems() {
  const { can } = useAuth()
  const canEdit = can('systems', 'edit')
  const { data, loading, failed } = useAsync(fetchSystems)
  const families = useList('material_families')
  const [family, setFamily] = useState('')
  const [maker, setMaker] = useState('')
  const [adding, setAdding] = useState(false)
  const rows = (data ?? []).filter((s) => (!family || s.family_id === family) && (!maker || s.maker === maker))

  return (
    <div className="page-stack">
      <PageHead
        title="القطاعات"
        note="كل قطاع (ألومنيوم أو UPVC) وأصنافه وأسعارها."
        actions={
          canEdit && (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" /> قطاع جديد
            </button>
          )
        }
      />
      <div className="segmented" role="tablist" aria-label="نوع الخامة">
        <button role="tab" aria-selected={!family} className={!family ? 'on' : ''} onClick={() => setFamily('')}>
          الكل
        </button>
        {(families.data ?? []).map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={family === f.id}
            className={family === f.id ? 'on' : ''}
            onClick={() => setFamily(f.id)}
          >
            {f.name}
          </button>
        ))}
      </div>
      <div className="toolbar">
        <select aria-label="الشركة" value={maker} onChange={(e) => setMaker(e.target.value)}>
          <option value="">كل الشركات</option>
          {makersOf(data ?? []).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : failed ? (
        <p className="msg msg-error">ما قدرناش نجيب القطاعات، جرّب تاني</p>
      ) : rows.length === 0 ? (
        <p className="empty">{data?.length ? 'مفيش قطاعات بالاختيار ده' : 'لسه مفيش قطاعات'}</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>القطاع</th>
                <th>النوع</th>
                <th>الشركة</th>
                <th>عدد الأصناف</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className={s.is_active ? undefined : 'row-off'}>
                  <td>
                    <a href={`#/systems/${s.id}`}>{s.name}</a>
                    {!s.is_active && <span className="chip">موقوف</span>}
                  </td>
                  <td>{s.family_name}</td>
                  <td>{s.maker}</td>
                  <td>{s.item_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && (
        <SystemDialog
          system={null}
          onClose={() => setAdding(false)}
          onSaved={(id) => {
            setAdding(false)
            window.location.hash = `#/systems/${id}`
          }}
        />
      )}
    </div>
  )
}
