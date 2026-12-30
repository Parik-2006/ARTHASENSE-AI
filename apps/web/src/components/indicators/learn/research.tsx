"use client";
import dynamic from "next/dynamic";
export const MonthlyDetail = dynamic(
  () => import("../detail/indicator-detail").then((m) => m.MonthlyDetail),
  { loading: () => <p role="status">Loading research tools…</p> },
);
export const GdpDetail = dynamic(
  () => import("../detail/indicator-detail").then((m) => m.GdpDetail),
  { loading: () => <p role="status">Loading research tools…</p> },
);
