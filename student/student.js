(() => {
  const $ = (selector) => document.querySelector(selector);
  const state = { assignment: null, packageText: "", questions: [], index: 0, answers: [], startedAt: 0, selected: null, timer: null, attemptNumber: 0 };
  let studentProfileId = FlashTest.activeProfile("student").id;
  const show = (selector, message, kind = "error") => { $(selector).innerHTML = `<div class="status ${kind}">${message}</div>`; };
  const switchTo = (selector) => { ["#load-screen", "#start-screen", "#test-screen", "#complete-screen"].forEach((screen) => $(screen).classList.toggle("hidden", screen !== selector)); };
  const shuffle = (items) => [...items].sort(() => crypto.getRandomValues(new Uint32Array(1))[0] / 0xffffffff - .5);
  function formatTime(milliseconds) { const seconds = Math.max(0, Math.ceil(milliseconds / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`; }
  function attemptKey() { return `flashtest_attempts_${state.assignment.assignmentId}`; }
  function resumeKey() { return `flashtest_resume_${studentProfileId}_${state.assignment.assignmentId}`; }
  function savedProgress() { return state.assignment?.test.allowResume ? JSON.parse(localStorage.getItem(resumeKey()) || "null") : null; }
  function saveProgress() {
    if (!state.assignment?.test.allowResume) return;
    localStorage.setItem(resumeKey(), JSON.stringify({ questions: state.questions, index: state.index, answers: state.answers, startedAt: state.startedAt, attemptNumber: state.attemptNumber }));
  }
  function clearProgress() { if (state.assignment) localStorage.removeItem(resumeKey()); }
  function completedAttempts() { return JSON.parse(localStorage.getItem(attemptKey()) || "[]"); }
  function updateAttemptStatus() {
    const used = completedAttempts().length;
    const allowed = Number(state.assignment.test.allowedAttempts) || 0;
    const available = !allowed || used < allowed;
    state.attemptNumber = used + 1;
    $("#begin-test").disabled = !available;
    $("#attempt-status").textContent = allowed ? (available ? `Attempt ${state.attemptNumber} of ${allowed}` : `All ${allowed} allowed attempts have been completed on this browser.`) : `Attempt ${state.attemptNumber}; no local attempt limit.`;
  }
  function updateResumeStatus() {
    const progress = savedProgress();
    const valid = progress && Array.isArray(progress.questions) && Array.isArray(progress.answers) && Number.isInteger(progress.index) && progress.index >= 0 && progress.index < progress.questions.length;
    $("#resume-test").classList.toggle("hidden", !valid);
    $("#resume-notice").classList.toggle("hidden", !valid);
  }
  function updateTimer() { const minutes = state.assignment.test.timeLimitMinutes; if (!minutes) return; const remaining = minutes * 60000 - (Date.now() - state.startedAt); $("#timer").textContent = formatTime(remaining); if (remaining <= 0) complete(); }
  function renderQuestion() { const question = state.questions[state.index]; state.selected = null; $("#question-number").textContent = `Question ${state.index + 1} of ${state.questions.length}`; $("#question-level").textContent = question.level ? `Level: ${question.level}` : ""; $("#question-level").style.background = question.levelColor || ""; $("#question-level").classList.toggle("hidden", !question.level); $("#question-text").innerHTML = FlashTest.inlineMarkdown(question.text, state.assignment.test.imageLibrary); const choices = shuffle([question.correctAnswer, ...question.wrongAnswers]); $("#answers").innerHTML = choices.map((choice, index) => `<button class="answer" data-choice="${encodeURIComponent(choice)}"><span class="choice-tag">${String.fromCharCode(65 + index)}</span><span>${FlashTest.inlineMarkdown(choice, state.assignment.test.imageLibrary)}</span></button>`).join(""); $("#next-question").disabled = true; }
  $("#package-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    state.packageText = await file.text();
    $("#package-password").value = "";
    $("#package-password-label").classList.remove("hidden");
    $("#unlock-package").classList.remove("hidden");
    show("#load-status", "Package selected. Enter the password supplied by your instructor.", "info");
  });
  $("#unlock-package").addEventListener("click", async () => {
    try {
      const password = $("#package-password").value;
      if (!password) throw new Error("Enter the package password.");
      state.assignment = await FlashTest.parseStudentAssignment(state.packageText, password);
      $("#assignment-title").textContent = state.assignment.test.title;
      $("#assignment-student").textContent = `Assigned to ${state.assignment.student.name} (${state.assignment.student.email})`;
      $("#assignment-info-card").innerHTML = state.assignment.test.infoCard ? FlashTest.inlineMarkdown(state.assignment.test.infoCard, state.assignment.test.imageLibrary) : "";
      $("#assignment-info-card").classList.toggle("hidden", !state.assignment.test.infoCard);
      updateAttemptStatus();
      updateResumeStatus();
      switchTo("#start-screen");
    } catch (error) {
      show("#load-status", error.message);
    }
  });
  function beginTimer() { $("#timer").classList.toggle("hidden", !state.assignment.test.timeLimitMinutes); clearInterval(state.timer); state.timer = setInterval(updateTimer, 1000); updateTimer(); }
  $("#begin-test").addEventListener("click", () => { state.questions = shuffle(state.assignment.test.questions); state.index = 0; state.answers = []; state.startedAt = Date.now(); saveProgress(); beginTimer(); renderQuestion(); $("#save-exit").classList.toggle("hidden", !state.assignment.test.allowResume); switchTo("#test-screen"); });
  $("#resume-test").addEventListener("click", () => {
    const progress = savedProgress();
    if (!progress) return updateResumeStatus();
    Object.assign(state, progress, { selected: null });
    beginTimer();
    renderQuestion();
    $("#save-exit").classList.remove("hidden");
    switchTo("#test-screen");
  });
  $("#save-exit").addEventListener("click", () => {
    saveProgress();
    clearInterval(state.timer);
    $("#timer").classList.add("hidden");
    updateResumeStatus();
    switchTo("#start-screen");
  });
  $("#answers").addEventListener("click", (event) => { const button = event.target.closest("[data-choice]"); if (!button) return; $("#answers").querySelectorAll(".answer").forEach((answer) => answer.classList.remove("selected")); button.classList.add("selected"); state.selected = decodeURIComponent(button.dataset.choice); $("#next-question").disabled = false; });
  $("#next-question").addEventListener("click", () => { const question = state.questions[state.index]; state.answers.push({ questionId: question.id, choice: state.selected }); state.index += 1; if (state.index === state.questions.length) complete(); else { saveProgress(); renderQuestion(); } });
  function renderFeedback() {
    const policy = state.assignment.test.feedback;
    const answerMap = new Map(state.answers.map((answer) => [answer.questionId, answer.choice]));
    const rows = state.assignment.test.questions.map((question) => ({ question, answer: answerMap.get(question.id), correct: answerMap.get(question.id) === question.correctAnswer }));
    const correct = rows.filter((row) => row.correct).length;
    const score = Math.round((correct / rows.length) * 100);
    $("#feedback-panel").classList.toggle("hidden", policy === "none");
    $("#feedback-list").innerHTML = "";
    if (policy === "none") return;
    $("#feedback-title").textContent = `Score: ${correct} of ${rows.length} (${score}%)`;
    if (policy === "score") return;
    const showAnswers = policy === "answers";
    $("#feedback-list").innerHTML = rows.map((row, index) => {
      const outcome = row.correct ? "Correct" : "Incorrect";
      const details = showAnswers ? `<span>Your answer: ${FlashTest.inlineMarkdown(row.answer || "No answer", state.assignment.test.imageLibrary)}</span><span>Correct answer: ${FlashTest.inlineMarkdown(row.question.correctAnswer, state.assignment.test.imageLibrary)}</span>${row.question.reference ? `<span>${FlashTest.inlineMarkdown(row.question.reference, state.assignment.test.imageLibrary)}</span>` : ""}` : "";
      return `<article class="feedback-item ${row.correct ? "correct" : "incorrect"}"><strong>${index + 1}. ${outcome}</strong>${details}</article>`;
    }).join("");
  }
  function complete() { if (!state.assignment || $("#complete-screen").classList.contains("hidden") === false) return; clearInterval(state.timer); clearProgress(); $("#timer").classList.add("hidden"); const result = FlashTest.createResult(state.assignment, state.answers, { startedAt: new Date(state.startedAt).toISOString(), durationMs: Date.now() - state.startedAt }, state.attemptNumber); const attempts = completedAttempts(); attempts.push({ number: state.attemptNumber, completedAt: result.submittedAt, resultId: result.resultId }); localStorage.setItem(attemptKey(), JSON.stringify(attempts)); const code = FlashTest.resultCode(result); $("#completion-code").value = code; const feedback = state.assignment.test.feedback; $("#completion-message").textContent = feedback === "none" ? "Your instructor controls feedback for this test. Copy the complete block, including its BEGIN and END lines, into an email." : "Your result has been recorded. Copy the complete block, including its BEGIN and END lines, into an email to your instructor."; renderFeedback(); switchTo("#complete-screen"); }
  $("#copy-code").addEventListener("click", async () => { await navigator.clipboard.writeText($("#completion-code").value); show("#completion-status", "Completion code copied. Send it to your instructor.", "ok"); });
  function openStudentSettings() {
    const current = FlashTest.preferences("student");
    const active = FlashTest.activeProfile("student");
    const overlay = document.createElement("div");
    overlay.className = "settings-overlay";
    overlay.innerHTML = `<form class="settings-dialog"><div class="settings-heading"><h2>Student preferences</h2><button class="icon-button" type="button" data-close-settings aria-label="Close preferences">×</button></div><label>Profile<select id="student-profile-select">${FlashTest.profiles("student").map((profile) => `<option value="${profile.id}" ${profile.id === active.id ? "selected" : ""}>${profile.name}</option>`).join("")}</select></label><label>New profile<input id="new-student-profile" placeholder="Profile name"></label><div class="field-grid"><label>Theme<select id="student-theme"><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Question font<select id="student-question-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Question size<select id="student-question-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Answer font<select id="student-answer-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Answer size<select id="student-answer-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label></div><div class="actions"><button class="button" type="submit">Save preferences</button></div></form>`;
    document.body.appendChild(overlay);
    overlay.querySelector(".field-grid").insertAdjacentHTML("beforeend", '<label>Feedback font<select id="student-feedback-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Feedback size<select id="student-feedback-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Reference font<select id="student-reference-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Reference size<select id="student-reference-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label>');
    $("#student-theme").value = current.theme; $("#student-question-font").value = current.questionFontFamily; $("#student-question-size").value = current.questionFontSize; $("#student-answer-font").value = current.answerFontFamily; $("#student-answer-size").value = current.answerFontSize;
    $("#student-feedback-font").value = current.feedbackFontFamily; $("#student-feedback-size").value = current.feedbackFontSize; $("#student-reference-font").value = current.referenceFontFamily; $("#student-reference-size").value = current.referenceFontSize;
    overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close-settings]")) overlay.remove(); });
    overlay.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        let profileId = $("#student-profile-select").value;
        const newName = $("#new-student-profile").value.trim();
        if (newName) profileId = FlashTest.createProfile("student", newName).id;
        FlashTest.savePreferences("student", { theme: $("#student-theme").value, questionFontFamily: $("#student-question-font").value, questionFontSize: $("#student-question-size").value, answerFontFamily: $("#student-answer-font").value, answerFontSize: $("#student-answer-size").value, feedbackFontFamily: $("#student-feedback-font").value, feedbackFontSize: $("#student-feedback-size").value, referenceFontFamily: $("#student-reference-font").value, referenceFontSize: $("#student-reference-size").value });
        FlashTest.applyPreferences("student");
        if (profileId !== studentProfileId) { FlashTest.setActiveProfile("student", profileId); location.reload(); return; }
        overlay.remove();
      } catch (error) { show("#load-status", error.message); }
    });
  }
  $("#open-student-settings").addEventListener("click", openStudentSettings);
  FlashTest.applyPreferences("student");
  FlashTest.enableImageLightbox();
  FlashTest.registerPwa("sw.js");
})();