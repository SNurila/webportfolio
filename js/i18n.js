export const SUPPORTED_LOCALES = Object.freeze(["en", "ru", "kk"]);

let activeLocale = "en";
let activeMessages = null;
let englishMessages = null;
let requestSequence = 0;

export function getMessage(messages, path) {
  return path.split(".").reduce((value, key) => value?.[key], messages);
}

export function getRequiredMessagePaths(documentRef = document) {
  const paths = new Set();
  documentRef.querySelectorAll("[data-i18n], [data-i18n-aria-label], [data-i18n-content], [data-i18n-alt], [data-i18n-placeholder]").forEach((element) => {
    [element.dataset.i18n, element.dataset.i18nAriaLabel, element.dataset.i18nContent, element.dataset.i18nAlt, element.dataset.i18nPlaceholder]
      .filter(Boolean)
      .forEach((path) => paths.add(path));
  });
  return [...paths];
}

export function validateLocaleMessages(messages, requiredPaths = [], reference = null) {
  if (!messages || typeof messages !== "object" || Array.isArray(messages)) return false;

  for (const path of requiredPaths) {
    const value = getMessage(messages, path);
    if (typeof value !== "string" || value.trim() === "") return false;
  }

  if (reference && !sameShape(messages, reference)) return false;
  return true;
}

function sameShape(left, right) {
  if (typeof left !== typeof right) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((item, index) => sameShape(item, right[index]));
  }
  if (left && right && typeof left === "object") {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    return leftKeys.length === rightKeys.length && leftKeys.every((key, index) => key === rightKeys[index] && sameShape(left[key], right[key]));
  }
  return typeof left === "string" && typeof right === "string";
}

function getStorage(windowRef = globalThis) {
  try {
    return windowRef.localStorage;
  } catch {
    return null;
  }
}

export function getPreferredLocale(search = globalThis.location?.search ?? "", storage = undefined) {
  const queryLocale = new URLSearchParams(search).get("lang");
  if (SUPPORTED_LOCALES.includes(queryLocale)) return queryLocale;

  try {
    const storedLocale = (storage === undefined ? getStorage() : storage)?.getItem("portfolio.locale");
    if (SUPPORTED_LOCALES.includes(storedLocale)) return storedLocale;
  } catch {
    // Storage can be disabled by browser policy; English remains the safe default.
  }
  return "en";
}

async function fetchLocale(locale, fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(`./locales/${locale}.json`, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Locale ${locale} is unavailable`);
  return response.json();
}

function applyMessages(locale, messages, documentRef = document) {
  documentRef.querySelectorAll("[data-i18n]").forEach((element) => {
    const value = getMessage(messages, element.dataset.i18n);
    if (typeof value === "string") element.textContent = value;
  });

  documentRef.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    const value = getMessage(messages, element.dataset.i18nAriaLabel);
    if (typeof value === "string") element.setAttribute("aria-label", value);
  });

  documentRef.querySelectorAll("[data-i18n-content]").forEach((element) => {
    const value = getMessage(messages, element.dataset.i18nContent);
    if (typeof value === "string") element.setAttribute("content", value);
  });

  documentRef.querySelectorAll("[data-i18n-alt]").forEach((element) => {
    const value = getMessage(messages, element.dataset.i18nAlt);
    if (typeof value === "string") element.setAttribute("alt", value);
  });

  documentRef.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    const value = getMessage(messages, element.dataset.i18nPlaceholder);
    if (typeof value === "string") element.setAttribute("placeholder", value);
  });

  syncLanguagePicker(documentRef, locale);
  documentRef.documentElement.lang = locale;
  activeLocale = locale;
  activeMessages = messages;
}

function syncLanguagePicker(documentRef, locale) {
  const currentLabel = documentRef.querySelector("#language-current");
  let selectedLabel = "";
  documentRef.querySelectorAll("[data-locale-choice]").forEach((button) => {
    const selected = button.dataset.localeChoice === locale;
    button.setAttribute("aria-pressed", String(selected));
    if (selected) selectedLabel = button.textContent.trim();
  });
  if (currentLabel && selectedLabel) currentLabel.textContent = selectedLabel;
}

function updateLanguageStatus(documentRef, key) {
  const status = documentRef.querySelector("#language-status");
  const message = getMessage(activeMessages, key);
  if (status && typeof message === "string") status.textContent = message;
}

function rememberLocale(locale, storage = undefined) {
  try {
    (storage === undefined ? getStorage() : storage)?.setItem("portfolio.locale", locale);
  } catch {
    // The in-memory and URL selection still work without persistent storage.
  }
}

function updateLocaleUrl(locale, windowRef = window) {
  try {
    const url = new URL(windowRef.location.href);
    url.searchParams.set("lang", locale);
    windowRef.history.replaceState(windowRef.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // URL persistence is a convenience; the active page language still changes.
  }
}

export async function initializeI18n({ documentRef = document, windowRef = window, fetchImpl = globalThis.fetch } = {}) {
  const requiredPaths = getRequiredMessagePaths(documentRef);
  try {
    const english = await fetchLocale("en", fetchImpl);
    if (!validateLocaleMessages(english, requiredPaths)) throw new Error("English locale does not match the page");
    englishMessages = english;
    applyMessages("en", english, documentRef);
  } catch {
    activeLocale = "en";
    activeMessages = null;
    syncLanguagePicker(documentRef, "en");
    documentRef.documentElement.lang = "en";
    return { locale: "en", loaded: false };
  }

  const preferredLocale = getPreferredLocale(windowRef.location.search, getStorage(windowRef));
  if (preferredLocale === "en") {
    updateLanguageStatus(documentRef, "ui.languageReady");
    return { locale: "en", loaded: true };
  }

  const loaded = await setLanguage(preferredLocale, { documentRef, windowRef, fetchImpl, updateUrl: false });
  if (!loaded) updateLanguageStatus(documentRef, "ui.languageError");
  return { locale: activeLocale, loaded: true };
}

export async function setLanguage(locale, { documentRef = document, windowRef = window, fetchImpl = globalThis.fetch, updateUrl = true } = {}) {
  if (!SUPPORTED_LOCALES.includes(locale)) return false;
  if (locale === activeLocale && activeMessages) return true;

  const requestId = ++requestSequence;
  try {
    const messages = await fetchLocale(locale, fetchImpl);
    const requiredPaths = getRequiredMessagePaths(documentRef);
    if (!validateLocaleMessages(messages, requiredPaths, englishMessages)) throw new Error(`Locale ${locale} is incomplete`);
    if (requestId !== requestSequence) return false;

    applyMessages(locale, messages, documentRef);
    rememberLocale(locale, getStorage(windowRef));
    if (updateUrl) updateLocaleUrl(locale, windowRef);
    updateLanguageStatus(documentRef, "ui.languageReady");
    return true;
  } catch {
    if (requestId === requestSequence) {
      syncLanguagePicker(documentRef, activeLocale);
      updateLanguageStatus(documentRef, "ui.languageError");
    }
    return false;
  }
}

export function getActiveLocale() {
  return activeLocale;
}

export function getActiveMessages() {
  return activeMessages;
}
