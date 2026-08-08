(() => {
  const $ = (selector) => document.querySelector(selector);
  const state = { assignment: null, packageText: "", questions: [], index: 0, answers: [], startedAt: 0, selected: null, timer: null };
  const show = (selector, message, kind = "error") => { $(selector).innerHTML = `<div class="status ${kind}">${message}</div>`; };
  const switchTo = (selector) => { ["#load-screen", "#start-screen", "#test-screen", "#complete-screen"].forEach((screen) => $(screen).classList.toggle("hidden", screen !== selector)); };
  const shuffle = (items) => [...items].sort(() => crypto.getRandomValues(new Uint32Array(1))[0] / 0xffffffff - .5);
  function formatTime(milliseconds) { const seconds = Math.max(0, Math.ceil(milliseconds / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`; }
  function updateTimer() { const minutes = state.assignment.test.timeLimitMinutes; if (!minutes) return; const remaining = minutes * 60000 - (Date.now() - state.startedAt); $("#timer").textContent = formatTime(remaining); if (remaining <= 0) complete(); }
  function renderQuestion() { const question = state.questions[state.index]; state.selected = null; $("#question-number").textContent = `Question ${state.index + 1} of ${state.questions.length}`; $("#question-text").textContent = question.text; const choices = shuffle([question.correctAnswer, ...question.wrongAnswers]); $("#answers").innerHTML = choices.map((choice, index) => `<button class="answer" data-choice="${encodeURIComponent(choice)}"><span class="choice-tag">${String.fromCharCode(65 + index)}</span><span>${choice}</span></button>`).join(""); $("#next-question").disabled = true; }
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
      switchTo("#start-screen");
    } catch (error) {
      show("#load-status", error.message);
    }
  });
  $("#begin-test").addEventListener("click", () => { state.questions = shuffle(state.assignment.test.questions); state.startedAt = Date.now(); $("#timer").classList.toggle("hidden", !state.assignment.test.timeLimitMinutes); state.timer = setInterval(updateTimer, 1000); renderQuestion(); switchTo("#test-screen"); });
  $("#answers").addEventListener("click", (event) => { const button = event.target.closest("[data-choice]"); if (!button) return; $("#answers").querySelectorAll(".answer").forEach((answer) => answer.classList.remove("selected")); button.classList.add("selected"); state.selected = decodeURIComponent(button.dataset.choice); $("#next-question").disabled = false; });
  $("#next-question").addEventListener("click", () => { const question = state.questions[state.index]; state.answers.push({ questionId: question.id, choice: state.selected }); state.index += 1; if (state.index === state.questions.length) complete(); else renderQuestion(); });
  function complete() { if (!state.assignment || $("#complete-screen").classList.contains("hidden") === false) return; clearInterval(state.timer); $("#timer").classList.add("hidden"); const result = FlashTest.createResult(state.assignment, state.answers, { startedAt: new Date(state.startedAt).toISOString(), durationMs: Date.now() - state.startedAt }); const code = FlashTest.resultCode(result); $("#completion-code").value = code; const feedback = state.assignment.test.feedback; $("#completion-message").textContent = feedback === "none" ? "Your instructor controls feedback for this test. Copy this entire code into an email." : "Your result has been recorded. Copy this entire code into an email to your instructor."; switchTo("#complete-screen"); }
  $("#copy-code").addEventListener("click", async () => { await navigator.clipboard.writeText($("#completion-code").value); show("#completion-status", "Completion code copied. Send it to your instructor.", "ok"); });
})();