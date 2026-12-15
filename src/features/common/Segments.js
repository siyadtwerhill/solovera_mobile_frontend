import { Pressable, ScrollView, Text } from "react-native";
import { fontFamily, useTheme } from "../../theme";

export default function Segments({ options, value, onChange }) {
  const theme = useTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
    {options.map((o) => {
      const on = o.value === value;
      return <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
        style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: on ? theme.primary : theme.soft }}>
        <Text style={{ color: on ? theme.onPrimary : theme.text, fontFamily: on ? fontFamily.bold : fontFamily.medium, fontSize: 12 }}>{o.label}</Text>
      </Pressable>;
    })}
  </ScrollView>;
}
