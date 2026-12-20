# Language Switcher for Solvera Retail Mobile

Port of the web app's language dropdown (`shopPilot/src/components/LanguageSwitcher.jsx`)
to React Native. Adds English/Myanmar (မြန်မာ) switching with the existing
`en.json` / `mm.json` translations from the web app.

## What changes vs web

| Web | Mobile |
|---|---|
| `<select>` dropdown | Modal picker (RN has no `<select>`) |
| `i18next-browser-languagedetector` (localStorage) | Custom detector using `expo-secure-store` (already installed) |
| `react-i18next` | Same — works in RN unchanged |

## Step 1 — Install packages

```bash
cd solvera-retail-mobile
npm i i18next react-i18next
```

(`expo-secure-store` is already in `package.json` — no install needed.)

## Step 2 — Copy the locale files

The web app already has complete translations. Copy them into the mobile app:

```bash
mkdir -p src/i18n/locales
cp ../shopPilot/src/i18n/locales/en.json src/i18n/locales/en.json
cp ../shopPilot/src/i18n/locales/mm.json src/i18n/locales/mm.json
```

(Adjust the source path if your folders differ.)

## Step 3 — Create `src/i18n/index.js`

i18next init + a custom language detector that persists the choice in
SecureStore (the browser detector doesn't exist in React Native):

```js
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';
import en from './locales/en.json';
import mm from './locales/mm.json';

const STORE_KEY = 'app_language';

const secureStoreDetector = {
  name: 'secureStore',
  lookup: async () => {
    try {
      return await SecureStore.getItemAsync(STORE_KEY);
    } catch {
      return null;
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
    fallbackLng: 'en',
    lng: 'en',
    interpolation: { escapeValue: false }, // RN doesn't need HTML escaping
    detection: {
      order: ['secureStore'],
      caches: ['secureStore'],
    },
  });

export default i18n;
```

## Step 4 — Create `src/components/LanguageSwitcher.js`

Modal picker styled with the app's theme tokens (light/dark aware):

```jsx
import { useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Check, Languages } from "lucide-react-native";
import { fontFamily, useTheme } from "../theme";

const LANGUAGES = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "mm", name: "မြန်မာ", flag: "🇲🇲" },
];

export default function LanguageSwitcher() {
  const theme = useTheme();
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  const text = (size = 13, color = theme.text, family = fontFamily.medium) => ({
    color,
    fontSize: size,
    fontFamily: family,
  });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change language"
        onPress={() => setOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.field,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 11,
        }}
      >
        <Languages size={16} color={theme.muted} />
        <Text style={text()}>{current.flag} {current.name}</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,.45)", justifyContent: "center", padding: 24 }}
          onPress={() => setOpen(false)}
        >
          <View style={{ backgroundColor: theme.surface, borderRadius: 16, padding: 8 }}>
            <Text style={[text(12, theme.muted, fontFamily.semibold), { paddingHorizontal: 12, paddingVertical: 8 }]}>
              {t("settings.language")}
            </Text>
            {LANGUAGES.map((lang) => (
              <Pressable
                key={lang.code}
                onPress={() => {
                  i18n.changeLanguage(lang.code);
                  setOpen(false);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  borderRadius: 10,
                }}
              >
                <Text style={text()}>{lang.flag} {lang.name}</Text>
                {i18n.language === lang.code ? <Check size={18} color={theme.primary} /> : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}
```

## Step 5 — Initialize i18n at app start

In `app/_layout.js`, add near the other imports at the top:

```js
import "../src/i18n";
```

This must run once before any screen renders so `useTranslation` has resources.

## Step 6 — Place the switcher

On the profile or settings screen (e.g. `app/(app)/(tabs)/profile.js`):

```jsx
import LanguageSwitcher from "../../../src/components/LanguageSwitcher";

// inside the screen's JSX, e.g. in a settings card:
<LanguageSwitcher />
```

## Step 7 — Translate screens gradually

In any component:

```jsx
import { useTranslation } from "react-i18next";

const { t } = useTranslation();
// ...
<Text>{t("common.save")}</Text>
<Text>{t("settings.language")}</Text>
```

Available key groups live in `src/i18n/locales/en.json` — browse it for what
exists (`common.*`, `settings.*`, etc.). Missing keys fall back to English.

## Testing checklist

- [ ] `npm i` completes without errors
- [ ] App starts; language choice survives a full app restart (SecureStore)
- [ ] Switching to မြန်မာ updates `i18n.language` and persists
- [ ] Dark/light theme still works on the picker (uses `useTheme`)
- [ ] A screen using `t("common.save")` renders "သိမ်းဆည်းရန်" (or the mm.json value) after switching

## Caveats

- `mm.json` was machine-translated for the web — spot-check key screens before shipping
- The app already loads Myanmar fonts (`fontFamily.myanmar*` in `src/theme.js`).
  For proper Burmese rendering, pick the font by language:

  ```js
  const fontFor = (i18n.language === "mm" ? fontFamily.myanmarMedium : fontFamily.medium);
  ```

- SecureStore is for small secrets; a UI preference is fine there, but
  `@react-native-async-storage/async-storage` is the more typical choice if you
  add it later — just swap the two `SecureStore` calls in the detector.
