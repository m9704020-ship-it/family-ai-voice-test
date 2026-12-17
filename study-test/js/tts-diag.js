/*
 * 시험용 학습지 전용 TTS 읽기 전용 진단 스크립트 (js/tts-diag.js)
 * - 기존 speech.js / app.js / style.css / TTS 재생·선택 상태를 일절 변경하지 않습니다.
 * - window.FamilySpeech가 없거나 초기화되지 않아도 오류 없이 상태를 표시합니다.
 * - 사용 종료 후 index.html의 <script src="js/tts-diag.js"></script> 1줄과 이 파일만 제거하면 됩니다.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const diagState = {
    startedAt: new Date().toISOString(),
    initialVoiceCount: null,
    voicesChangedCount: 0,
    lastVoicesChangedAt: null,
    listenerAttached: false
  };

  function safeGetVoices() {
    try {
      if (!("speechSynthesis" in window) || typeof window.speechSynthesis.getVoices !== "function") {
        return null;
      }
      const list = window.speechSynthesis.getVoices();
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return null;
    }
  }

  function detectBrowser(ua) {
    const u = String(ua || "");
    const flags = [];
    if (/ChatGPT/i.test(u)) flags.push("ChatGPT 앱/내부 브라우저");
    if (/KAKAOTALK/i.test(u)) flags.push("카카오톡 인앱 브라우저");
    if (/NAVER\(/i.test(u)) flags.push("네이버 인앱 브라우저");
    if (/Instagram/i.test(u)) flags.push("Instagram 인앱 브라우저");
    if (/FBAN|FBAV/i.test(u)) flags.push("Facebook 인앱 브라우저");
    if (/\bwv\b|; wv\)/i.test(u)) flags.push("Android WebView");
    if (/Edg\//i.test(u) || /EdgA\//i.test(u) || /EdgiOS\//i.test(u)) flags.push("Edge");
    if (/CriOS\//i.test(u) || (/Chrome\//i.test(u) && !/Edg\//i.test(u))) flags.push("Chrome");
    if (/Safari\//i.test(u) && !/Chrome\//i.test(u) && !/CriOS\//i.test(u)) flags.push("Safari");
    if (/Firefox\//i.test(u)) flags.push("Firefox");
    return flags.length ? flags.join(", ") : "기타/미분류 브라우저";
  }

  function formatVoice(v) {
    if (!v) return "null";
    return `${v.name || "(no name)"} | lang=${v.lang || "(none)"} | localService=${Boolean(v.localService)} | default=${Boolean(v.default)} | uri=${v.voiceURI || "(none)"}`;
  }

  function formatChosen(fs, langCode) {
    if (!fs) return "FamilySpeech 미초기화";
    if (typeof fs.getChosenVoice !== "function") return "getChosenVoice 함수 없음";
    try {
      const v = fs.getChosenVoice(langCode);
      if (!v) return "null (원어민 음성 미선택 → 기본 폴백 사용)";
      return `${v.name || "(no name)"} | lang=${v.lang || "(none)"} | localService=${Boolean(v.localService)}`;
    } catch (e) {
      return `조회 오류: ${e && e.message ? e.message : String(e)}`;
    }
  }

  function collectReport() {
    const ua = navigator.userAgent || "(확인 불가)";
    const browserLabel = detectBrowser(ua);
    const hasSpeechSynthesis = "speechSynthesis" in window;
    const hasGetVoices =
      hasSpeechSynthesis && typeof window.speechSynthesis.getVoices === "function";

    const voices = safeGetVoices();
    const totalVoices = voices === null ? "조회 불가" : voices.length;
    const enVoices = voices
      ? voices.filter((v) => String(v.lang || "").toLowerCase().startsWith("en"))
      : [];
    const jaVoices = voices
      ? voices.filter((v) => String(v.lang || "").toLowerCase().startsWith("ja"))
      : [];

    const fs = window.FamilySpeech || null;
    const fsStatus = fs
      ? `초기화됨 (availableVoices=${Array.isArray(fs.availableVoices) ? fs.availableVoices.length : "없음"}, slowMode=${Boolean(fs.slowMode)})`
      : "미초기화 (window.FamilySpeech 없음)";

    const selectedURI =
      fs && fs.selectedVoiceURI
        ? `en=${fs.selectedVoiceURI.en || "(비어 있음)"} | ja=${fs.selectedVoiceURI.ja || "(비어 있음)"}`
        : "조회 불가 (미초기화)";

    const chosenEn = formatChosen(fs, "en-US");
    const chosenJa = formatChosen(fs, "ja-JP");

    const loadedStatus = (() => {
      if (!hasGetVoices) return "미지원";
      if (voices && voices.length > 0) return `로딩됨 (${voices.length}개 확인)`;
      return "미로딩 또는 제공 음성 0개 (onvoiceschanged 대기 중)";
    })();

    const lines = [
      "=== [시험용] 외국어 학습지 TTS 진단 결과 ===",
      `측정 시각: ${new Date().toISOString()}`,
      `페이지 URL: ${window.location.href}`,
      `iframe 여부: ${window.parent !== window ? "예 (iframe 내장)" : "아니오 (단독 실행)"}`,
      "",
      "[1. 브라우저 종류 및 User Agent]",
      `- 추정 브라우저: ${browserLabel}`,
      `- User Agent: ${ua}`,
      "",
      "[2. speechSynthesis 지원 여부]",
      `- speechSynthesis 지원: ${hasSpeechSynthesis}`,
      `- getVoices() 지원: ${hasGetVoices}`,
      "",
      "[3. getVoices() 반환 음성 개수]",
      `- 현재 총 개수: ${totalVoices}`,
      `- 초기 로드 시 개수: ${diagState.initialVoiceCount === null ? "조회 불가" : diagState.initialVoiceCount}`,
      "",
      `[4. 영어(en) 음성 목록] (${enVoices.length}개)`,
      ...(enVoices.length ? enVoices.map((v, i) => `  ${i + 1}. ${formatVoice(v)}`) : ["  (없음)"]),
      "",
      `[5. 일본어(ja) 음성 목록] (${jaVoices.length}개)`,
      ...(jaVoices.length ? jaVoices.map((v, i) => `  ${i + 1}. ${formatVoice(v)}`) : ["  (없음)"]),
      "",
      "[6. 실제 선택된 영어·일본어 음성 (읽기 전용 조회)]",
      `- FamilySpeech 상태: ${fsStatus}`,
      `- selectedVoiceURI: ${selectedURI}`,
      `- 선택된 영어(en-US): ${chosenEn}`,
      `- 선택된 일본어(ja-JP): ${chosenJa}`,
      "",
      "[7. 음성 목록 로딩 완료 여부]",
      `- 로딩 상태: ${loadedStatus}`,
      `- voiceschanged 리스너 등록: ${diagState.listenerAttached}`,
      `- voiceschanged 발생 횟수: ${diagState.voicesChangedCount}`,
      `- 마지막 발생 시각: ${diagState.lastVoicesChangedAt || "(없음)"}`
    ];

    return lines.join("\n");
  }

  function copyText(text, statusEl) {
    function done(ok) {
      if (!statusEl) return;
      statusEl.textContent = ok
        ? "진단 결과를 복사했어요!"
        : "자동 복사에 실패했어요. 위 텍스트를 직접 선택해 복사해 주세요.";
      statusEl.style.color = ok ? "#0f766e" : "#b45309";
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(
        () => done(true),
        () => fallbackCopy(text, done)
      );
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(Boolean(ok));
    } catch (e) {
      done(false);
    }
  }

  function attachVoiceListener() {
    const initial = safeGetVoices();
    diagState.initialVoiceCount = initial === null ? null : initial.length;
    try {
      if (
        "speechSynthesis" in window &&
        typeof window.speechSynthesis.addEventListener === "function"
      ) {
        window.speechSynthesis.addEventListener("voiceschanged", () => {
          diagState.voicesChangedCount += 1;
          diagState.lastVoicesChangedAt = new Date().toISOString();
        });
        diagState.listenerAttached = true;
      }
    } catch (e) {
      diagState.listenerAttached = false;
    }
  }

  function buildUI() {
    if (document.getElementById("ttsDiagFab")) return;

    const style = document.createElement("style");
    style.id = "ttsDiagInlineStyle";
    style.textContent = `
      @media print {
        #ttsDiagFab, #ttsDiagOverlay { display: none !important; }
      }
    `;
    document.head.appendChild(style);

    const fab = document.createElement("button");
    fab.id = "ttsDiagFab";
    fab.type = "button";
    fab.textContent = "🩺 TTS 진단";
    fab.style.cssText = [
      "position:fixed",
      "right:14px",
      "bottom:14px",
      "z-index:9998",
      "padding:8px 12px",
      "border:1px solid #cbd5e1",
      "border-radius:999px",
      "background:#ffffff",
      "color:#0f172a",
      "font-size:12px",
      "font-weight:700",
      "box-shadow:0 4px 12px rgba(15,23,42,0.14)",
      "cursor:pointer"
    ].join(";");

    const overlay = document.createElement("div");
    overlay.id = "ttsDiagOverlay";
    overlay.style.cssText = [
      "display:none",
      "position:fixed",
      "inset:0",
      "z-index:9999",
      "background:rgba(15,23,42,0.45)",
      "padding:16px",
      "box-sizing:border-box",
      "align-items:center",
      "justify-content:center"
    ].join(";");

    const panel = document.createElement("div");
    panel.style.cssText = [
      "width:100%",
      "max-width:680px",
      "max-height:85vh",
      "display:flex",
      "flex-direction:column",
      "gap:10px",
      "background:#ffffff",
      "border-radius:14px",
      "padding:16px",
      "box-sizing:border-box",
      "box-shadow:0 16px 40px rgba(15,23,42,0.28)",
      "font-family:system-ui,-apple-system,sans-serif"
    ].join(";");

    const header = document.createElement("div");
    header.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";

    const title = document.createElement("strong");
    title.textContent = "🩺 TTS 음성 엔진 진단 (읽기 전용)";
    title.style.cssText = "font-size:15px;color:#0f172a;";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "✕";
    closeBtn.style.cssText = "border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:14px;";

    header.appendChild(title);
    header.appendChild(closeBtn);

    const output = document.createElement("textarea");
    output.id = "ttsDiagOutput";
    output.setAttribute("readonly", "");
    output.style.cssText = [
      "width:100%",
      "min-height:300px",
      "flex:1",
      "resize:vertical",
      "box-sizing:border-box",
      "padding:10px",
      "border:1px solid #cbd5e1",
      "border-radius:10px",
      "background:#f8fafc",
      "color:#0f172a",
      "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace",
      "font-size:12px",
      "line-height:1.45"
    ].join(";");

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:8px;";

    const refreshBtn = document.createElement("button");
    refreshBtn.type = "button";
    refreshBtn.textContent = "🔄 다시 검사";
    refreshBtn.style.cssText = "padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;color:#0f172a;font-size:13px;font-weight:600;cursor:pointer;";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "📋 진단 결과 복사";
    copyBtn.style.cssText = "padding:8px 14px;border:none;border-radius:8px;background:#0f766e;color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;";

    const status = document.createElement("span");
    status.style.cssText = "font-size:12px;font-weight:600;color:#475569;";

    actions.appendChild(refreshBtn);
    actions.appendChild(copyBtn);
    actions.appendChild(status);

    panel.appendChild(header);
    panel.appendChild(output);
    panel.appendChild(actions);
    overlay.appendChild(panel);
    document.body.appendChild(fab);
    document.body.appendChild(overlay);

    function renderReport() {
      output.value = collectReport();
      status.textContent = "";
    }

    fab.addEventListener("click", () => {
      renderReport();
      overlay.style.display = "flex";
    });

    refreshBtn.addEventListener("click", () => {
      renderReport();
      status.textContent = "다시 검사했어요.";
      status.style.color = "#0f766e";
    });

    copyBtn.addEventListener("click", () => {
      copyText(output.value, status);
    });

    closeBtn.addEventListener("click", () => {
      overlay.style.display = "none";
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.style.display = "none";
    });
  }

  attachVoiceListener();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI);
  } else {
    buildUI();
  }
})();
