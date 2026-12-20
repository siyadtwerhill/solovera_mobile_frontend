import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import en from "./locales/en.json";
import mm from "./locales/mm.json";

const STORE_KEY = "app_language";
const SUPPORTED = ["en", "mm"];

const secureStoreDetector = {
  type: "languageDetector",
  async: true,
  init: () => {},
  detect: async (callback) => {
    try {
      const saved = await SecureStore.getItemAsync(STORE_KEY);
      const lng = SUPPORTED.includes(saved) ? saved : "en";
      callback ? callback(lng) : null;
      return lng;
    } catch {
      callback ? callback("en") : null;
      return "en";
    }
  },
  cacheUserLanguage: async (lng) => {
    try {
      await SecureStore.setItemAsync(STORE_KEY, lng);
    } catch {}
  },
};

i18n
  .use(secureStoreDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      mm: { translation: mm },
    },
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

export default i18n;
