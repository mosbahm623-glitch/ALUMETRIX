import { describe, expect, it } from 'vitest'
import {
  emptyVariableForm,
  modelValueArgs,
  plainValueArgs,
  rangeText,
  shownValue,
  snapshotLines,
  variableRow,
  variablesForComponent,
  variablesForModel,
  type Variable,
} from './variables'
import type { ModelSnapshot } from '../database.variables'

const v = (id: string, patch: Partial<Variable> = {}): Variable => ({
  id,
  scope: 'model',
  component_type_id: null,
  name: `متغير ${id}`,
  code: id,
  kind: 'number',
  unit_id: null,
  source: 'fixed',
  size_role: null,
  product_type_id: null,
  opening_type_id: null,
  is_required: false,
  sort: 0,
  is_active: true,
  ...patch,
})
const entry = (value: string, min = '', max = '') => ({ value, min, max })

describe('variableRow', () => {
  const form = { ...emptyVariableForm('model'), name: ' الضلف ', code: 'sash_count' }
  it('builds a model variable row', () => {
    expect(variableRow(form)).toMatchObject({
      row: {
        scope: 'model',
        name: 'الضلف',
        code: 'sash_count',
        kind: 'number',
        source: 'fixed',
        component_type_id: null,
      },
    })
  })
  it('needs a name and a clean code', () => {
    expect(variableRow({ ...form, name: ' ' })).toEqual({ error: 'اكتب اسم المتغير' })
    expect('error' in variableRow({ ...form, code: 'Bad Code' })).toBe(true)
  })
  it('a component variable needs its type; a value typed with the quote must be a number', () => {
    expect(variableRow({ ...emptyVariableForm('component'), name: 'x', code: 'x' })).toEqual({
      error: 'اختار نوع المكوّن',
    })
    expect('error' in variableRow({ ...form, source: 'input', kind: 'text' })).toBe(true)
  })
  it('keeps the unit only for numbers and the size role only for inputs', () => {
    const input = variableRow({ ...form, source: 'input', sizeRole: 'width', unitId: 'u' })
    expect(input).toMatchObject({ row: { size_role: 'width', unit_id: 'u' } })
    expect(variableRow({ ...form, kind: 'text', unitId: 'u', sizeRole: 'width' })).toMatchObject({
      row: { size_role: null, unit_id: null },
    })
  })
})

describe('which variables apply', () => {
  const all = [
    v('a'),
    v('door', { product_type_id: 'door' }),
    v('slide', { opening_type_id: 'slide' }),
    v('off', { is_active: false }),
    v('c1', { scope: 'component', component_type_id: 't1' }),
  ]
  it('a model gets the general ones and those of its product type and opening method', () => {
    const ids = (p: string, o: string) =>
      variablesForModel(all, { productTypeId: p, openingTypeId: o }).map((x) => x.id)
    expect(ids('window', 'slide')).toEqual(['a', 'slide'])
    expect(ids('door', 'hinge')).toEqual(['a', 'door'])
  })
  it('a stopped variable shows only while a value is kept for it', () => {
    const m = { productTypeId: 'window', openingTypeId: 'x' }
    expect(variablesForModel(all, m, (id) => id === 'off').map((x) => x.id)).toContain('off')
  })
  it('a component gets its own type', () => {
    expect(variablesForComponent(all, 't1', () => false).map((x) => x.id)).toEqual(['c1'])
    expect(variablesForComponent(all, 't2', () => false)).toEqual([])
  })
})

describe('modelValueArgs', () => {
  const sash = v('sash')
  const width = v('w', { source: 'input', size_role: 'width' })
  it('fixed ones keep a value, inputs keep limits, blanks are skipped', () => {
    expect(modelValueArgs([sash, width], { sash: entry(' 2 '), w: entry('', '100', '300') })).toEqual({
      args: [
        { variable_id: 'sash', value: '2' },
        { variable_id: 'w', min: 100, max: 300 },
      ],
    })
    expect(modelValueArgs([sash, width], {})).toEqual({ args: [] })
  })
  it('refuses a bad number, min over max, and a missing required value', () => {
    expect(modelValueArgs([sash], { sash: entry('two') })).toEqual({ error: '"متغير sash" لازم يكون رقم' })
    expect('error' in modelValueArgs([width], { w: entry('', '300', '100') })).toBe(true)
    expect('error' in modelValueArgs([width], { w: entry('', 'x', '') })).toBe(true)
    expect(modelValueArgs([v('r', { is_required: true })], {})).toEqual({ error: '"متغير r" مطلوب' })
  })
})

describe('plainValueArgs', () => {
  it('trims values and drops blanks', () => {
    expect(plainValueArgs([v('a'), v('b', { kind: 'text' })], { a: entry(' 6 '), b: entry(' ') })).toEqual({
      args: [{ variable_id: 'a', value: '6' }],
    })
  })
})

describe('showing values', () => {
  const options = [{ id: 'o1', variable_id: 'g', name: 'مزدوج', sort: 0, is_active: true }]
  it('names a choice, says yes or no', () => {
    expect(shownValue(v('g', { kind: 'choice' }), 'o1', options)).toBe('مزدوج')
    expect(shownValue(v('y', { kind: 'yes_no' }), 'true', null)).toBe('نعم')
    expect(shownValue(v('y', { kind: 'yes_no' }), 'false', null)).toBe('لا')
    expect(shownValue(v('n'), '6', null)).toBe('6')
  })
  it('writes ranges', () => {
    expect(rangeText(100, 300)).toBe('100 – 300')
    expect(rangeText(100, null)).toBe('من 100')
    expect(rangeText(null, 300)).toBe('حتى 300')
    expect(rangeText(null, null)).toBe('')
  })
})

describe('snapshotLines', () => {
  const snapshot = {
    captured_at: '2026-12-20T10:00:00Z',
    model: { id: 'm', name: 'M' },
    variables: [
      {
        variable_id: 's',
        code: 'sash_count',
        name: 'الضلف',
        kind: 'number',
        unit: null,
        source: 'fixed',
        size_role: null,
        required: false,
        value: '2',
        min: null,
        max: null,
      },
      {
        variable_id: 'w',
        code: 'width',
        name: 'العرض',
        kind: 'number',
        unit: 'سم',
        source: 'input',
        size_role: 'width',
        required: true,
        value: null,
        min: 100,
        max: 300,
      },
      {
        variable_id: 'h',
        code: 'handles',
        name: 'المقابض',
        kind: 'number',
        unit: null,
        source: 'input',
        size_role: null,
        required: false,
        value: null,
        min: 1,
        max: 4,
      },
    ],
    components: [
      {
        id: 'c',
        code: 'glass1',
        notes: null,
        type: { id: 't', name: 'زجاج' },
        item: { id: 'i', code: 'GL1', name: 'زجاج شفاف' },
        values: [{ variable_id: 'th', code: 'thickness', name: 'السمك', kind: 'number', unit: 'مم', value: '6' }],
      },
    ],
  } as unknown as ModelSnapshot
  it('shows fixed values, limits and typed inputs, then the components', () => {
    expect(snapshotLines(snapshot, [{ variable_id: 'h', value: '2' }])).toEqual([
      { label: 'الضلف', text: '2' },
      { label: 'العرض', text: 'الحدود 100 – 300 سم' },
      { label: 'المقابض', text: '2 · الحدود 1 – 4' },
      { label: 'زجاج [glass1]', text: 'GL1 - زجاج شفاف · السمك: 6 مم' },
    ])
  })
})
