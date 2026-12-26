// Web Speech API, created exactly once per listening session.
// The browser stops recognition on its own after a pause, so we restart it at
// most 3 times with a 1.2 second delay. On "not-allowed" we stop for good and
// tell the person to allow the microphone — never retry in a loop.

export function startListening({ onFinal, onPartial, onNotice }) {
  const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

  if (!Recognition) {
    onNotice("This browser has no speech recognition. Use the text box below — it always works.");
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;

  let stopped = false;
  let restarts = 0;

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript?.trim() || "";
      if (result.isFinal) {
        if (text) onFinal(text);
      } else {
        interim += `${text} `;
      }
    }
    onPartial?.(interim.trim());
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      stopped = true;
      onNotice("Microphone blocked — allow it in the address bar.");
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
    }
  };

  recognition.onend = () => {
    if (stopped) return;
    if (restarts >= 3) {
      onNotice("Speech stopped after 3 restarts. Type it below instead.");
      return;
    }
    restarts += 1;
    setTimeout(() => {
      if (stopped) return;
      try {
        recognition.start();
      } catch {
        onNotice("Speech could not restart. Type it below instead.");
      }
    }, 1200);
  };

  try {
    recognition.start();
  } catch {
    onNotice("Speech could not start. Type it below instead.");
    return null;
  }

  return {
    stop() {
      stopped = true;
      try {
        recognition.stop();
      } catch {
        /* already stopped */
      }
    },
  };
}