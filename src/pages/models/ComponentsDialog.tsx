import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import LoadFailed from '../../components/LoadFailed'
import Dialog from '../../components/Dialog'
import { useAsync } from '../../lib/core/useAsync'
import { fetchItems } from '../../lib/items/items'
import { fetchUnits } from '../../lib/lists/lists'
import { useList } from '../../lib/lists/useList'
import type { Model } from '../../lib/models/models'
import {
  deleteComponent,
  fetchComponents,
  valuesText,
  type ModelComponent,
} from '../../lib/modelcomponents/modelcomponents'
import { quoteOptionEntries } from '../../lib/variables/optionEntries'
import { modelFormulaVars } from '../../lib/variables/formulaVars'
import { fetchModelVariables, fetchOptions, fetchVariables } from '../../lib/variables/variables'
import ComponentForm from './ComponentForm'

type Props = { model: Model; canEdit: boolean; onClose: () => void }

/** The components of one model: each is a type, an item from the library and its type's property values. */
export default function ComponentsDialog({ model, canEdit, onClose }: Props) {
  const load = useAsync(useCallback(() => fetchComponents(model.id), [model.id]))
  const types = useList('component_types')
  const variables = useAsync(fetchVariables)
  const modelValues = useAsync(fetchModelVariables)
  const options = useAsync(fetchOptions)
  const units = useAsync(fetchUnits)
  const items = useAsync(fetchItems)
  const [editing, setEditing] = useState<ModelComponent | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const quoteOptions = quoteOptionEntries(variables.data ?? [], options.data, model)
  const itemEntries = (items.data ?? []).map((i) => ({
    id: i.id,
    name: `${i.code} - ${i.name}`,
    sort: 0,
    is_active: i.is_active,
  }))

  async function remove(c: ModelComponent) {
    if (!window.confirm(`تمسح المكوّن "${c.component_type_name}"؟`)) return
    const { error: err } = await deleteComponent(c.id)
    setError(err ? 'ما اتمسحش، جرّب تاني' : null)
    if (!err) load.reload()
  }

  return (
    <Dialog title="مكونات الموديل" subtitle={model.name} onClose={onClose}>
      <div className="page-stack">
        {error && (
          <p className="msg msg-error" role="alert">
            {error}
          </p>
        )}
        {load.loading ? (
          <p className="muted">بيحمّل...</p>
        ) : load.failed ? (
          <LoadFailed what="المكونات" onRetry={load.reload} />
        ) : (load.data ?? []).length === 0 ? (
          <p className="empty">لسه مفيش مكونات للموديل ده</p>
        ) : (
          <ul className="plain-list">
            {(load.data ?? []).map((c) => (
              <li key={c.id}>
                <strong>{c.component_type_name}</strong>
                {c.code && (
                  <span className="muted small" dir="ltr">
                    {' '}
                    [{c.code}]
                  </span>
                )}
                {c.material_name && ` — ${c.material_code} - ${c.material_name}`}
                {c.values.length > 0 && (
                  <div className="muted small">{valuesText(c, variables.data, options.data)}</div>
                )}
                <div className="muted small">الكمية: {c.quantity ?? 'لسه ما اتكتبتش'}</div>
                {c.only_option_id && (
                  <div className="muted small">
                    بيتحسب بس مع {quoteOptions.find((o) => o.id === c.only_option_id)?.name}
                  </div>
                )}
                {c.notes && <div className="muted small">{c.notes}</div>}
                {canEdit && (
                  <>
                    <button className="link-btn small" onClick={() => setEditing(c)}>
                      تعديل
                    </button>{' '}
                    <button className="link-btn small" onClick={() => void remove(c)}>
                      مسح
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && editing === null && (
          <button className="btn btn-ghost" onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden="true" /> مكوّن جديد
          </button>
        )}
        {editing !== null && (variables.failed || modelValues.failed) && (
          <p className="msg msg-error">ما قدرناش نجيب متغيرات الموديل، جرّب تاني</p>
        )}
        {editing !== null && variables.data && modelValues.data && (
          <ComponentForm
            key={editing === 'new' ? 'new' : editing.id}
            modelId={model.id}
            component={editing === 'new' ? null : editing}
            types={types.data}
            items={itemEntries}
            variables={variables.data}
            modelVars={modelFormulaVars(variables.data, modelValues.data, model, units.data)}
            quoteOptions={quoteOptions}
            options={options.data}
            units={units.data}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              load.reload()
            }}
          />
        )}
      </div>
    </Dialog>
  )
}
