// SKU Flash v2.1 — ứng dụng tra cứu danh mục cục bộ
import { CONFIG } from "./config.js";
import { initializeDatabase, syncProducts } from "./sync.js";
import { getDatabaseStats, findBySKU } from "./database.js";
import { searchProducts } from "./search.js";
import { analyzeIntent } from "./chatbot.js";
import { createVoiceRecognition } from "./voice.js";

document.addEventListener("DOMContentLoaded", () => {
    const $ = id => document.getElementById(id);
    const formatNumber = n => new Intl.NumberFormat("vi-VN").format(n);
    const formatDate = value => {
        const date = new Date(value);
        return value && Number.isFinite(date.getTime())
            ? date.toLocaleString("vi-VN") : "Chưa đồng bộ";
    };
    const keys = CONFIG.STORAGE_KEYS;
    const readLocal = (key, fallback) => {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    };
    const initialHistory = readLocal(keys.HISTORY, []);
    let history = Array.isArray(initialHistory)
        ? initialHistory.filter(h => h && typeof h.query === "string" && ["search", "chat", "voice"].includes(h.mode)).slice(0, 100) : [];
    const initialFavorites = readLocal(keys.FAVORITES, []);
    let favorites = new Set(Array.isArray(initialFavorites) ? initialFavorites.map(x => String(x)) : []);
    let settings = { ...CONFIG.DEFAULT_SETTINGS, ...readLocal(keys.SETTINGS, {}) };
    let page = "search";
    let mode = "search";
    let ready = false;
    let busy = false;
    let lastSync = null;
    let syncFailed = false;
    let toastTimer, searchTimer, historyTimer;
    let isComposing = false;
    let voiceQuery = "";

    function icons() {
        window.lucide?.createIcons?.();
    }

    function showToast(message) {
        clearTimeout(toastTimer);
        $("toastMessage").textContent = message;
        $("toast").hidden = false;
        toastTimer = setTimeout(() => { $("toast").hidden = true; }, 2600);
    }
    function storeLocal(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch {
            showToast("Không lưu được cài đặt trên thiết bị.");
            return false;
        }
    }

    function updateStatus() {
        const count = getDatabaseStats().total;
        let text, state;
        if (busy) {
            text = ready ? "Đang đồng bộ danh mục…" : "Đang tải danh mục…";
            state = "loading";
        } else if (!ready) {
            text = "Chưa có danh mục — hãy nhấn Đồng bộ";
            state = "error";
        } else if (!navigator.onLine) {
            text = "Ngoại tuyến · đang dùng dữ liệu đã lưu";
            state = "ready";
        } else if (syncFailed) {
            text = "Đồng bộ lỗi · đang dùng dữ liệu cũ";
            state = "loading";
        } else {
            text = "Danh mục sẵn sàng";
            state = "ready";
        }
        $("systemStatus").textContent = text;
        document.querySelector(".status-dot").dataset.state = state;
        $("totalProducts").textContent = formatNumber(count);
        $("lastSync").textContent = lastSync ? "Cập nhật: " + formatDate(lastSync) : "Chưa đồng bộ";
        $("syncBtn").disabled = busy;
        $("syncBtn").classList.toggle("is-syncing", busy);
        $("syncBtn").querySelector("span").textContent = busy ? "Đang tải…" : "Đồng bộ";
        $("settingsSyncBtn").disabled = busy;
        $("searchInput").disabled = !ready;
        updateVoiceControls();
        document.querySelectorAll(".quick-tag").forEach(b => { b.disabled = !ready; });
    }

    function empty(title, description) {
        setResultsNote("");
        $("emptyState").querySelector("h3").textContent = title;
        $("emptyState").querySelector("p").textContent = description;
        $("emptyState").hidden = false;
        $("productList").replaceChildren();
    }

    function setPage(next, nextMode = mode) {
        clearTimeout(searchTimer);
        clearTimeout(historyTimer);
        if (next !== "search" || nextMode !== "voice") voice.cancel();
        page = next;
        mode = nextMode;
        const onSearch = page === "search";
        const isSearch = onSearch && mode === "search";
        document.querySelector(".hero-section").hidden = !onSearch;
        document.querySelector(".mode-selector").hidden = !onSearch;
        $("searchPanel").hidden = !isSearch;
        $("voicePanel").hidden = !(onSearch && mode === "voice");
        $("resultsSection").hidden = !(onSearch || page === "favorites");
        $("historyPanel").hidden = page !== "history";
        $("settingsPanel").hidden = page !== "settings";
        $("searchModeBtn").classList.toggle("active", mode === "search");
        $("voiceModeBtn").classList.toggle("active", mode === "voice");
        $("searchModeBtn").setAttribute("aria-pressed", String(mode === "search"));
        $("voiceModeBtn").setAttribute("aria-pressed", String(mode === "voice"));
        document.querySelectorAll(".nav-item").forEach(b => {
            const active = b.dataset.page === page;
            b.classList.toggle("active", active);
            if (active) b.setAttribute("aria-current", "page");
            else b.removeAttribute("aria-current");
        });
        if (page === "history") renderHistory();
        if (page === "favorites") renderFavorites();
        if (page === "settings") $("saveHistoryToggle").checked = Boolean(settings.saveHistory);
        if (onSearch) runSearch(false);
        updateVoiceControls();
        icons();
    }

    async function copyCode(code) {
        if (!code) return;
        try {
            if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
            await navigator.clipboard.writeText(code);
        } catch {
            const input = document.createElement("textarea");
            const active = document.activeElement;
            input.value = code;
            input.style.cssText = "position:fixed;opacity:0;left:0;top:0;";
            document.body.append(input);
            input.select();
            let copied = false;
            try { copied = document.execCommand("copy"); } catch {}
            input.remove();
            active?.focus?.();
            if (!copied) {
                showToast("Không thể sao chép tự động. Hãy sao chép mã thủ công.");
                return;
            }
        }
        showToast("Đã sao chép: " + code);
    }

    function updateFavoriteButtons() {
        document.querySelectorAll(".favorite-button[data-sku]").forEach(b => {
            const selected = favorites.has(b.dataset.sku);
            b.classList.toggle("active", selected);
            b.setAttribute("aria-pressed", String(selected));
            b.setAttribute("aria-label", selected ? "Bỏ yêu thích" : "Thêm vào yêu thích");
            b.title = selected ? "Bỏ yêu thích" : "Thêm vào yêu thích";
        });
    }

    function toggleFavorite(sku) {
        const added = !favorites.has(sku);
        if (added) favorites.add(sku);
        else favorites.delete(sku);
        const saved = storeLocal(keys.FAVORITES, [...favorites]);
        updateFavoriteButtons();
        if (page === "favorites") renderFavorites();
        if (saved) showToast(added ? "Đã thêm vào yêu thích" : "Đã bỏ yêu thích");
    }

    function addBarcode(container, label, code) {
        if (!code) return;
        const row = document.createElement("div");
        row.className = "barcode-row";
        const info = document.createElement("div");
        info.className = "barcode-info";
        const caption = document.createElement("span");
        caption.textContent = label;
        const value = document.createElement("strong");
        value.textContent = code;
        info.append(caption, value);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "copy-button barcode-copy";
        button.textContent = "Sao chép";
        button.setAttribute("aria-label", "Sao chép " + label);
        button.addEventListener("click", () => copyCode(code));
        row.append(info, button);
        container.append(row);
    }

    function productCard(p) {
        const card = $("productCardTemplate").content.firstElementChild.cloneNode(true);
        // Luôn giữ tên và mã gốc từ Google Sheets; không sinh mã mới.
        card.querySelector(".product-name").textContent = p.description || p.name;
        card.querySelector(".product-category").textContent = p.description && p.description !== p.name ? p.name : "";
        card.querySelector(".product-sku").textContent = p.sku;
        card.querySelector(".match-note").hidden = p.matchType !== "fuzzy";
        card.querySelector(".product-footer .copy-button").addEventListener("click", () => {
            if (page === "search") recordHistory(mode === "voice" ? voiceQuery : $("searchInput").value, mode);
            copyCode(p.sku);
        });
        const favorite = card.querySelector(".favorite-button");
        favorite.dataset.sku = p.sku;
        favorite.addEventListener("click", () => toggleFavorite(p.sku));
        const barcodes = card.querySelector(".product-barcodes");
        addBarcode(barcodes, "EAN13 · Mã vạch sản phẩm", p.barcode);
        addBarcode(barcodes, "EAN13_THUNG · Mã vạch thùng", p.cartonBarcode);
        if (p.codeType && p.codeType !== "SKU7" && !p.requestedCode) {
            const notice = document.createElement("p");
            notice.className = "requested-code";
            notice.textContent = p.codeType + ": Chưa có dữ liệu trong danh mục.";
            barcodes.append(notice);
        }
        return card;
    }

    function setResultsNote(message) {
        $("resultsNote").textContent = message;
        $("resultsNote").hidden = !message;
    }

    function renderProducts(products, capped = false) {
        $("emptyState").hidden = true;
        const fragment = document.createDocumentFragment();
        products.forEach(p => fragment.append(productCard(p)));
        $("productList").replaceChildren(fragment);
        $("resultCount").textContent = formatNumber(products.length) + (capped ? " kết quả hiển thị" : " sản phẩm");
        updateFavoriteButtons();
        icons();
    }

    const productCodeMissing = products => products.every(p => !p.requestedCode);

    function runSearch(saveHistory = false) {
        if (page !== "search") return;
        const isVoice = mode === "voice";
        const query = (isVoice ? voiceQuery : $("searchInput").value).trim();
        setResultsNote("");
        $("resultsTitle").textContent = "Kết quả tìm kiếm";
        $("clearSearchBtn").hidden = !$("searchInput").value.trim();
        $("loadingState").hidden = ready || !busy;
        $("resultCount").textContent = "0 sản phẩm";
        if (!ready && busy) {
            $("emptyState").hidden = true;
            $("productList").replaceChildren();
            return;
        }
        if (!ready) {
            empty("Chưa có dữ liệu", "Nhấn Đồng bộ để tải danh mục từ Google Sheets.");
            return;
        }
        if (query.length < CONFIG.SEARCH.MIN_QUERY_LENGTH) {
            empty("Bạn muốn tìm sản phẩm nào?", isVoice ? "Nhấn microphone để nói hoặc nhập nội dung rồi nhấn Tìm." : "Nhập ít nhất " + CONFIG.SEARCH.MIN_QUERY_LENGTH + " ký tự để tra cứu.");
            return;
        }
        try {
            // Hai chế độ sử dụng cùng danh mục, cùng giới hạn kết quả.
            // Voice tận dụng bộ phân tích câu hỏi để bỏ các từ thừa và phân biệt mã vạch.
            const intent = isVoice ? analyzeIntent(query) : null;
            let products = searchProducts(intent ? intent.query : query);
            let note = "";
            if (intent?.isCarton || intent?.isBarcode) {
                if (intent.explicitSKU) {
                    if (intent.isCarton) note = "Danh mục chưa có SKU7 thùng riêng. Kiểm tra tên và quy cách trước khi sử dụng.";
                } else {
                    const field = intent.isCarton ? "cartonBarcode" : "barcode";
                    const codeType = intent.isCarton ? "EAN13_THUNG" : "EAN13";
                    products = products.slice().sort((a,b) => Number(Boolean(b[field])) - Number(Boolean(a[field])))
                        .map(p => ({...p, codeType, requestedCode: p[field] || null}));
                    if (productCodeMissing(products)) note = "Danh mục chưa có " + codeType + " cho các kết quả này.";
                    else note = intent.isCarton ? "Ưu tiên mã vạch thùng (EAN13_THUNG), không phải SKU7." : "Ưu tiên mã vạch sản phẩm (EAN13).";
                }
            }
            if (!products.length) {
                empty("Không tìm thấy sản phẩm", "Thử tên không dấu, tên thương hiệu hoặc mã SKU7.");
                return;
            }
            renderProducts(products, products.length >= CONFIG.SEARCH.MAX_RESULTS);
            setResultsNote(note);
            if (saveHistory) {
                clearTimeout(historyTimer);
                if (isVoice) recordHistory(query, "voice");
                else historyTimer = setTimeout(() => recordHistory(query, "search"), 900);
            }
        } catch (error) {
            console.error("[Flash Search]", error);
            empty("Không thể tìm kiếm", "Vui lòng thử lại hoặc tải lại trang.");
        }
    }

    function recordHistory(query, source) {
        query = String(query).trim();
        if (!settings.saveHistory || !query) return;
        history = history.filter(h => !(h.query.toLowerCase() === query.toLowerCase() && h.mode === source));
        history.unshift({ query: query.slice(0, 250), mode: source, time: new Date().toISOString() });
        history = history.slice(0, 100);
        storeLocal(keys.HISTORY, history);
    }

    function renderHistory() {
        $("historyList").replaceChildren();
        $("clearHistoryBtn").disabled = history.length === 0;
        if (!history.length) {
            const p = document.createElement("p");
            p.className = "settings-note";
            p.textContent = "Chưa có lịch sử tra cứu.";
            $("historyList").append(p);
            return;
        }
        history.forEach(h => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "history-item";
            const info = document.createElement("div");
            info.className = "history-copy";
            const title = document.createElement("strong");
            title.textContent = h.query;
            const small = document.createElement("small");
            small.textContent = (h.mode === "voice" ? "Flash Voice" : h.mode === "chat" ? "Flash Chat (cũ)" : "Flash Search") + " · " + formatDate(h.time);
            info.append(title, small);
            b.append(info);
            b.addEventListener("click", () => {
                if (h.mode === "search") {
                    $("searchInput").value = h.query;
                    setPage("search", "search");
                    $("searchInput").focus();
                } else {
                    $("voiceInput").value = h.query;
                    voiceQuery = h.query;
                    setPage("search", "voice");
                }
            });
            $("historyList").append(b);
        });
    }

    function renderFavorites() {
        setResultsNote("");
        $("resultsTitle").textContent = "Sản phẩm yêu thích";
        $("loadingState").hidden = true;
        const products = [...favorites].map(findBySKU).filter(Boolean);
        $("resultCount").textContent = formatNumber(products.length) + " sản phẩm";
        if (!ready) {
            empty("Danh mục chưa sẵn sàng", "Vui lòng đồng bộ dữ liệu trước.");
        } else if (!products.length) {
            empty("Chưa có sản phẩm yêu thích", "Nhấn biểu tượng ngôi sao trên sản phẩm để lưu lại.");
        } else {
            renderProducts(products);
        }
    }

    function setVoiceStatus(message, error = false) {
        $("voiceStatus").textContent = message;
        $("voiceStatus").dataset.error = String(error);
    }

    function updateVoiceControls() {
        const active = voice.active;
        $("voiceBtn").disabled = !ready || !voice.supported || voice.state === "stopping";
        $("voiceInput").disabled = !ready || active;
        $("voiceSearchBtn").disabled = !ready || active || !$("voiceInput").value.trim();
    }

    function submitVoice(query) {
        if (!ready) return;
        voiceQuery = String(query).trim();
        $("voiceInput").value = voiceQuery;
        updateVoiceControls();
        runSearch(true);
    }

    const voice = createVoiceRecognition({
        onState(state) {
            const labels = {
                idle: "Nhấn để nói",
                starting: "Đang bật microphone…",
                listening: "Dừng nghe",
                stopping: "Đang xử lý…"
            };
            $("voiceBtn").dataset.state = state;
            $("voiceBtn").setAttribute("aria-pressed", String(state !== "idle"));
            $("voiceBtn").setAttribute("aria-label", state === "idle" ? "Bắt đầu nhận diện giọng nói" : "Dừng nhận diện giọng nói");
            $("voiceButtonLabel").textContent = labels[state];
            if (state === "idle") {
                $("voicePreview").hidden = true;
                $("voicePreview").textContent = "";
                setVoiceStatus("Nói tên hàng hoặc mã cần tìm.");
            } else if (state === "starting") {
                setVoiceStatus("Đang chờ microphone. Cấp quyền nếu trình duyệt yêu cầu.");
            } else if (state === "listening") {
                voiceQuery = "";
                $("voiceInput").value = "";
                runSearch(false);
                setVoiceStatus("Đang nghe… Hãy nói rõ tên sản phẩm.");
            } else {
                setVoiceStatus("Đang chuyển giọng nói thành văn bản…");
            }
            updateVoiceControls();
        },
        onPreview(text) {
            $("voicePreview").textContent = text;
            $("voicePreview").hidden = !text;
        },
        onResult(text) {
            if (page !== "search" || mode !== "voice") return;
            setVoiceStatus("Đã nhận diện. Đang hiển thị kết quả tìm kiếm.");
            submitVoice(text);
        },
        onError(message) {
            if (page === "search" && mode === "voice") setVoiceStatus(message, true);
        }
    });
    if (!voice.supported) {
        $("voiceButtonLabel").textContent = "Microphone chưa khả dụng";
        setVoiceStatus(voice.secure
            ? "Trình duyệt chưa hỗ trợ nhận diện giọng nói. Bạn vẫn có thể nhập chữ bên dưới."
            : "Nhận diện giọng nói cần HTTPS hoặc localhost. Bạn vẫn có thể nhập chữ.", true);
    }

    async function loadCatalog(manual = false) {
        if (busy) return;
        busy = true;
        syncFailed = false;
        updateStatus();
        if (page === "search") runSearch(false);
        try {
            const result = manual ? await syncProducts() : await initializeDatabase();
            ready = getDatabaseStats().total > 0;
            lastSync = result.lastSync || lastSync;
            if (manual) showToast("Đã đồng bộ " + formatNumber(result.total) + " sản phẩm.");
        } catch (error) {
            console.error("[Flash Sync]", error);
            ready = getDatabaseStats().total > 0;
            syncFailed = true;
            showToast(ready ? "Đồng bộ thất bại. Dữ liệu cũ vẫn dùng được." : "Không tải được danh mục. Kiểm tra mạng, API_URL và quyền truy cập.");
        } finally {
            busy = false;
            updateStatus();
            if (page === "search") runSearch(false);
            if (page === "favorites") renderFavorites();
        }
    }

    $("searchModeBtn").addEventListener("click", () => setPage("search", "search"));
    $("voiceModeBtn").addEventListener("click", () => setPage("search", "voice"));
    $("searchInput").addEventListener("compositionstart", () => {
        isComposing = true;
        clearTimeout(searchTimer);
        clearTimeout(historyTimer);
    });
    $("searchInput").addEventListener("compositionend", () => {
        isComposing = false;
        clearTimeout(searchTimer);
        if (page === "search" && mode === "search") runSearch(true);
    });
    $("searchInput").addEventListener("input", event => {
        clearTimeout(searchTimer);
        clearTimeout(historyTimer);
        $("clearSearchBtn").hidden = !$("searchInput").value;
        if (isComposing || event.isComposing) return;
        searchTimer = setTimeout(() => runSearch(true), CONFIG.SEARCH.DEBOUNCE_MS);
    });
    $("searchInput").addEventListener("keydown", e => {
        if (e.key === "Enter" && !isComposing && !e.isComposing) {
            e.preventDefault();
            clearTimeout(searchTimer);
            clearTimeout(historyTimer);
            runSearch(false);
            if (ready && $("searchInput").value.trim().length >= CONFIG.SEARCH.MIN_QUERY_LENGTH) {
                recordHistory($("searchInput").value, "search");
            }
        }
    });
    $("clearSearchBtn").addEventListener("click", () => {
        $("searchInput").value = "";
        clearTimeout(searchTimer);
        clearTimeout(historyTimer);
        runSearch(false);
        $("searchInput").focus();
    });
    document.querySelectorAll(".quick-search .quick-tag").forEach(b => b.addEventListener("click", () => {
        $("searchInput").value = b.dataset.query;
        setPage("search", "search");
        recordHistory(b.dataset.query, "search");
    }));
    $("voiceBtn").addEventListener("click", () => {
        if (!ready) return;
        if (voice.active) {
            voice.stop();
        } else {
            voice.start();
        }
    });
    $("voiceInput").addEventListener("input", () => {
        voiceQuery = "";
        updateVoiceControls();
        runSearch(false);
    });
    $("voiceForm").addEventListener("submit", e => {
        e.preventDefault();
        if (!voice.active) submitVoice($("voiceInput").value);
    });
    window.addEventListener("pagehide", () => voice.cancel());
    document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => setPage(b.dataset.page)));
    $("settingsBtn").addEventListener("click", () => setPage("settings"));
    $("syncBtn").addEventListener("click", () => loadCatalog(true));
    $("settingsSyncBtn").addEventListener("click", () => loadCatalog(true));
    $("clearHistoryBtn").addEventListener("click", () => {
        if (history.length && window.confirm("Xóa toàn bộ lịch sử tra cứu trên thiết bị này?")) {
            history = [];
            const saved = storeLocal(keys.HISTORY, history);
            renderHistory();
            if (saved) showToast("Đã xóa lịch sử.");
        }
    });
    $("clearFavoritesBtn").addEventListener("click", () => {
        if (favorites.size && window.confirm("Xóa toàn bộ sản phẩm yêu thích trên thiết bị này?")) {
            favorites.clear();
            const saved = storeLocal(keys.FAVORITES, []);
            updateFavoriteButtons();
            if (saved) showToast("Đã xóa sản phẩm yêu thích.");
        } else if (!favorites.size) showToast("Chưa có sản phẩm yêu thích.");
    });
    $("saveHistoryToggle").addEventListener("change", e => {
        settings.saveHistory = e.target.checked;
        storeLocal(keys.SETTINGS, settings);
    });
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    setPage("search", "search");
    loadCatalog();
});
