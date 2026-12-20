import { useTranslation } from "react-i18next";
import { fontFamily } from "../theme";

// English font weights → Myanmar font weights. Swap `fontFamily.medium` for
// `ff.medium` (etc.) in styles so Burmese text renders in the Myanmar font
// and English text is unchanged.
const EN = {
  regular: fontFamily.regular,
  medium: fontFamily.medium,
  semibold: fontFamily.semibold,
  bold: fontFamily.bold,
  extraBold: fontFamily.extraBold,
};

const MM = {
  regular: fontFamily.myanmar,
  medium: fontFamily.myanmarMedium,
  semibold: fontFamily.myanmarSemiBold,
  bold: fontFamily.myanmarBold,
  extraBold: fontFamily.myanmarBold,
};

/**
 * Drop-in replacement for useTranslation that also solves the Myanmar font
 * problem: returns `t` plus `ff`, a fontFamily map that automatically points
 * at the Myanmar fonts when the active language is "mm".
 *
 *   const { t, ff, isMm } = useT();
 *   <Text style={{ fontFamily: ff.semibold }}>{t("sales.title")}</Text>
 */
export function useT() {
  const { t, i18n } = useTranslation();
  const isMm = i18n.language === "mm";
  return { t, i18n, isMm, ff: isMm ? MM : EN };
}
