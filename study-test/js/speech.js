(function (global) {
  const FamilySpeech = {
    availableVoices: [],
    selectedVoiceURI: { en: "", ja: "" },
    slowMode: false,

    scoreVoice(v, prefix) {
      const name = (v.name || "").toLowerCase();
      const lang = (v.lang || "").toLowerCase();
      let score = 0;
      if (prefix === "en" && lang === "en-us") score += 20;
      else if (prefix === "ja" && lang === "ja-jp") score += 20;
      else if (lang.startsWith(prefix)) score += 10;

      if (name.includes("natural") || name.includes("online") || name.includes("neural")) score += 50;
      if (name.includes("google")) score += 40;
      if (
        name.includes("nanami") ||
        name.includes("jenny") ||
        name.includes("aria") ||
        name.includes("samantha") ||
        name.includes("kyoko")
      ) {
        score += 30;
      }
      if (!v.localService) score += 10;
      return score;
    },

    refreshVoices(langPrefix, selectEl) {
      if (!("speechSynthesis" in window) || !selectEl) return;
      this.availableVoices = window.speechSynthesis.getVoices() || [];
      const matched = this.availableVoices
        .filter((v) => (v.lang || "").toLowerCase().startsWith(langPrefix))
        .sort((a, b) => this.scoreVoice(b, langPrefix) - this.scoreVoice(a, langPrefix));

      selectEl.innerHTML = "";
      if (matched.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent =
          langPrefix === "en" ? "🔊 영어 기본 음성 없음" : "🔊 일본어 음성 없음 (Edge 권장)";
        selectEl.appendChild(opt);
        return;
      }

      matched.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.voiceURI;
        opt.textContent = `🔊 ${v.name}`;
        selectEl.appendChild(opt);
      });

      const currentURI = this.selectedVoiceURI[langPrefix];
      if (matched.some((v) => v.voiceURI === currentURI)) {
        selectEl.value = currentURI;
      } else {
        this.selectedVoiceURI[langPrefix] = matched[0].voiceURI;
        selectEl.value = matched[0].voiceURI;
      }
    },

    getChosenVoice(langCode) {
      const prefix = langCode.startsWith("en") ? "en" : "ja";
      const uri = this.selectedVoiceURI[prefix];
      if (uri) {
        const found = this.availableVoices.find((v) => v.voiceURI === uri);
        if (found) return found;
      }
      const matched = this.availableVoices
        .filter((v) => (v.lang || "").toLowerCase().startsWith(prefix))
        .sort((a, b) => this.scoreVoice(b, prefix) - this.scoreVoice(a, prefix));
      return matched[0] || null;
    },

    speak(text, langCode, onToast) {
      try {
        if (!("speechSynthesis" in window)) {
          if (onToast) onToast("이 브라우저는 음성 읽기를 지원하지 않아요.");
          return;
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const chosen = this.getChosenVoice(langCode);
        if (chosen) {
          utter.voice = chosen;
          utter.lang = chosen.lang;
        } else {
          utter.lang = langCode;
          if (onToast) {
            onToast("설치된 원어민 음성이 없어 기본 음성으로 재생해요. (Edge 브라우저 추천)");
          }
        }
        utter.rate = this.slowMode ? 0.7 : 0.95;
        window.speechSynthesis.speak(utter);
      } catch (e) {
        if (onToast) onToast("음성을 재생할 수 없습니다.");
      }
    },

    speakDialogue(lines, langCode, onToast) {
      try {
        if (!("speechSynthesis" in window)) {
          if (onToast) onToast("이 브라우저는 음성 읽기를 지원하지 않아요.");
          return;
        }
        window.speechSynthesis.cancel();
        const chosen = this.getChosenVoice(langCode);
        if (!chosen && onToast) {
          onToast("설치된 원어민 음성이 없어 기본 음성으로 재생해요.");
        }
        (lines || []).forEach((line) => {
          const utter = new SpeechSynthesisUtterance(line.text);
          if (chosen) {
            utter.voice = chosen;
            utter.lang = chosen.lang;
          } else {
            utter.lang = langCode;
          }
          utter.rate = this.slowMode ? 0.7 : 0.95;
          window.speechSynthesis.speak(utter);
        });
      } catch (e) {
        if (onToast) onToast("대화를 재생할 수 없습니다.");
      }
    },

    isRecognitionSupported() {
      return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    },

    startRecognition(langCode, callbacks) {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        if (callbacks && callbacks.onError) {
          callbacks.onError("이 브라우저에서는 마이크 음성 인식을 지원하지 않아 아래 입력칸으로 연습할 수 있어요.");
        }
        return null;
      }
      try {
        const rec = new SR();
        rec.lang = langCode;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const transcript = event.results[0][0].transcript || "";
          if (callbacks && callbacks.onResult) callbacks.onResult(transcript);
        };
        rec.onerror = () => {
          if (callbacks && callbacks.onError) {
            callbacks.onError("마이크 인식에 실패했어요. 아래 입력칸에 직접 입력해 연습해도 좋아요!");
          }
        };
        rec.start();
        return rec;
      } catch (e) {
        if (callbacks && callbacks.onError) {
          callbacks.onError("마이크를 시작할 수 없어요. 아래 입력칸으로 연습해 보세요.");
        }
        return null;
      }
    },

    evaluateAttempt(targetText, spokenText) {
      const norm = (s) =>
        String(s || "")
          .toLowerCase()
          .replace(/[^\w\u3040-\u30ff\u4e00-\u9faf\s]/g, "")
          .trim();
      const target = norm(targetText);
      const spoken = norm(spokenText);
      if (!spoken) return { ok: false, message: "조금 더 크게 말하거나 문장을 입력해 보세요!" };
      if (target === spoken || spoken.includes(target) || target.includes(spoken)) {
        return { ok: true, message: "🎉 정말 자연스럽고 정확해요! 잘했어요!" };
      }
      const tWords = target.split(/\s+/).filter(Boolean);
      const sWords = spoken.split(/\s+/).filter(Boolean);
      const hits = tWords.filter((w) => sWords.includes(w)).length;
      if (tWords.length > 0 && hits / tWords.length >= 0.5) {
        return { ok: true, message: "👍 좋아요! 핵심 단어가 잘 들렸어요. 한 번 더 부드럽게 읽어볼까요?" };
      }
      return { ok: false, message: "💡 좋아요! 위 '원어민 듣기'를 한 번 더 듣고 천천히 따라 해보세요." };
    }
  };

  global.FamilySpeech = FamilySpeech;
})(window);
