import { at, compatible, cost, parse } from "../life/math";
import { type Book } from "./model";
import { interval, classification, direction } from "./learning";
import edition from "./commodity.json";

// The OEA workbook is an independent, dated source. It never replaces the
// app's release, feeds the general headline or supplies missing observations.
const labels = [
  "Biscuits and cookies",
  "Knitted clothing · category proxy for a cotton shirt",
  "Non-basmati rice",
  "Textile-upper footwear · example for shoes",
];
export function wholesale(
  s: Book,
  item: number,
  start: string,
  end: string,
  amount: string,
) {
  const general = interval(s, start, end, amount);
  const a = at(s, start),
    b = at(s, end),
    row = edition.series[item + 1];
  const i = edition.dates.indexOf(start),
    j = edition.dates.indexOf(end);
  const matches =
    s.code === "wpi" &&
    a &&
    b &&
    compatible(a, b) &&
    a.base === edition.base &&
    i >= 0 &&
    j > i &&
    edition.series[0].values[i] === a.value &&
    edition.series[0].values[j] === b.value &&
    row?.values[i] > 0 &&
    row.values[j] > 0;
  if (!matches)
    return {
      title: classification,
      source: null,
      code: null,
      result: general,
      provisional: false,
    };
  const v = parse(amount, 0.01);
  const left = { ...a, value: row.values[i], source: edition.source },
    right = { ...b, value: row.values[j], source: edition.source };
  const calc = cost(left, right, v);
  return {
    title: labels[item],
    source: edition.source,
    code: row.code,
    provisional: j >= edition.dates.length - 2,
    result:
      calc && general
        ? {
            ...general,
            ...calc,
            difference: calc.later - v,
            direction: direction(calc.change),
            a: left,
            b: right,
          }
        : null,
  };
}
