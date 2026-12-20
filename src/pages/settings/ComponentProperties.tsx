import { useState, type FormEvent } from 'react'
import ChoiceSelect from '../../components/ChoiceSelect'
import { useAsync } from '../../lib/core/useAsync'
import { fetchList } from '../../lib/lists/lists'
import {
  deleteProperty,
  fetchProperties,
  KIND_TITLE,
  saveProperty,
  type ComponentProperty,
} from '../../lib/modelcomponents/modelcomponents'
import type { PropertyKind } from '../../lib/database.components'

const KINDS = Object.keys(KIND_TITLE) as PropertyKind[]

function KindSelect({
  value,
  onChange,
  label,
}: {
  value: PropertyKind
  onChange: (k: PropertyKind) => void
  label: string
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as PropertyKind)}>
      {KINDS.map((k) => (
        <option key={k} value={k}>
          {KIND_TITLE[k]}
        </option>
      ))}
    </select>
  )
}

function PropertyRow({ property, onChanged }: { property: ComponentProperty; onChanged: () => void }) {
  const [edit, setEdit] = useState<{ name: string; kind: PropertyKind } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(action: PromiseLike<{ error: { code?: string } | null }>) {
    const { error: err } = await action
    setError(
      err
        ? err.code === '23503'
          ? 'الخاصية دي عليها قيم في مكونات، ماينفعش تتمسح. اوقفها بدل المسح.'
          : 'ما اتحفظش، جرّب تاني'
        : null,
    )
    if (!err) {
      setEdit(null)
      onChanged()
    }
  }
  const base = { component_type_id: property.component_type_id }

  return (
    <li className={property.is_active ? undefined : 'muted'}>
      {edit === null ? (
        <>
          {property.name} ({KIND_TITLE[property.kind]}){' '}
          <button className="link-btn small" onClick={() => setEdit({ name: property.name, kind: property.kind })}>
            تعديل
          </button>{' '}
          <button
            className="link-btn small"
            onClick={() =>
              void run(saveProperty({ ...base, name: property.name, is_active: !property.is_active }, property.id))
            }
          >
            {property.is_active ? 'إيقاف' : 'تشغيل'}
          </button>{' '}
          <button
            className="link-btn small"
            onClick={() => {
              if (window.confirm(`تمسح الخاصية "${property.name}"؟`)) void run(deleteProperty(property.id))
            }}
          >
            مسح
          </button>
        </>
      ) : (
        <form
          className="toolbar"
          onSubmit={(e) => {
            e.preventDefault()
            void run(saveProperty({ ...base, ...edit }, property.id))
          }}
        >
          <input
            aria-label={`اسم ${property.name}`}
            value={edit.name}
            onChange={(e) => setEdit({ ...edit, name: e.target.value })}
          />
          <KindSelect
            label={`نوع ${property.name}`}
            value={edit.kind}
            onChange={(kind) => setEdit({ ...edit, kind })}
          />
          <button className="btn btn-ghost" type="submit">
            حفظ
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setEdit(null)}>
            إلغاء
          </button>
        </form>
      )}
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}

/** The properties each component type carries (name and kind), edited per type. */
export default function ComponentProperties() {
  const types = useAsync(() => fetchList('component_types'))
  const { data, reload } = useAsync(fetchProperties)
  const [typeId, setTypeId] = useState('')
  const [name, setName] = useState('')
  const [kind, setKind] = useState<PropertyKind>('text')
  const [error, setError] = useState<string | null>(null)
  const rows = (data ?? []).filter((p) => p.component_type_id === typeId)

  async function add(e: FormEvent) {
    e.preventDefault()
    const { error: err } = await saveProperty({ component_type_id: typeId, name, kind })
    if (err) return setError('اكتب اسم مش مستخدم قبل كده')
    setError(null)
    setName('')
    reload()
  }

  return (
    <section className="page-stack">
      <h2>خصائص المكونات</h2>
      <ChoiceSelect label="نوع المكوّن" value={typeId} entries={types.data} onChange={setTypeId} />
      {typeId && (
        <>
          <ul className="plain-list">
            {rows.map((p) => (
              <PropertyRow key={p.id} property={p} onChanged={reload} />
            ))}
          </ul>
          <form className="toolbar" onSubmit={add}>
            <input aria-label="إضافة خاصية" value={name} onChange={(e) => setName(e.target.value)} />
            <KindSelect label="نوع الخاصية" value={kind} onChange={setKind} />
            <button className="btn btn-ghost" type="submit">
              إضافة
            </button>
          </form>
          {error && (
            <p className="msg msg-error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  )
}
