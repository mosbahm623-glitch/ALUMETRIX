import { choices, type ListEntry } from '../lib/lists/lists'

type Props = {
  label: string
  value: string
  entries: ListEntry[] | null
  onChange: (id: string) => void
  /** the text of the "nothing chosen" row */
  empty?: string
}

/** A labelled box to pick one entry of a list: the active ones, and the chosen one even if stopped. */
export default function ChoiceSelect({ label, value, entries, onChange, empty = 'اختار' }: Props) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty}</option>
        {choices(entries, value).map((e) => (
          <option key={e.id} value={e.id}>
            {e.name}
          </option>
        ))}
      </select>
    </label>
  )
}
