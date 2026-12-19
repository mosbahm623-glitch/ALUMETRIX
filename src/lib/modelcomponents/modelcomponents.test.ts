import { describe, expect, it } from 'vitest'
import {
  componentArgs,
  emptyComponentForm,
  propertiesOf,
  valuesText,
  type ComponentProperty,
  type ModelComponent,
} from './modelcomponents'

const prop = (id: string, kind: 'text' | 'number', type = 't1', active = true): ComponentProperty => ({
  id,
  component_type_id: type,
  name: `خاصية ${id}`,
  kind,
  sort: 0,
  is_active: active,
})
const thickness = prop('p1', 'number')
const finish = prop('p2', 'text')
const other = prop('p3', 'text', 't2')
const stopped = prop('p4', 'text', 't1', false)

describe('componentArgs', () => {
  it('needs a type', () => {
    expect(componentArgs(emptyComponentForm(), 'm', [])).toEqual({ error: 'اختار نوع المكوّن' })
  })

  it('builds the call: trimmed values, blank ones dropped, no item as null, new component has no id', () => {
    const form = { typeId: 't1', materialId: '', notes: '  ', values: { p1: ' 6 ', p2: '  ' } }
    expect(componentArgs(form, 'm', [thickness, finish])).toEqual({
      args: {
        p_id: null,
        p_model: 'm',
        p_type: 't1',
        p_material: null,
        p_notes: null,
        p_values: [{ property_id: 'p1', value: '6' }],
      },
    })
  })

  it('keeps the id when editing and the chosen item', () => {
    const form = { typeId: 't1', materialId: 'item1', notes: ' ملاحظة ', values: {} }
    const built = componentArgs(form, 'm', [], 'c1')
    expect(built).toMatchObject({ args: { p_id: 'c1', p_material: 'item1', p_notes: 'ملاحظة' } })
  })

  it('refuses text in a number property, naming it', () => {
    const form = { typeId: 't1', materialId: '', notes: '', values: { p1: 'ست' } }
    expect(componentArgs(form, 'm', [thickness])).toEqual({ error: '"خاصية p1" لازم يكون رقم' })
  })

  it('ignores values typed for a property the type does not show', () => {
    const form = { typeId: 't1', materialId: '', notes: '', values: { p3: 'x' } }
    expect(componentArgs(form, 'm', [thickness])).toMatchObject({ args: { p_values: [] } })
  })
})

describe('propertiesOf', () => {
  const all = [thickness, finish, other, stopped]
  it("lists the type's active properties only", () => {
    expect(propertiesOf(all, 't1').map((p) => p.id)).toEqual(['p1', 'p2'])
  })
  it('keeps a stopped property that already holds a value', () => {
    const form = { ...emptyComponentForm(), typeId: 't1', values: { p4: 'x' } }
    expect(propertiesOf(all, 't1', form).map((p) => p.id)).toEqual(['p1', 'p2', 'p4'])
  })
  it('is empty with no properties loaded', () => {
    expect(propertiesOf(null, 't1')).toEqual([])
  })
})

describe('emptyComponentForm / valuesText', () => {
  const c: ModelComponent = {
    id: 'c1',
    model_id: 'm',
    component_type_id: 't1',
    component_type_name: 'زجاج',
    material_id: 'i1',
    material_code: 'G1',
    material_name: 'شفاف',
    notes: 'ن',
    values: [{ property_id: 'p1', value: '6' }],
  }
  it('fills the form from a component', () => {
    expect(emptyComponentForm(c)).toEqual({ typeId: 't1', materialId: 'i1', notes: 'ن', values: { p1: '6' } })
  })
  it('names each value by its property', () => {
    expect(valuesText(c, [thickness])).toBe('خاصية p1: 6')
  })
})
