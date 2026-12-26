
// ==========================================
// SKU FLASH v1.0
// GLOBAL CONFIGURATION
// ==========================================

export const CONFIG = {

    // APPLICATION
    APP_NAME: "SKU Flash",
    APP_VERSION: "1.0.0",
    APP_LANGUAGE: "vi-VN",

    // GOOGLE SHEETS
    API_URL: "https://script.google.com/macros/s/AKfycbzUoc3xY3vNP9iN5mkPlWik_f552pX2d3MM7Go__GeQL-XbWqByBtXPhCkJbLzrlYKBBw/exec",

    // DATA STRUCTURE
    COLUMNS: {
        SKU: "SKU7",
        BARCODE: "EAN13",
        NAME: "PRODUCT_NAME",
        DESCRIPTION: "DESCRIPTION",
        CARTON_BARCODE: "EAN13_THUNG"
    },

    // INDEXEDDB
    DATABASE: {
        NAME: "SKUFlashDB",
        VERSION: 1,
        PRODUCT_STORE: "products",
        METADATA_STORE: "metadata"
    },

    // SEARCH ENGINE
    SEARCH: {
    MIN_QUERY_LENGTH: 2,
    DEBOUNCE_MS: 100,
    MAX_RESULTS: 30,
    CHAT_MAX_RESULTS: 5,
    FUZZY_SEARCH: true,
    FUZZY_THRESHOLD: 0.2
},
    PERFORMANCE: {
    TARGET_PRODUCTS: 50000,
    BATCH_SIZE: 1000,
    USE_SEARCH_INDEX: true,
    CACHE_NORMALIZED_TEXT: true,
    WEB_WORKER_THRESHOLD: 20000
},

    // DATA SYNCHRONIZATION
    SYNC: {
        AUTO_SYNC: true,
        CHECK_INTERVAL: 60 * 60 * 1000,
        REQUEST_TIMEOUT: 60000
    },

    // LOCAL STORAGE
    STORAGE_KEYS: {
        HISTORY: "skuflash_history",
        FAVORITES: "skuflash_favorites",
        SETTINGS: "skuflash_settings"
    },

    // APPLICATION SETTINGS
    DEFAULT_SETTINGS: {
        theme: "dark",
        autoSync: true,
        saveHistory: true
    }

};
