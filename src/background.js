chrome.runtime.onInstalled.addListener(async () => {
  const defaults = {
    profile: {
      basics: {
        firstName: "Juan",
        lastName: "Rombado",
        fullName: "Juan Rombado",
        email: "juanedrom@gmail.com",
        phone: "",
        locationCity: "Richmond",
        locationState: "TX",
        linkedin: "",
        portfolio: "",
        website: "",
        visaStatus: "Authorized to work in the United States",
        sponsorship: "No",
        remotePreference: "Remote or hybrid"
      },
      work: {
        currentTitle: "Cybersecurity Analyst",
        yearsExperience: "5+",
        desiredCompensation: "",
        startDate: "Two weeks notice"
      },
      documents: {
        resumeFileName: "",
        coverLetterTemplate: ""
      },
      customAnswers: {},
      labelAliases: {}
    },
    settings: {
      autoScroll: true,
      highlightFilled: true,
      allowSelects: true,
      allowCheckboxes: true,
      dryRun: false
    },
    lastRun: null
  };

  const existing = await chrome.storage.local.get(["profile", "settings", "lastRun"]);
  if (!existing.profile && !existing.settings && !existing.lastRun) {
    await chrome.storage.local.set(defaults);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "RUN_AUTOFILL") {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const [tab] = tabs;
      if (!tab?.id) {
        sendResponse({ ok: false, error: "No active tab found." });
        return;
      }

      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          type: "RUN_AUTOFILL_ON_PAGE"
        });
        if (response?.ok) {
          await chrome.storage.local.set({
            lastRun: {
              ...response.summary,
              ranAt: new Date().toISOString(),
              url: tab.url || ""
            }
          });
        }
        sendResponse(response);
      } catch (error) {
        sendResponse({
          ok: false,
          error: error?.message || "Failed to run autofill on page. Reload the tab and try again."
        });
      }
    });

    return true;
  }

  if (message?.type === "GET_STATE") {
    chrome.storage.local.get(["profile", "settings", "lastRun"]).then(sendResponse);
    return true;
  }

  if (message?.type === "SAVE_PROFILE") {
    chrome.storage.local.set({ profile: message.profile }).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message?.type === "SAVE_SETTINGS") {
    chrome.storage.local.set({ settings: message.settings }).then(() => sendResponse({ ok: true }));
    return true;
  }
});
