
// ==========================================
// SKU FLASH v1.0
// SMART SEARCH ENGINE
// ==========================================

import { CONFIG } from "./config.js";

import {
    expandKeywords,
    cleanQuestion
} from "./dictionary.js";

import {
    getAllProducts,
    findBySKU,
    findByBarcode
} from "./database.js";


// ==========================================
// FUZZY MATCH - EDIT DISTANCE
// ==========================================

function editDistance(a, b) {

    let previous = Array.from(
        { length: b.length + 1 },
        (_, i) => i
    );

    for (let i = 1; i <= a.length; i++) {

        const current = [i];

        for (let j = 1; j <= b.length; j++) {

            current[j] = Math.min(
                current[j - 1] + 1,
                previous[j] + 1,
                previous[j - 1] +
                (a[i - 1] === b[j - 1] ? 0 : 1)
            );

        }

        previous = current;

    }

    return previous[b.length];

}


// ==========================================
// FUZZY KEYWORD MATCH
// ==========================================

function fuzzyMatch(word, keywords) {

    if (word.length < 4 || /\d/.test(word)) {
        return false;
    }

    const maxDistance =
        word.length >= 8 ? 2 : 1;

    return keywords.some(keyword => {

        if (Math.abs(
            keyword.length - word.length
        ) > maxDistance) {
            return false;
        }

        return editDistance(
            word, keyword
        ) <= maxDistance;

    });

}


// ==========================================
// PRODUCT SCORING
// ==========================================

function scoreProduct(product, query, words, fuzzy) {

    const text = product.searchText;
    const keywords = product.keywords;

    let score = 0;

    for (const word of words) {

        if (keywords.includes(word)) {

            score += 30;

        } else if (
            keywords.some(k => k.startsWith(word))
        ) {

            score += 20;

        } else if (
            !/\d/.test(word) && text.includes(word)
        ) {

            score += 10;

        } else if (
            fuzzy && fuzzyMatch(word, keywords)
        ) {

            score += 5;

        } else {

            return 0;

        }

    }

    if (text.includes(query)) {
        score += 60;
    }

    if (text.startsWith(query)) {
        score += 30;
    }

    if (product.normalizedName === query) {
        score += 100;
    }

    return score;

}


// ==========================================
// RANK PRODUCTS
// ==========================================

function rankProducts(query, words, fuzzy, limit) {

    const results = [];

    for (const product of getAllProducts()) {

        const score = scoreProduct(
            product,
            query,
            words,
            fuzzy
        );

        if (score > 0) {

            results.push({
                ...product,
                score,
                matchType: fuzzy
                    ? "fuzzy"
                    : "keyword"
            });

        }

    }

    return results
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

}


// ==========================================
// MAIN SEARCH FUNCTION
// ==========================================

export function searchProducts(
    input,
    limit = CONFIG.SEARCH.MAX_RESULTS
) {

    const raw = String(input ?? "").trim();

    if (raw.length < CONFIG.SEARCH.MIN_QUERY_LENGTH) {
        return [];
    }

    // EXACT SKU

    const exactSKU = findBySKU(raw);

    if (exactSKU) {

        return [{
            ...exactSKU,
            score: 1000,
            matchType: "sku"
        }];

    }

    // EXACT BARCODE

    const exactBarcode = findByBarcode(raw);

    if (exactBarcode.length) {

        return exactBarcode
            .slice(0, limit)
            .map(product => ({
                ...product,
                score: 1000,
                matchType: "barcode"
            }));

    }

    // NORMALIZE QUERY

    const query = expandKeywords(raw);

    const words = [...new Set(
        query.split(/\s+/).filter(Boolean)
    )];

    if (!words.length) return [];

    // NORMAL SEARCH

    let results = rankProducts(
        query,
        words,
        false,
        limit
    );

    // FUZZY FALLBACK

    if (
        !results.length &&
        CONFIG.SEARCH.FUZZY_SEARCH
    ) {

        results = rankProducts(
            query,
            words,
            true,
            limit
        );

    }

    return results;

}


// ==========================================
// NATURAL LANGUAGE SEARCH
// ==========================================

export function searchQuestion(question) {

    const query = cleanQuestion(question);

    return searchProducts(
        query,
        CONFIG.SEARCH.CHAT_MAX_RESULTS
    );

}
