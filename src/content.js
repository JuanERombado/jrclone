const INPUT_SELECTOR = [
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])'
].join(',');

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'RUN_AUTOFILL_ON_PAGE') {
    return;
  }

  runAutofill()
    .then((summary) => sendResponse({ ok: true, summary }))
    .catch((error) => sendResponse({ ok: false, error: error?.message || 'Autofill failed.' }));

  return true;
});

async function runAutofill() {
  const { profile, settings } = await chrome.storage.local.get(['profile', 'settings']);
  const fields = Array.from(document.querySelectorAll(INPUT_SELECTOR)).filter(isVisible);
  const summary = {
    pageTitle: document.title,
    totalFields: fields.length,
    filled: [],
    skipped: [],
    unknown: [],
    errors: []
  };

  for (const field of fields) {
    try {
      if (settings?.autoScroll) {
        field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await sleep(80);
      }

      const descriptor = describeField(field);
      if (!descriptor.labelText) {
        summary.skipped.push({ reason: 'No label context', descriptor });
        continue;
      }

      const answer = resolveAnswer(descriptor, profile);
      if (!answer) {
        summary.unknown.push({ descriptor, suggestedKey: suggestStorageKey(descriptor) });
        continue;
      }

      const fillResult = fillField(field, answer, settings);
      if (fillResult.ok) {
        summary.filled.push({ descriptor, valuePreview: fillResult.valuePreview });
      } else {
        summary.skipped.push({ reason: fillResult.reason, descriptor });
      }
    } catch (error) {
      summary.errors.push({
        label: getFieldLabel(field),
        message: error?.message || 'Unknown error'
      });
    }
  }

  return summary;
}

function resolveAnswer(descriptor, profile = {}) {
  const normalized = `${descriptor.labelText} ${descriptor.name} ${descriptor.placeholder}`.toLowerCase();
  const basics = profile.basics || {};
  const work = profile.work || {};
  const customAnswers = profile.customAnswers || {};
  const labelAliases = profile.labelAliases || {};

  for (const [alias, key] of Object.entries(labelAliases)) {
    if (normalized.includes(alias.toLowerCase()) && customAnswers[key]) {
      return customAnswers[key];
    }
  }

  const builtIns = [
    { patterns: ['first name', 'given name'], value: basics.firstName },
    { patterns: ['last name', 'family name', 'surname'], value: basics.lastName },
    { patterns: ['full name', 'legal name', 'name'], value: basics.fullName },
    { patterns: ['email', 'e-mail'], value: basics.email },
    { patterns: ['phone', 'mobile', 'telephone'], value: basics.phone },
    { patterns: ['city'], value: basics.locationCity },
    { patterns: ['state', 'province', 'region'], value: basics.locationState },
    { patterns: ['linkedin'], value: basics.linkedin },
    { patterns: ['portfolio'], value: basics.portfolio || basics.website },
    { patterns: ['website', 'personal site'], value: basics.website || basics.portfolio },
    { patterns: ['work authorization', 'authorized to work', 'legally authorized'], value: basics.visaStatus },
    { patterns: ['require sponsorship', 'sponsorship'], value: basics.sponsorship },
    { patterns: ['remote'], value: basics.remotePreference },
    { patterns: ['current title', 'job title', 'headline'], value: work.currentTitle },
    { patterns: ['years of experience', 'experience'], value: work.yearsExperience },
    { patterns: ['salary', 'compensation', 'pay'], value: work.desiredCompensation },
    { patterns: ['start date', 'available to start', 'availability'], value: work.startDate }
  ];

  for (const rule of builtIns) {
    if (rule.patterns.some((pattern) => normalized.includes(pattern)) && rule.value) {
      return rule.value;
    }
  }

  for (const [key, value] of Object.entries(customAnswers)) {
    if (normalized.includes(key.toLowerCase()) && value) {
      return value;
    }
  }

  return null;
}

function fillField(field, value, settings = {}) {
  const tag = field.tagName.toLowerCase();
  const type = (field.getAttribute('type') || '').toLowerCase();

  if ((tag === 'input' || tag === 'textarea') && ['checkbox', 'radio', 'file'].includes(type)) {
    if (!settings.allowCheckboxes) {
      return { ok: false, reason: 'Checkbox/radio filling disabled' };
    }
    return { ok: false, reason: `Unsupported field type: ${type}` };
  }

  if (tag === 'select') {
    if (!settings.allowSelects) {
      return { ok: false, reason: 'Select filling disabled' };
    }
    const option = Array.from(field.options).find((opt) =>
      opt.textContent?.trim().toLowerCase() === String(value).trim().toLowerCase() ||
      opt.value?.trim().toLowerCase() === String(value).trim().toLowerCase()
    );

    if (!option) {
      return { ok: false, reason: 'No matching select option' };
    }

    if (!settings.dryRun) {
      field.value = option.value;
      dispatchInputEvents(field);
    }

    highlight(field, settings.highlightFilled);
    return { ok: true, valuePreview: option.textContent?.trim() || option.value };
  }

  if (type === 'checkbox' || type === 'radio') {
    return { ok: false, reason: `Unsupported field type: ${type}` };
  }

  if (!settings.dryRun) {
    field.focus();
    field.value = String(value);
    dispatchInputEvents(field);
    field.blur();
  }

  highlight(field, settings.highlightFilled);
  return { ok: true, valuePreview: String(value).slice(0, 80) };
}

function dispatchInputEvents(field) {
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function describeField(field) {
  return {
    labelText: getFieldLabel(field),
    placeholder: field.getAttribute('placeholder') || '',
    name: field.getAttribute('name') || '',
    id: field.id || '',
    type: field.getAttribute('type') || field.tagName.toLowerCase(),
    required: field.required || field.getAttribute('aria-required') === 'true'
  };
}

function getFieldLabel(field) {
  const aria = field.getAttribute('aria-label');
  if (aria) return aria.trim();

  if (field.id) {
    const label = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (label?.innerText) return label.innerText.trim();
  }

  const wrappedLabel = field.closest('label');
  if (wrappedLabel?.innerText) return wrappedLabel.innerText.trim();

  const nearby = field.closest('[data-automation-id], [role="group"], .application-question, .formField, .field, .question');
  if (nearby?.innerText) {
    return nearby.innerText.split('\n').map((s) => s.trim()).filter(Boolean)[0] || '';
  }

  return field.getAttribute('placeholder') || field.getAttribute('name') || '';
}

function isVisible(el) {
  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
}

function highlight(field, enabled) {
  if (!enabled) return;
  field.style.outline = '2px solid #2ecc71';
  field.style.outlineOffset = '2px';
}

function suggestStorageKey(descriptor) {
  return descriptor.labelText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
