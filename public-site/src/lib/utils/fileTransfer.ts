const DB_NAME = 'netcafe-file-handoff';
const STORE_NAME = 'pending-print-files';
const RECORD_KEY = 'latest-batch';

interface StoredFileEntry {
  name: string;
  type: string;
  lastModified: number;
  buffer: ArrayBuffer;
}

function openHandoffDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Saves processed client-side File(s) from /tools into IndexedDB so /print
 * can load them automatically when the customer clicks "Send directly to Print Queue".
 */
export async function savePendingPrintFiles(files: File[]): Promise<void> {
  if (typeof window === 'undefined' || files.length === 0) return;

  const entries: StoredFileEntry[] = await Promise.all(
    files.map(async (file) => ({
      name: file.name,
      type: file.type,
      lastModified: file.lastModified,
      buffer: await file.arrayBuffer(),
    }))
  );

  const db = await openHandoffDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entries, RECORD_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * Reads and clears any pending files forwarded from /tools to /print.
 */
export async function consumePendingPrintFiles(): Promise<File[]> {
  if (typeof window === 'undefined') return [];

  try {
    const db = await openHandoffDb();
    const entries = await new Promise<StoredFileEntry[] | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getReq = store.get(RECORD_KEY);
        getReq.onsuccess = () => {
          const val = getReq.result as StoredFileEntry[] | undefined;
          if (val) store.delete(RECORD_KEY);
          resolve(val);
        };
        getReq.onerror = () => reject(getReq.error);
      }
    );
    db.close();

    if (!entries || entries.length === 0) return [];
    return entries.map(
      (entry) =>
        new File([entry.buffer], entry.name, {
          type: entry.type || 'application/octet-stream',
          lastModified: entry.lastModified || Date.now(),
        })
    );
  } catch {
    return [];
  }
}
