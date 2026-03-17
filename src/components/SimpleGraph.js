import { View, Text, StyleSheet } from "react-native";
import { useTheme } from "../theme";

// A simple bar/line graph built with plain Views (no chart library needed)
// data = [{ label: "Mar 1", value: 185 }, ...]
export default function SimpleGraph({ data, unit, color }) {
  const { colors } = useTheme();

  if (!data || data.length === 0) return null;

  const values = data.map((d) => d.value);
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const range = maxVal - minVal || 1; // avoid divide by zero

  // Show up to 10 most recent data points
  const displayData = data.slice(0, 10).reverse();

  return (
    <View style={s.container}>
      {/* Y-axis labels */}
      <View style={s.yAxis}>
        <Text style={[s.yLabel, { color: colors.textMuted }]}>{maxVal}</Text>
        <Text style={[s.yLabel, { color: colors.textMuted }]}>
          {Math.round((maxVal + minVal) / 2)}
        </Text>
        <Text style={[s.yLabel, { color: colors.textMuted }]}>{minVal}</Text>
      </View>

      {/* Bars */}
      <View style={s.barsArea}>
        {/* Horizontal guide lines */}
        <View style={[s.guideLine, { top: 0, borderColor: colors.borderLight }]} />
        <View style={[s.guideLine, { top: "50%", borderColor: colors.borderLight }]} />
        <View style={[s.guideLine, { bottom: 0, borderColor: colors.borderLight }]} />

        <View style={s.barsRow}>
          {displayData.map((d, i) => {
            const heightPercent = ((d.value - minVal) / range) * 80 + 15; // 15-95%
            return (
              <View key={i} style={s.barWrapper}>
                <View style={s.barColumn}>
                  <View
                    style={[
                      s.bar,
                      {
                        height: `${heightPercent}%`,
                        backgroundColor: color || colors.primary,
                      },
                    ]}
                  >
                    <Text style={s.barValue}>{d.value}</Text>
                  </View>
                </View>
                <Text style={[s.barLabel, { color: colors.textMuted }]} numberOfLines={1}>
                  {d.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flexDirection: "row", height: 180, marginVertical: 10 },
  yAxis: { width: 36, justifyContent: "space-between", alignItems: "flex-end", paddingRight: 6, paddingBottom: 20 },
  yLabel: { fontSize: 10 },
  barsArea: { flex: 1, position: "relative" },
  guideLine: { position: "absolute", left: 0, right: 0, borderTopWidth: 1, borderStyle: "dashed" },
  barsRow: { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 4, paddingBottom: 20 },
  barWrapper: { flex: 1, alignItems: "center" },
  barColumn: { width: "100%", height: 140, justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "70%", minWidth: 12, maxWidth: 32, borderRadius: 6, alignItems: "center", justifyContent: "flex-start", paddingTop: 4 },
  barValue: { fontSize: 9, color: "#FFF", fontWeight: "700" },
  barLabel: { fontSize: 9, marginTop: 4 },
});
