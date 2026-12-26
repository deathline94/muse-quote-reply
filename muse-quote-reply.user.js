// ==UserScript==
// @name         Muse.ai & Gemini Quote Selected Text & Partial Reply
// @namespace    https://github.com/deathline94
// @version      1.1.0
// @description  Quote reply for Muse.ai (Meta Muse) and Google Gemini (gemini.google.com): highlight/select any text in an AI chat response and click the floating Quote button to insert just that excerpt into your reply as a Markdown blockquote. Partial reply, multi-line & multiple quotes, dark/light themes, zero dependencies, no tracking.
// @author       deathline94
// @license      MIT
// @copyright    2026, deathline94 (https://github.com/deathline94)
// @homepageURL  https://github.com/deathline94/muse-quote-reply
// @supportURL   https://github.com/deathline94/muse-quote-reply/issues
// @icon         https://raw.githubusercontent.com/deathline94/muse-quote-reply/main/icon.svg
// @updateURL    https://raw.githubusercontent.com/deathline94/muse-quote-reply/main/muse-quote-reply.user.js
// @downloadURL  https://raw.githubusercontent.com/deathline94/muse-quote-reply/main/muse-quote-reply.user.js
// @compatible   firefox Violentmonkey (tested), Tampermonkey
// @match        https://muse.ai/*
// @match        https://*.muse.ai/*
// @match        https://gemini.google.com/*
// @run-at       document-idle
// @grant        none
// @tag          muse
// @tag          muse.ai
// @tag          gemini
// @tag          google-gemini
// @tag          quote-reply
// @tag          partial-reply
// @tag          ai-chat
// @tag          productivity
// ==/UserScript==

