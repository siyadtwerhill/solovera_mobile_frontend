import { Image, Text, View } from "react-native";
import { fontFamily, useTheme } from "../theme";

export default function BrandMark({ stacked = false }) {
  const theme = useTheme();
  const size = stacked ? 92 : 46;
  const dark = theme.page === "#07110E";
  return <View accessibilityLabel="Solvera Retail" style={{ flexDirection: stacked ? "column" : "row", alignItems: "center", gap: 10 }}>
    <View style={{ padding: dark ? 4 : 0, borderRadius: 12, backgroundColor: dark ? "#FFFFFF" : "transparent" }}>
      <Image source={require("../../assets/solvera-mark.png")} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
    <View style={{ alignItems: stacked ? "center" : "flex-start" }}>
      <Text style={{ color: theme.text, fontFamily: fontFamily.extraBold, fontSize: stacked ? 34 : 20 }}>Solvera</Text>
      <Text style={{ color: theme.text, fontFamily: fontFamily.medium, fontSize: stacked ? 20 : 12 }}>Retail</Text>
    </View>
  </View>;
}
