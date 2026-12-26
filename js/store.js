// Сховище в телефоні: IndexedDB. Проєкти і фото окремо, щоб збереження числа не тягало мегабайти.
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const q = indexedDB.open('m3zamir', 1);
  q.onupgradeneeded = () => {
    q.result.createObjectStore('projects', { keyPath: 'id' });
    q.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('pid', 'pid');
  };
  q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error); };
});
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error);
  });
};
export const projects = () => run('projects', 'readonly', s => s.getAll());
export const project = id => run('projects', 'readonly', s => s.get(id));
export const saveProject = p => run('projects', 'readwrite', s => s.put(p));
export const photos = pid => run('photos', 'readonly', s => s.index('pid').getAll(pid));
export const savePhoto = p => run('photos', 'readwrite', s => s.put(p));
export const delPhoto = id => run('photos', 'readwrite', s => s.delete(id));
export async function delProject(id) {
  for (const p of await photos(id)) await delPhoto(p.id);
  await run('projects', 'readwrite', s => s.delete(id));
}
// iPhone чистить дані сайтів, якими давно не користувались; просимо зберігати
export const persist = () => navigator.storage?.persist?.().catch(() => false);
