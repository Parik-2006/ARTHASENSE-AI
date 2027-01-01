import type { Metadata } from "next";
import {
  PredictionPage,
  type Props,
} from "@/components/forecasting/predict/page";
import { INDICATOR_NAMES } from "@/lib/forecasting";

export const metadata: Metadata = { title: `${INDICATOR_NAMES.cpi} forecasts` };

export default function Page(props: Props) {
  return <PredictionPage {...props} fixed="cpi" />;
}
