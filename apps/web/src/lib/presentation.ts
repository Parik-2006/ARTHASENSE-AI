const names = new Map(
  Object.entries({
    xgboost: "XGBoost",
    rf: "Random Forest",
    arima: "ARIMA",
    sarima: "SARIMA",
    ets: "Exponential Smoothing",
    snaive: "Seasonal Naive",
    naive: "Naive Forecast",
    drift: "Drift",
    v4_linked: "Linked Historical Evaluation (V4)",
  }),
);

export function displayName(key: string) {
  return names.get(key) ?? key.replaceAll("_", " ");
}

const day = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function indiaStamp(raw?: string | null) {
  if (!raw) return "—";
  const dateOnly = /^\d{4}-\d\d-\d\d$/.test(raw);
  if (!dateOnly && !/(?:Z|[+-]\d\d:\d\d)$/.test(raw)) return raw;
  const value = new Date(raw);
  if (!Number.isFinite(value.getTime())) return "—";
  return dateOnly
    ? day.format(value)
    : day.format(value) + ", " + clock.format(value) + " IST";
}

export function seriesStyle(name: string, index: number) {
  const tones = [
    "observation",
    "prediction",
    "ind-gdp",
    "ind-iip",
    "target",
    "down",
    "up",
  ];
  const tone = name === "Naive" ? "baseline" : tones[index % tones.length];
  const dash =
    name === "Prediction" || name === "A"
      ? "7 4"
      : name === "Naive" || name === "B"
        ? "2 4"
        : name.endsWith("80%")
          ? "5 3"
          : name.endsWith("95%")
            ? "1 4"
            : undefined;
  return { color: "var(--" + tone + ")", dash };
}
