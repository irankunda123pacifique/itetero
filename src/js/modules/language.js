/* ==========================================================================
   Language Module - Wrapper for i18n
   ========================================================================== */

import { LanguageManager, initI18n } from '../utils/i18n.js?v=46';

let languageManager = null;

export async function initLanguage() {
  languageManager = new LanguageManager();
  initI18n(languageManager);
  return languageManager;
}

export function getLanguageManager() {
  return languageManager;
}

export { LanguageManager } from '../utils/i18n.js?v=46';