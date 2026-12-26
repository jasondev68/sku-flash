
// ==========================================
// SKU FLASH
// SMART PRODUCT DICTIONARY
// ==========================================

// Tu dien viet tat va tu dong nghia

export const DICTIONARY = {

    // THUONG HIEU
    "omc": "omachi",
    "vnm": "vinamilk",
    "th true": "th true milk",

    // NGANH HANG
    "nrc": "nuoc rua chen",
    "ng": "nuoc giat",
    "nls": "nuoc lau san",
    "dg": "dau goi",
    "st": "sua tam",
    "kem dr": "kem danh rang",

    // TEN SAN PHAM
    "ktay": "khoai tay",
    "x bo ham": "xuong bo ham",
    "xbh": "xuong bo ham",
    "s ham n qua": "suon ham ngu qua",
    "my": "mi",

    // QUY CACH
    "nguyen thung": "thung",
    "thung nguyen": "thung",
    "loc": "loc",

    // DON VI
    "gram": "g",
    "kilogram": "kg",
    "lit": "l",
    "mililit": "ml"

};


// Loai bo dau tieng Viet

export function normalizeText(value) {

    return String(value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/(\d),(\d)/g, "$1.$2")
        .replace(/[^\p{L}\p{N}.\s]/gu, " ")
        .replace(/\.(?!\d)|(?<!\d)\./g, " ")
        .replace(/\s+/g, " ")
        .trim();

}


// Chuan hoa tu viet tat

export function expandKeywords(value) {

    let text = normalizeText(value);

    const entries = Object.entries(DICTIONARY)
        .sort((a, b) => b[0].length - a[0].length);

    for (const [keyword, replacement] of entries) {

        const escaped = keyword.replace(
            /[.*+?^${}()|[\]\\]/g, "\\$&"
        );

        const pattern = new RegExp(
            `\\b${escaped}\\b`, "g"
        );

        text = text.replace(pattern, replacement);

    }

    return text.trim();

}


// Chuan hoa cau hoi chatbot

export function cleanQuestion(value) {

    let text = expandKeywords(value);

    const phrases = [
        "cho toi xin",
        "cho minh xin",
        "cho toi",
        "cho minh",
        "tim giup toi",
        "tim giup minh",
        "ma san pham",
        "ma hang",
        "ma sku7",
        "la bao nhieu",
        "la gi",
        "giup toi",
        "giup minh"
    ];

    for (const phrase of phrases) {

        text = text.replace(
            new RegExp(`\\b${phrase}\\b`, "g"),
            " "
        );

    }

    return text
        .replace(/\b(xin|ma|tim|lay|nhe)\b/g, " ")
        .replace(/\s+/g, " ")
        .trim();

}
