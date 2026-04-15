/* ============================================
   UTM Generator — Application Logic
   ============================================ */

(function () {
  'use strict';

  // ─── Default Settings ───
  const DEFAULTS = {
    lowercase: true,
    spaceChar: '-',
    autoDate: false,
    dateFormat: 'YYYY-MM',
    taxonomy: '',
    shortener: 'none',
    shortenerKey: '',
    shortenerEndpoint: '',
    sources: [
      'google', 'facebook', 'instagram', 'linkedin', 'twitter',
      'tiktok', 'youtube', 'newsletter', 'email-blast', 'bing',
      'reddit', 'pinterest', 'affiliate', 'partner', 'direct-mail'
    ],
    mediums: [
      'cpc', 'cpm', 'email', 'paid-social', 'organic-social',
      'affiliate', 'referral', 'display', 'retargeting', 'sms',
      'push', 'video', 'native', 'influencer', 'partnership'
    ]
  };

  // ─── State ───
  let settings = {};
  let history = [];
  let templates = [];
  let presets = [];
  let historyPage = 1;
  const HISTORY_PER_PAGE = 15;

  // ─── Init ───
  function init() {
    loadSettings();
    loadHistory();
    loadTemplates();
    loadPresets();
    bindEvents();
    populateDataLists();
    populatePresetDropdown();
    renderTemplates();
    renderHistory();
    applySettingsToUI();
  }

  // ─── Storage Helpers ───
  function loadSettings() {
    try {
      const saved = localStorage.getItem('utm_settings');
      settings = saved ? { ...DEFAULTS, ...JSON.parse(saved) } : { ...DEFAULTS };
    } catch {
      settings = { ...DEFAULTS };
    }
  }

  function saveSettings() {
    localStorage.setItem('utm_settings', JSON.stringify(settings));
  }

  function loadHistory() {
    try {
      history = JSON.parse(localStorage.getItem('utm_history') || '[]');
    } catch {
      history = [];
    }
  }

  function saveHistory() {
    localStorage.setItem('utm_history', JSON.stringify(history));
  }

  function loadTemplates() {
    try {
      templates = JSON.parse(localStorage.getItem('utm_templates') || '[]');
    } catch {
      templates = [];
    }
  }

  function saveTemplates() {
    localStorage.setItem('utm_templates', JSON.stringify(templates));
  }

  function loadPresets() {
    try {
      presets = JSON.parse(localStorage.getItem('utm_presets') || '[]');
    } catch {
      presets = [];
    }
  }

  function savePresets() {
    localStorage.setItem('utm_presets', JSON.stringify(presets));
  }

  // ─── DOM Refs ───
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ─── Tab Navigation ───
  function switchTab(tabName) {
    $$('.tab-content').forEach(el => el.classList.remove('active'));
    $$('.nav-btn').forEach(el => el.classList.remove('active'));
    const tab = $(`#tab-${tabName}`);
    if (tab) tab.classList.add('active');
    $$(`[data-tab="${tabName}"]`).forEach(el => el.classList.add('active'));
    // Close mobile nav
    $('#mobileNav').classList.remove('open');
  }

  // ─── Event Binding ───
  function bindEvents() {
    // Tab navigation
    $$('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Mobile menu
    $('#mobileMenuBtn').addEventListener('click', () => {
      $('#mobileNav').classList.toggle('open');
    });

    // Form inputs — live preview (text inputs)
    ['baseUrl', 'utmCampaign', 'utmContent', 'utmTerm'].forEach(id => {
      const el = $(`#${id}`);
      el.addEventListener('input', () => {
        formatInput(el, id);
        updateLivePreview();
        validateField(el, id);
      });
    });

    // Source/Medium dropdowns — show/hide "other" field + live preview
    ['utmSource', 'utmMedium'].forEach(id => {
      const sel = $(`#${id}`);
      const otherWrap = $(`#${id}OtherWrap`);
      const otherInput = $(`#${id}Other`);

      sel.addEventListener('change', () => {
        if (sel.value === 'other') {
          otherWrap.style.display = 'block';
          otherInput.focus();
        } else {
          otherWrap.style.display = 'none';
          otherInput.value = '';
        }
        updateLivePreview();
        validateField(sel, id);
      });

      otherInput.addEventListener('input', () => {
        formatInput(otherInput, id);
        updateLivePreview();
        validateField(sel, id);
      });
    });

    // Generate
    $('#utmForm').addEventListener('submit', (e) => {
      e.preventDefault();
      generate();
    });

    // Reset
    $('#resetBtn').addEventListener('click', () => {
      setTimeout(() => {
        $('#utmSourceOtherWrap').style.display = 'none';
        $('#utmMediumOtherWrap').style.display = 'none';
        updateLivePreview();
        $('#outputCard').style.display = 'none';
        $('#breakdownCard').style.display = 'none';
        $('#qrCard').style.display = 'none';
        $('#duplicateWarning').style.display = 'none';
        clearValidation();
      }, 10);
    });

    // Copy
    $('#copyBtn').addEventListener('click', copyUrl);

    // QR Code
    $('#qrBtn').addEventListener('click', generateQR);
    $('#downloadQrBtn').addEventListener('click', downloadQR);

    // Shorten
    $('#shortenBtn').addEventListener('click', shortenUrl);

    // Campaign helpers
    $('#appendDateBtn').addEventListener('click', appendDate);

    // Preview copy button
    $('#previewCopyBtn').addEventListener('click', () => {
      const url = buildUtmUrl();
      if (!url) return;
      navigator.clipboard.writeText(url).then(() => {
        const btn = $('#previewCopyBtn');
        btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
        toast('URL copied to clipboard!', 'success');
        setTimeout(() => {
          btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
        }, 2000);
      });
    });

    // Presets
    $('#presetSelect').addEventListener('change', applyPreset);
    $('#savePresetBtn').addEventListener('click', saveCurrentAsPreset);
    $('#managePresetsBtn').addEventListener('click', managePresets);

    // Bulk
    $('#bulkGenerateBtn').addEventListener('click', bulkGenerate);
    $('#downloadTemplateBtn').addEventListener('click', downloadBulkTemplate);
    $('#exportBulkBtn').addEventListener('click', exportBulkResults);
    $('#copyAllBulkBtn').addEventListener('click', copyAllBulk);
    $('#csvFileInput').addEventListener('change', handleCsvUpload);
    setupDragDrop();

    // Templates
    $('#templateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      createTemplate();
    });

    // History
    $('#historySearch').addEventListener('input', renderHistory);
    $('#historyDateFrom').addEventListener('change', renderHistory);
    $('#historyDateTo').addEventListener('change', renderHistory);
    $('#historyMediumFilter').addEventListener('change', renderHistory);
    $('#exportHistoryBtn').addEventListener('click', exportHistory);
    $('#clearHistoryBtn').addEventListener('click', clearHistory);

    // Settings
    $('#saveSettingsBtn').addEventListener('click', saveSettingsFromUI);
    $('#settingShortener').addEventListener('change', toggleShortenerFields);
    $('#exportSettingsBtn').addEventListener('click', exportSettingsFile);
    $('#importSettingsBtn').addEventListener('click', () => $('#importSettingsFile').click());
    $('#importSettingsFile').addEventListener('change', importSettingsFile);
    $('#resetSettingsBtn').addEventListener('click', resetSettings);

    // Modal
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalOverlay').addEventListener('click', (e) => {
      if (e.target === $('#modalOverlay')) closeModal();
    });
  }

  // ─── Input Formatting ───
  function formatInput(el, id) {
    if (id === 'baseUrl') return; // Don't format URL
    let val = el.value;
    if (settings.lowercase) {
      val = val.toLowerCase();
    }
    val = val.replace(/\s+/g, settings.spaceChar);
    // Block problematic characters
    val = val.replace(/[^a-zA-Z0-9\-_+.{}]/g, '');
    el.value = val;
  }

  // ─── Source/Medium Value Helpers ───
  // These handle the dropdown + "other" text field pattern
  function getSourceValue() {
    const sel = $('#utmSource').value;
    if (sel === 'other') return ($('#utmSourceOther').value || '').trim();
    return sel;
  }

  function getMediumValue() {
    const sel = $('#utmMedium').value;
    if (sel === 'other') return ($('#utmMediumOther').value || '').trim();
    return sel;
  }

  function setSourceValue(val) {
    const sel = $('#utmSource');
    const options = Array.from(sel.options).map(o => o.value);
    if (val && options.includes(val)) {
      sel.value = val;
      $('#utmSourceOtherWrap').style.display = 'none';
      $('#utmSourceOther').value = '';
    } else if (val) {
      sel.value = 'other';
      $('#utmSourceOtherWrap').style.display = 'block';
      $('#utmSourceOther').value = val;
    }
  }

  function setMediumValue(val) {
    const sel = $('#utmMedium');
    const options = Array.from(sel.options).map(o => o.value);
    if (val && options.includes(val)) {
      sel.value = val;
      $('#utmMediumOtherWrap').style.display = 'none';
      $('#utmMediumOther').value = '';
    } else if (val) {
      sel.value = 'other';
      $('#utmMediumOtherWrap').style.display = 'block';
      $('#utmMediumOther').value = val;
    }
  }

  // ─── Validation ───
  function validateField(el, id) {
    const errEl = $(`#${id}Error`);
    if (!errEl) return true;

    let valid = true;
    let msg = '';

    if (id === 'baseUrl') {
      if (!el.value.trim()) {
        msg = 'Base URL is required';
        valid = false;
      } else if (!isValidUrl(el.value.trim())) {
        msg = 'Enter a valid URL (e.g., https://example.com)';
        valid = false;
      }
    } else if (id === 'utmSource') {
      if (!getSourceValue()) {
        msg = 'Source is required';
        valid = false;
      }
    } else if (id === 'utmMedium') {
      if (!getMediumValue()) {
        msg = 'Medium is required';
        valid = false;
      }
    } else if (id === 'utmCampaign') {
      if (!el.value.trim()) {
        msg = 'Campaign is required';
        valid = false;
      }
    }

    errEl.textContent = msg;
    el.classList.toggle('invalid', !valid && el.value.length > 0);
    el.classList.toggle('valid', valid && el.value.length > 0);
    return valid;
  }

  function validateAll() {
    const fields = [
      [$('#baseUrl'), 'baseUrl'],
      [$('#utmSource'), 'utmSource'],
      [$('#utmMedium'), 'utmMedium'],
      [$('#utmCampaign'), 'utmCampaign']
    ];
    let allValid = true;
    fields.forEach(([el, id]) => {
      if (!validateField(el, id)) allValid = false;
    });
    return allValid;
  }

  function clearValidation() {
    $$('.error-msg').forEach(el => el.textContent = '');
    $$('input.invalid, input.valid').forEach(el => {
      el.classList.remove('invalid', 'valid');
    });
  }

  function isValidUrl(str) {
    try {
      const url = new URL(str);
      return ['http:', 'https:'].includes(url.protocol);
    } catch {
      return false;
    }
  }

  // ─── URL Generation ───
  function buildUtmUrl() {
    let base = $('#baseUrl').value.trim();
    if (!base) return '';

    const params = {};
    const source = getSourceValue();
    const medium = getMediumValue();
    const campaign = $('#utmCampaign').value.trim();
    const content = $('#utmContent').value.trim();
    const term = $('#utmTerm').value.trim();

    if (source) params.utm_source = source;
    if (medium) params.utm_medium = medium;
    if (campaign) {
      let campaignVal = campaign;
      if (settings.autoDate && !campaign.includes(getDateString())) {
        campaignVal += settings.spaceChar + getDateString();
      }
      params.utm_campaign = campaignVal;
    }
    if (content) params.utm_content = content;
    if (term) params.utm_term = term;

    if (Object.keys(params).length === 0) return base;

    // Parse base URL to avoid duplicate params
    let url;
    try {
      url = new URL(base);
    } catch {
      return base;
    }

    // Remove existing utm params
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(key => {
      url.searchParams.delete(key);
    });

    // Add new params
    Object.entries(params).forEach(([key, val]) => {
      url.searchParams.set(key, val);
    });

    return url.toString();
  }

  function buildUtmUrlFromData(data) {
    let base = data.base_url || data.baseUrl || '';
    if (!base) return '';

    try {
      const url = new URL(base);
      const paramMap = {
        utm_source: data.utm_source || data.source || '',
        utm_medium: data.utm_medium || data.medium || '',
        utm_campaign: data.utm_campaign || data.campaign || '',
        utm_content: data.utm_content || data.content || '',
        utm_term: data.utm_term || data.term || ''
      };

      Object.entries(paramMap).forEach(([key, val]) => {
        if (val) {
          let v = val.trim();
          if (settings.lowercase) v = v.toLowerCase();
          v = v.replace(/\s+/g, settings.spaceChar);
          url.searchParams.set(key, v);
        }
      });

      return url.toString();
    } catch {
      return '';
    }
  }

  // ─── Live Preview ───
  function updateLivePreview() {
    const preview = $('#livePreview');
    const url = buildUtmUrl();

    if (!$('#baseUrl').value.trim()) {
      preview.innerHTML = '<span class="placeholder-text">Fill in the form to see your UTM URL here...</span>';
      $('#breakdownCard').style.display = 'none';
      $('#previewCopyBtn').style.display = 'none';
      return;
    }

    $('#previewCopyBtn').style.display = 'inline-flex';

    // Syntax-highlighted preview
    try {
      const parsed = new URL(url);
      let html = `<span class="param-base">${escHtml(parsed.origin + parsed.pathname)}</span>`;

      const paramParts = [];
      parsed.searchParams.forEach((val, key) => {
        const colorClass = {
          utm_source: 'param-source',
          utm_medium: 'param-medium',
          utm_campaign: 'param-campaign',
          utm_content: 'param-content',
          utm_term: 'param-term'
        }[key] || 'param-base';

        paramParts.push(
          `<span class="param-key">${escHtml(key)}=</span><span class="${colorClass}">${escHtml(val)}</span>`
        );
      });

      if (paramParts.length > 0) {
        html += '?' + paramParts.join('&amp;');
      }

      preview.innerHTML = html;
    } catch {
      preview.textContent = url;
    }

    // Breakdown table
    updateBreakdown();
  }

  function updateBreakdown() {
    const source = getSourceValue();
    const medium = getMediumValue();
    const campaign = $('#utmCampaign').value.trim();
    const content = $('#utmContent').value.trim();
    const term = $('#utmTerm').value.trim();

    if (!source && !medium && !campaign) {
      $('#breakdownCard').style.display = 'none';
      return;
    }

    const rows = [];
    if (source) rows.push(['utm_source', source]);
    if (medium) rows.push(['utm_medium', medium]);
    if (campaign) {
      let c = campaign;
      if (settings.autoDate && !campaign.includes(getDateString())) {
        c += settings.spaceChar + getDateString();
      }
      rows.push(['utm_campaign', c]);
    }
    if (content) rows.push(['utm_content', content]);
    if (term) rows.push(['utm_term', term]);

    $('#breakdownBody').innerHTML = rows.map(([k, v]) =>
      `<tr><td>${escHtml(k)}</td><td>${escHtml(v)}</td></tr>`
    ).join('');

    $('#breakdownCard').style.display = 'block';
  }

  // ─── Generate ───
  function generate() {
    if (!validateAll()) {
      toast('Please fix the errors above', 'error');
      return;
    }

    const url = buildUtmUrl();
    if (!url) return;

    // Show output
    $('#outputUrl').textContent = url;
    $('#outputCard').style.display = 'block';

    // Check for duplicates
    checkDuplicate(url);

    // Save to history
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2),
      date: new Date().toISOString(),
      baseUrl: $('#baseUrl').value.trim(),
      source: getSourceValue(),
      medium: getMediumValue(),
      campaign: $('#utmCampaign').value.trim(),
      content: $('#utmContent').value.trim(),
      term: $('#utmTerm').value.trim(),
      url: url
    };

    history.unshift(entry);
    saveHistory();
    renderHistory();
    updateMediumFilter();

    toast('UTM URL generated successfully!', 'success');
  }

  // ─── Duplicate Detection ───
  function checkDuplicate(url) {
    const warning = $('#duplicateWarning');
    // Check campaign name duplicates
    const campaign = $('#utmCampaign').value.trim().toLowerCase();
    const source = getSourceValue().toLowerCase();
    const medium = getMediumValue().toLowerCase();

    const dup = history.find(h =>
      h.campaign.toLowerCase() === campaign &&
      h.source.toLowerCase() === source &&
      h.medium.toLowerCase() === medium
    );

    if (dup) {
      const date = new Date(dup.date).toLocaleDateString();
      $('#duplicateMsg').textContent = `Similar UTM combination found in history (${date}). Consider using unique campaign names.`;
      warning.style.display = 'flex';
    } else {
      warning.style.display = 'none';
    }
  }

  // ─── Copy ───
  function copyUrl() {
    const url = $('#outputUrl').textContent;
    if (!url) return;

    navigator.clipboard.writeText(url).then(() => {
      toast('URL copied to clipboard!', 'success');
      $('#copyBtn').innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
        Copied!
      `;
      setTimeout(() => {
        $('#copyBtn').innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copy URL
        `;
      }, 2000);
    }).catch(() => {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('URL copied!', 'success');
    });
  }

  // ─── QR Code ───
  function generateQR() {
    const url = $('#outputUrl').textContent;
    if (!url) return;

    const canvas = $('#qrCanvas');
    if (typeof QRCode !== 'undefined') {
      QRCode.toCanvas(canvas, url, {
        width: 200,
        margin: 2,
        color: { dark: '#1e293b', light: '#ffffff' }
      }, (err) => {
        if (err) {
          toast('QR generation failed. Check console.', 'error');
          console.error(err);
          return;
        }
        $('#qrCard').style.display = 'block';
      });
    } else {
      toast('QR library not loaded. Check your internet connection.', 'error');
    }
  }

  function downloadQR() {
    const canvas = $('#qrCanvas');
    const link = document.createElement('a');
    link.download = 'utm-qr-code.png';
    link.href = canvas.toDataURL();
    link.click();
    toast('QR code downloaded', 'success');
  }

  // ─── URL Shortening ───
  async function shortenUrl() {
    const url = $('#outputUrl').textContent;
    if (!url) return;

    if (settings.shortener === 'none') {
      toast('No URL shortener configured. Go to Settings to set one up.', 'warning');
      return;
    }

    const btn = $('#shortenBtn');
    btn.disabled = true;
    btn.textContent = 'Shortening...';

    try {
      let shortUrl = '';

      if (settings.shortener === 'bitly') {
        const resp = await fetch('https://api-ssl.bitly.com/v4/shorten', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${settings.shortenerKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ long_url: url })
        });
        const data = await resp.json();
        if (data.link) {
          shortUrl = data.link;
        } else {
          throw new Error(data.message || 'Bitly error');
        }
      } else if (settings.shortener === 'rebrandly') {
        const resp = await fetch('https://api.rebrandly.com/v1/links', {
          method: 'POST',
          headers: {
            'apikey': settings.shortenerKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ destination: url })
        });
        const data = await resp.json();
        if (data.shortUrl) {
          shortUrl = 'https://' + data.shortUrl;
        } else {
          throw new Error(data.message || 'Rebrandly error');
        }
      } else if (settings.shortener === 'custom') {
        const resp = await fetch(settings.shortenerEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url })
        });
        const data = await resp.json();
        shortUrl = data.short_url || data.shortUrl || data.link || data.url || '';
        if (!shortUrl) throw new Error('Custom shortener returned no URL');
      }

      if (shortUrl) {
        $('#outputUrl').textContent = shortUrl;
        toast(`Shortened: ${shortUrl}`, 'success');
      }
    } catch (err) {
      toast(`Shortening failed: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"/><path d="M10 14L21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
        Shorten
      `;
    }
  }

  // ─── Campaign Helpers ───
  function getDateString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');

    switch (settings.dateFormat) {
      case 'YYYY-MM-DD': return `${y}-${m}-${d}`;
      case 'YYYYMM': return `${y}${m}`;
      default: return `${y}-${m}`;
    }
  }

  function appendDate() {
    const el = $('#utmCampaign');
    const ds = getDateString();
    if (!el.value.includes(ds)) {
      el.value = el.value ? el.value + settings.spaceChar + ds : ds;
      updateLivePreview();
    }
  }

  // ─── Presets ───
  function populatePresetDropdown() {
    const sel = $('#presetSelect');
    sel.innerHTML = '<option value="">— None —</option>';
    presets.forEach((p, i) => {
      const opt = document.createElement('option');
      opt.value = i;
      opt.textContent = p.name;
      sel.appendChild(opt);
    });
  }

  function applyPreset() {
    const idx = parseInt($('#presetSelect').value);
    if (isNaN(idx) || !presets[idx]) return;

    const p = presets[idx];
    if (p.source) setSourceValue(p.source);
    if (p.medium) setMediumValue(p.medium);
    if (p.campaign) $('#utmCampaign').value = p.campaign;
    if (p.content) $('#utmContent').value = p.content;
    if (p.term) $('#utmTerm').value = p.term;
    updateLivePreview();
    toast(`Preset "${p.name}" applied`, 'success');
  }

  function saveCurrentAsPreset() {
    const source = getSourceValue();
    const medium = getMediumValue();

    if (!source && !medium) {
      toast('Fill in at least source or medium first', 'warning');
      return;
    }

    openModal(`
      <h3>Save as Preset</h3>
      <div class="form-group">
        <label>Preset Name</label>
        <input type="text" id="presetNameInput" placeholder="e.g., Google Ads CPC" value="${medium ? medium + ' - ' + source : source}">
      </div>
      <div class="form-actions">
        <button class="btn btn-primary" id="confirmSavePreset">Save</button>
        <button class="btn btn-secondary" onclick="document.querySelector('#modalOverlay').classList.remove('visible')">Cancel</button>
      </div>
    `);

    $('#confirmSavePreset').addEventListener('click', () => {
      const name = $('#presetNameInput').value.trim();
      if (!name) {
        toast('Enter a preset name', 'error');
        return;
      }

      presets.push({
        name,
        source: getSourceValue(),
        medium: getMediumValue(),
        campaign: $('#utmCampaign').value.trim(),
        content: $('#utmContent').value.trim(),
        term: $('#utmTerm').value.trim()
      });

      savePresets();
      populatePresetDropdown();
      closeModal();
      toast(`Preset "${name}" saved!`, 'success');
    });
  }

  function managePresets() {
    function renderPresetList() {
      if (presets.length === 0) {
        return '<p class="help-text" style="text-align:center;padding:1rem 0;">No saved presets yet.</p>';
      }
      return `<ul class="manage-presets-list">${
        presets.map((p, i) => `
          <li>
            <span class="preset-name">${escHtml(p.name)}</span>
            <span class="preset-meta">${[p.source, p.medium].filter(Boolean).join(' · ')}</span>
            <button class="btn btn-xs btn-danger" data-delete-preset="${i}">Delete</button>
          </li>
        `).join('')
      }</ul>`;
    }

    function bindDeleteBtns() {
      $('#presetListWrap').querySelectorAll('[data-delete-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.deletePreset);
          const name = presets[idx]?.name || 'Preset';
          presets.splice(idx, 1);
          savePresets();
          populatePresetDropdown();
          toast(`"${name}" deleted`, 'success');
          $('#presetListWrap').innerHTML = renderPresetList();
          bindDeleteBtns();
        });
      });
    }

    openModal(`
      <h3>Manage Presets</h3>
      <div id="presetListWrap">${renderPresetList()}</div>
      <div class="form-actions" style="margin-top:1rem;">
        <button class="btn btn-secondary" id="closeManagePresetsBtn">Close</button>
      </div>
    `);

    $('#closeManagePresetsBtn').addEventListener('click', closeModal);
    bindDeleteBtns();
  }

  // ─── DataLists ───
  // DataLists no longer needed — source/medium are now <select> dropdowns
  function populateDataLists() {
    // No-op: kept for compatibility with init() and settings save calls
  }

  // ─── Bulk Generation ───
  function parseCsv(text) {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];

    const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]/g, ''));
    const rows = [];

    for (let i = 1; i < lines.length; i++) {
      const vals = parseCSVLine(lines[i]);
      if (vals.length < headers.length) continue;

      const row = {};
      headers.forEach((h, idx) => {
        row[h] = (vals[idx] || '').trim().replace(/^['"]|['"]$/g, '');
      });
      rows.push(row);
    }

    return rows;
  }

  function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }

  function bulkGenerate() {
    let csvText = $('#bulkCsvInput').value.trim();

    if (!csvText) {
      toast('Paste CSV data or upload a file', 'error');
      return;
    }

    const rows = parseCsv(csvText);
    if (rows.length === 0) {
      toast('No valid rows found. Check your CSV format.', 'error');
      return;
    }

    const results = [];
    const errors = [];

    rows.forEach((row, i) => {
      const base = row.base_url || row.url || '';
      const source = row.utm_source || row.source || '';
      const medium = row.utm_medium || row.medium || '';
      const campaign = row.utm_campaign || row.campaign || '';

      if (!base || !isValidUrl(base)) {
        errors.push(`Row ${i + 1}: Invalid or missing base URL`);
        return;
      }
      if (!source || !medium || !campaign) {
        errors.push(`Row ${i + 1}: Missing required parameter (source, medium, or campaign)`);
        return;
      }

      const url = buildUtmUrlFromData(row);
      if (url) {
        results.push({
          index: i + 1,
          campaign,
          url,
          data: row
        });

        // Add to history
        history.unshift({
          id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2),
          date: new Date().toISOString(),
          baseUrl: base,
          source,
          medium,
          campaign,
          content: row.utm_content || row.content || '',
          term: row.utm_term || row.term || '',
          campaignId: '',
          url
        });
      }
    });

    if (errors.length > 0) {
      toast(`${errors.length} row(s) had errors. ${results.length} URLs generated.`, 'warning');
    } else {
      toast(`${results.length} UTM URLs generated successfully!`, 'success');
    }

    if (results.length > 0) {
      saveHistory();
      renderHistory();
      renderBulkResults(results);
    }
  }

  function renderBulkResults(results) {
    const tbody = $('#bulkTableBody');
    tbody.innerHTML = results.map(r => `
      <tr>
        <td>${r.index}</td>
        <td>${escHtml(r.campaign)}</td>
        <td class="url-cell" title="${escHtml(r.url)}">${escHtml(r.url)}</td>
        <td class="actions-cell">
          <button class="btn btn-xs btn-secondary" onclick="navigator.clipboard.writeText('${escJs(r.url)}')">Copy</button>
        </td>
      </tr>
    `).join('');

    $('#bulkCount').textContent = `(${results.length})`;
    $('#bulkResults').style.display = 'block';

    // Store for export
    window._bulkResults = results;
  }

  function handleCsvUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      $('#bulkCsvInput').value = ev.target.result;
      toast(`Loaded ${file.name}`, 'success');
    };
    reader.readAsText(file);
  }

  function setupDragDrop() {
    const zone = $('#csvDropZone');
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('drag-over');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      const file = e.dataTransfer.files[0];
      if (file && (file.name.endsWith('.csv') || file.name.endsWith('.tsv'))) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          $('#bulkCsvInput').value = ev.target.result;
          toast(`Loaded ${file.name}`, 'success');
        };
        reader.readAsText(file);
      } else {
        toast('Please drop a CSV or TSV file', 'error');
      }
    });
  }

  function downloadBulkTemplate() {
    const csv = 'base_url,utm_source,utm_medium,utm_campaign,utm_content,utm_term\nhttps://example.com/page,google,cpc,spring-sale-2026,banner-v1,running+shoes\nhttps://example.com/page,facebook,paid-social,spring-sale-2026,carousel,\nhttps://example.com/page,newsletter,email,spring-sale-2026,hero-cta,';
    downloadFile('utm-template.csv', csv, 'text/csv');
    toast('Template downloaded', 'success');
  }

  function exportBulkResults() {
    const results = window._bulkResults;
    if (!results || results.length === 0) return;

    const rows = ['index,campaign,url'];
    results.forEach(r => {
      rows.push(`${r.index},"${r.campaign}","${r.url}"`);
    });

    downloadFile('utm-bulk-results.csv', rows.join('\n'), 'text/csv');
    toast('Bulk results exported', 'success');
  }

  function copyAllBulk() {
    const results = window._bulkResults;
    if (!results || results.length === 0) return;

    const urls = results.map(r => r.url).join('\n');
    navigator.clipboard.writeText(urls).then(() => {
      toast('All URLs copied!', 'success');
    });
  }

  // ─── Templates ───
  function renderTemplates() {
    const grid = $('#templatesGrid');
    const empty = $('#templatesEmpty');

    if (templates.length === 0) {
      grid.innerHTML = '';
      empty.style.display = 'block';
      return;
    }

    empty.style.display = 'none';
    grid.innerHTML = templates.map((t, i) => `
      <div class="template-card">
        <h4>${escHtml(t.name)}</h4>
        ${t.channel ? `<span class="template-channel">${escHtml(t.channel)}</span>` : ''}
        <div class="template-params">
          ${t.source ? `<span>Source: ${escHtml(t.source)}</span>` : ''}
          ${t.medium ? `<span>Medium: ${escHtml(t.medium)}</span>` : ''}
          ${t.campaign ? `<span>Campaign: ${escHtml(t.campaign)}</span>` : ''}
          ${t.content ? `<span>Content: ${escHtml(t.content)}</span>` : ''}
        </div>
        <div class="template-actions">
          <button class="btn btn-xs btn-primary" data-tpl-use="${i}">Use</button>
          <button class="btn btn-xs btn-danger" data-tpl-delete="${i}">Delete</button>
        </div>
      </div>
    `).join('');

    // Bind use/delete
    grid.querySelectorAll('[data-tpl-use]').forEach(btn => {
      btn.addEventListener('click', () => useTemplate(parseInt(btn.dataset.tplUse)));
    });
    grid.querySelectorAll('[data-tpl-delete]').forEach(btn => {
      btn.addEventListener('click', () => deleteTemplate(parseInt(btn.dataset.tplDelete)));
    });
  }

  function createTemplate() {
    const name = $('#tplName').value.trim();
    if (!name) {
      toast('Template name is required', 'error');
      return;
    }

    templates.push({
      name,
      channel: $('#tplChannel').value,
      source: $('#tplSource').value.trim(),
      medium: $('#tplMedium').value.trim(),
      campaign: $('#tplCampaign').value.trim(),
      content: $('#tplContent').value.trim()
    });

    saveTemplates();
    renderTemplates();
    $('#templateForm').reset();
    toast(`Template "${name}" created!`, 'success');
  }

  function useTemplate(idx) {
    const t = templates[idx];
    if (!t) return;

    if (t.source) setSourceValue(t.source);
    if (t.medium) setMediumValue(t.medium);
    if (t.campaign) {
      let c = t.campaign.replace('{date}', getDateString());
      $('#utmCampaign').value = c;
    }
    if (t.content) $('#utmContent').value = t.content;

    switchTab('generator');
    updateLivePreview();
    toast(`Template "${t.name}" applied`, 'success');
  }

  function deleteTemplate(idx) {
    const name = templates[idx]?.name || 'Template';
    templates.splice(idx, 1);
    saveTemplates();
    renderTemplates();
    toast(`"${name}" deleted`, 'success');
  }

  // ─── History ───
  function renderHistory() {
    const tbody = $('#historyTableBody');
    const empty = $('#historyEmpty');
    const table = $('#historyTable');
    const search = ($('#historySearch').value || '').toLowerCase();
    const dateFrom = $('#historyDateFrom').value;
    const dateTo = $('#historyDateTo').value;
    const mediumFilter = $('#historyMediumFilter').value;

    let filtered = history.filter(h => {
      if (search) {
        const hay = `${h.campaign} ${h.source} ${h.medium} ${h.url} ${h.content}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (dateFrom) {
        if (h.date.slice(0, 10) < dateFrom) return false;
      }
      if (dateTo) {
        if (h.date.slice(0, 10) > dateTo) return false;
      }
      if (mediumFilter) {
        if (h.medium !== mediumFilter) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      table.style.display = 'none';
      empty.style.display = 'block';
      $('#historyPagination').innerHTML = '';
      return;
    }

    table.style.display = 'table';
    empty.style.display = 'none';

    // Pagination
    const totalPages = Math.ceil(filtered.length / HISTORY_PER_PAGE);
    if (historyPage > totalPages) historyPage = totalPages;
    const start = (historyPage - 1) * HISTORY_PER_PAGE;
    const page = filtered.slice(start, start + HISTORY_PER_PAGE);

    tbody.innerHTML = page.map(h => `
      <tr>
        <td>${new Date(h.date).toLocaleDateString()}</td>
        <td>${escHtml(h.campaign)}</td>
        <td>${escHtml(h.source)}</td>
        <td>${escHtml(h.medium)}</td>
        <td class="url-cell" title="${escHtml(h.url)}">${escHtml(h.url)}</td>
        <td class="actions-cell">
          <button class="btn btn-xs btn-secondary" data-copy-url="${escHtml(h.url)}">Copy</button>
          <button class="btn btn-xs btn-danger" data-delete-id="${h.id}">Del</button>
        </td>
      </tr>
    `).join('');

    // Bind actions
    tbody.querySelectorAll('[data-copy-url]').forEach(btn => {
      btn.addEventListener('click', () => {
        navigator.clipboard.writeText(btn.dataset.copyUrl);
        toast('Copied!', 'success');
      });
    });

    tbody.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        history = history.filter(h => h.id !== btn.dataset.deleteId);
        saveHistory();
        renderHistory();
        toast('Entry removed', 'success');
      });
    });

    // Pagination buttons
    renderPagination(totalPages);
    updateMediumFilter();
  }

  function renderPagination(totalPages) {
    const pag = $('#historyPagination');
    if (totalPages <= 1) {
      pag.innerHTML = '';
      return;
    }

    let html = '';
    for (let i = 1; i <= totalPages; i++) {
      html += `<button class="${i === historyPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
    }
    pag.innerHTML = html;

    pag.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        historyPage = parseInt(btn.dataset.page);
        renderHistory();
      });
    });
  }

  function updateMediumFilter() {
    const sel = $('#historyMediumFilter');
    const current = sel.value;
    const mediums = [...new Set(history.map(h => h.medium).filter(Boolean))].sort();

    sel.innerHTML = '<option value="">All Mediums</option>';
    mediums.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m;
      if (m === current) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function exportHistory() {
    if (history.length === 0) {
      toast('No history to export', 'warning');
      return;
    }

    const headers = ['date', 'base_url', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'full_url'];
    const rows = [headers.join(',')];

    history.forEach(h => {
      rows.push([
        h.date,
        `"${h.baseUrl}"`,
        `"${h.source}"`,
        `"${h.medium}"`,
        `"${h.campaign}"`,
        `"${h.content || ''}"`,
        `"${h.term || ''}"`,
        `"${h.url}"`
      ].join(','));
    });

    downloadFile('utm-history.csv', rows.join('\n'), 'text/csv');
    toast('History exported', 'success');
  }

  function clearHistory() {
    if (!confirm('Are you sure you want to clear all history? This cannot be undone.')) return;
    history = [];
    saveHistory();
    renderHistory();
    toast('History cleared', 'success');
  }

  // ─── Settings ───
  function applySettingsToUI() {
    $('#settingLowercase').checked = settings.lowercase;
    $('#settingSpaceChar').value = settings.spaceChar;
    $('#settingAutoDate').checked = settings.autoDate;
    $('#settingDateFormat').value = settings.dateFormat;
    $('#settingTaxonomy').value = settings.taxonomy || '';
    $('#settingShortener').value = settings.shortener;
    $('#settingShortenerKey').value = settings.shortenerKey || '';
    $('#settingShortenerEndpoint').value = settings.shortenerEndpoint || '';
    $('#settingSources').value = settings.sources.join('\n');
    $('#settingMediums').value = settings.mediums.join('\n');
    toggleShortenerFields();
  }

  function saveSettingsFromUI() {
    settings.lowercase = $('#settingLowercase').checked;
    settings.spaceChar = $('#settingSpaceChar').value;
    settings.autoDate = $('#settingAutoDate').checked;
    settings.dateFormat = $('#settingDateFormat').value;
    settings.taxonomy = $('#settingTaxonomy').value.trim();
    settings.shortener = $('#settingShortener').value;
    settings.shortenerKey = $('#settingShortenerKey').value.trim();
    settings.shortenerEndpoint = $('#settingShortenerEndpoint').value.trim();

    const sources = $('#settingSources').value.trim().split('\n').map(s => s.trim()).filter(Boolean);
    const mediums = $('#settingMediums').value.trim().split('\n').map(s => s.trim()).filter(Boolean);

    settings.sources = sources.length > 0 ? sources : DEFAULTS.sources;
    settings.mediums = mediums.length > 0 ? mediums : DEFAULTS.mediums;

    saveSettings();
    populateDataLists();
    toast('Settings saved!', 'success');
  }

  function toggleShortenerFields() {
    const val = $('#settingShortener').value;
    $('#shortenerApiKeyGroup').style.display = (val === 'bitly' || val === 'rebrandly') ? 'flex' : 'none';
    $('#shortenerCustomGroup').style.display = val === 'custom' ? 'flex' : 'none';
  }

  function exportSettingsFile() {
    const data = {
      settings,
      templates,
      presets
    };
    downloadFile('utm-generator-settings.json', JSON.stringify(data, null, 2), 'application/json');
    toast('Settings exported', 'success');
  }

  function importSettingsFile(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.settings) {
          settings = { ...DEFAULTS, ...data.settings };
          saveSettings();
          applySettingsToUI();
        }
        if (data.templates) {
          templates = data.templates;
          saveTemplates();
          renderTemplates();
        }
        if (data.presets) {
          presets = data.presets;
          savePresets();
          populatePresetDropdown();
        }
        populateDataLists();
        toast('Settings imported!', 'success');
      } catch {
        toast('Invalid settings file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function resetSettings() {
    if (!confirm('Reset all settings to defaults?')) return;
    settings = { ...DEFAULTS };
    saveSettings();
    applySettingsToUI();
    populateDataLists();
    toast('Settings reset to defaults', 'success');
  }

  // ─── Modal ───
  function openModal(html) {
    $('#modalBody').innerHTML = html;
    $('#modalOverlay').classList.add('visible');
  }

  function closeModal() {
    $('#modalOverlay').classList.remove('visible');
    $('#modalBody').innerHTML = '';
  }

  // ─── Toast ───
  function toast(msg, type = 'success') {
    const container = $('#toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // ─── Utilities ───
  function escHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escJs(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '\\"');
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ─── Start ───
  document.addEventListener('DOMContentLoaded', init);
})();
