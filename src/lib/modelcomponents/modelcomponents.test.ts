import { describe, expect, it } from 'vitest'
import { componentArgs, emptyComponentForm, valuesText, type ModelComponent } from './modelcomponents'
import type { Variable } from '../variables/variables'

const variable = (id: string, kind: 'text' | 'number', required = false): Variable => ({
  id,
  scope: 'component',
  component_type_id: 't1',
  name: `خاصية ${id}`,
  code: id,
  kind,
  unit_id: null,
  source: 'fixed',
  size_role: null,
  product_type_id: null,
  opening_type_id: null,
  is_required: required,
  sort: 0,
  is_active: true,
})
const thickness = variable('p1', 'number')
const finish = variable('p2', 'text')
const form = (patch: object = {}) => ({ ...emptyComponentForm(), typeId: 't1', ...patch })
const val = (value: string) => ({ value, min: '', max: '' })

describe('componentArgs', () => {
  it('needs a type', () => {
    expect(componentArgs(emptyComponentForm(), 'm', [], [])).toEqual({ error: 'اختار نوع المكوّن' })
  })

  it('builds the call: trimmed values, blank ones dropped, no item as null, new component has no id', () => {
    const f = form({ notes: '  ', values: { p1: val(' 6 '), p2: val('  ') } })
    expect(componentArgs(f, 'm', [thickness, finish], [])).toEqual({
      args: {
        p_id: null,
        p_model: 'm',
        p_type: 't1',
        p_material: null,
        p_notes: null,
        p_code: null,
        p_quantity: null,
        p_only_option: null,
        p_values: [{ variable_id: 'p1', value: '6' }],
      },
    })
  })

  it('keeps the id when editing, the chosen item and the code', () => {
    const built = componentArgs(form({ materialId: 'item1', notes: ' ملاحظة ', code: ' glass1 ' }), 'm', [], [], 'c1')
    expect(built).toMatchObject({ args: { p_id: 'c1', p_material: 'item1', p_notes: 'ملاحظة', p_code: 'glass1' } })
  })

  it('keeps a quantity as typed, and refuses one it cannot read', () => {
    expect(componentArgs(form({ quantity: ' المحيط × 1.1 ' }), 'm', [], [])).toMatchObject({
      args: { p_quantity: 'المحيط × 1.1' },
    })
    expect(componentArgs(form({ quantity: 'المحيط ×' }), 'm', [], [])).toEqual({
      error: 'الكمية: المعادلة ناقصة أو مكتوبة غلط',
    })
  })

  it('takes a formula over the variables it is given, and refuses a code that is not one of them', () => {
    const f = form({ quantity: 'sash_count × 2' })
    const sashes = { code: 'sash_count', name: 'عدد الضلف', unit: null, value: 2 }
    expect(componentArgs(f, 'm', [], [sashes])).toMatchObject({ args: { p_quantity: 'sash_count × 2' } })
    expect(componentArgs(f, 'm', [], [])).toEqual({
      error: 'الكمية: "sash_count" مش متعرّف أو مالوش قيمة في الموديل',
    })
  })

  it('refuses a bad code', () => {
    expect('error' in componentArgs(form({ code: 'Glass 1' }), 'm', [], [])).toBe(true)
  })

  it('refuses text in a number variable, naming it', () => {
    expect(componentArgs(form({ values: { p1: val('ست') } }), 'm', [thickness], [])).toEqual({
      error: '"خاصية p1" لازم يكون رقم',
    })
  })

  it('refuses a missing required value', () => {
    expect(componentArgs(form(), 'm', [variable('p3', 'text', true)], [])).toEqual({ error: '"خاصية p3" مطلوب' })
  })

  it('ignores values typed for a variable the type does not show', () => {
    expect(componentArgs(form({ values: { p9: val('x') } }), 'm', [thickness], [])).toMatchObject({
      args: { p_values: [] },
    })
  })
})

describe('emptyComponentForm / valuesText', () => {
  const c: ModelComponent = {
    id: 'c1',
    model_id: 'm',
    code: 'glass1',
    component_type_id: 't1',
    component_type_name: 'زجاج',
    material_id: 'i1',
    material_code: 'G1',
    material_name: 'شفاف',
    notes: 'ن',
    quantity: '3',
    only_option_id: 'o1',
    values: [{ variable_id: 'p1', value: '6' }],
  }
  it('fills the form from a component', () => {
    expect(emptyComponentForm(c)).toEqual({
      typeId: 't1',
      materialId: 'i1',
      code: 'glass1',
      notes: 'ن',
      quantity: '3',
      onlyOptionId: 'o1',
      values: { p1: val('6') },
    })
  })
  it('names each value by its variable', () => {
    expect(valuesText(c, [thickness], null)).toBe('خاصية p1: 6')
  })
})
