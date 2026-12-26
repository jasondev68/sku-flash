// Flash Voice — nhận diện lời nói tiếng Việt bằng Web Speech API.
// Không gửi âm thanh vào Apps Script. Dịch vụ nhận diện của trình duyệt có thể cần Internet.
const ERROR_MESSAGES = {
    "not-allowed": "Chưa được cấp quyền microphone. Hãy cấp quyền trong cài đặt trang web rồi thử lại.",
    "service-not-allowed": "Dịch vụ nhận diện giọng nói không khả dụng trên trình duyệt này.",
    "audio-capture": "Không tìm thấy microphone. Hãy kiểm tra thiết bị và quyền truy cập.",
    "no-speech": "Chưa nghe thấy lời nói. Hãy thử lại ở nơi ít tiếng ồn.",
    "network": "Không kết nối được dịch vụ nhận diện. Hãy kiểm tra Internet.",
    "language-not-supported": "Trình duyệt chưa hỗ trợ nhận diện tiếng Việt.",
    "aborted": "Đã dừng nhận diện."
};

// Tạo bộ điều khiển độc lập, mỗi phiên nhận diện có đối tượng riêng.
// Có thể truyền SpeechRecognition giả lập để kiểm thử.
export function createVoiceRecognition({
    onState = () => {},
    onPreview = () => {},
    onResult = () => {},
    onError = () => {},
    Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition,
    secure = globalThis.isSecureContext !== false
} = {}) {
    const supported = Boolean(secure && typeof Recognition === "function");
    let current = null;
    let state = "idle";
    let watchdog = null;
    const change = next => {
        state = next;
        onState(next);
    };
    const clearTimer = () => {
        clearTimeout(watchdog);
        watchdog = null;
    };
    function retire(session) {
        if (current !== session) return false;
        clearTimer();
        current = null;
        change("idle");
        return true;
    }
    function fail(session, message) {
        if (!retire(session)) return;
        try { session.recognition.abort(); } catch {}
        onError(message);
    }
    function armTimeout(session, ms, message) {
        clearTimer();
        watchdog = setTimeout(() => fail(session, message), ms);
    }
    function start() {
        if (!supported) {
            onError(secure
                ? "Trình duyệt này không hỗ trợ nhận diện giọng nói. Bạn vẫn có thể nhập chữ để tra cứu."
                : "Microphone cần trang HTTPS hoặc localhost. Vui lòng mở trang bằng địa chỉ an toàn.");
            return false;
        }
        if (current) return false;
        let recognition;
        try { recognition = new Recognition(); }
        catch {
            onError("Không khởi tạo được nhận diện giọng nói.");
            return false;
        }
        const session = { recognition, finalText: "", interimText: "" };
        current = session;
        recognition.lang = "vi-VN";
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.onstart = () => {
            if (current !== session || state === "stopping") return;
            change("listening");
            armTimeout(session, 30000, "Hết thời gian nghe. Nhấn microphone để thử lại.");
        };
        recognition.onresult = event => {
            if (current !== session) return;
            const finals = [], interims = [];
            for (let i = 0; i < event.results.length; i++) {
                const result = event.results[i];
                const segment = String(result[0]?.transcript ?? "").trim();
                if (segment) (result.isFinal ? finals : interims).push(segment);
            }
            session.finalText = finals.join(" ").trim();
            session.interimText = interims.join(" ").trim();
            onPreview([session.finalText, session.interimText].filter(Boolean).join(" "));
        };
        recognition.onerror = event => {
            if (current !== session) return;
            fail(session, ERROR_MESSAGES[event.error] || "Không thể nhận diện lời nói. Vui lòng thử lại.");
        };
        recognition.onend = () => {
            if (!retire(session)) return;
            if (session.finalText) onResult(session.finalText);
            else onError("Chưa nhận diện được câu hoàn chỉnh. Bạn có thể thử lại hoặc nhập chữ.");
        };
        change("starting");
        armTimeout(session, 30000, "Microphone chưa sẵn sàng. Kiểm tra quyền truy cập và thử lại.");
        // start() phải được gọi trực tiếp từ thao tác nhấn của người dùng.
        try { recognition.start(); return true; }
        catch {
            fail(session, "Không thể bật microphone. Kiểm tra quyền truy cập hoặc thử lại.");
            return false;
        }
    }
    function stop() {
        if (!current || state === "stopping") return;
        const session = current;
        change("stopping");
        armTimeout(session, 8000, "Dịch vụ nhận diện không phản hồi. Hãy thử lại.");
        try { session.recognition.stop(); }
        catch { fail(session, "Không thể kết thúc nhận diện. Hãy thử lại."); }
    }
    function cancel() {
        if (!current) return;
        const session = current;
        retire(session);
        try { session.recognition.abort(); } catch {}
    }
    return {
        supported, secure, start, stop, cancel,
        get state() { return state; },
        get active() { return Boolean(current); }
    };
}
