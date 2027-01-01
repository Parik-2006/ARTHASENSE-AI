import type { Metadata } from "next";
import {
  PredictionPage,
  type Props,
} from "@/components/forecasting/predict/page";
export const metadata: Metadata = { title: "AI Economic Forecasting" };

export default function Page(props: Props) {
  return <PredictionPage {...props} />;
}