(() => {
  'use strict';

  const HOST_ID = 'muse-quote-reply-host';
  const EDITABLE_SELECTOR =
    'input, textarea, rich-textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const CHROME_SELECTOR =
    'nav, aside, [role="navigation"], [role="menu"], [role="menubar"], [role="listbox"], [role="tablist"], button, [role="button"], bard-sidenav, mat-sidenav';
  const COMPOSER_SELECTOR =
    'div[contenteditable="true"], [contenteditable="true"][role="textbox"], textarea';

  let hostEl = null;
  let shadowRoot = null;
  let quoteBtn = null;
  let labelEl = null;

  let pointerDown = false;
  let pendingState = null;
  let debounceTimer = null;
  let copiedTimer = null;
  let rafHandle = 0;

  const STYLES = `
    :host {
      all: initial;
    }
    .quote-btn {
      position: fixed;
      top: 0;
      left: 0;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 8px;
      font: 500 12.5px/1 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      letter-spacing: 0.01em;
      cursor: pointer;
      pointer-events: none;
      user-select: none;
      opacity: 0;
      transform: translateY(3px) scale(0.96);
      transition: opacity 120ms ease, transform 120ms ease, background-color 120ms ease, border-color 120ms ease;
      box-sizing: border-box;
      outline: none;
      -webkit-font-smoothing: antialiased;
    }
    .quote-btn.visible {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
    }
    .quote-btn.theme-dark {
      background: #1f2128;
      color: #f4f5f7;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42), 0 1px 3px rgba(0, 0, 0, 0.3);
    }
    .quote-btn.theme-dark:hover {
      background: #2b2e38;
      border-color: rgba(255, 255, 255, 0.24);
    }
    .quote-btn.theme-dark:active {
      background: #353946;
      transform: translateY(0) scale(0.97);
    }
    .quote-btn.theme-light {
      background: #ffffff;
      color: #16181d;
      border: 1px solid rgba(0, 0, 0, 0.12);
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14), 0 1px 3px rgba(0, 0, 0, 0.08);
    }
    .quote-btn.theme-light:hover {
      background: #f3f4f6;
      border-color: rgba(0, 0, 0, 0.2);
    }
    .quote-btn.theme-light:active {
      background: #e5e7eb;
      transform: translateY(0) scale(0.97);
    }
    .quote-btn svg {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
      display: block;
    }
    .quote-btn .label {
      white-space: nowrap;
    }
  `;

  function parseCssColor(colorStr) {
    if (!colorStr) return null;
    const match = colorStr.match(
      /rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)/i
    );
    if (!match) return null;
    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);
    const a = match[4] === undefined ? 1 : Number(match[4]);
    if (a === 0) return null;
    return { r, g, b, a };
  }

  function isDarkPage() {
    const candidates = [
      document.body,
      document.documentElement,
      document.querySelector('main, [role="main"]'),
    ];
    for (const el of candidates) {
      if (!el) continue;
      const bg = parseCssColor(getComputedStyle(el).backgroundColor);
      if (bg) {
        const luminance = (0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b) / 255;
        return luminance < 0.5;
      }
    }
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function createQuoteIcon() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute(
      'd',
      'M3.5 3.5A2.5 2.5 0 0 0 1 6v2.5A1.5 1.5 0 0 0 2.5 10h2v1.25c0 .97-.78 1.75-1.75 1.75H2.5a.75.75 0 0 0 0 1.5h.25A3.25 3.25 0 0 0 6 11.25V6a2.5 2.5 0 0 0-2.5-2.5Zm8 0A2.5 2.5 0 0 0 9 6v2.5A1.5 1.5 0 0 0 10.5 10h2v1.25c0 .97-.78 1.75-1.75 1.75h-.25a.75.75 0 0 0 0 1.5h.25A3.25 3.25 0 0 0 14 11.25V6a2.5 2.5 0 0 0-2.5-2.5Z'
    );
    svg.appendChild(path);
    return svg;
  }

  function ensureUI() {
    if (hostEl && hostEl.isConnected && quoteBtn) {
      return;
    }

    const existing = document.getElementById(HOST_ID);
    if (existing) {
      existing.remove();
    }

    hostEl = document.createElement('div');
    hostEl.id = HOST_ID;
    hostEl.style.position = 'fixed';
    hostEl.style.top = '0';
    hostEl.style.left = '0';
    hostEl.style.width = '0';
    hostEl.style.height = '0';
    hostEl.style.zIndex = '2147483647';
    hostEl.style.pointerEvents = 'none';

    shadowRoot = hostEl.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = STYLES;

    quoteBtn = document.createElement('button');
    quoteBtn.type = 'button';
    quoteBtn.className = 'quote-btn theme-dark';
    quoteBtn.setAttribute('aria-label', 'Quote selected text');

    labelEl = document.createElement('span');
    labelEl.className = 'label';
    labelEl.textContent = 'Quote';

    quoteBtn.appendChild(createQuoteIcon());
    quoteBtn.appendChild(labelEl);

    // Keep text selection intact when the user presses down on the Quote pill.
    quoteBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    quoteBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleQuoteClick();
    });

    shadowRoot.appendChild(styleEl);
    shadowRoot.appendChild(quoteBtn);

    const mountRoot = document.documentElement || document.body;
    if (mountRoot) {
      mountRoot.appendChild(hostEl);
    }
  }

  function updateThemeClass() {
    if (!quoteBtn) return;
    if (isDarkPage()) {
      quoteBtn.classList.add('theme-dark');
      quoteBtn.classList.remove('theme-light');
    } else {
      quoteBtn.classList.add('theme-light');
      quoteBtn.classList.remove('theme-dark');
    }
  }

  function hideButton() {
    if (quoteBtn) {
      quoteBtn.classList.remove('visible');
    }
    pendingState = null;
  }

  function isInsideHost(node) {
    if (!hostEl || !node) return false;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!el) return false;
    if (hostEl.contains(el)) return true;
    const root = el.getRootNode && el.getRootNode();
    return Boolean(root && root === shadowRoot);
  }

  function closestEl(node) {
    if (!node) return null;
    return node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  }

  function collectComposerCandidates() {
    const found = new Set();
    document.querySelectorAll(COMPOSER_SELECTOR).forEach((el) => found.add(el));

    if (found.size === 0) {
      const all = document.querySelectorAll('*');
      for (const el of all) {
        if (el.shadowRoot) {
          el.shadowRoot.querySelectorAll(COMPOSER_SELECTOR).forEach((inner) => found.add(inner));
        }
      }
    }
    return Array.from(found);
  }

  function findComposer() {
    const candidates = collectComposerCandidates();
    let best = null;
    let bestScore = -Infinity;
    let bestBottom = -Infinity;
    let bestWidth = -Infinity;

    for (const el of candidates) {
      if (!el.isConnected) continue;
      if (isInsideHost(el)) continue;
      if (el.disabled || el.readOnly) continue;
      if (el.getAttribute('aria-disabled') === 'true' || el.getAttribute('aria-hidden') === 'true') {
        continue;
      }
      if (el.closest('nav, aside, [role="navigation"], bard-sidenav, mat-sidenav')) continue;

      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        if (el.type === 'search') continue;
      }
      const labelText = `${el.getAttribute('aria-label') || ''} ${el.getAttribute('placeholder') || ''}`;
      if (/\bsearch\b/i.test(labelText)) continue;

      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;

      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 18) continue;

      let score = 0;
      if (el.hasAttribute('data-lexical-editor') || el.classList.contains('ql-editor')) score += 5;
      if (el.getAttribute('role') === 'textbox' || el.tagName === 'TEXTAREA') score += 3;
      if (rect.bottom > window.innerHeight * 0.45) score += 4;
      if (el.closest('main, [role="main"], form')) score += 2;

      if (
        score > bestScore ||
        (score === bestScore && rect.bottom > bestBottom) ||
        (score === bestScore && rect.bottom === bestBottom && rect.width > bestWidth)
      ) {
        best = el;
        bestScore = score;
        bestBottom = rect.bottom;
        bestWidth = rect.width;
      }
    }

    return best;
  }

  function getSelectionRect(range) {
    const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
    if (rects.length > 0) {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const r of rects) {
        if (r.left < left) left = r.left;
        if (r.top < top) top = r.top;
        if (r.right > right) right = r.right;
        if (r.bottom > bottom) bottom = r.bottom;
      }
      return {
        left,
        top,
        right,
        bottom,
        width: right - left,
        height: bottom - top,
      };
    }
    return range.getBoundingClientRect();
  }

  function isExcludedElement(el, composer, composerForm) {
    if (!el) return true;
    if (isInsideHost(el)) return true;
    if (composer.contains(el)) return true;
    if (composerForm && composerForm.contains(el)) return true;
    if (el.closest(EDITABLE_SELECTOR)) return true;
    if (el.closest(CHROME_SELECTOR)) return true;
    return false;
  }

  function getValidSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;

    const text = sel.toString();
    if (!text || !text.trim()) return null;

    const composer = findComposer();
    if (!composer) return null;

    const range = sel.getRangeAt(0);
    const anchorEl = closestEl(sel.anchorNode);
    const focusEl = closestEl(sel.focusNode);
    const commonEl = closestEl(range.commonAncestorContainer);
    if (!anchorEl || !focusEl || !commonEl) return null;

    const composerContainer = composer.closest('form, input-area-v2, rich-textarea');
    if (
      isExcludedElement(anchorEl, composer, composerContainer) ||
      isExcludedElement(focusEl, composer, composerContainer) ||
      isExcludedElement(commonEl, composer, composerContainer)
    ) {
      return null;
    }

    const mainEl = composer.closest('main, [role="main"]');
    if (mainEl && !mainEl.contains(commonEl)) {
      return null;
    }

    const selRect = getSelectionRect(range);
    if (!selRect || (selRect.width === 0 && selRect.height === 0)) return null;
    if (selRect.bottom < 0 || selRect.top > window.innerHeight) return null;

    const composerRect = composer.getBoundingClientRect();
    if (selRect.top >= composerRect.top) return null;

    if (!mainEl) {
      const overlapsColumn =
        selRect.right > composerRect.left - 160 && selRect.left < composerRect.right + 160;
      if (!overlapsColumn) return null;
    }

    return { text, rect: selRect, composer };
  }

  function positionButton(selRect) {
    ensureUI();
    updateThemeClass();

    const btnRect = quoteBtn.getBoundingClientRect();
    const btnW = btnRect.width || 72;
    const btnH = btnRect.height || 28;
    const margin = 8;

    let top = selRect.top - btnH - margin;
    if (top < margin) {
      top = selRect.bottom + margin;
    }

    let left = selRect.left + selRect.width / 2 - btnW / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - btnW - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - btnH - margin));

    quoteBtn.style.left = `${Math.round(left)}px`;
    quoteBtn.style.top = `${Math.round(top)}px`;
    quoteBtn.classList.add('visible');
  }

  function evaluateAndRender() {
    const state = getValidSelection();
    if (!state) {
      hideButton();
      return;
    }
    pendingState = state;
    positionButton(state.rect);
  }

  function scheduleEvaluation(delayMs) {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      evaluateAndRender();
    }, delayMs);
  }

  function formatQuote(rawText, existingText) {
    const normalized = rawText
      .replace(/\r\n?/g, '\n')
      .trim()
      .replace(/\n{3,}/g, '\n\n');

    const lines = normalized.split('\n');
    const quotedBody = lines
      .map((line) => (line.trim() ? `> ${line}` : '>'))
      .join('\n');
    const quotedBlock = `${quotedBody}\n\n`;

    let prefix = '';
    if (existingText && existingText.trim()) {
      if (/\n[ \t]*\n$/.test(existingText)) {
        prefix = '';
      } else if (/\n$/.test(existingText)) {
        prefix = '\n';
      } else {
        prefix = '\n\n';
      }
    }

    return `${prefix}${quotedBlock}`;
  }

  function getEditableText(el) {
    const raw = (el.innerText || el.textContent || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ');
    return raw.trim() ? raw : '';
  }

  function findDeepestLastTextNode(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let last = null;
    let node = walker.nextNode();
    while (node) {
      last = node;
      node = walker.nextNode();
    }
    return last;
  }

  function placeCaretAtEnd(el) {
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;

    const range = document.createRange();
    const lastChild = el.lastElementChild;

    if (lastChild && !lastChild.textContent) {
      range.setStart(lastChild, 0);
      range.collapse(true);
    } else if (el.lastChild && el.lastChild.nodeName === 'BR') {
      range.setStart(el, el.childNodes.length);
      range.collapse(true);
    } else {
      const lastText = findDeepestLastTextNode(el);
      if (lastText) {
        range.setStart(lastText, lastText.length);
        range.collapse(true);
      } else {
        range.selectNodeContents(el);
        range.collapse(false);
      }
    }

    sel.removeAllRanges();
    sel.addRange(range);
  }

  function dispatchInputEvent(target, data) {
    try {
      target.dispatchEvent(
        new InputEvent('input', {
          bubbles: true,
          inputType: 'insertText',
          data,
        })
      );
    } catch (_) {
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function insertIntoTextControl(composer, rawText) {
    const existing = composer.value || '';
    const addition = formatQuote(rawText, existing);
    const next = existing.trim() ? existing + addition : addition;

    composer.focus();
    const proto =
      composer.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && typeof descriptor.set === 'function') {
      descriptor.set.call(composer, next);
    } else {
      composer.value = next;
    }

    composer.selectionStart = next.length;
    composer.selectionEnd = next.length;
    dispatchInputEvent(composer, addition);
    return true;
  }

  function execInsertLines(text) {
    const lines = text.split('\n');
    let anyInserted = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i]) {
        if (document.execCommand('insertText', false, lines[i])) {
          anyInserted = true;
        }
      }
      if (i < lines.length - 1) {
        if (
          document.execCommand('insertParagraph', false) ||
          document.execCommand('insertLineBreak', false)
        ) {
          anyInserted = true;
        }
      }
    }
    return anyInserted;
  }

  function finishContentEditableFallback(composer, addition, beforeNorm) {
    // Strategy 2: Native browser line-by-line insertText + insertParagraph (preserves newlines in Quill/contenteditable and undo stack).
    placeCaretAtEnd(composer);
    try {
      if (execInsertLines(addition)) {
        if (getEditableText(composer).trim() !== beforeNorm) {
          placeCaretAtEnd(composer);
          return true;
        }
      }
    } catch (_) {
      // Fall through to manual DOM insertion.
    }

    // Strategy 3: Direct text node insertion + synthetic input event.
    placeCaretAtEnd(composer);
    const sel = window.getSelection();
    const textNode = document.createTextNode(addition);
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      range.deleteContents();
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      composer.appendChild(textNode);
    }
    dispatchInputEvent(composer, addition);
    placeCaretAtEnd(composer);
    return true;
  }

  function insertIntoContentEditable(composer, rawText) {
    const existing = getEditableText(composer);
    const addition = formatQuote(rawText, existing);
    const beforeNorm = existing.trim();

    placeCaretAtEnd(composer);

    // Strategy 1: Lexical / Slate / ProseMirror beforeinput (insertFromPaste) with DataTransfer.
    // Note: Firefox strips clipboardData on synthetic ClipboardEvent('paste'), whereas beforeinput preserves DataTransfer.
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', addition);
      const bi = new InputEvent('beforeinput', {
        inputType: 'insertFromPaste',
        data: addition,
        dataTransfer: dt,
        bubbles: true,
        cancelable: true,
      });
      composer.dispatchEvent(bi);
      if (getEditableText(composer).trim() !== beforeNorm) {
        placeCaretAtEnd(composer);
        return true;
      }
      if (bi.defaultPrevented) {
        Promise.resolve().then(() => {
          if (getEditableText(composer).trim() !== beforeNorm) {
            placeCaretAtEnd(composer);
          } else {
            finishContentEditableFallback(composer, addition, beforeNorm);
          }
        });
        return true;
      }
    } catch (_) {
      // Fall through to execCommand/DOM fallback when InputEvent/DataTransfer is restricted.
    }

    return finishContentEditableFallback(composer, addition, beforeNorm);
  }

  function insertIntoComposer(composer, rawText) {
    const rect = composer.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      composer.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    if (composer.tagName === 'TEXTAREA' || composer.tagName === 'INPUT') {
      return insertIntoTextControl(composer, rawText);
    }
    return insertIntoContentEditable(composer, rawText);
  }

  function flashCopiedAndHide() {
    if (!labelEl || !quoteBtn) return;
    if (copiedTimer !== null) {
      clearTimeout(copiedTimer);
    }
    labelEl.textContent = 'Copied';
    copiedTimer = setTimeout(() => {
      copiedTimer = null;
      if (labelEl) labelEl.textContent = 'Quote';
      hideButton();
    }, 900);
  }

  function handleQuoteClick() {
    const state = getValidSelection() || pendingState;
    if (!state || !state.text || !state.text.trim()) {
      hideButton();
      return;
    }

    const composer =
      state.composer && state.composer.isConnected ? state.composer : findComposer();

    if (composer) {
      insertIntoComposer(composer, state.text);
      hideButton();
      return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(formatQuote(state.text, '')).then(
        () => flashCopiedAndHide(),
        () => hideButton()
      );
    } else {
      hideButton();
    }
  }

  function attachListeners() {
    document.addEventListener(
      'mousedown',
      (e) => {
        if (isInsideHost(e.target)) return;
        pointerDown = true;
        hideButton();
      },
      true
    );

    document.addEventListener(
      'mouseup',
      (e) => {
        if (isInsideHost(e.target)) return;
        pointerDown = false;
        scheduleEvaluation(15);
      },
      true
    );

    document.addEventListener(
      'keyup',
      (e) => {
        if (e.key === 'Escape') {
          if (debounceTimer !== null) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
          }
          hideButton();
          return;
        }
        scheduleEvaluation(20);
      },
      true
    );

    document.addEventListener('selectionchange', () => {
      if (pointerDown) return;
      scheduleEvaluation(80);
    });

    const handleViewportChange = () => {
      if (!quoteBtn || !quoteBtn.classList.contains('visible')) return;
      if (rafHandle) return;
      rafHandle = requestAnimationFrame(() => {
        rafHandle = 0;
        evaluateAndRender();
      });
    };

    window.addEventListener('scroll', handleViewportChange, { capture: true, passive: true });
    window.addEventListener('resize', handleViewportChange, { passive: true });
  }

  ensureUI();
  attachListeners();
})();
