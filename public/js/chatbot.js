// SKU Flash v2.0 — Flash Chat (tra cứu theo quy tắc, không dùng API AI)
import { CONFIG } from "./config.js";
import { cleanQuestion, normalizeText } from "./dictionary.js";
import { searchProducts } from "./search.js";
import { getDatabaseStats } from "./database.js";

export function analyzeIntent(question) {
    const text = normalizeText(question);
    let intent = "search";
    if (/^(xin chao|hello|hi|chao ban)[.! ]*$/.test(text)) intent = "greeting";
    else if (/bao nhieu san pham|tong san pham|tong so ma hang/.test(text)) intent = "statistics";
    else if (/^(tro giup|huong dan|help|cach su dung)$/.test(text)) intent = "help";

    const isCarton = /\b(thung|nguyen thung)\b/.test(text);
    const isBarcode = /\b(ma vach|barcode|ean13|ean13 thung)\b/.test(text);
    const explicitSKU = /\b(sku7|sku)\b/.test(text);
    // Loại bỏ cụm "mã vạch" trước cleanQuestion, vì cleanQuestion xóa từ "mã".
    const query = cleanQuestion(text
        .replace(/\b(?:ma vach|barcode|ean13 thung|ean13|sku7|sku)(?: cua)?(?: san pham)?\b/g, " ")
        .replace(/\b(?:nguyen thung|thung nguyen|thung)\b/g, " "))
        .trim();
    return { intent, isCarton, isBarcode, explicitSKU, query };
}

export function askFlash(question) {
    const raw = String(question ?? "").trim();
    const reply = (type, message, products = [], query = "") => ({ type, message, products, query });
    if (!raw) return reply("empty", "Bạn muốn tìm sản phẩm nào?");
    const intent = analyzeIntent(raw);
    if (intent.intent === "greeting") return reply("greeting", "Xin chào! Bạn có thể hỏi tôi mã SKU7, tên sản phẩm hoặc mã vạch.");
    if (intent.intent === "statistics") return reply("statistics", "Danh mục hiện có " + getDatabaseStats().total + " sản phẩm.");
    if (intent.intent === "help") return reply("help", "Ví dụ:\n• Cho tôi mã mì Omachi sườn hầm\n• Mã vạch sản phẩm OMO\n• Mã vạch thùng sữa Vinamilk ít đường");
    if (!intent.query) return reply("empty", "Bạn hãy cho tôi biết tên sản phẩm hoặc mã cần tìm.");
    const codeType = intent.explicitSKU ? "SKU7" : intent.isCarton ? "EAN13_THUNG" : intent.isBarcode ? "EAN13" : "SKU7";
    const matches = searchProducts(intent.query, CONFIG.SEARCH.MAX_RESULTS);
    if (!matches.length) return reply("not_found", "Tôi chưa tìm thấy sản phẩm phù hợp. Bạn thử thêm tên thương hiệu, dung tích hoặc quy cách.", [], intent.query);
    const field = codeType === "EAN13_THUNG" ? "cartonBarcode" : codeType === "EAN13" ? "barcode" : "sku";
    // Ưu tiên dữ liệu có loại mã được yêu cầu. Mã trống không được thay bằng SKU7.
    const ranked = matches.slice().sort((a, b) => Number(Boolean(b[field])) - Number(Boolean(a[field])));
    const products = ranked.slice(0, CONFIG.SEARCH.CHAT_MAX_RESULTS).map(p => ({
        ...p,
        requestedCode: p[field] || null,
        codeType
    }));
    let message = products.length === 1
        ? "Tôi tìm thấy sản phẩm sau:"
        : "Các sản phẩm phù hợp nhất (" + products.length + " kết quả hiển thị):";
    if (products.some(p => p.matchType === "fuzzy")) message += "\nĐây là kết quả gần đúng, hãy kiểm tra tên và quy cách.";
    if (intent.isCarton && intent.explicitSKU) message += "\nDanh mục chưa có trường SKU7 riêng cho nguyên thùng. Hãy đối chiếu quy cách; tôi không thể xác nhận SKU7 thùng chỉ dựa vào mã vạch thùng.";
    else if (codeType === "EAN13_THUNG") message += "\nBạn đang tìm mã vạch nguyên thùng (EAN13_THUNG), khác với SKU7.";
    if (codeType !== "SKU7" && products.every(p => !p.requestedCode)) message += "\nDanh mục chưa có loại mã vạch được yêu cầu cho các kết quả này.";
    if (products.length > 1) message += "\nNếu cần chính xác một mã, hãy bổ sung dung tích hoặc quy cách.";
    return reply("products", message, products, intent.query);
}
