
// ==========================================
// SKU FLASH v1.0
// PRODUCT DATABASE ENGINE
// ==========================================

import {
    normalizeText,
    expandKeywords
} from "./dictionary.js";

let products = [];
let skuIndex = new Map();
let barcodeIndex = new Map();

// ==========================================
// PREPARE PRODUCT
// ==========================================

export function prepareProduct(item) {

    const sku = String(item.sku ?? "").trim();

    const barcode =
        String(item.barcode ?? "").trim();

    const name =
        String(item.name ?? "").trim();

    const description =
        String(item.description ?? "").trim();

    const cartonBarcode =
        String(item.cartonBarcode ?? "").trim();

    const normalizedName = normalizeText(name);

    const searchText = expandKeywords(
        `${name} ${description}`
    );

    return {

        sku,
        barcode,
        name,
        description,
        cartonBarcode,

        normalizedName,
        searchText,

        keywords: [...new Set(
            searchText.split(/\s+/).filter(Boolean)
        )]

    };

}

// ==========================================
// LOAD DATABASE
// ==========================================

export function loadDatabase(items) {

    products = [];

    skuIndex = new Map();
    barcodeIndex = new Map();

    for (const item of items) {

        const product = prepareProduct(item);

        if (!product.sku || !product.name) {
            continue;
        }

        if (skuIndex.has(product.sku)) {
            continue;
        }

        products.push(product);

        skuIndex.set(product.sku, product);

        for (const code of [
            product.barcode,
            product.cartonBarcode
        ]) {

            if (!code) continue;

            if (!barcodeIndex.has(code)) {
                barcodeIndex.set(code, []);
            }

            const matches = barcodeIndex.get(code);

            if (!matches.includes(product)) {
                matches.push(product);
            }

        }

    }

    console.log(
        `[Flash Database] Loaded ${products.length} products`
    );

    return products.length;

}

// ==========================================
// GET ALL PRODUCTS
// ==========================================

export function getAllProducts() {
    return products;
}

// ==========================================
// FIND EXACT SKU
// ==========================================

export function findBySKU(sku) {

    return skuIndex.get(
        String(sku).trim()
    ) || null;

}

// ==========================================
// FIND EXACT BARCODE
// ==========================================

export function findByBarcode(barcode) {

    return barcodeIndex.get(
        String(barcode).trim()
    ) || [];

}

// ==========================================
// DATABASE STATISTICS
// ==========================================

export function getDatabaseStats() {

    return {

        total: products.length,
        skuIndexed: skuIndex.size,
        barcodeIndexed: barcodeIndex.size

    };

}
