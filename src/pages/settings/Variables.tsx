import { useState } from 'react'
import { Plus } from 'lucide-react'
import ChoiceSelect from '../../components/ChoiceSelect'
import { useAsync } from '../../lib/core/useAsync'
import { fetchList, fetchUnits } from '../../lib/lists/lists'
import {
  deleteVariable,
  fetchOptions,
  fetchVariables,
  KIND_TITLE,
  saveVariable,
  type Variable,
} from '../../lib/variables/variables'
import type { VariableScope } from '../../lib/database.variables'
import VariableEditor from './VariableEditor'

const fetchComponentTypes = () => fetchList('component_types')
const fetchProductTypes = () => fetchList('product_types')
const fetchOpeningTypes = () => fetchList('opening_types')

const SCOPE_TITLE: Record<VariableScope, string> = { model: 'متغيرات الموديل', component: 'خصائص المكونات' }

/** Every variable a factory defines: the ones a model carries and the ones each component type carries. */
export default function Variables() {
  const { data, reload } = useAsync(fetchVariables)
  const options = useAsync(fetchOptions)
  const units = useAsync(fetchUnits)
  const types = useAsync(fetchComponentTypes)
  const productTypes = useAsync(fetchProductTypes)
  const openingTypes = useAsync(fetchOpeningTypes)
  const [scope, setScope] = useState<VariableScope>('model')
  const [typeId, setTypeId] = useState('')
  const [editing, setEditing] = useState<Variable | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const rows = (data ?? []).filter((v) => v.scope === scope && (scope === 'model' || v.component_type_id === typeId))
  const nameOf = (list: { id: string; name: string }[] | null, id: string | null) =>
    (list ?? []).find((x) => x.id === id)?.name

  async function run(action: PromiseLike<{ error: { code?: string } | null }>) {
    const { error: err } = await action
    setError(
      err
        ? err.code === '23503'
          ? 'المتغير ده عليه قيم، ماينفعش يتمسح. اوقفه بدل المسح.'
          : 'ما اتحفظش، جرّب تاني'
        : null,
    )
    if (!err) reload()
  }

  const where = (v: Variable) =>
    [
      v.source === 'input' ? 'بيتكتب مع العرض' : null,
      nameOf(productTypes.data, v.product_type_id),
      nameOf(openingTypes.data, v.opening_type_id),
    ]
      .filter(Boolean)
      .join(' · ')

  return (
    <section className="page-stack">
      <h2>المتغيرات والخصائص</h2>
      <div className="segmented" role="tablist" aria-label="نوع المتغيرات">
        {(Object.keys(SCOPE_TITLE) as VariableScope[]).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={scope === s}
            className={scope === s ? 'on' : ''}
            onClick={() => setScope(s)}
          >
            {SCOPE_TITLE[s]}
          </button>
        ))}
      </div>
      {scope === 'component' && (
        <ChoiceSelect label="نوع المكوّن" value={typeId} entries={types.data} onChange={setTypeId} />
      )}
      {(scope === 'model' || typeId) && (
        <>
          <ul className="plain-list">
            {rows.map((v) => (
              <li key={v.id} className={v.is_active ? undefined : 'muted'}>
                {v.name}{' '}
                <span className="muted small" dir="ltr">
                  [{v.code}]
                </span>{' '}
                ({KIND_TITLE[v.kind]}){where(v) && <span className="muted small"> — {where(v)}</span>}{' '}
                <button className="link-btn small" onClick={() => setEditing(v)}>
                  تعديل
                </button>{' '}
                <button
                  className="link-btn small"
                  onClick={() =>
                    void run(
                      saveVariable(
                        { scope: v.scope, name: v.name, code: v.code, kind: v.kind, is_active: !v.is_active },
                        v.id,
                      ),
                    )
                  }
                >
                  {v.is_active ? 'إيقاف' : 'تشغيل'}
                </button>{' '}
                <button
                  className="link-btn small"
                  onClick={() => {
                    if (window.confirm(`تمسح المتغير "${v.name}"؟`)) void run(deleteVariable(v.id))
                  }}
                >
                  مسح
                </button>
              </li>
            ))}
          </ul>
          <button className="btn btn-ghost" onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden="true" /> متغير جديد
          </button>
        </>
      )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
      {editing && (
        <VariableEditor
          key={editing === 'new' ? 'new' : editing.id}
          scope={scope}
          componentTypeId={typeId}
          variable={editing === 'new' ? null : editing}
          options={options.data ?? []}
          units={units.data}
          productTypes={productTypes.data}
          openingTypes={openingTypes.data}
          onClose={() => setEditing(null)}
          onSaved={() => {
            options.reload()
            reload()
            if (editing === 'new') setEditing(null)
          }}
        />
      )}
    </section>
  )
}
