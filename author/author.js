(() => {
  const state = { test: { id: FlashTest.id("test"), title: "Sample knowledge check", timeLimitMinutes: 20, feedback: "score", questions: [] }, roster: [], assignments: [], results: [] };
  const $ = (selector) => document.querySelector(selector);
  const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
  const show = (selector, message, kind = "ok") => { $(selector).innerHTML = `<div class="status ${kind}">${message}</div>`; };

  function save() { localStorage.setItem("flashtest_author_v1", JSON.stringify(state)); }
  function load() { const stored = localStorage.getItem("flashtest_author_v1"); if (stored) Object.assign(state, JSON.parse(stored)); }
  function render() {
    $("#questions").innerHTML = state.test.questions.length ? state.test.questions.map((question, index) => `<div class="question-row"><div><strong>${index + 1}. ${escapeHtml(question.text)}</strong><span>Correct: ${escapeHtml(question.correctAnswer)}</span></div><button class="icon-button" data-remove-question="${question.id}" aria-label="Remove question">×</button></div>`).join("") : '<div class="empty">Add the first question to begin.</div>';
    $("#roster").innerHTML = state.roster.length ? state.roster.map((student) => `<div class="roster-row"><div><strong>${escapeHtml(student.name)}</strong><span>${escapeHtml(student.email)}</span></div><button class="icon-button" data-remove-student="${student.id}" aria-label="Remove student">×</button></div>`).join("") : '<div class="empty">No students added yet.</div>';
    $("#results").innerHTML = state.results.length ? state.results.map((result) => `<div class="result-row"><div><strong>${escapeHtml(result.student.name)}: ${result.score}%</strong><span>${escapeHtml(result.student.email)} · ${result.correct}/${result.total} correct</span></div></div>`).join("") : '<div class="empty">No submitted results yet.</div>';
  }

  $("#save-test").addEventListener("click", () => { state.test.title = $("#test-title").value.trim() || "Untitled test"; state.test.timeLimitMinutes = Number($("#test-time").value) || 0; state.test.feedback = $("#test-feedback").value; save(); show("#test-status", "Test settings saved in this browser."); });
  $("#add-question").addEventListener("click", () => {
    const text = $("#question-text").value.trim(), correctAnswer = $("#correct-answer").value.trim();
    const wrongAnswers = [$("#wrong-answer-1").value, $("#wrong-answer-2").value, $("#wrong-answer-3").value].map((value) => value.trim()).filter(Boolean);
    if (!text || !correctAnswer || !wrongAnswers.length) return show("#test-status", "A question needs text, a correct answer, and at least one wrong answer.", "error");
    state.test.questions.push({ id: FlashTest.id("question"), text, correctAnswer, wrongAnswers });
    ["#question-text", "#correct-answer", "#wrong-answer-1", "#wrong-answer-2", "#wrong-answer-3"].forEach((selector) => { $(selector).value = ""; }); save(); render();
  });
  $("#questions").addEventListener("click", (event) => { const id = event.target.dataset.removeQuestion; if (id) { state.test.questions = state.test.questions.filter((question) => question.id !== id); save(); render(); } });
  $("#add-student").addEventListener("click", () => { const name = $("#student-name").value.trim(), email = $("#student-email").value.trim().toLowerCase(); if (!name || !email) return show("#package-status", "Enter a student name and email address.", "error"); if (state.roster.some((student) => student.email === email)) return show("#package-status", "Each roster email must be unique.", "error"); state.roster.push({ id: FlashTest.id("student"), name, email }); $("#student-name").value = ""; $("#student-email").value = ""; save(); render(); });
  $("#roster").addEventListener("click", (event) => { const id = event.target.dataset.removeStudent; if (id) { state.roster = state.roster.filter((student) => student.id !== id); save(); render(); } });
  $("#generate-packages").addEventListener("click", () => {
    if (!state.test.questions.length || !state.roster.length) return show("#package-status", "Add at least one question and one student first.", "error");
    state.assignments = state.roster.map((student) => { const assignment = FlashTest.packageAssignment({ test: state.test, student }); FlashTest.download(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${student.email.replace(/[^a-z0-9]+/gi, "-")}.ftest`, JSON.stringify(assignment)); return { assignmentId: assignment.assignmentId, studentId: student.id, testId: state.test.id, issuedAt: assignment.issuedAt }; });
    save(); show("#package-status", `${state.assignments.length} student package${state.assignments.length === 1 ? "" : "s"} downloaded. Distribute each only to its named recipient.`);
  });
  $("#import-result").addEventListener("click", () => {
    try {
      const result = FlashTest.parseResultCode($("#result-code").value.trim());
      const assignment = state.assignments.find((item) => item.assignmentId === result.assignmentId && item.testId === state.test.id);
      if (!assignment) throw new Error("This code does not match an assignment created in this author workspace.");
      const student = state.roster.find((item) => item.id === assignment.studentId);
      if (!student || result.student.id !== student.id || result.student.name !== student.name || result.student.email !== student.email) {
        throw new Error("This result's student identity does not match the roster assignment.");
      }
      if (state.results.some((item) => item.assignmentId === result.assignmentId)) throw new Error("A result has already been imported for this assignment.");
      const answerMap = new Map(result.answers.map((answer) => [answer.questionId, answer.choice]));
      const correct = state.test.questions.filter((question) => answerMap.get(question.id) === question.correctAnswer).length;
      const graded = { ...result, score: Math.round((correct / state.test.questions.length) * 100), correct, total: state.test.questions.length };
      state.results.push(graded);
      save();
      render();
      show("#result-status", `Accepted and regraded ${escapeHtml(result.student.name)}'s result: ${graded.score}%.`);
    } catch (error) {
      show("#result-status", escapeHtml(error.message), "error");
    }
  });
  load(); $("#test-title").value = state.test.title; $("#test-time").value = state.test.timeLimitMinutes; $("#test-feedback").value = state.test.feedback; render();
})();