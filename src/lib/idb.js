/** IndexedDB'nin bu uygulamada kullanılan küçük bölümü: büyük dosyalar burada durur. */
const promisify = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** `stores`: { [depo adı]: anahtar alanı }. Depolar ilk açılışta kurulur; sürüm 1'dir. */
export function makeDb(name, stores) {
  async function withDb(run) {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => {
      for (const [store, keyPath] of Object.entries(stores)) {
        open.result.createObjectStore(store, { keyPath });
      }
    };
    const db = await promisify(open);
    try {
      return await run(db);
    } finally {
      db.close();
    }
  }
  const read = (store, run) =>
    withDb((db) => promisify(run(db.transaction(store).objectStore(store))));
  const write = (store, run) =>
    withDb(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(store, "readwrite");
          run(tx.objectStore(store));
          // Yazma ancak işlem tamamlanınca kesinleşir; kota hatası da burada çıkar.
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
        }),
    );
  return {
    get: (store, key) => read(store, (s) => s.get(key)),
    keys: (store) => read(store, (s) => s.getAllKeys()),
    /** Tek işlem içinde okuyup yazmak için: araya başka sekme giremez. */
    change: write,
    put: (store, ...records) => write(store, (s) => records.forEach((r) => s.put(r))),
    remove: (store, ...keys) => write(store, (s) => keys.forEach((k) => s.delete(k))),
    clear: (store) => write(store, (s) => s.clear()),
  };
}

/** SHA-256, onaltılık. */
export async function digest(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
