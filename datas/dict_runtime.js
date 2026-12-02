/* =====================================================================
 * Shared Offline Dictionary Runtime & Audio Helpers for "To Be" Unit
 * ===================================================================== */
(function () {
  if (window.__toBeDictInitialized) return;
  window.__toBeDictInitialized = true;

  // Ensure popup markup exists if not already present in the HTML
  function ensurePopupDOM() {
    if (document.getElementById("globalDictOverlay")) return;
    const overlay = document.createElement("div");
    overlay.id = "globalDictOverlay";
    overlay.className = "dict-modal-overlay";
    overlay.onclick = closeGlobalDict;

    const popup = document.createElement("div");
    popup.id = "globalDictPopup";
    popup.className = "dict-popup-card";
    popup.innerHTML = `
      <button class="dict-close-x" onclick="closeGlobalDict()" title="Đóng">✕</button>
      <div id="globalDictWord" class="dict-title">Word</div>
      <div id="globalDictType" class="dict-badge">(Từ loại)</div>
      <div id="globalDictPhonetic" class="dict-ipa">/Phát âm/</div>
      <div id="globalDictMeaning" class="dict-meaning">Nghĩa tiếng Việt</div>
      <div id="globalDictNote" class="dict-note" style="display:none;"></div>
      <div class="dict-actions">
        <button class="dict-btn btn-speak" onclick="speakCurrentDictWord()">🔊 Nghe từ</button>
        <button class="dict-btn btn-close" onclick="closeGlobalDict()">✖ Đóng</button>
      </div>
    `;
    document.body.appendChild(overlay);
    document.body.appendChild(popup);
  }

  let currentWordAudio = null;

  function cleanLookupKey(raw) {
    return String(raw || "")
      .replace(/[“”"«»()\[\]{}.,!?;:…—–]/g, "")
      .replace(/’/g, "'")
      .trim()
      .toLowerCase();
  }

  function lookupWord(rawWord) {
    const dict = window.TO_BE_DICTIONARY || {};
    const exact = cleanLookupKey(rawWord);
    if (!exact) return null;

    if (dict[exact]) return { key: exact, entry: dict[exact] };

    // Handle leading/trailing apostrophes or possessive 's
    const noApos = exact.replace(/^'+|'+$/g, "");
    if (dict[noApos]) return { key: noApos, entry: dict[noApos] };

    if (noApos.endsWith("'s")) {
      const base = noApos.slice(0, -2);
      if (dict[base]) return { key: base, entry: dict[base] };
    }
    if (noApos.endsWith("'re")) {
      const base = noApos.slice(0, -3);
      if (dict[noApos]) return { key: noApos, entry: dict[noApos] };
      if (dict[base]) return { key: base, entry: dict[base] };
    }
    if (noApos.endsWith("'m")) {
      const base = noApos.slice(0, -2);
      if (dict[noApos]) return { key: noApos, entry: dict[noApos] };
      if (dict[base]) return { key: base, entry: dict[base] };
    }
    if (noApos.endsWith("n't")) {
      if (dict[noApos]) return { key: noApos, entry: dict[noApos] };
    }
    return null;
  }

  function getSpeakControlValues() {
    const volSlider = document.getElementById("volumeSlider");
    const speedSlider = document.getElementById("speedSlider");
    return {
      volume: volSlider ? parseFloat(volSlider.value) : 1,
      rate: speedSlider ? parseFloat(speedSlider.value) : 0.9
    };
  }

  function speakTextWithBrowserTTS(text) {
    if (!text) return;
    const cleanText = String(text).replace(/[“”"]/g, "").trim();
    if (!cleanText) return;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = "en-US";
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(v => v.lang === "en-US" && /bella|samantha|aria|jenny|zira|google us english/i.test(v.name)) ||
        voices.find(v => v.lang === "en-US") ||
        voices.find(v => v.lang && v.lang.startsWith("en"));
      if (preferred) utter.voice = preferred;
      const { volume, rate } = getSpeakControlValues();
      utter.volume = isNaN(volume) ? 1 : volume;
      utter.rate = isNaN(rate) ? 0.9 : Math.max(0.5, Math.min(2, rate));
      window.speechSynthesis.speak(utter);
    }
  }

  window.speakEnglishWord = function (rawWord) {
    const clean = String(rawWord || "")
      .replace(/[“”"«»()\[\]{}.,!?;:…—–]/g, "")
      .replace(/’/g, "'")
      .trim();
    if (!clean) return;

    // If a dedicated Kokoro MP3 exists in WORD_AUDIO_MAP, use it first
    const wordMap = window.WORD_AUDIO_MAP || {};
    const lower = clean.toLowerCase();
    if (wordMap[lower]) {
      try {
        if (currentWordAudio) {
          currentWordAudio.pause();
          currentWordAudio.currentTime = 0;
        }
        currentWordAudio = new Audio(wordMap[lower]);
        const { volume, rate } = getSpeakControlValues();
        currentWordAudio.volume = isNaN(volume) ? 1 : volume;
        currentWordAudio.playbackRate = isNaN(rate) ? 1 : rate;
        currentWordAudio.play().catch(() => speakTextWithBrowserTTS(clean));
        return;
      } catch (e) {
        // Fallback to Web Speech API
      }
    }
    speakTextWithBrowserTTS(clean);
  };

  window.openGlobalDict = function (rawWord) {
    ensurePopupDOM();
    const displayWord = String(rawWord || "")
      .replace(/[“”"«»()\[\]{}.,!?;:…—–]/g, "")
      .trim();
    if (!displayWord) return;

    const found = lookupWord(displayWord);
    const wordEl = document.getElementById("globalDictWord");
    const typeEl = document.getElementById("globalDictType");
    const ipaEl = document.getElementById("globalDictPhonetic");
    const meaningEl = document.getElementById("globalDictMeaning");
    const noteEl = document.getElementById("globalDictNote");

    wordEl.textContent = displayWord;
    wordEl.dataset.speakText = displayWord;

    if (found && found.entry) {
      const e = found.entry;
      typeEl.textContent = e.type ? `(${e.type})` : "";
      ipaEl.textContent = e.phonetic || "";
      meaningEl.textContent = e.meaning || "";
      if (e.note) {
        noteEl.textContent = "💡 " + e.note;
        noteEl.style.display = "block";
      } else {
        noteEl.style.display = "none";
      }
    } else {
      typeEl.textContent = "";
      ipaEl.textContent = "";
      meaningEl.textContent = "Chưa có dữ liệu từ điển cho từ này.";
      noteEl.style.display = "none";
    }

    document.getElementById("globalDictOverlay").style.display = "block";
    document.getElementById("globalDictPopup").classList.add("show");
    window.speakEnglishWord(displayWord);
  };

  window.closeGlobalDict = function () {
    const ov = document.getElementById("globalDictOverlay");
    const pp = document.getElementById("globalDictPopup");
    if (ov) ov.style.display = "none";
    if (pp) pp.classList.remove("show");
  };

  window.speakCurrentDictWord = function () {
    const wordEl = document.getElementById("globalDictWord");
    if (!wordEl) return;
    const text = wordEl.dataset.speakText || wordEl.textContent;
    window.speakEnglishWord(text);
  };

  // Utility to wrap English sentence text into clickable .word spans
  window.wrapClickableWords = function (text) {
    return String(text)
      .split(/(\s+)/)
      .map(part => {
        if (!part || /^\s+$/.test(part)) return part;
        // Preserve leading/trailing punctuation outside clickable span if desired, or keep clean click
        const match = part.match(/^([“"'(]*)(.+?)([.,!?;:”"')]*)$/);
        if (!match) return `<span class="word" data-word="${part}">${part}</span>`;
        const [, lead, core, trail] = match;
        if (!/[a-zA-Z]/.test(core)) return part;
        const safeWord = core.replace(/"/g, "&quot;");
        return `${lead}<span class="word" data-word="${safeWord}">${core}</span>${trail}`;
      })
      .join("");
  };

  // Global delegated click handler for .word elements (unless suppressed or pen active)
  document.addEventListener("click", function (e) {
    const wordEl = e.target.closest(".word");
    if (!wordEl) return;
    if (window.penEnabled || window.isPenActive) return;
    if (wordEl.dataset.noDict === "1") return;
    // Allow sentence-scramble tiles to opt out when in assemble mode
    if (wordEl.closest("#word-bank") || wordEl.closest("#drop-area")) {
      if (!window.__scrambleDictMode) return;
    }
    e.stopPropagation();
    const w = wordEl.dataset.word || wordEl.textContent;
    window.openGlobalDict(w);
  });

  // Escape key closes dictionary popup
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      window.closeGlobalDict();
    }
  });
})();
