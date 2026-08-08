const FlashTest = (() => {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  function id(prefix) {
    return `${prefix}_${crypto.getRandomValues(new Uint32Array(2)).join("").toString(36)}${Date.now().toString(36)}`;
  }

  function encode(value) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(value))));
  }

  function decode(value) {
    return JSON.parse(decodeURIComponent(escape(atob(value))));
  }

  function download(filename, text, type = "application/json") {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type }));
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function packageAssignment({ test, student }) {
    return {
      format: "FlashTest Student Assignment",
      version: 1,
      assignmentId: id("assign"),
      issuedAt: new Date().toISOString(),
      student: { id: student.id, name: student.name, email: student.email },
      test: {
        id: test.id,
        title: test.title,
        timeLimitMinutes: Number(test.timeLimitMinutes) || 0,
        feedback: test.feedback,
        questions: test.questions.map((question) => ({ ...question }))
      }
    };
  }

  function parseStudentAssignment(text) {
    const assignment = JSON.parse(text);
    if (assignment.format !== "FlashTest Student Assignment" || assignment.version !== 1) {
      throw new Error("This is not a FlashTest student assignment package.");
    }
    return assignment;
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

  function importFlashQuizCsv(text) {
    const rows = parseCsv(text);
    if (!rows.length) throw new Error("The CSV file is empty.");
    const infoCard = rows[0][0]?.trim().toUpperCase() === "[INFO_CARD]";
    const usableRows = infoCard ? rows.slice(1) : rows;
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
    if (!questions.length) throw new Error("No valid multiple-choice questions were found in this CSV.");
    return questions;
  }

  function createResult(assignment, answers, timing) {
    return {
      format: "FlashTest Student Result",
      version: 1,
      resultId: id("result"),
      assignmentId: assignment.assignmentId,
      testId: assignment.test.id,
      student: assignment.student,
      submittedAt: new Date().toISOString(),
      answers,
      timing
    };
  }

  function parseResultCode(code) {
    if (!code.startsWith("FT1:")) throw new Error("This is not a FlashTest result code.");
    const result = decode(code.slice(4));
    if (result.format !== "FlashTest Student Result" || result.version !== 1) {
      throw new Error("This result code uses an unsupported format.");
    }
    return result;
  }

  function resultCode(result) { return `FT1:${encode(result)}`; }
  return { download, id, packageAssignment, parseStudentAssignment, importFlashQuizCsv, createResult, parseResultCode, resultCode, encoder, decoder };
})();