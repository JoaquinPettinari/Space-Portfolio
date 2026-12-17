const storeName = 'entries'
type Entry = { key: string; value: unknown }

// A render reads synchronously. Only changed keys go to IndexedDB, together
// in one transaction for each React commit (e.g. a Paint slot and its index).
export class PcDisk {
  private data = new Map<string, unknown>()
  private pending = new Set<string>()
  private listeners = new Set<() => void>()
  private db?: IDBDatabase
  constructor(db?: IDBDatabase, entries: Entry[] = []) {
    this.db = db
    for (const { key, value } of entries) this.data.set(key, value)
    if (db) {
      db.onversionchange = this.close
      db.onclose = this.close
    }
  }
  persistent = () => !!this.db
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  close = () => {
    this.db?.close()
    this.db = undefined
    this.listeners.forEach((fn) => fn())
  }
  get(key: string) {
    return this.data.get(key)
  }
  list(prefix: string) {
    return [...this.data]
      .filter(([key]) => key.startsWith(prefix))
      .map(([, value]) => value)
  }
  put(key: string, value: unknown) {
    if (Object.is(this.data.get(key), value)) return
    this.data.set(key, value)
    this.schedule(key)
  }
  // A named document is confirmed in Paint only when its transaction commits.
  async saveFile(key: string, value: unknown) {
    const db = this.db
    if (db) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = () =>
          reject(
            new Error('Could not save. Check storage space or use Save PNG.'),
          )
        tx.objectStore(storeName).add({ key, value })
      })
    }
    this.data.set(key, value)
  }
  remove(key: string) {
    if (this.data.delete(key)) this.schedule(key)
  }
  clearPrefix(prefix: string) {
    for (const key of this.data.keys())
      if (key.startsWith(prefix)) this.remove(key)
  }
  private schedule(key: string) {
    if (!this.db) return
    if (!this.pending.size) queueMicrotask(() => this.flush())
    this.pending.add(key)
  }
  private flush() {
    if (!this.db || !this.pending.size) return
    let tx: IDBTransaction | undefined
    try {
      tx = this.db.transaction(storeName, 'readwrite')
      tx.onabort = this.close
      const store = tx.objectStore(storeName)
      for (const key of this.pending) {
        if (this.data.has(key)) store.put({ key, value: this.data.get(key) })
        else store.delete(key)
      }
    } catch {
      tx?.abort()
      this.close()
    } finally {
      this.pending.clear()
    }
  }
}

export async function openPcDisk(): Promise<PcDisk> {
  return new Promise<PcDisk>((resolve, reject) => {
    const request = indexedDB.open('cruz-del-sur.recreation', 1)
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject()
    }
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () =>
      request.result.createObjectStore(storeName, { keyPath: 'key' })
    request.onsuccess = () => {
      const db = request.result
      if (blocked) {
        db.close()
        return
      }
      try {
        const read = db.transaction(storeName).objectStore(storeName).getAll()
        read.onerror = () => {
          db.close()
          reject(read.error)
        }
        read.onsuccess = () => resolve(new PcDisk(db, read.result))
      } catch (error) {
        db.close()
        reject(error)
      }
    }
  }).catch(() => new PcDisk())
}
