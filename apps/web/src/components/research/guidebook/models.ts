export const library: Record<string, [string, string, string, string]> = {
  naive: [
    "Naive",
    "Repeat the latest level.",
    "ŷ(T+h) = y(T). No fit. A useful persistence baseline that misses trends.",
    "1 / 1",
  ],
  snaive: [
    "Seasonal naive",
    "Repeat the same season.",
    "Reuse the latest matching month or fiscal quarter, cycling every 12 or 4 steps. Captures seasonality but assumes it repeats.",
    "12 / 4",
  ],
  drift: [
    "Drift",
    "Extend the average change.",
    "ŷ(T+h) = y(T) + h × (y(T) − y(1))/(T−1). Uses endpoints, so shocks at either end matter.",
    "4 / 4",
  ],
  ets: [
    "Exponential smoothing",
    "Weight recent changes more heavily.",
    "State-space level, trend and seasonal candidates use training AICc. A simple level update is L(t) = αy(t) + (1−α)L(t−1). Smooth patterns help, structural breaks hurt.",
    "12 / 12",
  ],
  arima: [
    "ARIMA",
    "Use recent changes and past surprises.",
    "Difference levels, then fit autoregressive and moving-average terms by training AICc. Forecast recursively with future shocks set to their expectation. Requires stable differenced dynamics.",
    "11 / 11",
  ],
  sarima: [
    "Seasonal ARIMA",
    "Add year-apart dependence.",
    "Seasonal lag operators supplement ARIMA. Choose orders inside each window by AICc. Repeated seasonal cycles help. Short histories weaken estimation.",
    "36 / 16",
  ],
  rf: [
    "Random forest",
    "Average independent decision trees.",
    "Seeded trees split lagged changes, recent means, dispersion and calendar features. Direct models predict cumulative change at each step. Nonlinear but poor at extrapolating unseen changes.",
    "37 / 29",
  ],
  xgboost: [
    "XGBoost",
    "Add small trees that correct earlier errors.",
    "Gradient boosting adds a learning-rate-scaled tree to the preceding estimate. Direct step models use lagged changes and calendar features. Flexible but vulnerable to overfitting small samples.",
    "37 / 29",
  ],
};
