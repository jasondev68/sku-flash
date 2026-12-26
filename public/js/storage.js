
// ==========================================
// SKU FLASH v1.0
// INDEXEDDB STORAGE ENGINE
// ==========================================

import { CONFIG } from "./config.js";

const DB_NAME = CONFIG.DATABASE.NAME;
const DB_VERSION = CONFIG.DATABASE.VERSION;

const PRODUCT_STORE = CONFIG.DATABASE.PRODUCT_STORE;
const META_STORE = CONFIG.DATABASE.METADATA_STORE;

let dbPromise = null;

// ==========================================
// OPEN DATABASE
// ==========================================

export function openDatabase() {

    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {

        const request = indexedDB.open(
            DB_NAME,
            DB_VERSION
        );

        request.onupgradeneeded = () => {

            const db = request.result;

            if (!db.objectStoreNames.contains(PRODUCT_STORE)) {

                db.createObjectStore(PRODUCT_STORE, {
                    keyPath: "sku"
                });

            }

            if (!db.objectStoreNames.contains(META_STORE)) {

                db.createObjectStore(META_STORE, {
                    keyPath: "key"
                });

            }

        };

        request.onsuccess = () => {

            const db = request.result;

            db.onversionchange = () => {
                db.close();
                dbPromise = null;
            };

            resolve(db);

        };

        request.onerror = () => {
            dbPromise = null;
            reject(request.error);
        };

    });

    return dbPromise;

}

// ==========================================
// SAVE PRODUCT DATABASE
// ==========================================

export async function saveProducts(products) {

    const db = await openDatabase();

    return new Promise((resolve, reject) => {

        const tx = db.transaction(
            [PRODUCT_STORE, META_STORE],
            "readwrite"
        );

        const store = tx.objectStore(PRODUCT_STORE);
        const metadata = tx.objectStore(META_STORE);

        tx.oncomplete = () => resolve(products.length);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);

        try {

            store.clear();

            for (const product of products) {
                store.put(product);
            }

            metadata.put({
                key: "lastSync",
                value: new Date().toISOString()
            });

            metadata.put({
                key: "totalProducts",
                value: products.length
            });

        } catch (error) {

            tx.abort();
            reject(error);

        }

    });

}

// ==========================================
// GET ALL PRODUCTS
// ==========================================

export async function getProducts() {

    const db = await openDatabase();

    return new Promise((resolve, reject) => {

        const tx = db.transaction(
            PRODUCT_STORE,
            "readonly"
        );

        const request = tx
            .objectStore(PRODUCT_STORE)
            .getAll();

        request.onsuccess = () => {
            resolve(request.result || []);
        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}

// ==========================================
// GET PRODUCT BY SKU
// ==========================================

export async function getProductBySKU(sku) {

    const db = await openDatabase();

    return new Promise((resolve, reject) => {

        const request = db
            .transaction(PRODUCT_STORE, "readonly")
            .objectStore(PRODUCT_STORE)
            .get(String(sku));

        request.onsuccess = () => {
            resolve(request.result || null);
        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}

// ==========================================
// COUNT PRODUCTS
// ==========================================

export async function countProducts() {

    const db = await openDatabase();

    return new Promise((resolve, reject) => {

        const request = db
            .transaction(PRODUCT_STORE, "readonly")
            .objectStore(PRODUCT_STORE)
            .count();

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}

// ==========================================
// GET METADATA
// ==========================================

export async function getMetadata(key) {

    const db = await openDatabase();

    return new Promise((resolve, reject) => {

        const request = db
            .transaction(META_STORE, "readonly")
            .objectStore(META_STORE)
            .get(key);

        request.onsuccess = () => {
            resolve(request.result?.value ?? null);
        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}
