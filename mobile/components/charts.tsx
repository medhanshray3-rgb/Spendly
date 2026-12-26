import { StyleSheet, Text, View } from "react-native"
import { colors, radius, spacing } from "../constants/theme"
import { formatCompactMoney, formatMoney, type CurrencyCode } from "../../shared/utils/money"

export function BarChart({
  data,
  currency,
  height = 120,
}: {
  data: { label: string; value: number }[]
  currency?: CurrencyCode
  height?: number
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <View style={styles.chartWrap}>
      <View style={[styles.bars, { height }]}>
        {data.map((item, index) => {
          const h = Math.max(3, (item.value / max) * (height - 8))
          return (
            <View key={`${item.label}-${index}`} style={styles.barCol}>
              <View
                style={[
                  styles.bar,
                  { height: h, backgroundColor: item.value > 0 ? colors.primary : colors.surfaceElevated },
                ]}
              />
            </View>
          )
        })}
      </View>
      <View style={styles.labels}>
        {data.map((item, index) => (
          <Text
            key={`${item.label}-label-${index}`}
            style={styles.label}
            numberOfLines={1}
          >
            {index === 0 || index === data.length - 1 || data.length <= 7
              ? item.label
              : ""}
          </Text>
        ))}
      </View>
      {data.length > 0 ? (
        <Text style={styles.caption}>
          Peak {formatCompactMoney(max, currency)} · Bar height follows daily spending
        </Text>
      ) : null}
    </View>
  )
}

export function CategoryBars({
  items,
  currency,
}: {
  items: { name: string; value: number }[]
  currency?: CurrencyCode
}) {
  if (items.length === 0) {
    return <Text style={styles.emptyText}>No category spending yet.</Text>
  }
  const sorted = [...items].sort((a, b) => b.value - a.value)
  const max = Math.max(1, sorted[0]?.value ?? 1)
  return (
    <View style={{ gap: spacing.md }}>
      {sorted.map((item, index) => (
        <View key={item.name}>
          <View style={styles.catRow}>
            <View style={styles.catNameWrap}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: [
                      colors.primary,
                      colors.primaryBright,
                      colors.info,
                      colors.warning,
                      colors.danger,
                      colors.textMuted,
                    ][index % 6],
                  },
                ]}
              />
              <Text style={styles.catName} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            <Text style={styles.catValue}>{formatMoney(item.value, currency)}</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(2, (item.value / max) * 100)}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  chartWrap: { gap: spacing.sm },
  bars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: 2,
  },
  barCol: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  bar: { width: "70%", borderRadius: 6, minWidth: 6 },
  labels: { flexDirection: "row", gap: 6 },
  label: { flex: 1, color: colors.textFaint, fontSize: 9, textAlign: "center" },
  caption: { color: colors.textFaint, fontSize: 11 },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  catRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  catNameWrap: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  catName: { color: colors.text, fontSize: 13, fontWeight: "600", flex: 1 },
  catValue: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: radius.pill },
})
