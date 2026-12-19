const DATABASE_NAME = "save_data_thumbnails";
const STORE_NAME = "thumbnails";

export async function getThumbnailId(data: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("画像データベースを開けませんでした"));
  });
}

async function transact<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
  errorMessage: string
): Promise<T> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    let result: T;

    request.onsuccess = () => {
      result = request.result;
    };

    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };

    transaction.onerror = transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? request.error ?? new Error(errorMessage));
    };
  });
}

export async function getThumbnail(id: string): Promise<Blob | null> {
  const image = await transact<Blob | undefined>(
    "readonly",
    (store) => store.get(id),
    "画像を読み込めませんでした"
  );
  return image instanceof Blob ? image : null;
}

export async function saveThumbnail(id: string, image: Blob): Promise<void> {
  await transact(
    "readwrite",
    (store) => store.put(image, id),
    "画像を保存できませんでした"
  );
}

export async function deleteThumbnail(id: string): Promise<void> {
  await transact(
    "readwrite",
    (store) => store.delete(id),
    "画像を削除できませんでした"
  );
}
