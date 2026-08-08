const FlashTest = (() => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function id(prefix) {
    return `${prefix}_${crypto.getRandomValues(new Uint32Array(2)).join("").toString(36)}${Date.now().toString(36)}`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]);
  }

  function isImageSource(value) {
    return /^data:image\/[a-z0-9.+-]+;base64,/i.test(value) || /^https?:\/\/[^\s]+$/i.test(value);
  }

  function localImageSource(name, imageLibrary = {}) {
    const direct = imageLibrary[name];
    if (direct) return direct;
    const matchedName = Object.keys(imageLibrary).find((key) => key.toLowerCase() === String(name).toLowerCase());
    if (matchedName) return imageLibrary[matchedName];
    const bareName = String(name).replace(/\.[a-z0-9]+$/i, "").toLowerCase();
    const matchedBaseName = Object.keys(imageLibrary).find((key) => key.replace(/\.[a-z0-9]+$/i, "").toLowerCase() === bareName);
    return matchedBaseName ? imageLibrary[matchedBaseName] : "";
  }

  function resolveLocalImages(value, imageLibrary = {}) {
    return String(value).replace(/\[LOCAL:([^\]]+)\]/gi, (match, name) => {
      const source = localImageSource(name.trim(), imageLibrary);
      return source ? `![${name.trim()}](${source})` : match;
    });
  }

  function imageSources(value, imageLibrary = {}) {
    return Array.from(resolveLocalImages(value, imageLibrary).matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g), (match) => match[1]).filter(isImageSource);
  }

  function inlineMarkdown(value, imageLibrary = {}) {
    let html = escapeHtml(resolveLocalImages(value, imageLibrary));
    html = html.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, source) => isImageSource(source.replace(/&amp;/g, "&")) ? `<img class="inline-image zoomable-image" src="${source}" alt="${alt}">` : match);
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__([^_]+)__/g, "<u>$1</u>");
    html = html.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return html.replace(/\n/g, "<br>");
  }

  function encode(value) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(value))));
  }

  function decode(value) {
    return JSON.parse(decodeURIComponent(escape(atob(value))));
  }

  function download(filename, text, type = "application/json") {
    downloadBlob(filename, new Blob([text], { type }));
  }

  function downloadBlob(filename, blob) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function downloadXlsx(filename, sheetName, rows, bookType = "xlsx") {
    if (!globalThis.XLSX) throw new Error("Spreadsheet export requires the SheetJS library. Connect to the internet and reload the Author app.");
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), sheetName);
    XLSX.writeFile(workbook, filename, { bookType });
  }

  function bytesToBase64(bytes) {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function base64ToBytes(value) {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  }

  function randomPassword(length = 16) {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const values = crypto.getRandomValues(new Uint32Array(length));
    return Array.from(values, (value) => alphabet[value % alphabet.length]).join("");
  }

  function profilesKey(role) { return `flashtest_${role}_profiles_v1`; }
  function activeProfileKey(role) { return `flashtest_${role}_active_profile_v1`; }
  function preferencesKey(role) { return `flashtest_${role}_preferences_v1`; }
  function profiles(role) {
    const saved = JSON.parse(localStorage.getItem(profilesKey(role)) || "[]");
    if (saved.length) return saved;
    const initial = [{ id: "default", name: "Default" }];
    localStorage.setItem(profilesKey(role), JSON.stringify(initial));
    return initial;
  }
  function activeProfile(role) {
    const available = profiles(role);
    const activeId = localStorage.getItem(activeProfileKey(role));
    return available.find((profile) => profile.id === activeId) || available[0];
  }
  function createProfile(role, name) {
    const label = String(name || "").trim();
    if (!label) throw new Error("Enter a profile name.");
    if (profiles(role).some((profile) => profile.name.toLowerCase() === label.toLowerCase())) throw new Error("A profile with that name already exists.");
    const profile = { id: id("profile"), name: label };
    localStorage.setItem(profilesKey(role), JSON.stringify([...profiles(role), profile]));
    return profile;
  }
  function setActiveProfile(role, profileId) {
    if (!profiles(role).some((profile) => profile.id === profileId)) throw new Error("This profile is not available.");
    localStorage.setItem(activeProfileKey(role), profileId);
  }
  function preferences(role) {
    return { theme: "light", questionFontSize: "medium", questionFontFamily: "serif", answerFontSize: "medium", answerFontFamily: "serif", feedbackFontSize: "medium", feedbackFontFamily: "serif", referenceFontSize: "medium", referenceFontFamily: "serif", reportEvenColor: "#fcfcfa", reportOddColor: "#f3f8f4", ...JSON.parse(localStorage.getItem(preferencesKey(role)) || "{}") };
  }
  function savePreferences(role, values) {
    const next = { ...preferences(role), ...values };
    localStorage.setItem(preferencesKey(role), JSON.stringify(next));
    return next;
  }
  function applyPreferences(role) {
    const values = preferences(role);
    document.documentElement.dataset.theme = values.theme;
    document.documentElement.style.setProperty("--question-font-size", { small: "1.35rem", medium: "clamp(1.55rem, 3vw, 2.2rem)", large: "clamp(1.8rem, 3.6vw, 2.7rem)" }[values.questionFontSize] || "clamp(1.55rem, 3vw, 2.2rem)");
    document.documentElement.style.setProperty("--answer-font-size", { small: ".88rem", medium: "1rem", large: "1.15rem" }[values.answerFontSize] || "1rem");
    document.documentElement.style.setProperty("--feedback-font-size", { small: ".8rem", medium: ".92rem", large: "1.08rem" }[values.feedbackFontSize] || ".92rem");
    document.documentElement.style.setProperty("--reference-font-size", { small: ".82rem", medium: ".94rem", large: "1.08rem" }[values.referenceFontSize] || ".94rem");
    document.documentElement.style.setProperty("--question-font-family", values.questionFontFamily === "sans" ? "system-ui, sans-serif" : values.questionFontFamily === "mono" ? "ui-monospace, Consolas, monospace" : "Georgia, 'Times New Roman', serif");
    document.documentElement.style.setProperty("--answer-font-family", values.answerFontFamily === "sans" ? "system-ui, sans-serif" : values.answerFontFamily === "mono" ? "ui-monospace, Consolas, monospace" : "Georgia, 'Times New Roman', serif");
    document.documentElement.style.setProperty("--feedback-font-family", values.feedbackFontFamily === "sans" ? "system-ui, sans-serif" : values.feedbackFontFamily === "mono" ? "ui-monospace, Consolas, monospace" : "Georgia, 'Times New Roman', serif");
    document.documentElement.style.setProperty("--reference-font-family", values.referenceFontFamily === "sans" ? "system-ui, sans-serif" : values.referenceFontFamily === "mono" ? "ui-monospace, Consolas, monospace" : "Georgia, 'Times New Roman', serif");
    document.documentElement.style.setProperty("--report-even", values.reportEvenColor || "#fcfcfa");
    document.documentElement.style.setProperty("--report-odd", values.reportOddColor || "#f3f8f4");
  }
  function enableImageLightbox() {
    if (document.querySelector("#image-lightbox")) return;
    const lightbox = document.createElement("div");
    lightbox.id = "image-lightbox";
    lightbox.className = "image-lightbox hidden";
    lightbox.innerHTML = '<div class="image-lightbox-toolbar"><button type="button" data-lightbox-action="out" aria-label="Zoom out">-</button><button type="button" data-lightbox-action="reset">Reset</button><button type="button" data-lightbox-action="in" aria-label="Zoom in">+</button><button type="button" data-lightbox-action="close">Close</button></div><img alt="">';
    const image = lightbox.querySelector("img");
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let dragging = null;
    const pointers = new Map();
    const apply = () => { image.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`; };
    const reset = () => { scale = 1; offsetX = 0; offsetY = 0; apply(); };
    const close = () => { lightbox.classList.add("hidden"); reset(); };
    const zoom = (factor, clientX = innerWidth / 2, clientY = innerHeight / 2) => {
      const next = Math.min(5, Math.max(1, scale * factor));
      if (next === scale) return;
      const rect = image.getBoundingClientRect();
      offsetX += (clientX - (rect.left + rect.width / 2)) * (1 - next / scale);
      offsetY += (clientY - (rect.top + rect.height / 2)) * (1 - next / scale);
      scale = next;
      apply();
    };
    lightbox.addEventListener("click", (event) => { if (event.target === lightbox || event.target.matches(".image-lightbox-close")) close(); });
    lightbox.addEventListener("click", (event) => {
      const action = event.target.dataset.lightboxAction;
      if (action === "close") close();
      if (action === "reset") reset();
      if (action === "in") zoom(1.25);
      if (action === "out") zoom(.8);
    });
    lightbox.addEventListener("wheel", (event) => { event.preventDefault(); zoom(event.deltaY < 0 ? 1.15 : .87, event.clientX, event.clientY); }, { passive: false });
    lightbox.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button")) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1) dragging = { x: event.clientX, y: event.clientY, offsetX, offsetY };
      lightbox.setPointerCapture(event.pointerId);
    });
    lightbox.addEventListener("pointermove", (event) => {
      if (!pointers.has(event.pointerId)) return;
      const previous = pointers.get(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 1 && dragging && scale > 1) { offsetX = dragging.offsetX + event.clientX - dragging.x; offsetY = dragging.offsetY + event.clientY - dragging.y; apply(); }
      if (pointers.size === 2) {
        const [first, second] = [...pointers.values()];
        const before = Math.hypot(previous.x - second.x, previous.y - second.y);
        const after = Math.hypot(first.x - second.x, first.y - second.y);
        if (before) zoom(after / before, event.clientX, event.clientY);
      }
    });
    const release = (event) => { pointers.delete(event.pointerId); if (!pointers.size) dragging = null; };
    lightbox.addEventListener("pointerup", release);
    lightbox.addEventListener("pointercancel", release);
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
    document.addEventListener("click", (event) => {
      const image = event.target.closest("img.zoomable-image, .builder-image-preview img");
      if (!image) return;
      image.src = event.target.currentSrc || event.target.src;
      image.alt = event.target.alt || "Enlarged image";
      reset();
      lightbox.classList.remove("hidden");
    });
    document.body.appendChild(lightbox);
  }
  function registerPwa(scriptUrl) {
    if (!("serviceWorker" in navigator)) return;
    let reloading = false;
    const showUpdate = (registration) => {
      if (document.querySelector("#pwa-update")) return;
      const button = document.createElement("button");
      button.id = "pwa-update";
      button.className = "pwa-update";
      button.type = "button";
      button.textContent = "Update available - refresh";
      button.addEventListener("click", () => registration.waiting?.postMessage({ type: "SKIP_WAITING" }));
      document.body.appendChild(button);
    };
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloading) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register(scriptUrl).then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) showUpdate(registration);
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => { if (worker.state === "installed" && navigator.serviceWorker.controller) showUpdate(registration); });
      });
    }).catch(() => {});
  }

  async function derivePackageKey(password, salt) {
    if (!crypto.subtle) throw new Error("Password-protected packages require Web Crypto. Use a modern browser over HTTPS or GitHub Pages.");
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function packageAssignment({ test, student, password = randomPassword() }) {
    const assignmentId = id("assign");
    const issuedAt = new Date().toISOString();
    const assignment = {
      format: "FlashTest Student Assignment",
      version: 2,
      assignmentId,
      issuedAt,
      student: { id: student.id, name: student.name, email: student.email },
      test: {
        id: test.id,
        title: test.title,
        timeLimitMinutes: Number(test.timeLimitMinutes) || 0,
        allowedAttempts: Number(test.allowedAttempts) || 0,
        allowResume: Boolean(test.allowResume),
        feedback: test.feedback,
        infoCard: test.infoCard || "",
        imageLibrary: { ...(test.imageLibrary || {}) },
        questions: test.questions.map((question) => ({ ...question }))
      }
    };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await derivePackageKey(password, salt);
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(assignment)));
    return {
      package: {
        format: "FlashTest Encrypted Student Assignment",
        version: 2,
        crypto: { kdf: "PBKDF2", iterations: 310000, hash: "SHA-256", cipher: "AES-GCM", salt: bytesToBase64(salt), iv: bytesToBase64(iv) },
        ciphertext: bytesToBase64(new Uint8Array(ciphertext))
      },
      record: { assignmentId, studentId: student.id, testId: test.id, issuedAt, password, allowedAttempts: Number(test.allowedAttempts) || 0, questionIds: test.questions.map((question) => question.id) }
    };
  }

  async function parseStudentAssignment(text, password) {
    let packageData;
    try {
      packageData = JSON.parse(text);
    } catch {
      throw new Error("This file is not a valid FlashTest assignment package.");
    }
    if (packageData.format !== "FlashTest Encrypted Student Assignment" || packageData.version !== 2) {
      throw new Error("This is not a current password-protected FlashTest student assignment package.");
    }
    try {
      const salt = base64ToBytes(packageData.crypto.salt);
      const iv = base64ToBytes(packageData.crypto.iv);
      const key = await derivePackageKey(password, salt);
      const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, base64ToBytes(packageData.ciphertext));
      const assignment = JSON.parse(decoder.decode(plaintext));
      if (assignment.format !== "FlashTest Student Assignment" || assignment.version !== 2) throw new Error();
      return assignment;
    } catch (error) {
      if (error.message?.includes("Web Crypto")) throw error;
      throw new Error("The package could not be unlocked. Check the password and try again.");
    }
  }

  function csvText(rows) {
    return rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (character === '"') {
        if (quoted && text[index + 1] === '"') { cell += '"'; index += 1; }
        else quoted = !quoted;
      } else if (character === "," && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((character === "\n" || character === "\r") && !quoted) {
        if (character === "\r" && text[index + 1] === "\n") index += 1;
        row.push(cell);
        if (row.some((value) => value.trim())) rows.push(row);
        row = [];
        cell = "";
      } else cell += character;
    }
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
    return rows;
  }

  function importRosterCsv(text) {
    return importRosterRows(parseCsv(text));
  }

  function importRosterRows(rows) {
    if (!rows.length) throw new Error("The roster file is empty.");
    rows = rows.map((row) => row.map((value) => String(value ?? "")));
    const headers = rows[0].map((value) => value.trim().toLowerCase());
    const nameIndex = headers.findIndex((value) => value === "name" || value === "student name" || value === "full name");
    const emailIndex = headers.findIndex((value) => value === "email" || value === "email address" || value === "student email");
    const startIndex = nameIndex >= 0 && emailIndex >= 0 ? 1 : 0;
    const students = [];
    for (const row of rows.slice(startIndex)) {
      const name = row[nameIndex >= 0 ? nameIndex : 0]?.trim();
      const email = row[emailIndex >= 0 ? emailIndex : 1]?.trim().toLowerCase();
      if (name && email) students.push({ name, email });
    }
    if (!students.length) throw new Error("No roster entries with a name and email address were found.");
    return students;
  }

  function importFlashQuizDeck(text) {
    return importFlashQuizDeckRows(parseCsv(text));
  }

  function importFlashQuizDeckRows(rows) {
    if (!rows.length) throw new Error("The deck file is empty.");
    rows = rows.map((row) => row.map((value) => String(value ?? "")));
    const hasInfoCard = rows[0][0]?.trim().toUpperCase() === "[INFO_CARD]";
    const infoCard = hasInfoCard ? rows[0].slice(1).filter((value) => value.trim()).join("\n").trim() : "";
    const usableRows = hasInfoCard ? rows.slice(1) : rows;
    const headers = usableRows[0].map((value) => value.trim().toLowerCase());
    const hasHeaders = headers.includes("question") && headers.includes("correct answer");
    const questionIndex = hasHeaders ? headers.indexOf("question") : 0;
    const correctIndex = hasHeaders ? headers.indexOf("correct answer") : 1;
    const levelIndex = hasHeaders ? headers.indexOf("level") : -1;
    const referenceIndex = hasHeaders ? Math.max(headers.indexOf("reference"), headers.indexOf("ref")) : -1;
    const startIndex = hasHeaders ? 1 : 0;
    const questions = [];

    for (const row of usableRows.slice(startIndex)) {
      const textValue = row[questionIndex]?.trim();
      const correctAnswer = row[correctIndex]?.trim();
      if (!textValue || !correctAnswer) continue;
      const wrongAnswers = row
        .filter((_, index) => index !== questionIndex && index !== correctIndex && index !== levelIndex && index !== referenceIndex)
        .map((value) => value.trim())
        .filter(Boolean);
      if (!wrongAnswers.length) continue;
      questions.push({
        id: id("question"),
        text: textValue,
        correctAnswer,
        wrongAnswers,
        level: levelIndex >= 0 ? row[levelIndex]?.trim() || "" : "",
        reference: referenceIndex >= 0 ? row[referenceIndex]?.trim() || "" : ""
      });
    }
    if (!questions.length) throw new Error("No valid multiple-choice questions were found in this deck file.");
    return { questions, infoCard };
  }

  function importFlashQuizCsv(text) { return importFlashQuizDeck(text).questions; }

  function createResult(assignment, answers, timing, attemptNumber) {
    return {
      format: "FlashTest Student Result",
      version: 1,
      resultId: id("result"),
      assignmentId: assignment.assignmentId,
      testId: assignment.test.id,
      student: assignment.student,
      attemptNumber,
      submittedAt: new Date().toISOString(),
      answers,
      timing
    };
  }

  function parseResultCode(code) {
    const normalized = code.trim()
      .replace(/^-----BEGIN FLASHTEST RESULT-----\s*/i, "")
      .replace(/\s*-----END FLASHTEST RESULT-----$/i, "")
      .trim();
    if (!normalized.startsWith("FT1:")) throw new Error("This is not a FlashTest result code.");
    const result = decode(normalized.slice(4));
    if (result.format !== "FlashTest Student Result" || result.version !== 1) {
      throw new Error("This result code uses an unsupported format.");
    }
    return result;
  }

  function resultCode(result) { return `-----BEGIN FLASHTEST RESULT-----\nFT1:${encode(result)}\n-----END FLASHTEST RESULT-----`; }
  return { activeProfile, applyPreferences, createProfile, csvText, download, downloadBlob, downloadXlsx, enableImageLightbox, id, imageSources, inlineMarkdown, localImageSource, preferences, registerPwa, resolveLocalImages, packageAssignment, parseStudentAssignment, importFlashQuizCsv, importFlashQuizDeck, importFlashQuizDeckRows, importRosterCsv, importRosterRows, createResult, parseResultCode, resultCode, savePreferences, setActiveProfile, profiles, encoder, decoder };
})();