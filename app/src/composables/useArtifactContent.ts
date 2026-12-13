/** IndexedDB database of the app. Case details stay in localStorage; only file contents live here. */
const DB_NAME = 'soc-incident';
const DB_VERSION = 1;
/** Object store of the original artifact files, keyed by artifact id. */
const CONTENT_STORE = 'artifact-content';

/** One stored original file. `caseId` is indexed, to remove all contents of a case. */
interface StoredContent {
    artifactId: string;
    caseId: string;
    blob: Blob;
}

/** The open database, shared by every caller; reset if opening fails, so the next call retries. */
let database: Promise<IDBDatabase> | undefined;

/**
 * Opens the database and creates its object stores on first use.
 */
function openDatabase(): Promise<IDBDatabase> {
    database ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
            const store = request.result.createObjectStore(CONTENT_STORE, { keyPath: 'artifactId' });
            store.createIndex('caseId', 'caseId');
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).catch(error => {
        database = undefined;
        throw error;
    });
    return database;
}

/**
 * Runs one request in its own transaction on the content store and resolves with its result once
 * the transaction is committed.
 */
async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(CONTENT_STORE, mode);
        const request = run(transaction.objectStore(CONTENT_STORE));
        transaction.oncomplete = () => resolve(request ? request.result : undefined);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

/**
 * The original files of artifacts, stored in IndexedDB. The stored bytes are evidence and are never
 * changed: they are only written once, read and deleted. Only the case store writes.
 */
export function useArtifactContent() {
    /**
     * Stores the original file of an artifact.
     */
    async function putContent(artifactId: string, caseId: string, blob: Blob): Promise<void> {
        const content: StoredContent = { artifactId, caseId, blob };
        await withStore('readwrite', store => store.put(content));
    }

    /**
     * Returns the original file of an artifact, or undefined if it isn't stored.
     */
    async function getContent(artifactId: string): Promise<Blob | undefined> {
        const content = await withStore<StoredContent | undefined>('readonly', store => store.get(artifactId));
        return content?.blob;
    }

    /**
     * Deletes the original file of an artifact.
     */
    async function removeContent(artifactId: string): Promise<void> {
        await withStore('readwrite', store => store.delete(artifactId));
    }

    /**
     * Deletes the original files of all artifacts of a case.
     */
    async function removeCaseContent(caseId: string): Promise<void> {
        await withStore('readwrite', store => {
            const cursor = store.index('caseId').openKeyCursor(IDBKeyRange.only(caseId));
            cursor.onsuccess = () => {
                if (!cursor.result) return;
                store.delete(cursor.result.primaryKey);
                cursor.result.continue();
            };
        });
    }

    /**
     * SHA-256 of a file as lowercase hex, computed offline by the browser. Reads the whole file
     * into memory (see ARTIFACT_SIZE_WARNING).
     */
    async function hashContent(blob: Blob): Promise<string> {
        const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    /**
     * Asks the browser to keep the stored files even when disk space runs low. Returns whether
     * storage is persistent (false if the browser declined or doesn't support it).
     */
    async function requestPersist(): Promise<boolean> {
        return (await navigator.storage?.persist?.()) ?? false;
    }

    /**
     * How much storage this app uses and may use, in bytes, as estimated by the browser.
     */
    async function estimate(): Promise<{ usage: number; quota: number } | undefined> {
        const result = await navigator.storage?.estimate?.();
        return result ? { usage: result.usage ?? 0, quota: result.quota ?? 0 } : undefined;
    }

    return { putContent, getContent, removeContent, removeCaseContent, hashContent, requestPersist, estimate };
}
