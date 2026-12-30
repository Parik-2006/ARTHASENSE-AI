export interface NavItem {
  href: string;
  label: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Overview",
  },
  {
    href: "/indicators",
    label: "Indicators",
  },
  {
    href: "/forecasting",
    label: "Forecasts",
  },
  {
    href: "/intelligence",
    label: "Intelligence",
  },
  {
    href: "/report-card",
    label: "Report Card",
  },
  {
    href: "/scenarios",
    label: "Scenarios",
  },
  {
    href: "/methodology",
    label: "Methodology",
  },
];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
