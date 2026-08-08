(() => {
  const defaultState = () => ({ test: { id: FlashTest.id("test"), title: "Sample knowledge check", timeLimitMinutes: 20, allowedAttempts: 1, allowResume: false, feedback: "score", infoCard: "", questions: [] }, imageLibrary: {}, imageGroups: {}, levelSettings: {}, savedFilters: [], roster: [], assignments: [], results: [], testCatalog: [], activeTestId: FlashTest.id("workspace"), preview: { questions: [], index: 0 }, builder: { searchText: "", levels: [], missingLevels: false, missingImages: false, missingImageIds: [], selectedIds: [], lastSelectedId: "" } });
  const state = defaultState();
  let activeEditorField = null;
  let activeAuthorTab = "authoring";
  let authorProfileId = FlashTest.activeProfile("author").id;
  const $ = (selector) => document.querySelector(selector);
  const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
  const show = (selector, message, kind = "ok") => { $(selector).innerHTML = `<div class="status ${kind}">${message}</div>`; };

  function setAuthorTab(tab) {
    activeAuthorTab = tab;
    document.querySelectorAll("[data-author-tab]").forEach((panel) => panel.classList.toggle("tab-hidden", panel.dataset.authorTab !== tab));
    document.querySelectorAll("[data-author-tab-button]").forEach((button) => {
      const active = button.dataset.authorTabButton === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    $(".workspace").classList.toggle("tab-classes", tab === "classes");
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function workspaceSnapshot() {
    return { test: state.test, imageLibrary: state.imageLibrary, imageGroups: state.imageGroups, levelSettings: state.levelSettings, savedFilters: state.savedFilters, roster: state.roster, assignments: state.assignments, results: state.results };
  }
  function syncActiveTestRecord() {
    state.testCatalog ??= [];
    state.activeTestId ??= FlashTest.id("workspace");
    const record = { id: state.activeTestId, title: state.test.title, updatedAt: new Date().toISOString(), workspace: clone(workspaceSnapshot()) };
    const index = state.testCatalog.findIndex((item) => item.id === record.id);
    if (index >= 0) state.testCatalog[index] = record;
    else state.testCatalog.push(record);
  }
  function authorStorageKey() { return authorProfileId === "default" ? "flashtest_author_v1" : `flashtest_author_v1_${authorProfileId}`; }
  function save() { syncActiveTestRecord(); localStorage.setItem(authorStorageKey(), JSON.stringify(state)); }
  function load() { const stored = localStorage.getItem(authorStorageKey()); if (stored) Object.assign(state, JSON.parse(stored)); }
  function resetState() { Object.keys(state).forEach((key) => delete state[key]); Object.assign(state, defaultState()); }
  function resetBuilder() { return { searchText: "", levels: [], missingLevels: false, missingImages: false, missingImageIds: [], selectedIds: [], lastSelectedId: "" }; }
  function applyWorkspace(workspace) {
    Object.assign(state, clone(workspace), { preview: { questions: [], index: 0 }, builder: resetBuilder() });
    state.test.allowedAttempts ??= 1;
    state.test.infoCard ??= "";
    state.imageLibrary ??= {};
    state.imageGroups ??= {};
    state.levelSettings ??= {};
    state.savedFilters ??= [];
  }
  function openSavedTest(testId) {
    save();
    const record = state.testCatalog.find((item) => item.id === testId);
    if (!record) return;
    state.activeTestId = testId;
    applyWorkspace(record.workspace);
    syncTestInputs();
    save();
    render();
    show("#test-library-status", `Opened ${escapeHtml(state.test.title)}.`);
  }
  function newTestWorkspace() {
    save();
    state.activeTestId = FlashTest.id("workspace");
    applyWorkspace({ test: { id: FlashTest.id("test"), title: "Untitled test", timeLimitMinutes: 20, allowedAttempts: 1, allowResume: false, feedback: "score", infoCard: "", questions: [] }, imageLibrary: {}, imageGroups: {}, levelSettings: {}, savedFilters: [], roster: [], assignments: [], results: [] });
    syncTestInputs();
    save();
    render();
    show("#test-library-status", "New test workspace created.");
  }
  function duplicateSavedTest(testId) {
    save();
    const source = state.testCatalog.find((item) => item.id === testId);
    if (!source) return;
    const workspace = clone(source.workspace);
    workspace.test.id = FlashTest.id("test");
    workspace.test.title = `Copy of ${workspace.test.title}`;
    workspace.assignments = [];
    workspace.results = [];
    state.activeTestId = FlashTest.id("workspace");
    applyWorkspace(workspace);
    syncTestInputs();
    save();
    render();
    show("#test-library-status", `Created ${escapeHtml(state.test.title)} without issued assignments or results.`);
  }
  function deleteSavedTest(testId) {
    if (state.testCatalog.length < 2) return show("#test-library-status", "Create another test before removing the only workspace.", "error");
    const record = state.testCatalog.find((item) => item.id === testId);
    if (!record || !confirm(`Delete ${record.title} and its local roster, assignments, results, and images? This cannot be undone without a backup.`)) return;
    state.testCatalog = state.testCatalog.filter((item) => item.id !== testId);
    if (state.activeTestId === testId) {
      const next = state.testCatalog[0];
      state.activeTestId = next.id;
      applyWorkspace(next.workspace);
      syncTestInputs();
    }
    save();
    render();
    show("#test-library-status", `Deleted ${escapeHtml(record.title)}.`);
  }
  function syncTestInputs() {
    $("#test-title").value = state.test.title;
    $("#test-time").value = state.test.timeLimitMinutes;
    $("#test-attempts").value = state.test.allowedAttempts;
    $("#test-allow-resume").checked = Boolean(state.test.allowResume);
    $("#test-feedback").value = state.test.feedback;
    $("#test-info-card").value = state.test.infoCard;
  }
  function authorBackup() {
    return {
      format: "FlashTest Author Backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: { test: state.test, imageLibrary: state.imageLibrary, imageGroups: state.imageGroups, levelSettings: state.levelSettings, savedFilters: state.savedFilters, roster: state.roster, assignments: state.assignments, results: state.results, testCatalog: state.testCatalog, activeTestId: state.activeTestId }
    };
  }
  function backupFilename() { return `${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-author-backup.json`; }
  function downloadAuthorBackup() { FlashTest.download(backupFilename(), JSON.stringify(authorBackup(), null, 2)); }
  function restoreAuthorBackup(backup) {
    if (backup?.format !== "FlashTest Author Backup" || backup.version !== 1) throw new Error("This is not a supported FlashTest author backup.");
    const data = backup.data;
    if (!data?.test || !Array.isArray(data.test.questions) || !Array.isArray(data.roster) || !Array.isArray(data.assignments) || !Array.isArray(data.results)) {
      throw new Error("This author backup is missing required workspace data.");
    }
    Object.assign(state, { test: data.test, imageLibrary: data.imageLibrary || {}, imageGroups: data.imageGroups || {}, levelSettings: data.levelSettings || {}, savedFilters: data.savedFilters || [], roster: data.roster, assignments: data.assignments, results: data.results, testCatalog: data.testCatalog || [], activeTestId: data.activeTestId || FlashTest.id("workspace"), preview: { questions: [], index: 0 }, builder: resetBuilder() });
    state.test.allowedAttempts ??= 1;
    state.test.infoCard ??= "";
    save();
    syncTestInputs();
    render();
  }
  async function importExcelRows(data) {
    if (!globalThis.XLSX) throw new Error("XLSX import requires the SheetJS library. Connect to the internet and reload the Author app.");
    const workbook = XLSX.read(data, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error("The workbook does not contain a worksheet.");
    return XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: "" });
  }
  async function importRows(file) { return /\.xlsx?$/i.test(file.name) ? importExcelRows(await file.arrayBuffer()) : null; }
  function imageDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("The image file could not be read."));
      reader.readAsDataURL(blob);
    });
  }
  function imageMimeType(name) {
    const extension = name.split(".").pop().toLowerCase();
    return { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" }[extension] || "application/octet-stream";
  }
  function insertAtCursor(field, value) {
    const start = field.selectionStart ?? field.value.length;
    const end = field.selectionEnd ?? start;
    field.value = `${field.value.slice(0, start)}${value}${field.value.slice(end)}`;
    field.focus();
    field.setSelectionRange(start + value.length, start + value.length);
  }
  async function archiveImages(archive) {
    const images = {};
    const imageEntries = Object.values(archive.files).filter((entry) => !entry.dir && /\.(png|jpe?g|gif|webp|svg)$/i.test(entry.name));
    for (const entry of imageEntries) {
      const name = entry.name.split("/").pop();
      images[name] = await imageDataUrl(new Blob([await entry.async("arraybuffer")], { type: imageMimeType(name) }));
    }
    return images;
  }
  function imageGroup(name) { return state.imageGroups[name] || "General"; }
  async function manifestDiagnostics(archive) {
    const entries = Object.values(archive.files).filter((entry) => !entry.dir);
    const manifest = entries.find((entry) => /(^|\/)manifest\.txt$/i.test(entry.name));
    if (!manifest) return { group: "", missing: [], extra: [] };
    const text = await manifest.async("text");
    const listed = new Set();
    const group = text.match(/^Group:\s*(.+)$/im)?.[1]?.trim() || "";
    text.split(/\r?\n/).forEach((line) => {
      const match = line.match(/^\s+(images\/.+)\s*$/i);
      if (match) listed.add(match[1].trim());
    });
    const actual = new Set(entries.filter((entry) => !/manifest\.txt$/i.test(entry.name)).map((entry) => entry.name.replace(/\\/g, "/")));
    return { group, missing: [...listed].filter((name) => !actual.has(name)), extra: [...actual].filter((name) => !listed.has(name)) };
  }
  function imageExtension(dataUrl, name) {
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return name;
    const type = dataUrl.match(/^data:image\/([^;]+);/i)?.[1]?.replace("jpeg", "jpg") || "png";
    return `${name}.${type}`;
  }
  async function importImageLibraryZip(file) {
    if (!globalThis.JSZip) throw new Error("Image-library ZIP import requires JSZip. Connect to the internet and reload the Author app.");
    const archive = await JSZip.loadAsync(await file.arrayBuffer());
    const diagnostics = await manifestDiagnostics(archive);
    const images = await archiveImages(archive);
    const names = Object.keys(images);
    if (!names.length) throw new Error("This ZIP does not contain supported image files.");
    Object.assign(state.imageLibrary, images);
    const group = diagnostics.group || file.name.replace(/\.zip$/i, "") || "Imported";
    names.forEach((name) => { state.imageGroups[name] = group; });
    save();
    render();
    const warnings = [diagnostics.missing.length ? `${diagnostics.missing.length} manifest file${diagnostics.missing.length === 1 ? " is" : "s are"} missing` : "", diagnostics.extra.length ? `${diagnostics.extra.length} unlisted file${diagnostics.extra.length === 1 ? "" : "s"}` : ""].filter(Boolean).join("; ");
    show("#image-status", `Imported ${names.length} image${names.length === 1 ? "" : "s"} into group ${escapeHtml(group)}${warnings ? `. Warning: ${warnings}.` : "."}`, warnings ? "info" : "ok");
  }
  async function downloadImageLibraryZip(group = "") {
    if (!globalThis.JSZip) throw new Error("Image-library ZIP export requires JSZip. Connect to the internet and reload the Author app.");
    const archive = new JSZip();
    const entries = Object.entries(state.imageLibrary).filter(([name]) => !group || imageGroup(name) === group);
    for (const [name, dataUrl] of entries) {
      const source = String(dataUrl).match(/^data:[^;]+;base64,(.+)$/i);
      if (source) archive.file(`images/${imageExtension(dataUrl, name)}`, source[1], { base64: true });
    }
    archive.file("manifest.txt", ["FlashTest Image Library Manifest", "Group: " + (group || "All images"), "", "Files included:", ...entries.map(([name, dataUrl]) => `  images/${imageExtension(dataUrl, name)}`)].join("\r\n"));
    const suffix = group ? `-${group.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}` : "";
    FlashTest.downloadBlob(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-image-library${suffix}.zip`, await archive.generateAsync({ type: "blob" }));
  }
  async function importDeck(file) {
    if (!/\.zip$/i.test(file.name)) {
      const rows = await importRows(file);
      return { ...(rows ? FlashTest.importFlashQuizDeckRows(rows) : FlashTest.importFlashQuizDeck(await file.text())), images: {}, diagnostics: { missing: [], extra: [] } };
    }
    if (!globalThis.JSZip) throw new Error("Bundle ZIP import requires JSZip. Connect to the internet and reload the Author app.");
    const archive = await JSZip.loadAsync(await file.arrayBuffer());
    const diagnostics = await manifestDiagnostics(archive);
    const deckEntry = Object.values(archive.files).find((entry) => !entry.dir && /\.(csv|xlsx|xls)$/i.test(entry.name));
    if (!deckEntry) throw new Error("This ZIP does not contain a FlashQuiz CSV or Excel deck.");
    const extension = deckEntry.name.match(/\.(csv|xlsx|xls)$/i)[1].toLowerCase();
    const deck = extension === "csv"
      ? FlashTest.importFlashQuizDeck(await deckEntry.async("text"))
      : FlashTest.importFlashQuizDeckRows(await importExcelRows(await deckEntry.async("arraybuffer")));
    return { ...deck, images: await archiveImages(archive), diagnostics };
  }
  function authoredTestDocument(workspace) {
    return { format: "FlashTest Authored Test", version: 1, exportedAt: new Date().toISOString(), data: { test: workspace.test, imageLibrary: workspace.imageLibrary || {}, imageGroups: workspace.imageGroups || {}, levelSettings: workspace.levelSettings || {}, savedFilters: workspace.savedFilters || [] } };
  }
  function downloadAuthoredTest(workspace, title = workspace.test.title) {
    FlashTest.download(`${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-authored-test.json`, JSON.stringify(authoredTestDocument(workspace), null, 2));
  }
  async function importAuthoredTest(file) {
    const document = JSON.parse(await file.text());
    if (document?.format !== "FlashTest Authored Test" || document.version !== 1 || !document.data?.test || !Array.isArray(document.data.test.questions)) {
      throw new Error("This is not a supported FlashTest authored-test file.");
    }
    save();
    state.activeTestId = FlashTest.id("workspace");
    applyWorkspace({ test: { ...document.data.test, id: FlashTest.id("test") }, imageLibrary: document.data.imageLibrary || {}, imageGroups: document.data.imageGroups || {}, levelSettings: document.data.levelSettings || {}, savedFilters: document.data.savedFilters || [], roster: [], assignments: [], results: [] });
    syncTestInputs();
    save();
    render();
    setAuthorTab("authoring");
  }
  function assignmentFor(studentId) { return state.assignments.find((assignment) => assignment.studentId === studentId); }
  function attemptNumber(result) { return Number(result.attemptNumber) || 1; }
  function resultFor(assignmentId) {
    return state.results
      .filter((result) => result.assignmentId === assignmentId)
      .sort((left, right) => attemptNumber(right) - attemptNumber(left) || String(right.submittedAt).localeCompare(String(left.submittedAt)))[0];
  }
  function latestResults() { return state.assignments.map((assignment) => resultFor(assignment.assignmentId)).filter(Boolean); }
  function renderQuestionAnalytics() {
    const results = latestResults();
    if (!results.length) {
      $("#question-analytics").innerHTML = '<div class="empty">Import student results to see question performance.</div>';
      return;
    }
    const stats = state.test.questions.map((question) => {
      let correct = 0;
      let incorrect = 0;
      let unanswered = 0;
      for (const result of results) {
        const assignment = state.assignments.find((item) => item.assignmentId === result.assignmentId);
        if (assignment?.questionIds && !assignment.questionIds.includes(question.id)) continue;
        const answer = result.answers.find((item) => item.questionId === question.id);
        if (!answer) unanswered += 1;
        else if (answer.choice === question.correctAnswer) correct += 1;
        else incorrect += 1;
      }
      return { question, correct, incorrect, unanswered, answered: correct + incorrect };
    }).sort((left, right) => right.incorrect - left.incorrect || left.correct - right.correct);
    $("#question-analytics").innerHTML = stats.map((stat, index) => {
      const correctPercent = stat.answered ? Math.round((stat.correct / stat.answered) * 100) : 0;
      const incorrectPercent = stat.answered ? 100 - correctPercent : 0;
      const unanswered = stat.unanswered ? ` · ${stat.unanswered} unanswered` : "";
      return `<article class="analytics-item"><div class="analytics-heading"><strong>${index + 1}. ${FlashTest.inlineMarkdown(stat.question.text)}</strong><span>${stat.correct}/${stat.answered} correct (${correctPercent}%)${unanswered}</span></div><div class="performance-bar" role="img" aria-label="${correctPercent}% correct and ${incorrectPercent}% incorrect"><span class="performance-correct" style="width:${correctPercent}%"></span><span class="performance-incorrect" style="width:${incorrectPercent}%"></span></div></article>`;
    }).join("");
  }
  function addRosterStudents(entries) {
    let added = 0;
    let skipped = 0;
    for (const entry of entries) {
      if (state.roster.some((student) => student.email === entry.email)) { skipped += 1; continue; }
      state.roster.push({ id: FlashTest.id("student"), name: entry.name, email: entry.email });
      added += 1;
    }
    return { added, skipped };
  }
  function wrongAnswerField() { return '<div class="wrong-answer-row"><input class="wrong-answer" placeholder="Wrong answer"><button class="icon-button" type="button" data-remove-wrong-answer aria-label="Remove wrong answer">×</button></div>'; }
  function selectedIds() { return new Set(state.builder.selectedIds); }
  function validColor(value) { return /^#[0-9a-f]{6}$/i.test(value) ? value : "#238568"; }
  function contrastColor(color) {
    const channels = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
    return (channels[0] * 299 + channels[1] * 587 + channels[2] * 114) / 1000 > 155 ? "#17231f" : "#ffffff";
  }
  function levelColor(level) { return validColor(state.levelSettings[level]?.color || "#238568"); }
  function levelBadge(level) {
    if (!level) return "";
    const color = levelColor(level);
    return `<span class="level-badge" style="--level-color:${color};--level-ink:${contrastColor(color)}">${escapeHtml(level)}</span>`;
  }
  function currentFilter() {
    return { searchText: state.builder.searchText, levels: [...state.builder.levels], missingLevels: state.builder.missingLevels, missingImages: state.builder.missingImages };
  }
  function applyFilter(filter) {
    state.builder = { ...resetBuilder(), ...filter, missingImageIds: state.builder.missingImageIds };
    $("#question-search").value = state.builder.searchText;
    render();
  }
  function visibleQuestions() {
    const searchText = state.builder.searchText.toLowerCase();
    const missingImageIds = new Set(state.builder.missingImageIds);
    return state.test.questions.filter((question) => {
      const searchable = [question.text, question.correctAnswer, ...(question.wrongAnswers || []), question.level, question.reference].join(" ").toLowerCase();
      return (!searchText || searchable.includes(searchText))
        && (!state.builder.levels.length || state.builder.levels.includes(question.level || ""))
        && (!state.builder.missingLevels || !question.level)
        && (!state.builder.missingImages || missingImageIds.has(question.id));
    });
  }
  function knownLevels() {
    return [...new Set([...state.test.questions.map((question) => question.level), ...Object.keys(state.levelSettings)].filter(Boolean))].sort((left, right) => left.localeCompare(right));
  }
  function renderQuestionTools() {
    const levels = knownLevels();
    const selected = new Set(state.builder.levels);
    const allLevelsSelected = !selected.size || levels.every((level) => selected.has(level));
    const selectedCount = selectedIds().size;
    $("#level-filters").innerHTML = levels.length ? `<button class="filter-button ${allLevelsSelected ? "active" : ""}" type="button" data-filter-level="">All levels</button>${levels.map((level) => `<button class="filter-button ${!selected.size || selected.has(level) ? "active" : ""}" type="button" data-filter-level="${escapeHtml(level)}"><span class="filter-color" style="background:${levelColor(level)}"></span>${escapeHtml(level)}</button>`).join("")}` : '<span class="hint">Levels appear here after they are added.</span>';
    $("#level-manager").innerHTML = levels.length ? levels.map((level) => `<div class="level-manager-row"><span>${levelBadge(level)}</span><span>${state.test.questions.filter((question) => question.level === level).length} questions</span><button class="icon-button" type="button" data-remove-level="${escapeHtml(level)}" aria-label="Remove level settings">×</button></div>`).join("") : '<div class="hint">Create a level to assign its color.</div>';
    $("#saved-filters").innerHTML = state.savedFilters.length ? state.savedFilters.map((filter) => `<div class="saved-filter-row"><button class="filter-button" type="button" data-apply-filter="${filter.id}">${escapeHtml(filter.name)}</button><button class="icon-button" type="button" data-remove-filter="${filter.id}" aria-label="Remove saved filter">×</button></div>`).join("") : '<div class="hint">Save the current question filters for later reuse.</div>';
    $("#filter-missing-levels").classList.toggle("active", state.builder.missingLevels);
    $("#filter-missing-images").classList.toggle("active", state.builder.missingImages);
    $("#selection-actions").classList.toggle("hidden", !selectedCount);
    $("#selection-count").textContent = `${selectedCount} question${selectedCount === 1 ? "" : "s"} selected`;
  }
  function openLevelManager() {
    const palette = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9", "#ec4899"];
    const draft = knownLevels().map((name, index) => ({ name, color: validColor(state.levelSettings[name]?.color || palette[index % palette.length]) }));
    const overlay = document.createElement("div");
    overlay.className = "settings-overlay";
    overlay.innerHTML = `<section class="settings-dialog level-management-dialog" role="dialog" aria-modal="true" aria-labelledby="level-management-title"><div class="settings-heading"><h2 id="level-management-title">Manage levels</h2><button class="icon-button" type="button" data-close-level-manager aria-label="Close level manager">×</button></div><p class="hint">Define level names and colors for this test. Renaming a level definition does not change existing question tags.</p><div class="level-management-rows"></div><div class="actions"><button class="button secondary" type="button" data-add-level>+ Add level</button><button class="button" type="button" data-save-levels>Done</button></div></section>`;
    const rows = () => overlay.querySelector(".level-management-rows");
    const renderRows = () => {
      rows().innerHTML = draft.length ? draft.map((level, index) => {
        const assigned = state.test.questions.filter((question) => question.level === level.name).length;
        return `<div class="level-management-row" data-level-index="${index}"><label class="level-color-control" title="Level color"><input type="color" value="${level.color}" data-level-color="${index}"></label><label class="level-name-control">Name<input value="${escapeHtml(level.name)}" placeholder="Level name" maxlength="40" data-level-name="${index}"></label><span class="level-management-badge" style="--level-color:${level.color};--level-ink:${contrastColor(level.color)}">${escapeHtml(level.name || "?")}</span><span class="level-management-count">${assigned} question${assigned === 1 ? "" : "s"}</span><button class="button secondary compact-button" type="button" data-assign-level="all" data-level-index="${index}">All Qs</button><button class="button secondary compact-button" type="button" data-assign-level="untagged" data-level-index="${index}">Untagged</button><button class="icon-button" type="button" data-delete-level="${index}" aria-label="Remove level">×</button></div>`;
      }).join("") : '<div class="empty">No levels yet. Add one to begin.</div>';
    };
    const finish = () => {
      const settings = {};
      draft.forEach((level) => { const name = level.name.trim(); if (name) settings[name] = { color: validColor(level.color) }; });
      state.levelSettings = settings;
      save();
      render();
      overlay.remove();
    };
    document.body.appendChild(overlay);
    renderRows();
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay || event.target.closest("[data-close-level-manager]")) { overlay.remove(); return; }
      if (event.target.closest("[data-add-level]")) { draft.push({ name: "", color: palette[draft.length % palette.length] }); renderRows(); rows().lastElementChild?.querySelector("[data-level-name]")?.focus(); return; }
      if (event.target.closest("[data-save-levels]")) { finish(); return; }
      const deleteButton = event.target.closest("[data-delete-level]");
      if (deleteButton) { draft.splice(Number(deleteButton.dataset.deleteLevel), 1); renderRows(); return; }
      const assignButton = event.target.closest("[data-assign-level]");
      if (!assignButton) return;
      const level = draft[Number(assignButton.dataset.levelIndex)];
      const name = level?.name.trim();
      if (!name) return;
      state.test.questions.forEach((question) => { if (assignButton.dataset.assignLevel === "all" || !question.level) question.level = name; });
      renderRows();
    });
    overlay.addEventListener("input", (event) => {
      const input = event.target;
      const index = Number(input.dataset.levelName ?? input.dataset.levelColor);
      if (!Number.isInteger(index) || !draft[index]) return;
      if (input.dataset.levelName !== undefined) draft[index].name = input.value;
      if (input.dataset.levelColor !== undefined) draft[index].color = validColor(input.value);
      const row = input.closest(".level-management-row");
      if (!row) return;
      const level = draft[index];
      const badge = row.querySelector(".level-management-badge");
      badge.textContent = level.name || "?";
      badge.style.setProperty("--level-color", level.color);
      badge.style.setProperty("--level-ink", contrastColor(level.color));
    });
  }
  function installLevelManager() {
    $(".level-tools").classList.add("hidden");
    $("#level-manager").classList.add("hidden");
    const button = document.createElement("button");
    button.className = "button secondary compact-button";
    button.type = "button";
    button.textContent = "Manage levels";
    button.addEventListener("click", openLevelManager);
    $("#level-filters").insertAdjacentElement("afterend", button);
  }
  function renderTestLibrary() {
    const records = [...state.testCatalog].sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)));
    $("#test-library-list").innerHTML = records.map((record) => {
      const workspace = record.workspace;
      const active = record.id === state.activeTestId;
      const updated = record.updatedAt ? new Date(record.updatedAt).toLocaleString() : "Not yet saved";
      return `<article class="test-library-item ${active ? "active" : ""}"><div><strong>${escapeHtml(record.title)}</strong><span>${workspace.test.questions.length} questions · ${workspace.roster.length} students · ${workspace.assignments.length} assignments · ${workspace.results.length} results</span><small>Saved ${escapeHtml(updated)}</small></div><div class="test-library-actions">${active ? '<span class="current-test-label">Current</span>' : `<button class="button secondary compact-button" type="button" data-open-test="${record.id}">Open</button>`}<button class="button secondary compact-button" type="button" data-export-authored-test="${record.id}">Export</button><button class="button secondary compact-button" type="button" data-duplicate-test="${record.id}">Duplicate</button><button class="button danger compact-button" type="button" data-delete-test="${record.id}" ${records.length < 2 ? "disabled" : ""}>Delete</button></div></article>`;
    }).join("") || '<div class="empty">No saved tests yet.</div>';
    $("#test-library-list").querySelectorAll(".test-library-item").forEach((item, index) => {
      const record = records[index];
      if (!record) return;
      const label = document.createElement("label");
      label.className = "combine-test-choice";
      label.innerHTML = `<input type="checkbox" data-combine-test="${record.id}" ${combineTestIds.has(record.id) ? "checked" : ""}> Combine`;
      item.querySelector(".test-library-actions")?.prepend(label);
    });
    $("#combine-tests").disabled = combineTestIds.size < 2;
  }
  function cardImagePreview(value) {
    const sources = FlashTest.imageSources(value, state.imageLibrary);
    return sources.length ? `<div class="builder-image-preview">${sources.map((source) => `<img src="${source}" alt="">`).join("")}</div>` : "";
  }
  function cardImageControl(questionId, field, wrongIndex = "") {
    return `<label class="builder-image-button" title="Add image"><span>Image</span><input type="file" accept="image/*" data-card-image-field="${field}" data-question-id="${questionId}" ${wrongIndex === "" ? "" : `data-answer-index="${wrongIndex}"`}></label>`;
  }
  function questionCard(question, index, selected) {
    const wrongAnswers = question.wrongAnswers.map((answer, wrongIndex) => `<div class="builder-wrong-row"><textarea rows="2" data-card-field="wrong-answer" data-question-id="${question.id}" data-answer-index="${wrongIndex}" placeholder="Wrong answer ${wrongIndex + 1}">${escapeHtml(answer)}</textarea>${cardImageControl(question.id, "wrong-answer", wrongIndex)}<button class="icon-button" type="button" data-remove-card-wrong="${question.id}" data-answer-index="${wrongIndex}" aria-label="Remove wrong answer">×</button>${cardImagePreview(answer)}</div>`).join("");
    return `<article class="builder-question-card"><header class="builder-question-header"><div class="builder-question-heading"><label class="select-question"><input type="checkbox" data-select-question="${question.id}" ${selected.has(question.id) ? "checked" : ""} aria-label="Select question"></label><strong>Question ${index + 1}</strong>${levelBadge(question.level)}</div><div class="builder-question-actions"><button class="icon-button" type="button" data-preview-question="${question.id}" aria-label="Preview question">◉</button><button class="icon-button" type="button" data-remove-question="${question.id}" aria-label="Remove question">×</button></div></header><label class="builder-field-label">Question<div class="builder-field-row"><textarea rows="3" data-card-field="question" data-question-id="${question.id}" placeholder="Question text">${escapeHtml(question.text)}</textarea>${cardImageControl(question.id, "question")}</div></label>${cardImagePreview(question.text)}<div class="builder-card-grid"><label class="builder-field-label">Level<input data-card-field="level" data-question-id="${question.id}" value="${escapeHtml(question.level)}" placeholder="Level"></label><label class="builder-field-label">Correct answer<div class="builder-field-row"><textarea rows="2" data-card-field="correct-answer" data-question-id="${question.id}" placeholder="Correct answer">${escapeHtml(question.correctAnswer)}</textarea>${cardImageControl(question.id, "correct-answer")}</div></label></div>${cardImagePreview(question.correctAnswer)}<div class="builder-wrong-section"><span class="builder-field-label">Wrong answers</span>${wrongAnswers}<button class="button secondary compact-button" type="button" data-add-card-wrong="${question.id}">Add wrong answer</button></div><label class="builder-field-label">Reference <span class="builder-optional">Optional</span><div class="builder-field-row"><textarea rows="2" data-card-field="reference" data-question-id="${question.id}" placeholder="Reference text">${escapeHtml(question.reference)}</textarea>${cardImageControl(question.id, "reference")}</div></label>${cardImagePreview(question.reference)}</article>`;
  }
  function render() {
    const questions = visibleQuestions();
    const selected = selectedIds();
    $("#questions").innerHTML = state.test.questions.length ? questions.length ? questions.map((question) => questionCard(question, state.test.questions.indexOf(question), selected)).join("") : '<div class="empty">No questions match these filters.</div>' : '<div class="empty">Add the first question to begin.</div>';
    renderQuestionTools();
    $("#roster").innerHTML = state.roster.length ? state.roster.map((student) => {
      const assignment = assignmentFor(student.id);
      const result = assignment && resultFor(assignment.assignmentId);
      const status = result ? `Submitted · ${result.score}%` : assignment ? "Issued" : "Not issued";
      return `<div class="roster-row"><div><strong>${escapeHtml(student.name)}</strong><span>${escapeHtml(student.email)} · ${status}</span></div><button class="icon-button" data-remove-student="${student.id}" aria-label="Remove student">×</button></div>`;
    }).join("") : '<div class="empty">No students added yet.</div>';
    $("#results").innerHTML = state.results.length ? state.results.map((result) => `<div class="result-row"><div><strong>${escapeHtml(result.student.name)}: ${result.score}%</strong><span>${escapeHtml(result.student.email)} · attempt ${attemptNumber(result)} · ${result.correct}/${result.total} correct</span></div><div class="report-actions"><button class="button secondary report-button" data-download-report="${result.resultId}">Download PDF</button><button class="button secondary report-button" data-print-report="${result.resultId}">Print report</button></div></div>`).join("") : '<div class="empty">No submitted results yet.</div>';
    $("#download-tracking").disabled = !state.assignments.length;
    $("#download-tracking-xlsx").disabled = !state.assignments.length;
    $("#download-roster").disabled = !state.roster.length;
    $("#download-roster-xlsx").disabled = !state.roster.length;
    $("#download-roster-xls").disabled = !state.roster.length;
    $("#download-grades").disabled = !state.results.length;
    $("#download-grades-xlsx").disabled = !state.results.length;
    $("#download-deck").disabled = !state.test.questions.length;
    $("#download-deck-xlsx").disabled = !state.test.questions.length;
    $("#download-deck-xls").disabled = !state.test.questions.length;
    $("#download-shown-deck").disabled = !questions.length;
    $("#download-shown-deck-xlsx").disabled = !questions.length;
    $("#download-selected-deck").disabled = !selected.size;
    $("#download-selected-deck-xlsx").disabled = !selected.size;
    $("#generate-shown-packages-zip").disabled = !questions.length || !state.roster.length;
    $("#generate-selected-packages-zip").disabled = !selected.size || !state.roster.length;
    $("#download-bundle").disabled = !state.test.questions.length;
    const imageNames = Object.keys(state.imageLibrary);
    $("#image-library").innerHTML = imageNames.length ? imageNames.map((name) => `<div class="image-library-row"><img src="${state.imageLibrary[name]}" alt=""><span>${escapeHtml(name)}<small>${escapeHtml(imageGroup(name))}</small></span><button class="icon-button" type="button" data-remove-image="${escapeHtml(name)}" aria-label="Remove ${escapeHtml(name)}">×</button></div>`).join("") : '<div class="hint">No local images have been added.</div>';
    const groupSelect = $("#image-group-export");
    if (groupSelect) {
      const selectedGroup = groupSelect.value;
      const groups = [...new Set(imageNames.map(imageGroup))].sort((left, right) => left.localeCompare(right));
      groupSelect.innerHTML = `<option value="">All images</option>${groups.map((group) => `<option value="${escapeHtml(group)}">${escapeHtml(group)}</option>`).join("")}`;
      groupSelect.value = groups.includes(selectedGroup) ? selectedGroup : "";
    }
    renderTestLibrary();
    renderQuestionAnalytics();
  }

  $("#save-test").addEventListener("click", () => { state.test.title = $("#test-title").value.trim() || "Untitled test"; state.test.timeLimitMinutes = Number($("#test-time").value) || 0; state.test.allowedAttempts = Math.max(0, Number($("#test-attempts").value) || 0); state.test.allowResume = $("#test-allow-resume").checked; state.test.feedback = $("#test-feedback").value; state.test.infoCard = $("#test-info-card").value.trim(); save(); show("#test-status", "Test settings saved in this browser."); });
  $("#new-test").addEventListener("click", newTestWorkspace);
  $("#test-library-list").addEventListener("click", (event) => {
    const openId = event.target.dataset.openTest;
    if (openId) return openSavedTest(openId);
    const duplicateId = event.target.dataset.duplicateTest;
    if (duplicateId) return duplicateSavedTest(duplicateId);
    const exportId = event.target.dataset.exportAuthoredTest;
    if (exportId) {
      const record = state.testCatalog.find((item) => item.id === exportId);
      if (record) downloadAuthoredTest(record.workspace, record.title);
      return;
    }
    const deleteId = event.target.dataset.deleteTest;
    if (deleteId) deleteSavedTest(deleteId);
  });
  $("#test-library-list").addEventListener("change", (event) => {
    const testId = event.target.dataset.combineTest;
    if (!testId) return;
    if (event.target.checked) combineTestIds.add(testId);
    else combineTestIds.delete(testId);
    $("#combine-tests").disabled = combineTestIds.size < 2;
  });
  $("#combine-tests").addEventListener("click", combineSelectedTests);
  $("#import-authored-test").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      await importAuthoredTest(file);
      show("#test-library-status", `Imported ${escapeHtml(state.test.title)} as a new authored test. Student and grade data were not imported.`);
    } catch (error) { show("#test-library-status", escapeHtml(error.message), "error"); }
    finally { event.target.value = ""; }
  });
  document.addEventListener("click", async (event) => {
    const deckButton = event.target.closest("[data-download-example-deck]");
    const rosterButton = event.target.closest("[data-download-example-roster]");
    try {
      if (deckButton) { await downloadExampleDeck(deckButton.dataset.downloadExampleDeck); show("#test-status", `Example ${deckButton.dataset.downloadExampleDeck.toUpperCase()} deck downloaded.`); }
      if (rosterButton) { downloadExampleRoster(rosterButton.dataset.downloadExampleRoster); show("#roster-status", `Example ${rosterButton.dataset.downloadExampleRoster.toUpperCase()} roster downloaded.`); }
    } catch (error) { show(deckButton ? "#test-status" : "#roster-status", escapeHtml(error.message), "error"); }
  });
  $(".author-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-author-tab-button]");
    if (button) setAuthorTab(button.dataset.authorTabButton);
  });
  $("#download-backup").addEventListener("click", () => {
    downloadAuthorBackup();
    show("#backup-status", "Private author backup downloaded. It includes assignment passwords and imported results.");
  });
  $("#import-backup").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!confirm("Restore this author backup and replace the current local test, roster, assignments, and results?")) return;
      restoreAuthorBackup(backup);
      show("#backup-status", "Author backup restored in this browser.");
    } catch (error) { show("#backup-status", escapeHtml(error.message), "error"); }
    finally { event.target.value = ""; }
  });
  function deckRows(questions = state.test.questions) {
    const wrongAnswerCount = Math.max(0, ...questions.map((question) => question.wrongAnswers.length));
    const rows = [];
    if (state.test.infoCard) rows.push(["[INFO_CARD]", state.test.infoCard]);
    rows.push(["Level", "Reference", "Question", "Correct Answer", ...Array.from({ length: wrongAnswerCount }, (_, index) => `Wrong ${index + 1}`)]);
    for (const question of questions) rows.push([question.level, question.reference, question.text, question.correctAnswer, ...question.wrongAnswers]);
    return rows;
  }
  function exampleDeckRows() {
    return [["[INFO_CARD]", "Review the instructions and reference material before starting."], ["Level", "Reference", "Question", "Correct Answer", "Wrong 1", "Wrong 2"], ["Unit 1", "Use the course formula sheet.", "What is 2 + 2?", "4", "3", "5"], ["Unit 2", "Review chapter 2.", "Which choice is a primary color?", "Blue", "Green", "Orange"]];
  }
  function exampleRosterRows() { return [["Name", "Email"], ["Ada Student", "ada@example.edu"], ["Riley Student", "riley@example.edu"]]; }
  async function downloadExampleDeck(extension) {
    const rows = exampleDeckRows();
    if (extension === "csv") return FlashTest.download("flashtest-example-deck.csv", FlashTest.csvText(rows), "text/csv");
    if (extension === "xlsx" || extension === "xls") return FlashTest.downloadXlsx(`flashtest-example-deck.${extension}`, "Deck", rows, extension === "xls" ? "biff8" : "xlsx");
    if (!globalThis.JSZip) throw new Error("ZIP examples require JSZip. Connect to the internet and reload the Author app.");
    const archive = new JSZip();
    archive.file("flashtest-example-deck.csv", FlashTest.csvText(rows));
    archive.file("manifest.txt", "FlashTest example FlashQuiz-compatible deck bundle\n");
    FlashTest.downloadBlob("flashtest-example-deck.zip", await archive.generateAsync({ type: "blob" }));
  }
  function downloadExampleRoster(extension) {
    const rows = exampleRosterRows();
    if (extension === "csv") return FlashTest.download("flashtest-example-roster.csv", FlashTest.csvText(rows), "text/csv");
    FlashTest.downloadXlsx(`flashtest-example-roster.${extension}`, "Roster", rows, extension === "xls" ? "biff8" : "xlsx");
  }
  function deckFilename(extension, scope = "deck") { return `${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${scope}.${extension}`; }
  function downloadDeck(questions, scope, extension) {
    if (!questions.length) return show("#test-status", "No questions are available for this deck export.", "error");
    const rows = deckRows(questions);
    if (extension === "csv") FlashTest.download(deckFilename("csv", scope), FlashTest.csvText(rows), "text/csv");
    else FlashTest.downloadXlsx(deckFilename(extension, scope), "Deck", rows, extension === "xls" ? "biff8" : "xlsx");
  }
  $("#download-deck").addEventListener("click", () => {
    FlashTest.download(deckFilename("csv"), FlashTest.csvText(deckRows()), "text/csv");
    show("#test-status", "FlashQuiz-compatible deck CSV downloaded.");
  });
  $("#download-deck-xlsx").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(deckFilename("xlsx"), "Deck", deckRows());
      show("#test-status", "FlashQuiz-compatible deck XLSX downloaded.");
    } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
  });
  $("#download-deck-xls").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(deckFilename("xls"), "Deck", deckRows(), "biff8");
      show("#test-status", "FlashQuiz-compatible deck XLS downloaded.");
    } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
  });
  $("#download-bundle").addEventListener("click", async () => {
    if (!globalThis.JSZip) return show("#test-status", "Bundle export requires JSZip. Connect to the internet and reload the Author app.", "error");
    try {
      const archive = new JSZip();
      const title = state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      archive.file(`${title}-deck.csv`, FlashTest.csvText(deckRows()));
      archive.file("manifest.txt", "FlashTest / FlashQuiz compatible local image bundle\n");
      for (const [name, dataUrl] of Object.entries(state.imageLibrary)) {
        const source = String(dataUrl).match(/^data:[^;]+;base64,(.+)$/i);
        if (source) archive.file(`images/${imageExtension(dataUrl, name)}`, source[1], { base64: true });
      }
      FlashTest.downloadBlob(`${title}-deck-bundle.zip`, await archive.generateAsync({ type: "blob" }));
      show("#test-status", "FlashQuiz-compatible deck bundle downloaded with its local image library.");
    } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
  });
  function selectedQuestions() { const ids = selectedIds(); return state.test.questions.filter((question) => ids.has(question.id)); }
  $("#download-shown-deck").addEventListener("click", () => {
    downloadDeck(visibleQuestions(), "filtered-deck", "csv");
    show("#test-status", `Filtered deck CSV downloaded with ${visibleQuestions().length} question${visibleQuestions().length === 1 ? "" : "s"}.`);
  });
  $("#download-shown-deck-xlsx").addEventListener("click", () => {
    try {
      downloadDeck(visibleQuestions(), "filtered-deck", "xlsx");
      show("#test-status", `Filtered deck XLSX downloaded with ${visibleQuestions().length} question${visibleQuestions().length === 1 ? "" : "s"}.`);
    } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
  });
  $("#download-selected-deck").addEventListener("click", () => {
    const questions = selectedQuestions();
    downloadDeck(questions, "selected-deck", "csv");
    show("#test-status", `Selected deck CSV downloaded with ${questions.length} question${questions.length === 1 ? "" : "s"}.`);
  });
  $("#download-selected-deck-xlsx").addEventListener("click", () => {
    try {
      const questions = selectedQuestions();
      downloadDeck(questions, "selected-deck", "xlsx");
      show("#test-status", `Selected deck XLSX downloaded with ${questions.length} question${questions.length === 1 ? "" : "s"}.`);
    } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
  });
  $("#import-deck").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const importedDeck = await importDeck(file);
      state.test.questions = importedDeck.questions;
      state.test.infoCard = importedDeck.infoCard;
      state.imageLibrary = importedDeck.images;
      state.imageGroups = Object.fromEntries(Object.keys(importedDeck.images).map((name) => [name, file.name.replace(/\.zip$/i, "") || "Imported deck"]));
      state.levelSettings = {};
      state.savedFilters = [];
      state.assignments = [];
      state.results = [];
      state.test.title = file.name.replace(/\.csv$/i, "") || "Imported FlashQuiz test";
      $("#test-title").value = state.test.title;
      $("#test-info-card").value = state.test.infoCard;
      save();
      render();
      const imageMessage = Object.keys(importedDeck.images).length ? ` and ${Object.keys(importedDeck.images).length} local image${Object.keys(importedDeck.images).length === 1 ? "" : "s"}` : "";
      const warnings = [importedDeck.diagnostics?.missing?.length ? `${importedDeck.diagnostics.missing.length} manifest file${importedDeck.diagnostics.missing.length === 1 ? " is" : "s are"} missing` : "", importedDeck.diagnostics?.extra?.length ? `${importedDeck.diagnostics.extra.length} unlisted file${importedDeck.diagnostics.extra.length === 1 ? "" : "s"}` : ""].filter(Boolean).join("; ");
      show("#test-status", `Imported ${importedDeck.questions.length} question${importedDeck.questions.length === 1 ? "" : "s"}${importedDeck.infoCard ? " and a pre-test information card" : ""}${imageMessage}${/\.zip$/i.test(file.name) ? " from the bundle ZIP" : ""}. Existing assignment and result records were cleared.${warnings ? ` Warning: ${warnings}.` : ""}`, warnings ? "info" : "ok");
    } catch (error) {
      show("#test-status", escapeHtml(error.message), "error");
    } finally {
      event.target.value = "";
    }
  });
  $("#add-question").addEventListener("click", () => {
    const text = $("#question-text").value.trim();
    const correctAnswer = $("#correct-answer").value.trim();
    const level = $("#question-level").value.trim();
    const reference = $("#question-reference").value.trim();
    const wrongAnswers = Array.from(document.querySelectorAll(".wrong-answer")).map((input) => input.value.trim()).filter(Boolean);
    if (!text || !correctAnswer || !wrongAnswers.length) return show("#test-status", "A question needs text, a correct answer, and at least one wrong answer.", "error");
    state.test.questions.push({ id: FlashTest.id("question"), text, correctAnswer, wrongAnswers, level, reference });
    ["#question-text", "#correct-answer", "#question-level", "#question-reference"].forEach((selector) => { $(selector).value = ""; });
    $("#wrong-answers").innerHTML = wrongAnswerField();
    save();
    render();
  });
  document.addEventListener("focusin", (event) => {
    if (event.target.matches("#question-text, #correct-answer, #question-reference, .wrong-answer")) activeEditorField = event.target;
  });
  $("#insert-editor-image").addEventListener("click", async () => {
    const file = $("#editor-image-file").files[0];
    const name = $("#editor-image-name").value.trim() || file?.name;
    try {
      if (!activeEditorField) throw new Error("Click a question, answer, or reference field before inserting an image.");
      if (!file) throw new Error("Choose an image file before inserting it.");
      if (!file.type.startsWith("image/")) throw new Error("Choose an image file only.");
      if (!name) throw new Error("Enter an image name.");
      state.imageLibrary[name] = await imageDataUrl(file);
      insertAtCursor(activeEditorField, `[LOCAL:${name}]`);
      $("#editor-image-file").value = "";
      $("#editor-image-name").value = "";
      save();
      render();
      show("#editor-image-status", `Added ${escapeHtml(name)} to the local image library and inserted its reference.`);
    } catch (error) { show("#editor-image-status", escapeHtml(error.message), "error"); }
  });
  $("#add-wrong-answer").addEventListener("click", () => $("#wrong-answers").insertAdjacentHTML("beforeend", wrongAnswerField()));
  $("#wrong-answers").addEventListener("click", (event) => {
    if (!event.target.dataset.removeWrongAnswer) return;
    const rows = $("#wrong-answers").querySelectorAll(".wrong-answer-row");
    if (rows.length === 1) return $(".wrong-answer").focus();
    event.target.closest(".wrong-answer-row").remove();
  });
  function shuffle(items) { return [...items].sort(() => crypto.getRandomValues(new Uint32Array(1))[0] / 0xffffffff - .5); }
  function renderPreview() {
    const question = state.preview.questions[state.preview.index];
    if (!question) return;
    $("#preview-title").textContent = state.test.title;
    $("#preview-count").textContent = `Preview question ${state.preview.index + 1} of ${state.preview.questions.length}. This does not create a student record.`;
    $("#preview-level").textContent = question.level ? `Level: ${question.level}` : "";
    $("#preview-level").style.background = levelColor(question.level);
    $("#preview-level").style.color = contrastColor(levelColor(question.level));
    $("#preview-level").classList.toggle("hidden", !question.level);
    $("#preview-question").innerHTML = FlashTest.inlineMarkdown(question.text, state.imageLibrary);
    $("#preview-answers").innerHTML = shuffle([question.correctAnswer, ...question.wrongAnswers]).map((answer, index) => `<div class="answer"><span class="choice-tag">${String.fromCharCode(65 + index)}</span><span>${FlashTest.inlineMarkdown(answer, state.imageLibrary)}</span></div>`).join("");
    $("#preview-reference").innerHTML = question.reference ? FlashTest.inlineMarkdown(question.reference, state.imageLibrary) : "";
    $("#preview-reference").classList.toggle("hidden", !question.reference);
    $("#preview-previous").disabled = state.preview.index === 0;
    $("#preview-next").disabled = state.preview.index === state.preview.questions.length - 1;
  }
  function openPreview(questions) {
    state.preview = { questions, index: 0 };
    $("#preview-panel").classList.remove("hidden");
    renderPreview();
    $("#preview-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("#preview-test").addEventListener("click", () => { if (!state.test.questions.length) return show("#test-status", "Add or import at least one question before previewing.", "error"); openPreview(state.test.questions); });
  $("#question-search").addEventListener("input", (event) => { state.builder.searchText = event.target.value; render(); });
  $("#save-filter").addEventListener("click", () => {
    const name = $("#saved-filter-name").value.trim();
    if (!name) return show("#test-status", "Name the filter before saving it.", "error");
    const existing = state.savedFilters.find((filter) => filter.name.toLowerCase() === name.toLowerCase());
    const filter = { id: existing?.id || FlashTest.id("filter"), name, ...currentFilter() };
    state.savedFilters = existing ? state.savedFilters.map((item) => item.id === existing.id ? filter : item) : [...state.savedFilters, filter];
    $("#saved-filter-name").value = "";
    save();
    render();
  });
  $("#saved-filters").addEventListener("click", (event) => {
    const filterId = event.target.dataset.applyFilter;
    if (filterId) {
      const filter = state.savedFilters.find((item) => item.id === filterId);
      if (filter) applyFilter(filter);
      return;
    }
    const removeId = event.target.dataset.removeFilter;
    if (removeId) { state.savedFilters = state.savedFilters.filter((filter) => filter.id !== removeId); save(); render(); }
  });
  $("#save-level").addEventListener("click", () => {
    const name = $("#level-name").value.trim();
    if (!name) return show("#test-status", "Enter a level name before saving its color.", "error");
    state.levelSettings[name] = { color: validColor($("#level-color").value) };
    $("#level-name").value = "";
    save();
    render();
  });
  $("#level-manager").addEventListener("click", (event) => {
    const level = event.target.dataset.removeLevel;
    if (!level) return;
    delete state.levelSettings[level];
    save();
    render();
  });
  $("#level-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter-level]");
    if (!button) return;
    const level = button.dataset.filterLevel;
    const levels = knownLevels();
    state.builder.levels = level ? (state.builder.levels.includes(level) ? state.builder.levels.filter((item) => item !== level) : [...state.builder.levels, level]) : levels;
    render();
  });
  $("#filter-missing-levels").addEventListener("click", () => { state.builder.missingLevels = !state.builder.missingLevels; render(); });
  $("#select-shown").addEventListener("click", () => {
    state.builder.selectedIds = visibleQuestions().map((question) => question.id);
    state.builder.lastSelectedId = "";
    render();
  });
  $("#clear-selection").addEventListener("click", () => { state.builder.selectedIds = []; state.builder.lastSelectedId = ""; render(); });
  $("#questions").addEventListener("change", (event) => {
    const id = event.target.dataset.selectQuestion;
    if (!id) {
      if (!event.target.dataset.cardImageField) return;
      const file = event.target.files[0];
      if (!file) return;
      const question = state.test.questions.find((item) => item.id === event.target.dataset.questionId);
      const field = event.target.dataset.cardImageField;
      const wrongIndex = Number(event.target.dataset.answerIndex);
      if (!question || !file.type.startsWith("image/")) return show("#test-status", "Choose an image file only.", "error");
      imageDataUrl(file).then((dataUrl) => {
        const name = file.name;
        state.imageLibrary[name] = dataUrl;
        const reference = `[LOCAL:${name}]`;
        if (field === "question") question.text = `${question.text}${question.text ? "\n" : ""}${reference}`;
        else if (field === "correct-answer") question.correctAnswer = `${question.correctAnswer}${question.correctAnswer ? "\n" : ""}${reference}`;
        else if (field === "reference") question.reference = `${question.reference}${question.reference ? "\n" : ""}${reference}`;
        else if (field === "wrong-answer" && Number.isInteger(wrongIndex)) question.wrongAnswers[wrongIndex] = `${question.wrongAnswers[wrongIndex]}${question.wrongAnswers[wrongIndex] ? "\n" : ""}${reference}`;
        save();
        render();
        show("#test-status", `Added ${escapeHtml(name)} to the image library and attached it to Question ${state.test.questions.indexOf(question) + 1}.`);
      }).catch((error) => show("#test-status", escapeHtml(error.message), "error"));
      return;
    }
    const ids = selectedIds();
    if (event.shiftKey && state.builder.lastSelectedId) {
      const visible = visibleQuestions().map((question) => question.id);
      const start = visible.indexOf(state.builder.lastSelectedId);
      const end = visible.indexOf(id);
      if (start >= 0 && end >= 0) visible.slice(Math.min(start, end), Math.max(start, end) + 1).forEach((questionId) => event.target.checked ? ids.add(questionId) : ids.delete(questionId));
    } else if (event.target.checked) ids.add(id); else ids.delete(id);
    state.builder.selectedIds = [...ids];
    state.builder.lastSelectedId = id;
    render();
  });
  $("#questions").addEventListener("input", (event) => {
    const field = event.target.dataset.cardField;
    if (!field) return;
    const question = state.test.questions.find((item) => item.id === event.target.dataset.questionId);
    if (!question) return;
    if (field === "question") question.text = event.target.value;
    else if (field === "correct-answer") question.correctAnswer = event.target.value;
    else if (field === "reference") question.reference = event.target.value;
    else if (field === "level") question.level = event.target.value;
    else if (field === "wrong-answer") question.wrongAnswers[Number(event.target.dataset.answerIndex)] = event.target.value;
    save();
  });
  $("#questions").addEventListener("click", (event) => {
    const previewId = event.target.dataset.previewQuestion;
    if (previewId) return openPreview(state.test.questions.filter((question) => question.id === previewId));
    const removeId = event.target.dataset.removeQuestion;
    if (removeId) { state.test.questions = state.test.questions.filter((question) => question.id !== removeId); save(); render(); }
    const addWrongId = event.target.dataset.addCardWrong;
    if (addWrongId) {
      const question = state.test.questions.find((item) => item.id === addWrongId);
      if (question) { question.wrongAnswers.push(""); save(); render(); }
    }
    const removeWrongId = event.target.dataset.removeCardWrong;
    if (removeWrongId) {
      const question = state.test.questions.find((item) => item.id === removeWrongId);
      const wrongIndex = Number(event.target.dataset.answerIndex);
      if (question && question.wrongAnswers.length > 1) { question.wrongAnswers.splice(wrongIndex, 1); save(); render(); }
      else if (question) show("#test-status", "A question needs at least one wrong answer.", "error");
    }
  });
  function updateSelectedQuestions(change) {
    const ids = selectedIds();
    if (!ids.size) return;
    change(ids);
    state.builder.selectedIds = [];
    save();
    render();
  }
  $("#set-selected-level").addEventListener("click", () => {
    const level = $("#selected-level").value.trim();
    if (!level) return show("#test-status", "Enter a level name before updating selected questions.", "error");
    state.levelSettings[level] ??= { color: "#238568" };
    updateSelectedQuestions((ids) => state.test.questions.forEach((question) => { if (ids.has(question.id)) question.level = level; }));
    $("#selected-level").value = "";
  });
  const splitSelectedButton = document.createElement("button");
  splitSelectedButton.className = "button secondary";
  splitSelectedButton.type = "button";
  splitSelectedButton.id = "split-selected-test";
  splitSelectedButton.textContent = "Create test from selected";
  $("#set-selected-level").insertAdjacentElement("afterend", splitSelectedButton);
  splitSelectedButton.addEventListener("click", () => createTestFromQuestions(selectedQuestions(), `Split: ${state.test.title}`));
  $("#remove-selected").addEventListener("click", () => updateSelectedQuestions((ids) => { state.test.questions = state.test.questions.filter((question) => !ids.has(question.id)); }));
  const imageGroupField = document.createElement("label");
  imageGroupField.innerHTML = 'Image group<input id="image-group-name" placeholder="General">';
  $("#image-name").closest("label").insertAdjacentElement("afterend", imageGroupField);
  const imageGroupExport = document.createElement("label");
  imageGroupExport.innerHTML = 'Export group<select id="image-group-export"><option value="">All images</option></select>';
  $("#download-image-zip").insertAdjacentElement("beforebegin", imageGroupExport);
  $("#import-images").addEventListener("change", async (event) => {
    const files = [...event.target.files];
    const customName = $("#image-name").value.trim();
    const group = $("#image-group-name").value.trim() || "General";
    try {
      if (customName && files.length !== 1) throw new Error("A custom image name can be used with one file at a time.");
      if (!files.length) return;
      for (const file of files) {
        if (!file.type.startsWith("image/")) throw new Error("Choose image files only.");
        const name = customName || file.name;
        state.imageLibrary[name] = await imageDataUrl(file);
        state.imageGroups[name] = group;
      }
      $("#image-name").value = "";
      save();
      render();
      show("#image-status", `Added ${files.length} local image${files.length === 1 ? "" : "s"} to ${escapeHtml(group)}. Reference an image with [LOCAL:${customName || files[0].name}].`);
    } catch (error) { show("#image-status", escapeHtml(error.message), "error"); }
    finally { event.target.value = ""; }
  });
  $("#image-library").addEventListener("click", (event) => {
    const name = event.target.dataset.removeImage;
    if (!name) return;
    delete state.imageLibrary[name];
    delete state.imageGroups[name];
    save();
    render();
  });
  $("#import-image-zip").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try { await importImageLibraryZip(file); }
    catch (error) { show("#image-status", escapeHtml(error.message), "error"); }
    finally { event.target.value = ""; }
  });
  $("#download-image-zip").addEventListener("click", async () => {
    try {
      const group = $("#image-group-export").value;
      await downloadImageLibraryZip(group);
      show("#image-status", `${group || "All"} image-library ZIP downloaded.`);
    } catch (error) { show("#image-status", escapeHtml(error.message), "error"); }
  });
  function createTestFromQuestions(questions, title) {
    if (!questions.length) return show("#test-status", "Select at least one question before creating a new test.", "error");
    save();
    state.activeTestId = FlashTest.id("workspace");
    applyWorkspace({ test: { ...clone(state.test), id: FlashTest.id("test"), title, questions: clone(questions) }, imageLibrary: clone(state.imageLibrary), imageGroups: clone(state.imageGroups), levelSettings: clone(state.levelSettings), savedFilters: [], roster: [], assignments: [], results: [] });
    syncTestInputs();
    save();
    render();
    setAuthorTab("management");
    show("#test-library-status", `Created ${escapeHtml(state.test.title)} with ${questions.length} question${questions.length === 1 ? "" : "s"}.`);
  }
  const combineTestIds = new Set();
  function replaceLocalReferences(value, renamed) {
    return Object.entries(renamed).reduce((text, [from, to]) => text.replace(new RegExp(`\\[LOCAL:${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]`, "gi"), `[LOCAL:${to}]`), String(value || ""));
  }
  function mergeSourceImages(destination, source, imagePolicy = "rename") {
    const renamed = {};
    for (const [name, dataUrl] of Object.entries(source.imageLibrary || {})) {
      let target = name;
      let suffix = 2;
      if (imagePolicy === "first" && destination.imageLibrary[target] && destination.imageLibrary[target] !== dataUrl) continue;
      while (destination.imageLibrary[target] && destination.imageLibrary[target] !== dataUrl) {
        const match = name.match(/^(.*?)(\.[^.]+)?$/);
        target = `${match[1]}-${suffix}${match[2] || ""}`;
        suffix += 1;
      }
      destination.imageLibrary[target] = dataUrl;
      if (target !== name) renamed[name] = target;
    }
    if (!Object.keys(renamed).length) return;
    source.test.infoCard = replaceLocalReferences(source.test.infoCard, renamed);
    source.test.questions.forEach((question) => {
      ["text", "correctAnswer", "reference"].forEach((field) => { question[field] = replaceLocalReferences(question[field], renamed); });
      question.wrongAnswers = question.wrongAnswers.map((answer) => replaceLocalReferences(answer, renamed));
    });
  }
  function combineFingerprint(question) { return JSON.stringify([question.text, question.correctAnswer, question.wrongAnswers, question.level, question.reference]); }
  function completeCombine(records, form) {
    const imagePolicy = form.elements.imagePolicy.value;
    const keepDuplicates = form.elements.keepDuplicates.value === "all";
    const workspace = { test: { ...clone(records[0].workspace.test), id: FlashTest.id("test"), title: `Combined: ${records.map((record) => record.title).join(" + ")}`, questions: [] }, imageLibrary: {}, levelSettings: {}, savedFilters: [], roster: [], assignments: [], results: [] };
    const seen = new Set();
    records.forEach((record) => {
      const source = clone(record.workspace);
      mergeSourceImages(workspace, source, imagePolicy);
      Object.entries(source.levelSettings || {}).forEach(([level, settings]) => { workspace.levelSettings[level] ??= settings; });
      source.test.questions.forEach((question) => {
        const fingerprint = combineFingerprint(question);
        if (keepDuplicates || !seen.has(fingerprint)) { seen.add(fingerprint); workspace.test.questions.push(question); }
      });
    });
    records.flatMap((record) => Object.entries(record.workspace.levelSettings || {})).forEach(([level]) => {
      const chosen = form.elements[`level-${level}`]?.value;
      if (chosen) workspace.levelSettings[level] = { color: chosen };
    });
    state.activeTestId = FlashTest.id("workspace");
    applyWorkspace(workspace);
    combineTestIds.clear();
    syncTestInputs();
    save();
    render();
    show("#test-library-status", `Created combined test with ${state.test.questions.length} unique questions.`);
  }
  function combineSelectedTests() {
    const records = state.testCatalog.filter((record) => combineTestIds.has(record.id));
    if (records.length < 2) return show("#test-library-status", "Select at least two tests to combine.", "error");
    const levelOptions = new Map();
    const imageConflicts = {};
    const questionCounts = new Map();
    records.forEach((record) => {
      Object.entries(record.workspace.levelSettings || {}).forEach(([level, settings]) => { const colors = levelOptions.get(level) || new Set(); colors.add(settings.color); levelOptions.set(level, colors); });
      Object.entries(record.workspace.imageLibrary || {}).forEach(([name, source]) => { const images = imageConflicts[name] || new Set(); images.add(source); imageConflicts[name] = images; });
      record.workspace.test.questions.forEach((question) => { const fingerprint = combineFingerprint(question); questionCounts.set(fingerprint, (questionCounts.get(fingerprint) || 0) + 1); });
    });
    const levelConflicts = [...levelOptions.entries()].filter(([, colors]) => colors.size > 1);
    const imageNames = Object.entries(imageConflicts).filter(([, images]) => images.size > 1).map(([name]) => name);
    const duplicateCount = [...questionCounts.values()].filter((count) => count > 1).length;
    const overlay = document.createElement("div");
    overlay.className = "settings-overlay";
    overlay.innerHTML = `<form class="settings-dialog combine-dialog"><div class="settings-heading"><h2>Combine tests</h2><button class="icon-button" type="button" data-close-settings aria-label="Close combine review">×</button></div><p>${records.map((record) => escapeHtml(record.title)).join(" + ")}</p><label>Duplicate questions<select name="keepDuplicates"><option value="unique">Keep one copy of each exact duplicate</option><option value="all">Keep every duplicate</option></select></label><label>Different images with the same name<select name="imagePolicy"><option value="rename">Keep both and rename incoming images</option><option value="first">Keep the first image under that name</option></select></label>${levelConflicts.length ? `<h3>Level color conflicts</h3>${levelConflicts.map(([level, colors]) => `<label>${escapeHtml(level)}<select name="level-${escapeHtml(level)}">${[...colors].map((color) => `<option value="${color}">${color}</option>`).join("")}</select></label>`).join("")}` : ""}<p class="hint">${duplicateCount ? `${duplicateCount} duplicate question group${duplicateCount === 1 ? "" : "s"} found. ` : "No exact duplicate questions. "}${imageNames.length ? `${imageNames.length} same-name image conflict${imageNames.length === 1 ? "" : "s"} found.` : "No same-name image conflicts."}</p><div class="actions"><button class="button" type="submit">Create combined test</button></div></form>`;
    document.body.appendChild(overlay);
    overlay.querySelector(".field-grid").insertAdjacentHTML("beforeend", '<label>Feedback font<select id="author-feedback-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Feedback size<select id="author-feedback-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Reference font<select id="author-reference-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Reference size<select id="author-reference-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Report even rows<input id="author-report-even" type="color"></label><label>Report odd rows<input id="author-report-odd" type="color"></label>');
    overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close-settings]")) overlay.remove(); });
    const form = overlay.querySelector("form");
    form.addEventListener("submit", (event) => { event.preventDefault(); completeCombine(records, form); overlay.remove(); });
  }
  async function imageAvailable(source) {
    if (/^data:image\//i.test(source)) return true;
    return new Promise((resolve) => { const image = new Image(); const timeout = setTimeout(() => resolve(false), 5000); image.onload = () => { clearTimeout(timeout); resolve(true); }; image.onerror = () => { clearTimeout(timeout); resolve(false); }; image.src = source; });
  }
  $("#filter-missing-images").addEventListener("click", async () => {
    const button = $("#filter-missing-images");
    button.disabled = true;
    button.textContent = "Checking images...";
    const missingImageIds = [];
    for (const question of state.test.questions) {
      const sources = [question.text, question.correctAnswer, ...(question.wrongAnswers || []), question.reference].flatMap((value) => FlashTest.imageSources(value, state.imageLibrary));
      if (sources.length && !(await Promise.all(sources.map(imageAvailable))).every(Boolean)) missingImageIds.push(question.id);
    }
    state.builder.missingImageIds = missingImageIds;
    state.builder.missingImages = !state.builder.missingImages;
    button.disabled = false;
    button.textContent = "Missing images";
    render();
  });
  $("#preview-previous").addEventListener("click", () => { state.preview.index -= 1; renderPreview(); });
  $("#preview-next").addEventListener("click", () => { state.preview.index += 1; renderPreview(); });
  $("#close-preview").addEventListener("click", () => $("#preview-panel").classList.add("hidden"));
  $("#add-student").addEventListener("click", () => {
    const name = $("#student-name").value.trim();
    const email = $("#student-email").value.trim().toLowerCase();
    if (!name || !email) return show("#roster-status", "Enter a student name and email address.", "error");
    const { added } = addRosterStudents([{ name, email }]);
    if (!added) return show("#roster-status", "Each roster email must be unique.", "error");
    $("#student-name").value = "";
    $("#student-email").value = "";
    save();
    render();
    show("#roster-status", "Student added to the roster.");
  });
  $("#import-roster").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const rows = await importRows(file);
      const students = rows ? FlashTest.importRosterRows(rows) : FlashTest.importRosterCsv(await file.text());
      const { added, skipped } = addRosterStudents(students);
      if (!added) throw new Error("Every entry in this roster is already present.");
      save();
      render();
      show("#roster-status", `Added ${added} student${added === 1 ? "" : "s"}${skipped ? `; skipped ${skipped} duplicate email${skipped === 1 ? "" : "s"}` : ""}. Existing assignments were preserved.`);
    } catch (error) {
      show("#roster-status", escapeHtml(error.message), "error");
    } finally {
      event.target.value = "";
    }
  });
  function rosterRows() {
    const rows = [["Student Name", "Student Email", "Assignment Status", "Score"]];
    for (const student of state.roster) {
      const assignment = assignmentFor(student.id);
      const result = assignment && resultFor(assignment.assignmentId);
      rows.push([student.name, student.email, result ? "Submitted" : assignment ? "Issued" : "Not issued", result ? `${result.score}%` : ""]);
    }
    return rows;
  }
  $("#download-roster").addEventListener("click", () => {
    const rows = rosterRows();
    FlashTest.download(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-roster.csv`, FlashTest.csvText(rows), "text/csv");
    show("#roster-status", "Roster status CSV downloaded.");
  });
  $("#download-roster-xlsx").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-roster.xlsx`, "Roster", rosterRows());
      show("#roster-status", "Roster status XLSX downloaded.");
    } catch (error) { show("#roster-status", escapeHtml(error.message), "error"); }
  });
  $("#download-roster-xls").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-roster.xls`, "Roster", rosterRows(), "biff8");
      show("#roster-status", "Roster status XLS downloaded.");
    } catch (error) { show("#roster-status", escapeHtml(error.message), "error"); }
  });
  $("#roster").addEventListener("click", (event) => {
    const id = event.target.dataset.removeStudent;
    if (!id) return;
    const student = state.roster.find((item) => item.id === id);
    const assignment = assignmentFor(id);
    if (assignment) {
      const resultCount = state.results.filter((result) => result.assignmentId === assignment.assignmentId).length;
      const resultLabel = resultCount ? ` and ${resultCount} imported result${resultCount === 1 ? "" : "s"}` : "";
      if (!confirm(`Remove ${student.name}? This student has an issued package${resultLabel}. Future result codes for this assignment can no longer be matched. A private author backup will download first.`)) return;
      downloadAuthorBackup();
    }
    state.roster = state.roster.filter((item) => item.id !== id);
    save();
    render();
    show("#roster-status", assignment ? "Student removed after downloading a private author backup." : "Student removed from the roster.");
  });
  function packageFilename(student) { return `${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${student.email.replace(/[^a-z0-9]+/gi, "-")}.ftest`; }
  function confirmAssignmentReplacement() {
    if (!state.assignments.length) return true;
    const resultCount = state.results.length;
    const resultLabel = resultCount ? ` and retain ${resultCount} imported result${resultCount === 1 ? "" : "s"}` : "";
    if (!confirm(`Generate a new package set for ${state.roster.length} student${state.roster.length === 1 ? "" : "s"}? This replaces ${state.assignments.length} active assignment${state.assignments.length === 1 ? "" : "s"}${resultLabel}. Old unreturned codes will not be gradeable unless you restore the backup that will download now.`)) return false;
    downloadAuthorBackup();
    return true;
  }
  async function generatePackages(questions, addPackage) {
    if (!questions.length || !state.roster.length) return show("#package-status", "Add at least one question and one student first.", "error");
    if (!confirmAssignmentReplacement()) return 0;
    try {
      const assignments = [];
      for (const student of state.roster) {
        const packageQuestions = questions.map((question) => ({ ...question, levelColor: levelColor(question.level) }));
        const { package: assignmentPackage, record } = await FlashTest.packageAssignment({ test: { ...state.test, imageLibrary: state.imageLibrary, questions: packageQuestions }, student });
        await addPackage(packageFilename(student), JSON.stringify(assignmentPackage));
        assignments.push(record);
      }
      state.assignments = assignments;
      save();
      render();
      return assignments.length;
    } catch (error) {
      show("#package-status", escapeHtml(error.message), "error");
      return 0;
    }
  }
  async function generatePackageZip(questions, scope) {
    if (!globalThis.JSZip) return show("#package-status", "ZIP generation requires JSZip. Connect to the internet and reload the Author app.", "error");
    const archive = new JSZip();
    const count = await generatePackages(questions, async (filename, content) => archive.file(filename, content));
    if (!count) return;
    FlashTest.downloadBlob(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${scope}-student-packages.zip`, await archive.generateAsync({ type: "blob" }));
    show("#package-status", `${count} protected package${count === 1 ? "" : "s"} for ${questions.length} question${questions.length === 1 ? "" : "s"} downloaded in a ZIP. Download the tracking CSV or XLSX separately; passwords are not included in the ZIP.`);
  }
  $("#generate-packages").addEventListener("click", async () => {
    const count = await generatePackages(state.test.questions, async (filename, content) => FlashTest.download(filename, content));
    if (count) show("#package-status", `${count} protected package${count === 1 ? "" : "s"} downloaded. Download the tracking CSV before distributing passwords.`);
  });
  $("#generate-packages-zip").addEventListener("click", async () => {
    await generatePackageZip(state.test.questions, "full-test");
  });
  $("#generate-shown-packages-zip").addEventListener("click", async () => generatePackageZip(visibleQuestions(), "shown-questions"));
  $("#generate-selected-packages-zip").addEventListener("click", async () => generatePackageZip(selectedQuestions(), "selected-questions"));
  function trackingRows() {
    const rows = [["Student Name", "Student Email", "Test", "Assignment ID", "Password", "Issued At"]];
    for (const assignment of state.assignments) {
      const student = state.roster.find((item) => item.id === assignment.studentId);
      rows.push([student?.name, student?.email, state.test.title, assignment.assignmentId, assignment.password, assignment.issuedAt]);
    }
    return rows;
  }
  $("#download-tracking").addEventListener("click", () => {
    const rows = trackingRows();
    FlashTest.download(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-assignment-tracking.csv`, FlashTest.csvText(rows), "text/csv");
    show("#package-status", "Author-only assignment tracking CSV downloaded. Do not distribute it to students.");
  });
  $("#download-tracking-xlsx").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-assignment-tracking.xlsx`, "Assignments", trackingRows());
      show("#package-status", "Author-only assignment tracking XLSX downloaded. Do not distribute it to students.");
    } catch (error) { show("#package-status", escapeHtml(error.message), "error"); }
  });
  function gradeRows() {
    const rows = [["Student Name", "Student Email", "Test", "Assignment ID", "Latest Attempt", "Score", "Correct", "Total", "Submitted At", "Status"]];
    for (const student of state.roster) {
      const assignment = assignmentFor(student.id);
      const result = assignment && resultFor(assignment.assignmentId);
      rows.push([student.name, student.email, state.test.title, assignment?.assignmentId || "", result ? attemptNumber(result) : "", result ? `${result.score}%` : "", result?.correct ?? "", result?.total ?? "", result?.submittedAt || "", result ? "Submitted" : assignment ? "Issued" : "Not issued"]);
    }
    return rows;
  }
  $("#download-grades").addEventListener("click", () => {
    const rows = gradeRows();
    FlashTest.download(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-final-grades.csv`, FlashTest.csvText(rows), "text/csv");
    show("#result-status", "Final grades CSV downloaded. It uses each student's latest accepted attempt.");
  });
  $("#download-grades-xlsx").addEventListener("click", () => {
    try {
      FlashTest.downloadXlsx(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-final-grades.xlsx`, "Final grades", gradeRows());
      show("#result-status", "Final grades XLSX downloaded. It uses each student's latest accepted attempt.");
    } catch (error) { show("#result-status", escapeHtml(error.message), "error"); }
  });
  function reportQuestions(result) {
    const assignment = state.assignments.find((item) => item.assignmentId === result.assignmentId);
    const questionIds = assignment?.questionIds || state.test.questions.map((question) => question.id);
    return state.test.questions.filter((question) => questionIds.includes(question.id));
  }
  function reportDocument(result) {
    const answers = new Map(result.answers.map((answer) => [answer.questionId, answer.choice]));
    const questions = reportQuestions(result);
    const rows = questions.map((question, index) => {
      const answer = answers.get(question.id);
      const correct = answer === question.correctAnswer;
      return `<article class="question ${correct ? "correct" : "incorrect"}"><p class="question-title">${index + 1}. ${FlashTest.inlineMarkdown(question.text, state.imageLibrary)}</p><p><strong>Student answer:</strong> ${FlashTest.inlineMarkdown(answer || "No answer", state.imageLibrary)}</p><p><strong>Correct answer:</strong> ${FlashTest.inlineMarkdown(question.correctAnswer, state.imageLibrary)}</p>${question.reference ? `<p class="reference">${FlashTest.inlineMarkdown(question.reference, state.imageLibrary)}</p>` : ""}</article>`;
    }).join("");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(state.test.title)} - ${escapeHtml(result.student.name)}</title><style>body{max-width:800px;margin:40px auto;padding:0 24px;color:#17231f;font-family:Georgia,serif;line-height:1.45}h1{margin-bottom:4px}.meta{color:#596661}.score{margin:24px 0;padding:16px;background:#eef5ef;border-left:4px solid #238568;font-size:1.15rem}.question{margin:16px 0;padding:14px;border:1px solid #d7ddd7;border-left:4px solid #d7ddd7}.question.correct{border-left-color:#238568}.question.incorrect{border-left-color:#dd6b56}.question-title{font-weight:700}.reference{padding:10px;background:#f8faf7}.inline-image{display:block;max-width:100%;max-height:340px;margin:10px 0;object-fit:contain}@media print{body{margin:0;max-width:none}.question{break-inside:avoid}}</style></head><body><h1>${escapeHtml(state.test.title)}</h1><p class="meta">${escapeHtml(result.student.name)} (${escapeHtml(result.student.email)}) · Attempt ${attemptNumber(result)} · Submitted ${escapeHtml(result.submittedAt)}</p><div class="score"><strong>Score:</strong> ${result.correct} of ${result.total} (${result.score}%)</div>${rows}</body></html>`;
  }
  function reportText(value) {
    return FlashTest.resolveLocalImages(value, state.imageLibrary)
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
      .replace(/(\*\*|__|~~|`|\*)/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  function downloadReportPdf(result) {
    if (!result) return;
    if (!globalThis.jspdf?.jsPDF) return show("#result-status", "Direct PDF generation requires the PDF library. Connect to the internet and reload the Author app.", "error");
    const pdf = new globalThis.jspdf.jsPDF({ unit: "pt", format: "letter" });
    const margin = 48;
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    let verticalPosition = margin;
    function writePdf(text, size = 10, emphasis = "normal") {
      pdf.setFont("times", emphasis);
      pdf.setFontSize(size);
      const lines = pdf.splitTextToSize(text, pageWidth - margin * 2);
      for (const line of lines) {
        if (verticalPosition > pageHeight - margin) { pdf.addPage(); verticalPosition = margin; }
        pdf.text(line, margin, verticalPosition);
        verticalPosition += size + 4;
      }
      verticalPosition += 5;
    }
    writePdf(state.test.title, 18, "bold");
    writePdf(`${result.student.name} (${result.student.email})`, 10);
    writePdf(`Attempt ${attemptNumber(result)} | Submitted ${result.submittedAt}`, 10);
    writePdf(`Score: ${result.correct} of ${result.total} (${result.score}%)`, 13, "bold");
    const answers = new Map(result.answers.map((answer) => [answer.questionId, answer.choice]));
    reportQuestions(result).forEach((question, index) => {
      writePdf(`${index + 1}. ${reportText(question.text)}`, 11, "bold");
      writePdf(`Student answer: ${reportText(answers.get(question.id) || "No answer")}`);
      writePdf(`Correct answer: ${reportText(question.correctAnswer)}`);
      if (question.reference) writePdf(`Reference: ${reportText(question.reference)}`);
    });
    pdf.save(`${state.test.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${result.student.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-report.pdf`);
  }
  $("#results").addEventListener("click", (event) => {
    const resultId = event.target.dataset.printReport;
    const pdfResultId = event.target.dataset.downloadReport;
    if (pdfResultId) return downloadReportPdf(state.results.find((item) => item.resultId === pdfResultId));
    if (!resultId) return;
    const result = state.results.find((item) => item.resultId === resultId);
    if (!result) return;
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) return show("#result-status", "Allow pop-ups for FlashTest to open the printable report.", "error");
    reportWindow.document.write(reportDocument(result));
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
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
      if (state.results.some((item) => item.resultId === result.resultId)) throw new Error("This result has already been imported.");
      const submittedAttempt = attemptNumber(result);
      const allowedAttempts = assignment.allowedAttempts ?? state.test.allowedAttempts;
      if (submittedAttempt < 1 || (allowedAttempts && submittedAttempt > allowedAttempts)) throw new Error("This result's attempt number is outside the allowed range for its assignment.");
      if (state.results.some((item) => item.assignmentId === result.assignmentId && attemptNumber(item) === submittedAttempt)) throw new Error("A result for this attempt has already been imported.");
      const answerMap = new Map(result.answers.map((answer) => [answer.questionId, answer.choice]));
      const assignedQuestionIds = assignment.questionIds || state.test.questions.map((question) => question.id);
      const assignedQuestions = state.test.questions.filter((question) => assignedQuestionIds.includes(question.id));
      if (!assignedQuestions.length) throw new Error("This assignment does not match any questions in the current author test.");
      const correct = assignedQuestions.filter((question) => answerMap.get(question.id) === question.correctAnswer).length;
      const graded = { ...result, score: Math.round((correct / assignedQuestions.length) * 100), correct, total: assignedQuestions.length };
      state.results.push(graded);
      save();
      render();
      show("#result-status", `Accepted and regraded ${escapeHtml(result.student.name)}'s attempt ${submittedAttempt}: ${graded.score}%.`);
    } catch (error) {
      show("#result-status", escapeHtml(error.message), "error");
    }
  });
  function openAuthorSettings() {
    const current = FlashTest.preferences("author");
    const active = FlashTest.activeProfile("author");
    const overlay = document.createElement("div");
    overlay.className = "settings-overlay";
    overlay.innerHTML = `<form class="settings-dialog"><div class="settings-heading"><h2>Author preferences</h2><button class="icon-button" type="button" data-close-settings aria-label="Close preferences">×</button></div><label>Profile<select id="author-profile-select">${FlashTest.profiles("author").map((profile) => `<option value="${profile.id}" ${profile.id === active.id ? "selected" : ""}>${escapeHtml(profile.name)}</option>`).join("")}</select></label><label>New profile<input id="new-author-profile" placeholder="Profile name"></label><div class="field-grid"><label>Theme<select id="author-theme"><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Question font<select id="author-question-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Question size<select id="author-question-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label>Answer font<select id="author-answer-font"><option value="serif">Serif</option><option value="sans">Sans serif</option><option value="mono">Monospace</option></select></label><label>Answer size<select id="author-answer-size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label></div><div class="actions"><button class="button" type="submit">Save preferences</button></div></form>`;
    document.body.appendChild(overlay);
    $("#author-theme").value = current.theme;
    $("#author-question-font").value = current.questionFontFamily;
    $("#author-question-size").value = current.questionFontSize;
    $("#author-answer-font").value = current.answerFontFamily;
    $("#author-answer-size").value = current.answerFontSize;
    $("#author-feedback-font").value = current.feedbackFontFamily;
    $("#author-feedback-size").value = current.feedbackFontSize;
    $("#author-reference-font").value = current.referenceFontFamily;
    $("#author-reference-size").value = current.referenceFontSize;
    $("#author-report-even").value = current.reportEvenColor;
    $("#author-report-odd").value = current.reportOddColor;
    overlay.addEventListener("click", (event) => { if (event.target === overlay || event.target.closest("[data-close-settings]")) overlay.remove(); });
    overlay.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        let profileId = $("#author-profile-select").value;
        const newName = $("#new-author-profile").value.trim();
        if (newName) profileId = FlashTest.createProfile("author", newName).id;
        FlashTest.savePreferences("author", { theme: $("#author-theme").value, questionFontFamily: $("#author-question-font").value, questionFontSize: $("#author-question-size").value, answerFontFamily: $("#author-answer-font").value, answerFontSize: $("#author-answer-size").value, feedbackFontFamily: $("#author-feedback-font").value, feedbackFontSize: $("#author-feedback-size").value, referenceFontFamily: $("#author-reference-font").value, referenceFontSize: $("#author-reference-size").value, reportEvenColor: $("#author-report-even").value, reportOddColor: $("#author-report-odd").value });
        FlashTest.applyPreferences("author");
        if (profileId !== authorProfileId) { save(); FlashTest.setActiveProfile("author", profileId); location.reload(); return; }
        overlay.remove();
      } catch (error) { show("#test-status", escapeHtml(error.message), "error"); }
    });
  }
  $("#open-author-settings").addEventListener("click", openAuthorSettings);
  load(); state.test.allowedAttempts ??= 1; state.test.allowResume ??= false; state.test.infoCard ??= ""; state.imageLibrary ??= {}; state.imageGroups ??= {}; state.levelSettings ??= {}; state.savedFilters ??= []; state.testCatalog ??= []; state.activeTestId ??= FlashTest.id("workspace"); state.builder = { ...resetBuilder(), ...state.builder }; syncActiveTestRecord(); save(); syncTestInputs(); installLevelManager(); render(); setAuthorTab(activeAuthorTab); FlashTest.applyPreferences("author"); FlashTest.enableImageLightbox(); FlashTest.registerPwa("sw.js");
})();