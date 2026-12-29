import { seed } from "./model.js";

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open("rapid-rise-loyalty-demo", 1);
  request.onupgradeneeded = () => {
    const table = request.result.createObjectStore("workspace");
    table.add(seed(), "demo");
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
export async function read() {
  const db = await database;
  return new Promise((resolve, reject) => {
    const request = db
      .transaction("workspace")
      .objectStore("workspace")
      .get("demo");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
const changes =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("rr-loyalty-updates")
    : null;
export function onChange(listener) {
  changes?.addEventListener("message", listener);
}
export async function write(command) {
  const db = await database;
  return new Promise((resolve, reject) => {
    // A readwrite transaction serialises competing tabs, including stamp/redemption retries.
    const tx = db.transaction("workspace", "readwrite");
    const table = tx.objectStore("workspace");
    const request = table.get("demo");
    let result, failure;
    request.onsuccess = () => {
      try {
        result = command(request.result);
        table.put(request.result, "demo");
      } catch (err) {
        failure = err;
        tx.abort();
      }
    };
    tx.oncomplete = () => {
      changes?.postMessage("changed");
      resolve(result);
    };
    tx.onabort = () =>
      reject(failure || tx.error || Error("The change could not be saved."));
    tx.onerror = () => reject(tx.error);
  });
}
