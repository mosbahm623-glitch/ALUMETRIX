import { useState, type FormEvent } from 'react'
import { useAsync } from '../../lib/core/useAsync'
import { numberOrNull } from '../../lib/core/format'
import { fetchTaxes, saveTax, taxRow } from '../../lib/settings/settings'

/** The taxes of the factory: name, rate, automatic on every quote or not. A used tax is stopped, never deleted. */
export default function TaxEditor() {
  const { data, loading, reload } = useAsync(fetchTaxes)
  const [form, setForm] = useState({ name: '', rate: '', autoApply: true })
  const [error, setError] = useState<string | null>(null)

  async function add(e: FormEvent) {
    e.preventDefault()
    const built = taxRow(form)
    if ('error' in built) return setError(built.error)
    const { error: err } = await saveTax(built.row)
    if (err) return setError('اكتب اسم مش مستخدم قبل كده')
    setError(null)
    setForm({ name: '', rate: '', autoApply: true })
    reload()
  }

  return (
    <section className="page-stack">
      <h2>الضرائب</h2>
      {loading ? (
        <p className="muted">بيحمّل...</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>النسبة %</th>
                <th>تلقائية على العروض</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((t) => (
                <tr key={t.id} className={t.is_active ? undefined : 'row-off'}>
                  <td>{t.name}</td>
                  <td>
                    <input
                      aria-label={`نسبة ${t.name}`}
                      defaultValue={t.rate}
                      inputMode="decimal"
                      dir="ltr"
                      onBlur={(e) => {
                        const rate = numberOrNull(e.target.value)
                        if (rate !== null && rate >= 0 && rate !== t.rate) void saveTax({ rate }, t.id).then(reload)
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${t.name} تلقائية`}
                      checked={t.auto_apply}
                      onChange={(e) => void saveTax({ auto_apply: e.target.checked }, t.id).then(reload)}
                    />
                  </td>
                  <td>
                    <button
                      className="link-btn small"
                      onClick={() => void saveTax({ is_active: !t.is_active }, t.id).then(reload)}
                    >
                      {t.is_active ? 'إيقاف' : 'تشغيل'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">تغيير النسبة بيأثر على العروض الجاية بس، والعروض المعتمدة بتفضل زي ما هي.</p>
      <form className="toolbar" onSubmit={add}>
        <input
          aria-label="اسم الضريبة"
          placeholder="اسم الضريبة"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          aria-label="النسبة"
          placeholder="%"
          value={form.rate}
          onChange={(e) => setForm({ ...form, rate: e.target.value })}
          inputMode="decimal"
          dir="ltr"
        />
        <label className="check">
          <input
            type="checkbox"
            checked={form.autoApply}
            onChange={(e) => setForm({ ...form, autoApply: e.target.checked })}
          />
          <span>تلقائية</span>
        </label>
        <button className="btn btn-ghost" type="submit">
          إضافة ضريبة
        </button>
      </form>
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
