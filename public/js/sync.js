
// ==========================================
// SKU FLASH v1.0
// GOOGLE SHEETS SYNC ENGINE
// ==========================================

import { CONFIG } from "./config.js";

import {
    saveProducts,
    getProducts,
    getMetadata
} from "./storage.js";

import {
    loadDatabase
} from "./database.js";

let syncPromise = null;

// ==========================================
// FETCH REMOTE DATA
// ==========================================

export async function fetchProducts() {

    if (!CONFIG.API_URL) {
        throw new Error("Chưa cấu hình API URL");
    }

    const controller = new AbortController();

    const timer = setTimeout(() => {
        controller.abort();
    }, CONFIG.SYNC.REQUEST_TIMEOUT);

    try {

        const response = await fetch(CONFIG.API_URL, {

            method: "GET",
            redirect: "follow",
            cache: "no-store",
            signal: controller.signal

        });

        if (!response.ok) {

            throw new Error(
                `HTTP Error: ${response.status}`
            );

        }

        const data = await response.json();

        if (!data.success) {

            throw new Error(
                data.message || "API trả về lỗi"
            );

        }

        if (!Array.isArray(data.products)) {
            throw new Error("Dữ liệu không hợp lệ");
        }

        const unique = new Map();

        for (const item of data.products) {

            const sku = String(item.sku ?? "").trim();
            const name = String(item.name ?? "").trim();

            if (!sku || !name) continue;

            if (!unique.has(sku)) {

                unique.set(sku, {
                    ...item,
                    sku,
                    name
                });

            }

        }

        const products = [...unique.values()];

        if (!products.length) {

            throw new Error(
                "Danh mục trống, hủy đồng bộ"
            );

        }

        return products;

    } finally {

        clearTimeout(timer);

    }

}

// ==========================================
// SYNCHRONIZE DATABASE
// ==========================================

export function syncProducts() {

    if (syncPromise) return syncPromise;

    syncPromise = (async () => {

        console.log("[Flash Sync] Synchronizing...");

        const products = await fetchProducts();

        await saveProducts(products);

        const total = loadDatabase(products);

        console.log(
            `[Flash Sync] Success: ${total} products`
        );

        return {

            success: true,
            total,
            lastSync: await getMetadata("lastSync")

        };

    })().finally(() => {

        syncPromise = null;

    });

    return syncPromise;

}

// ==========================================
// INITIALIZE LOCAL DATABASE
// ==========================================

export async function initializeDatabase() {

    const cachedProducts = await getProducts();

    if (cachedProducts.length > 0) {

        const total = loadDatabase(cachedProducts);

        return {

            success: true,
            source: "local",
            total,
            lastSync: await getMetadata("lastSync")

        };

    }

    return {

        ...await syncProducts(),
        source: "remote"

    };

}
