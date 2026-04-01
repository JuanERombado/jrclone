const profileForm = document.getElementById('profileForm');
const settingsForm = document.getElementById('settingsForm');
const customAnswersEl = document.getElementById('customAnswers');
const labelAliasesEl = document.getElementById('labelAliases');
const saveButton = document.getElementById('saveAll');
const saveStatus = document.getElementById('saveStatus');

saveButton.addEventListener('click', saveAll);
document.addEventListener('DOMContentLoaded', loadState);

async function loadState() {
  const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  const profile = state?.profile || {};
  const basics = profile.basics || {};
  const work = profile.work || {};
  const settings = state?.settings || {};

  for (const [key, value] of Object.entries({ ...basics, ...work })) {
    const input = profileForm.elements.namedItem(key);
    if (input) input.value = value || '';
  }

  customAnswersEl.value = JSON.stringify(profile.customAnswers || {}, null, 2);
  labelAliasesEl.value = JSON.stringify(profile.labelAliases || {}, null, 2);

  for (const [key, value] of Object.entries(settings)) {
    const input = settingsForm.elements.namedItem(key);
    if (input && input.type === 'checkbox') {
      input.checked = Boolean(value);
    }
  }
}

async function saveAll(event) {
  event.preventDefault();
  saveStatus.textContent = 'Saving...';

  try {
    const profile = {
      basics: {
        firstName: value('firstName'),
        lastName: value('lastName'),
        fullName: value('fullName'),
        email: value('email'),
        phone: value('phone'),
        locationCity: value('locationCity'),
        locationState: value('locationState'),
        linkedin: value('linkedin'),
        portfolio: value('portfolio'),
        website: value('website'),
        visaStatus: value('visaStatus'),
        sponsorship: value('sponsorship'),
        remotePreference: value('remotePreference')
      },
      work: {
        currentTitle: value('currentTitle'),
        yearsExperience: value('yearsExperience'),
        desiredCompensation: value('desiredCompensation'),
        startDate: value('startDate')
      },
      customAnswers: JSON.parse(customAnswersEl.value || '{}'),
      labelAliases: JSON.parse(labelAliasesEl.value || '{}')
    };

    const settings = {
      autoScroll: checked('autoScroll'),
      highlightFilled: checked('highlightFilled'),
      allowSelects: checked('allowSelects'),
      allowCheckboxes: checked('allowCheckboxes'),
      dryRun: checked('dryRun')
    };

    await chrome.runtime.sendMessage({ type: 'SAVE_PROFILE', profile });
    await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', settings });
    saveStatus.textContent = 'Saved.';
  } catch (error) {
    saveStatus.textContent = `Save failed: ${error.message}`;
  }
}

function value(name) {
  return profileForm.elements.namedItem(name)?.value?.trim() || '';
}

function checked(name) {
  return Boolean(settingsForm.elements.namedItem(name)?.checked);
}
