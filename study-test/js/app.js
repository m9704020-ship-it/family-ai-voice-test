(function () {
  const RECORD_STORAGE_KEY = "family_lang_records_v2";
  const STATE_STORAGE_KEY = "family_lang_ui_state_v2";

  const LEARNERS = {
    nayun: { id: "nayun", name: "나윤", badge: "👧 나윤 (기초 영어)", lang: "en", curriculumKey: "nayun" },
    changhwa: { id: "changhwa", name: "창화", badge: "🧳 창화 (여행 일본어)", lang: "ja", curriculumKey: "changhwa_yeoeun" },
    yeoeun: { id: "yeoeun", name: "여은", badge: "🌸 여은 (여행 일본어)", lang: "ja", curriculumKey: "changhwa_yeoeun" }
  };

  let weeksStore = Object.assign({}, window.EMBEDDED_WEEKS || {});
  let currentWeek = "2026-W50";
  let currentLearnerId = "nayun";
  let currentDayIndex = 0;
  let practiceTargetIdx = 0;

  let records = {
    nayun: createEmptyRecord(),
    changhwa: createEmptyRecord(),
    yeoeun: createEmptyRecord()
  };

  function createEmptyRecord() {
    return {
      completedDays: {},
      daonDoneDays: {},
      repeatDoneDays: {},
      quizResults: {},
      hardPhrases: [],
      wrongQuestions: []
    };
  }

  function loadStorage() {
    try {
      const raw = localStorage.getItem(RECORD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        ["nayun", "changhwa", "yeoeun"].forEach((id) => {
          if (parsed && parsed[id]) {
            records[id] = Object.assign(createEmptyRecord(), parsed[id]);
          }
        });
      }
      const uiRaw = localStorage.getItem(STATE_STORAGE_KEY);
      if (uiRaw) {
        const ui = JSON.parse(uiRaw);
        if (ui.learnerId && LEARNERS[ui.learnerId]) currentLearnerId = ui.learnerId;
        if (ui.week && weeksStore[ui.week]) currentWeek = ui.week;
      }
    } catch (e) {}
  }

  function saveRecords() {
    try {
      localStorage.setItem(RECORD_STORAGE_KEY, JSON.stringify(records));
      localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ learnerId: currentLearnerId, week: currentWeek }));
    } catch (e) {}
  }

  function getTodayKST() {
    try {
      return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
    } catch (e) {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
  }

  function validateWeeklyJson(data) {
    if (!data || typeof data !== "object") return "JSON 객체 형식이 아닙니다.";
    const requiredTop = ["version", "week", "startDate", "endDate", "learners"];
    for (const k of requiredTop) {
      if (!data[k]) return `필수 항목('${k}')이 누락되었습니다.`;
    }
    if (!data.learners.nayun || !Array.isArray(data.learners.nayun.days) || data.learners.nayun.days.length !== 7) {
      return "나윤(nayun)의 7일 학습 데이터가 올바르지 않습니다.";
    }
    if (
      !data.learners.changhwa_yeoeun ||
      !Array.isArray(data.learners.changhwa_yeoeun.days) ||
      data.learners.changhwa_yeoeun.days.length !== 7
    ) {
      return "창화·여은(changhwa_yeoeun)의 7일 학습 데이터가 올바르지 않습니다.";
    }
    for (const track of [data.learners.nayun.days, data.learners.changhwa_yeoeun.days]) {
      for (let i = 0; i < track.length; i++) {
        const d = track[i];
        if (!d.date || !d.topic || !d.goal || !Array.isArray(d.phrases) || d.phrases.length < 1) {
          return `${i + 1}일차 필수 항목(date, topic, goal, phrases)이 부족합니다.`;
        }
        if (!Array.isArray(d.quiz) || d.quiz.length < 3) {
          return `${i + 1}일차 퀴즈는 3문항이어야 합니다.`;
        }
      }
    }
    return null;
  }

  // DOM References
  const todayInfo = document.getElementById("todayInfo");
  const voiceSelect = document.getElementById("voiceSelect");
  const speedBtn = document.getElementById("speedBtn");
  const printBtn = document.getElementById("printBtn");

  const learnerNayunBtn = document.getElementById("learnerNayunBtn");
  const learnerChanghwaBtn = document.getElementById("learnerChanghwaBtn");
  const learnerYeoeunBtn = document.getElementById("learnerYeoeunBtn");
  const weekSelect = document.getElementById("weekSelect");
  const jsonFileInput = document.getElementById("jsonFileInput");
  const uploadJsonBtn = document.getElementById("uploadJsonBtn");

  const prevDayBtn = document.getElementById("prevDayBtn");
  const daySelect = document.getElementById("daySelect");
  const nextDayBtn = document.getElementById("nextDayBtn");
  const todayBtn = document.getElementById("todayBtn");
  const flowStepsEl = document.getElementById("flowSteps");

  const lessonBadge = document.getElementById("lessonBadge");
  const lessonTitle = document.getElementById("lessonTitle");
  const lessonGoal = document.getElementById("lessonGoal");
  const doneBtn = document.getElementById("doneBtn");
  const celebrationBanner = document.getElementById("celebrationBanner");

  const phraseList = document.getElementById("phraseList");
  const practiceTargetSelect = document.getElementById("practiceTargetSelect");
  const micPracticeBtn = document.getElementById("micPracticeBtn");
  const practiceTextInput = document.getElementById("practiceTextInput");
  const practiceCheckBtn = document.getElementById("practiceCheckBtn");
  const practiceFeedback = document.getElementById("practiceFeedback");

  const dialogueBox = document.getElementById("dialogueBox");
  const playAllBtn = document.getElementById("playAllBtn");
  const roleplayBanner = document.getElementById("roleplayBanner");

  const quizStack = document.getElementById("quizStack");
  const reviewTags = document.getElementById("reviewTags");

  const daonStatusBadge = document.getElementById("daonStatusBadge");
  const missionPrompt = document.getElementById("missionPrompt");
  const openDaonBtn = document.getElementById("openDaonBtn");
  const copyMissionBtn = document.getElementById("copyMissionBtn");

  const familyBars = document.getElementById("familyBars");
  const historyList = document.getElementById("historyList");
  const exportRecordsBtn = document.getElementById("exportRecordsBtn");

  const daonModal = document.getElementById("daonModal");
  const closeDaonModalBtn = document.getElementById("closeDaonModalBtn");
  const daonModalTitle = document.getElementById("daonModalTitle");
  const daonModalStatus = document.getElementById("daonModalStatus");
  const daonOpeningLine = document.getElementById("daonOpeningLine");
  const daonRulesList = document.getElementById("daonRulesList");
  const copyDaonPromptBtn = document.getElementById("copyDaonPromptBtn");
  const markDaonDoneBtn = document.getElementById("markDaonDoneBtn");

  const toastEl = document.getElementById("toast");
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.textContent = "";
    }, 2800);
  }

  function getCurrentLearner() {
    return LEARNERS[currentLearnerId];
  }

  function getCurrentWeekData() {
    return weeksStore[currentWeek] || weeksStore[Object.keys(weeksStore)[0]];
  }

  function getCurrentDays() {
    const weekData = getCurrentWeekData();
    const learner = getCurrentLearner();
    return weekData.learners[learner.curriculumKey].days;
  }

  function getCurrentLesson() {
    const days = getCurrentDays();
    return days[currentDayIndex] || days[0];
  }

  function findWeekAndDayForToday() {
    const today = getTodayKST();
    const keys = Object.keys(weeksStore);
    for (const wKey of keys) {
      const days = weeksStore[wKey].learners[getCurrentLearner().curriculumKey].days;
      const idx = days.findIndex((d) => d.date === today);
      if (idx >= 0) {
        currentWeek = wKey;
        currentDayIndex = idx;
        return;
      }
    }
  }

  function populateWeekSelect() {
    weekSelect.innerHTML = "";
    Object.keys(weeksStore)
      .sort()
      .forEach((wKey) => {
        const w = weeksStore[wKey];
        const opt = document.createElement("option");
        opt.value = wKey;
        opt.textContent = `${w.week} (${w.startDate.slice(5)}~${w.endDate.slice(5)})`;
        weekSelect.appendChild(opt);
      });
    weekSelect.value = currentWeek;
  }

  function populateDaySelect() {
    daySelect.innerHTML = "";
    const days = getCurrentDays();
    days.forEach((d, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${d.date.slice(5)}(${d.weekday}) · Day ${d.day} · ${d.topic}`;
      daySelect.appendChild(opt);
    });
    daySelect.value = String(currentDayIndex);
  }

  function getAllDaysChronological(curriculumKey) {
    const all = [];
    Object.keys(weeksStore)
      .sort()
      .forEach((wKey) => {
        const w = weeksStore[wKey];
        w.learners[curriculumKey].days.forEach((d, idx) => {
          all.push({ week: wKey, dayIdx: idx, data: d });
        });
      });
    return all;
  }

  function renderFlowSteps(lesson, rec) {
    const quizObj = rec.quizResults[lesson.date] || {};
    const quizCount = Object.keys(quizObj).filter((k) => quizObj[k] && quizObj[k].correct).length;
    const steps = [
      { label: "1. 표현 확인", done: true },
      { label: "2. 원어민 듣기", done: Boolean(rec.completedDays[lesson.date]) },
      { label: "3. 따라 말하기", done: Boolean(rec.repeatDoneDays[lesson.date]) },
      { label: "4. 미니 대화", done: Boolean(rec.completedDays[lesson.date]) },
      { label: `5. 퀴즈 (${quizCount}/3)`, done: quizCount === 3 },
      { label: "6. 다온이 회화", done: Boolean(rec.daonDoneDays[lesson.date]) }
    ];
    flowStepsEl.innerHTML = "";
    steps.forEach((st) => {
      const pill = document.createElement("span");
      pill.className = st.done ? "step-pill done" : "step-pill";
      pill.textContent = st.done ? `✓ ${st.label}` : st.label;
      flowStepsEl.appendChild(pill);
    });
  }

  function renderCumulativeReview(lesson, learner, rec) {
    const allDays = getAllDaysChronological(learner.curriculumKey);
    const curPos = allDays.findIndex((item) => item.data.date === lesson.date);
    const chips = [];

    // 1. 당일 핵심 표현
    if (lesson.phrases[0]) {
      chips.push({ tag: "당일", text: lesson.phrases[0].text, ko: lesson.phrases[0].ko });
    }
    // 2. 전날(D-1) 표현
    if (curPos - 1 >= 0 && allDays[curPos - 1].data.phrases[0]) {
      const d1 = allDays[curPos - 1].data;
      chips.push({ tag: "어제(D-1)", text: d1.phrases[0].text, ko: d1.phrases[0].ko });
    }
    // 3. 3일 전(D-3) 표현
    if (curPos - 3 >= 0 && allDays[curPos - 3].data.phrases[0]) {
      const d3 = allDays[curPos - 3].data;
      chips.push({ tag: "3일 전(D-3)", text: d3.phrases[0].text, ko: d3.phrases[0].ko });
    }
    // 4. 7일 전(D-7) 표현
    if (curPos - 7 >= 0 && allDays[curPos - 7].data.phrases[0]) {
      const d7 = allDays[curPos - 7].data;
      chips.push({ tag: "7일 전(D-7)", text: d7.phrases[0].text, ko: d7.phrases[0].ko });
    }
    // 5. 학습자가 직접 표시한 어려워한 표현
    (rec.hardPhrases || []).slice(0, 2).forEach((txt) => {
      chips.push({ tag: "복습 필요", text: txt, ko: "어려워한 표현 다시 보기" });
    });
    // 6. 틀린 퀴즈 복습
    (rec.wrongQuestions || []).slice(-2).forEach((wq) => {
      chips.push({ tag: "오답 복습", text: wq.answerText, ko: wq.q });
    });

    reviewTags.innerHTML = "";
    chips.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "review-chip";
      btn.title = c.ko;
      btn.textContent = `[${c.tag}] ${c.text}`;
      btn.addEventListener("click", () => {
        const langCode = learner.lang === "en" ? "en-US" : "ja-JP";
        window.FamilySpeech.speak(c.text, langCode, showToast);
        showToast(`${c.ko}`);
      });
      reviewTags.appendChild(btn);
    });
  }

  function renderDashboard(rec) {
    const days = getCurrentDays();
    const total = days.length;

    familyBars.innerHTML = "";
    Object.values(LEARNERS).forEach((l) => {
      const lRec = records[l.id];
      const lDays = weeksStore[currentWeek].learners[l.curriculumKey].days;
      const doneCount = lDays.filter((d) => Boolean(lRec.completedDays[d.date])).length;
      const pct = Math.round((doneCount / total) * 100);

      const card = document.createElement("div");
      card.className = "family-card";
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; font-size:13px; font-weight:800;">
          <span>${l.badge}</span>
          <span>${doneCount}/${total}일 (${pct}%)</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      `;
      familyBars.appendChild(card);
    });

    historyList.innerHTML = "";
    days.forEach((d, idx) => {
      const isDone = Boolean(rec.completedDays[d.date]);
      const daonDone = Boolean(rec.daonDoneDays[d.date]);
      const quizObj = rec.quizResults[d.date] || {};
      const quizRight = Object.keys(quizObj).filter((k) => quizObj[k] && quizObj[k].correct).length;

      const li = document.createElement("li");
      li.className = "history-item";
      li.innerHTML = `
        <span><strong>${d.date.slice(5)}(${d.weekday})</strong> · ${d.topic}</span>
        <span style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <span>${isDone ? "✅ 완료" : "🌱 학습 전"}</span>
          <span>퀴즈 ${quizRight}/3</span>
          <span>${daonDone ? "🎙️ 다온 완료" : "🎙️ 다온 대기"}</span>
        </span>
      `;
      const jumpBtn = document.createElement("button");
      jumpBtn.type = "button";
      jumpBtn.style.padding = "4px 9px";
      jumpBtn.style.fontSize = "12px";
      jumpBtn.textContent = "다시 보기";
      jumpBtn.addEventListener("click", () => {
        currentDayIndex = idx;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      li.appendChild(jumpBtn);
      historyList.appendChild(li);
    });
  }

  function renderAll() {
    const learner = getCurrentLearner();
    const weekData = getCurrentWeekData();
    const lesson = getCurrentLesson();
    const rec = records[learner.id];
    const langCode = learner.lang === "en" ? "en-US" : "ja-JP";

    document.body.setAttribute("data-learner", learner.id);
    learnerNayunBtn.className = learner.id === "nayun" ? "learner-btn active" : "learner-btn";
    learnerChanghwaBtn.className = learner.id === "changhwa" ? "learner-btn active" : "learner-btn";
    learnerYeoeunBtn.className = learner.id === "yeoeun" ? "learner-btn active" : "learner-btn";

    window.FamilySpeech.refreshVoices(learner.lang, voiceSelect);
    populateWeekSelect();
    populateDaySelect();
    renderFlowSteps(lesson, rec);

    const isDone = Boolean(rec.completedDays[lesson.date]);
    lessonBadge.textContent = `📅 ${lesson.date} (${lesson.weekday}) · ${weekData.week} Day ${lesson.day}/7 · ${learner.name}`;
    lessonTitle.textContent = lesson.topic;
    lessonGoal.textContent = `🎯 목표: ${lesson.goal}`;

    if (isDone) {
      doneBtn.textContent = "✅ 오늘 학습 완료!";
      doneBtn.className = "done-pill checked";
      celebrationBanner.textContent = `🎉 멋져요 ${learner.name}님! ${lesson.date} 학습을 완료했어요!`;
      celebrationBanner.className = "celebration-banner show";
    } else {
      doneBtn.textContent = "⬜ 오늘 학습 완료 체크";
      doneBtn.className = "done-pill";
      celebrationBanner.className = "celebration-banner";
    }

    // 1. Key Phrases
    phraseList.innerHTML = "";
    practiceTargetSelect.innerHTML = "";
    lesson.phrases.forEach((p, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = p.text;
      practiceTargetSelect.appendChild(opt);

      const card = document.createElement("div");
      card.className = "phrase-card";

      const left = document.createElement("div");
      const main = document.createElement("div");
      main.className = "phrase-main";
      main.textContent = p.text;
      left.appendChild(main);

      if (p.hiragana && p.hiragana !== p.text) {
        const hira = document.createElement("div");
        hira.className = "phrase-hira";
        hira.textContent = `히라가나: ${p.hiragana}`;
        left.appendChild(hira);
      }

      const sub = document.createElement("div");
      sub.className = "phrase-sub";
      sub.textContent = `발음: ${p.read}`;
      left.appendChild(sub);

      const ko = document.createElement("div");
      ko.className = "phrase-ko";
      ko.textContent = p.ko;
      left.appendChild(ko);

      if (p.example) {
        const ex = document.createElement("div");
        ex.className = "phrase-ex";
        ex.textContent = `💡 ${p.example}`;
        left.appendChild(ex);
      }

      const actions = document.createElement("div");
      actions.className = "phrase-actions";

      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "speak-btn";
      speakBtn.textContent = "🔊 듣기";
      speakBtn.addEventListener("click", () => window.FamilySpeech.speak(p.text, langCode, showToast));
      actions.appendChild(speakBtn);

      const isHard = rec.hardPhrases.includes(p.text);
      const hardBtn = document.createElement("button");
      hardBtn.type = "button";
      hardBtn.className = isHard ? "hard-btn flagged" : "hard-btn";
      hardBtn.textContent = isHard ? "⭐ 복습 중" : "☆ 복습 필요";
      hardBtn.addEventListener("click", () => {
        if (rec.hardPhrases.includes(p.text)) {
          rec.hardPhrases = rec.hardPhrases.filter((x) => x !== p.text);
        } else {
          rec.hardPhrases.push(p.text);
        }
        saveRecords();
        renderAll();
      });
      actions.appendChild(hardBtn);

      card.appendChild(left);
      card.appendChild(actions);
      phraseList.appendChild(card);
    });
    if (practiceTargetIdx >= lesson.phrases.length) practiceTargetIdx = 0;
    practiceTargetSelect.value = String(practiceTargetIdx);

    // 2. Dialogue & Roleplay
    dialogueBox.innerHTML = "";
    lesson.dialogue.forEach((line) => {
      const row = document.createElement("div");
      row.className = "dialogue-row";

      const wrap = document.createElement("div");
      const top = document.createElement("div");
      const badge = document.createElement("span");
      badge.className = "speaker";
      badge.textContent = line.who;
      const orig = document.createElement("strong");
      orig.textContent = line.text;
      top.appendChild(badge);
      top.appendChild(orig);
      wrap.appendChild(top);

      if (line.read) {
        const rd = document.createElement("div");
        rd.className = "phrase-sub";
        rd.textContent = line.read;
        wrap.appendChild(rd);
      }

      const ko = document.createElement("div");
      ko.className = "phrase-ko";
      ko.textContent = line.ko;
      wrap.appendChild(ko);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "speak-btn";
      btn.textContent = "🔊";
      btn.addEventListener("click", () => window.FamilySpeech.speak(line.text, langCode, showToast));

      row.appendChild(wrap);
      row.appendChild(btn);
      dialogueBox.appendChild(row);
    });
    roleplayBanner.textContent = `🎭 상황별 역할극: ${lesson.roleplay}`;

    // 3. 3-Question Mini Quiz (Retry + Hint before revealing answer)
    quizStack.innerHTML = "";
    if (!rec.quizResults[lesson.date]) rec.quizResults[lesson.date] = {};
    lesson.quiz.forEach((qItem, qIdx) => {
      const box = document.createElement("div");
      box.className = "quiz-box";

      const qTitle = document.createElement("p");
      qTitle.className = "quiz-q";
      qTitle.textContent = `Q${qIdx + 1}. ${qItem.q}`;
      box.appendChild(qTitle);

      const optWrap = document.createElement("div");
      optWrap.className = "quiz-options";
      const fb = document.createElement("div");
      fb.className = "quiz-feedback";

      const savedState = rec.quizResults[lesson.date][qIdx] || { correct: false, attempts: 0 };

      const revealBtn = document.createElement("button");
      revealBtn.type = "button";
      revealBtn.style.marginTop = "6px";
      revealBtn.style.fontSize = "12px";
      revealBtn.textContent = "💡 정답 및 해설 보기";
      revealBtn.style.display = savedState.attempts > 0 && !savedState.correct ? "inline-block" : "none";

      qItem.options.forEach((optText, oIdx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quiz-opt";
        btn.textContent = optText;
        if (savedState.correct && oIdx === qItem.answer) {
          btn.classList.add("correct");
        }
        btn.addEventListener("click", () => {
          const all = optWrap.querySelectorAll(".quiz-opt");
          all.forEach((b) => b.classList.remove("correct", "wrong"));
          savedState.attempts = (savedState.attempts || 0) + 1;

          if (oIdx === qItem.answer) {
            btn.classList.add("correct");
            savedState.correct = true;
            fb.textContent = `🎉 정답이에요! ${qItem.explain}`;
            fb.style.color = "#059669";
            revealBtn.style.display = "none";
          } else {
            btn.classList.add("wrong");
            savedState.correct = false;
            fb.textContent = `💡 다시 한 번 생각해 볼까요? 힌트: ${qItem.hint}`;
            fb.style.color = "#d97706";
            revealBtn.style.display = "inline-block";

            if (!rec.wrongQuestions.some((w) => w.q === qItem.q && w.date === lesson.date)) {
              rec.wrongQuestions.push({
                date: lesson.date,
                topic: lesson.topic,
                q: qItem.q,
                answerText: qItem.options[qItem.answer],
                hint: qItem.hint
              });
            }
          }
          rec.quizResults[lesson.date][qIdx] = savedState;
          saveRecords();
          renderFlowSteps(lesson, rec);
          renderCumulativeReview(lesson, learner, rec);
          renderDashboard(rec);
        });
        optWrap.appendChild(btn);
      });

      revealBtn.addEventListener("click", () => {
        const all = optWrap.querySelectorAll(".quiz-opt");
        if (all[qItem.answer]) all[qItem.answer].classList.add("correct");
        fb.textContent = `📖 정답: "${qItem.options[qItem.answer]}" — ${qItem.explain}`;
        fb.style.color = "#0f766e";
      });

      if (savedState.correct) {
        fb.textContent = `🎉 정답 완료! ${qItem.explain}`;
        fb.style.color = "#059669";
      }

      box.appendChild(optWrap);
      box.appendChild(fb);
      box.appendChild(revealBtn);
      quizStack.appendChild(box);
    });

    // 4. Cumulative Review
    renderCumulativeReview(lesson, learner, rec);

    // 5. Daon-i Mission & Button Label
    openDaonBtn.textContent =
      learner.lang === "en" ? "🎙️ 다온이와 영어 회화" : "🎙️ 다온이와 일본어 회화";
    missionPrompt.textContent = `[다온이 주제: ${lesson.daonTopic}] ${lesson.mission}`;

    if (window.DaonBridge.isConnected) {
      daonStatusBadge.textContent = "다온이 실시간 연결됨";
    } else {
      daonStatusBadge.textContent = "다온이 연결 준비 상태 (단독 실행)";
    }

    // 6. Dashboard
    renderDashboard(rec);
  }

  // Event Listeners
  learnerNayunBtn.addEventListener("click", () => {
    currentLearnerId = "nayun";
    saveRecords();
    renderAll();
  });
  learnerChanghwaBtn.addEventListener("click", () => {
    currentLearnerId = "changhwa";
    saveRecords();
    renderAll();
  });
  learnerYeoeunBtn.addEventListener("click", () => {
    currentLearnerId = "yeoeun";
    saveRecords();
    renderAll();
  });

  weekSelect.addEventListener("change", (e) => {
    currentWeek = e.target.value;
    currentDayIndex = 0;
    saveRecords();
    renderAll();
  });

  daySelect.addEventListener("change", (e) => {
    currentDayIndex = Number(e.target.value);
    renderAll();
  });

  prevDayBtn.addEventListener("click", () => {
    const len = getCurrentDays().length;
    currentDayIndex = (currentDayIndex - 1 + len) % len;
    renderAll();
  });

  nextDayBtn.addEventListener("click", () => {
    const len = getCurrentDays().length;
    currentDayIndex = (currentDayIndex + 1) % len;
    renderAll();
  });

  todayBtn.addEventListener("click", () => {
    findWeekAndDayForToday();
    renderAll();
    showToast("오늘 날짜의 학습지로 이동했어요.");
  });

  voiceSelect.addEventListener("change", (e) => {
    window.FamilySpeech.selectedVoiceURI[getCurrentLearner().lang] = e.target.value;
  });

  speedBtn.addEventListener("click", () => {
    window.FamilySpeech.slowMode = !window.FamilySpeech.slowMode;
    speedBtn.textContent = window.FamilySpeech.slowMode ? "🐢 속도: 천천히 (0.7x)" : "🐢 속도: 보통 (1.0x)";
  });

  printBtn.addEventListener("click", () => window.print());

  doneBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
    const rec = records[currentLearnerId];
    rec.completedDays[lesson.date] = !rec.completedDays[lesson.date];
    saveRecords();
    renderAll();
  });

  playAllBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
    const langCode = getCurrentLearner().lang === "en" ? "en-US" : "ja-JP";
    window.FamilySpeech.speakDialogue(lesson.dialogue, langCode, showToast);
  });

  practiceTargetSelect.addEventListener("change", (e) => {
    practiceTargetIdx = Number(e.target.value);
  });

  function markRepeatDone(result) {
    const lesson = getCurrentLesson();
    const rec = records[currentLearnerId];
    practiceFeedback.textContent = result.message;
    practiceFeedback.style.color = result.ok ? "#059669" : "#d97706";
    if (result.ok) {
      rec.repeatDoneDays[lesson.date] = true;
      saveRecords();
      renderFlowSteps(lesson, rec);
    }
  }

  micPracticeBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
    const target = lesson.phrases[practiceTargetIdx] || lesson.phrases[0];
    const langCode = getCurrentLearner().lang === "en" ? "en-US" : "ja-JP";
    practiceFeedback.textContent = "🎙️ 듣고 있어요... 또박또박 말해 보세요!";
    practiceFeedback.style.color = "#2563eb";
    window.FamilySpeech.startRecognition(langCode, {
      onResult: (spoken) => {
        practiceTextInput.value = spoken;
        markRepeatDone(window.FamilySpeech.evaluateAttempt(target.text, spoken));
      },
      onError: (msg) => {
        practiceFeedback.textContent = msg;
        practiceFeedback.style.color = "#d97706";
      }
    });
  });

  practiceCheckBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
    const target = lesson.phrases[practiceTargetIdx] || lesson.phrases[0];
    markRepeatDone(window.FamilySpeech.evaluateAttempt(target.text, practiceTextInput.value));
  });

  // Daon-i Bridge Modal & Actions
  function getCurrentDaonPayload() {
    const learner = getCurrentLearner();
    const weekData = getCurrentWeekData();
    const lesson = getCurrentLesson();
    const rec = records[learner.id];
    const quizObj = rec.quizResults[lesson.date] || {};
    const quizRight = Object.keys(quizObj).filter((k) => quizObj[k] && quizObj[k].correct).length;
    return window.DaonBridge.buildPayload({
      learnerName: learner.name,
      language: learner.lang,
      level: weekData.learners[learner.curriculumKey].level,
      week: weekData.week,
      date: lesson.date,
      topic: lesson.topic,
      goal: lesson.goal,
      phrases: lesson.phrases,
      dialogue: lesson.dialogue,
      quizResult: `${quizRight}/3`,
      mission: lesson.mission,
      daonTopic: lesson.daonTopic
    });
  }

  openDaonBtn.addEventListener("click", () => {
    const payload = getCurrentDaonPayload();
    const res = window.DaonBridge.sendToDaon(payload);
    daonModalTitle.textContent = `${payload.learnerName} · ${payload.topic}`;
    daonModalStatus.textContent = res.delivered
      ? "✅ 플래너의 다온이에게 학습 정보를 실시간으로 전달했어요!"
      : "ℹ️ 현재 단독 실행 모드(연결 준비 상태)입니다. 아래 프롬프트를 복사해 다온이나 제미나이에게 바로 붙여넣어 대화하세요.";

    const firstLine = (payload.dialogue && payload.dialogue[0]) ? payload.dialogue[0].text : payload.phrases[0].text;
    daonOpeningLine.textContent = `다온이 첫 마디 예시: "${firstLine}"`;
    daonRulesList.innerHTML = "";
    window.DaonBridge.getRules().forEach((r) => {
      const li = document.createElement("li");
      li.textContent = r;
      daonRulesList.appendChild(li);
    });
    daonModal.classList.add("open");
  });

  closeDaonModalBtn.addEventListener("click", () => {
    daonModal.classList.remove("open");
  });

  copyDaonPromptBtn.addEventListener("click", () => {
    copyText(window.DaonBridge.buildPromptText(getCurrentDaonPayload()), "다온이 대화 프롬프트를 복사했어요!");
  });

  copyMissionBtn.addEventListener("click", () => {
    copyText(window.DaonBridge.buildPromptText(getCurrentDaonPayload()), "대화 미션을 복사했어요!");
  });

  markDaonDoneBtn.addEventListener("click", () => {
    const lesson = getCurrentLesson();
    const rec = records[currentLearnerId];
    rec.daonDoneDays[lesson.date] = true;
    saveRecords();
    daonModal.classList.remove("open");
    renderAll();
    showToast("다온이 회화 연습 완료로 기록했어요!");
  });

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(okMsg))
        .catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(okMsg);
    } catch (e) {
      showToast("직접 드래그해서 복사해 주세요.");
    }
    ta.remove();
  }

  // JSON Upload & Validation
  uploadJsonBtn.addEventListener("click", () => jsonFileInput.click());
  jsonFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const err = validateWeeklyJson(parsed);
        if (err) {
          showToast(`⚠️ JSON 오류: ${err}`);
          return;
        }
        weeksStore[parsed.week] = parsed;
        currentWeek = parsed.week;
        currentDayIndex = 0;
        saveRecords();
        renderAll();
        showToast(`✅ ${parsed.week} 주간 학습 데이터를 불러왔어요!`);
      } catch (ex) {
        showToast("⚠️ 올바른 JSON 파일 형식이 아닙니다.");
      }
    };
    reader.readAsText(file, "utf-8");
    jsonFileInput.value = "";
  });

  // Export records JSON for future GAS / Sheets sync
  exportRecordsBtn.addEventListener("click", () => {
    const exportObj = {
      exportedAt: new Date().toISOString(),
      timezone: "Asia/Seoul",
      records
    };
    const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `family_language_records_${getTodayKST()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("가족 학습 기록 JSON을 저장했어요!");
  });

  // Init
  loadStorage();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = () => {
      window.FamilySpeech.refreshVoices(getCurrentLearner().lang, voiceSelect);
    };
  }
  window.DaonBridge.onUpdate(() => {
    renderAll();
  });
  window.DaonBridge.init();

  const now = new Date();
  todayInfo.textContent =
    now.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long"
    }) + " · 매일 5~10분 우리 가족 외국어 학습";

  findWeekAndDayForToday();
  renderAll();
})();
