import { useCallback } from 'react'
import { useAsync } from '../core/useAsync'
import { fetchList, type ListName } from './lists'

/**
 * One of the simple lists, loaded once per page (again only after `reload`). The fetch function is made once per list
 * name: `useAsync` re-runs whenever its function changes, so a fresh arrow on every render would re-ask the server
 * forever and could leave the list empty.
 */
export const useList = (list: ListName) => useAsync(useCallback(() => fetchList(list), [list]))
