const STORAGE_KEY = 'dotaAccountId'

/** The account ID the visitor last loaded, or '' when they have not loaded one yet. */
export function savedAccountId(storage: Pick<Storage, 'getItem'> = localStorage): string {
  return storage.getItem(STORAGE_KEY) ?? ''
}
