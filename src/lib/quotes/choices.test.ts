import { describe, expect, it } from 'vitest'
import type { ModelSnapshot } from '../database.variables'
import { chosenComponents, leftoverLines } from './choices'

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
    const { counted, others, missing } = chosenComponents(snapshot, pick('o2'))
    expect([ids(counted), ids(others), missing]).toEqual([['frame', 'double'], ['single'], []])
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

describe('leftoverLines', () => {
  const lines = ['frame', 'single', 'double', 'by-hand'].map((id) => ({ material_id: `item-${id}` }))
  it('finds the lines of the other choice only', () => {
    expect(leftoverLines(snapshot, pick('o2'), lines)).toEqual([{ material_id: 'item-single' }])
    expect(leftoverLines(snapshot, [], lines)).toEqual([])
  })
  it('leaves an item that both choices use', () => {
    const shared = {
      ...snapshot,
      components: [comp('x', 'o1'), { ...comp('x', 'o2'), id: 'y' }],
    } as unknown as ModelSnapshot
    expect(leftoverLines(shared, pick('o2'), [{ material_id: 'item-x' }])).toEqual([])
  })
})
