(function (global) {
  const DAON_CONVERSATION_RULES = [
    "1. 한 번에 너무 긴 문장을 말하지 않기",
    "2. 질문을 한 번에 하나씩 하기",
    "3. 상대방이 대답할 때까지 기다리기",
    "4. 사용자의 발화가 끝나기 전에 대화를 끊지 않기",
    "5. 사용자가 말한 내용을 이해했는지 확인하기",
    "6. 대화가 막히면 힌트를 제공하기",
    "7. 학습자의 수준에 맞춰 말하는 속도 조절하기",
    "8. 학습자가 원하면 한국어로 설명하기",
    "9. 학습 내용을 벗어난 어려운 표현을 남발하지 않기",
    "10. 대화를 즐겁고 자연스럽게 이어가기"
  ];

  const DaonBridge = {
    isConnected: false,
    todayPlannerItems: [],
    listeners: [],

    onUpdate(fn) {
      this.listeners.push(fn);
    },

    notify() {
      this.listeners.forEach((fn) => {
        try {
          fn({
            isConnected: this.isConnected,
            todayPlannerItems: this.todayPlannerItems
          });
        } catch (e) {}
      });
    },

    init() {
      window.addEventListener("message", (event) => {
        if (!window.opener || event.source !== window.opener) return;
        const trustedOrigin =
          event.origin === "https://script.google.com" ||
          event.origin.endsWith(".googleusercontent.com");
        if (!trustedOrigin || !event.data) return;

        if (event.data.type === "DAON_ACK") {
          this.isConnected = true;
          this.notify();
          return;
        }

        if (event.data.type === "FAMILY_PLANNER_DATA") {
          this.isConnected = true;
          const payload = event.data.payload || {};
          const todayStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
          const list = [];

          (payload.calendarEvents || []).forEach((ev) => {
            const dStr = new Date(ev.start).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
            if (dStr === todayStr) {
              list.push(`[캘린더] ${ev.summary || ev.title || "일정"}`);
            }
          });

          (payload.items || []).forEach((item) => {
            if (!item.week) return;
            const [y, m, d] = item.week.split("-").map(Number);
            const dt = new Date(Date.UTC(y, m - 1, d + Number(item.day || 0)));
            const dStr = [
              dt.getUTCFullYear(),
              String(dt.getUTCMonth() + 1).padStart(2, "0"),
              String(dt.getUTCDate()).padStart(2, "0")
            ].join("-");
            if (dStr === todayStr) {
              const who = item.owner || item["담당자"] || "가족";
              const content = item.content || item["내용"] || "";
              if (content) list.push(`[${who}] ${content}`);
            }
          });

          this.todayPlannerItems = list;
          this.notify();
        }
      });

      window.addEventListener("load", () => {
        if (window.opener) {
          let count = 0;
          const timer = setInterval(() => {
            try {
              window.opener.postMessage({ type: "DAON_READY", source: "family-language" }, "*");
            } catch (e) {}
            count++;
            if (count >= 10 || this.isConnected) clearInterval(timer);
          }, 500);
        }
      });
    },

    buildPayload(ctx) {
      return {
        learnerName: ctx.learnerName,
        language: ctx.language,
        level: ctx.level,
        week: ctx.week,
        date: ctx.date,
        topic: ctx.topic,
        goal: ctx.goal,
        phrases: ctx.phrases,
        dialogue: ctx.dialogue,
        quizResult: ctx.quizResult,
        mission: ctx.mission,
        daonTopic: ctx.daonTopic,
        rules: DAON_CONVERSATION_RULES
      };
    },

    sendToDaon(payload) {
      if (this.isConnected && window.opener) {
        try {
          window.opener.postMessage({ type: "FAMILY_STUDY_TO_DAON", payload }, "*");
          return { delivered: true, status: "connected" };
        } catch (e) {
          return { delivered: false, status: "ready" };
        }
      }
      return { delivered: false, status: "ready" };
    },

    buildPromptText(payload) {
      const langLabel = payload.language === "en" ? "기초 영어" : "여행 기초 일본어";
      const phraseLines = (payload.phrases || [])
        .map((p, i) => `${i + 1}. ${p.text} (${p.read}) - ${p.ko}`)
        .join("\n");
      return [
        `안녕 다온아! 지금 [${payload.learnerName}]의 ${langLabel} 회화 연습을 시작할게.`,
        `- 학습 수준: ${payload.level}`,
        `- 주차/날짜: ${payload.week} (${payload.date})`,
        `- 오늘 주제: ${payload.topic}`,
        `- 학습 목표: ${payload.goal}`,
        `- 핵심 표현:\n${phraseLines}`,
        `- 오늘 회화 미션: ${payload.mission}`,
        `- 다온이 대화 주제: ${payload.daonTopic}`,
        `- 대화 규칙: 한 번에 짧은 문장으로 질문 하나씩 해주고, 대답을 기다린 뒤 친절하게 이어가 줘. 막히면 힌트나 한국어 설명을 도와줘!`
      ].join("\n");
    },

    getRules() {
      return DAON_CONVERSATION_RULES;
    }
  };

  global.DaonBridge = DaonBridge;
})(window);
