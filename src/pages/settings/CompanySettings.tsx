import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import ChoiceSelect from '../../components/ChoiceSelect'
import { useList } from '../../lib/lists/useList'
import { useAsync } from '../../lib/core/useAsync'
import {
  cleanRules,
  DISPLAY_LABEL,
  fetchSettings,
  saveSettings,
  SUPPLIER_RULES,
  type PriceDisplay,
  type Settings,
} from '../../lib/settings/settings'

/** How taxes show on quotes and how the supplier is chosen. Saved right away, and logged. */
export default function CompanySettings() {
  const { data, reload } = useAsync(fetchSettings)
  const colors = useList('colors')
  const [s, setS] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setS(data), [data])
  if (!s) return null

  async function change(patch: Partial<Settings>) {
    const next = { ...s!, ...patch, supplier_rules: cleanRules(patch.supplier_rules ?? s!.supplier_rules) }
    setS(next)
    // the waste percent has its own form: what this one read earlier must not go back over it
    const { waste_percent: _, ...own } = next
    const { error: err } = await saveSettings(own)
    setError(err ? 'ما اتحفظش، جرّب تاني' : null)
    reload()
  }
  const move = (i: number, by: number) => {
    const rules = [...s.supplier_rules]
    ;[rules[i], rules[i + by]] = [rules[i + by], rules[i]]
    void change({ supplier_rules: rules })
  }
  const unused = SUPPLIER_RULES.filter((r) => !s.supplier_rules.includes(r.id))

  return (
    <section className="page-stack">
      <h2>الضرائب والموردين</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={s.taxes_enabled}
          onChange={(e) => void change({ taxes_enabled: e.target.checked })}
        />
        <span>الضرائب شغّالة على عروض الأسعار</span>
      </label>
      <label className="field">
        <span>شكل الأسعار في عرض السعر</span>
        <select
          value={s.price_display}
          onChange={(e) => void change({ price_display: e.target.value as PriceDisplay })}
        >
          {(Object.keys(DISPLAY_LABEL) as PriceDisplay[]).map((d) => (
            <option key={d} value={d}>
              {DISPLAY_LABEL[d]}
            </option>
          ))}
        </select>
      </label>
      <div>
        <strong>قواعد اختيار المورد (بالترتيب)</strong>
        <p className="muted small">من غير قواعد، الموظف بيختار المورد أو بيتاخد السعر العام.</p>
        <ul className="plain-list">
          {s.supplier_rules.map((id, i) => (
            <li key={id}>
              {i + 1}. {SUPPLIER_RULES.find((r) => r.id === id)?.label}{' '}
              <button className="icon-btn" aria-label="فوق" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp size={16} />
              </button>
              <button
                className="icon-btn"
                aria-label="تحت"
                disabled={i === s.supplier_rules.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="link-btn small"
                onClick={() => void change({ supplier_rules: s.supplier_rules.filter((r) => r !== id) })}
              >
                شيل
              </button>
            </li>
          ))}
        </ul>
        {unused.map((r) => (
          <button
            key={r.id}
            className="btn btn-ghost btn-sm"
            onClick={() => void change({ supplier_rules: [...s.supplier_rules, r.id] })}
          >
            إضافة: {r.label}
          </button>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={s.suggest_lowest}
          onChange={(e) => void change({ suggest_lowest: e.target.checked })}
        />
        <span>اقترح أقل سعر لما يبقى فيه مورد أرخص</span>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.allow_manual_supplier}
          onChange={(e) => void change({ allow_manual_supplier: e.target.checked })}
        />
        <span>الموظف يقدر يغيّر المورد بإيده في سطر العرض</span>
      </label>
      <ChoiceSelect
        label="اللون الأساسي: سعره اللي بيظهر في مكتبة الأصناف (ولو مالوش سعر، بيظهر أقل سعر)"
        value={s.base_color_id ?? ''}
        entries={colors.data}
        onChange={(id) => void change({ base_color_id: id || null })}
        empty="من غير (أقل سعر دايمًا)"
      />
      {error && (
        <p className="msg msg-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
