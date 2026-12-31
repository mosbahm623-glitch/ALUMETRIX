import { describe, expect, it } from 'vitest'
import type { ModelSnapshot } from '../database.variables'
import { chosenComponents, missingParts } from './choices'

const comp = (id: string, option?: string) => ({
  id,
  item: { id: `item-${id}`, code: id, name: id },
  only: option ? { variable_id: 'glass', option_id: option } : null,
})
const snapshot = {
  variables: [{ variable_id: 'glass', name: 'نوع الزجاج' }],
  components: [comp('frame'), comp('single', 'o1'), comp('double', 'o2')],
} as unknown as ModelSnapshot
const pick = (value: string) => [{ variable_id: 'glass', value }]
const ids = (list: { id: string }[]) => list.map((c) => c.id)

describe('chosenComponents', () => {
  it('counts the common components and the ones of the choice made', () => {
    const { counted, missing } = chosenComponents(snapshot, pick('o2'))
    expect([ids(counted), missing]).toEqual([['frame', 'double'], []])
  })
  it('names the choice that is not made yet', () => {
    const { counted, missing } = chosenComponents(snapshot, [])
    expect([ids(counted), missing]).toEqual([['frame'], ['نوع الزجاج']])
  })
  it('counts every component of a copy taken before choices existed', () => {
    const old = { variables: [], components: [{ id: 'a' }, { id: 'b' }] } as unknown as ModelSnapshot
    expect(chosenComponents(old, []).counted).toHaveLength(2)
  })
})

describe('missingParts', () => {
  const filled = (id: string) => ({ component_id: id, material_id: `item-${id}` })
  it('names the components with no line, for the choice made only', () => {
    expect(missingParts(snapshot, pick('o2'), [filled('frame')])).toEqual(['double'])
    expect(missingParts(snapshot, pick('o2'), [filled('frame'), filled('double')])).toEqual([])
  })
  it('takes a line added by hand with the same item', () => {
    expect(
      missingParts(snapshot, pick('o1'), [filled('frame'), { component_id: null, material_id: 'item-single' }]),
    ).toEqual([])
  })
  it('names a choice not made', () => {
    expect(missingParts(snapshot, [], [filled('frame')])).toEqual(['اختيار نوع الزجاج'])
  })
  it('says nothing for a model with no components', () => {
    expect(missingParts({ variables: [], components: [] } as unknown as ModelSnapshot, [], [])).toEqual([])
  })
})
