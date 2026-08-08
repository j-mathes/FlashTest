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
  return { download, id, packageAssignment, parseStudentAssignment, createResult, parseResultCode, resultCode, encoder, decoder };
})();