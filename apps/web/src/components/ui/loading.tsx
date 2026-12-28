import Image from "next/image";

export function LoadingPanel({
  label = "Loading research data…",
  size = "page",
}: {
  label?: string;
  size?: "page" | "services" | "releases";
}) {
  return (
    <div className="loading-panel" role="status" data-size={size}>
      <div className="flex items-center gap-3">
        <Image src="/brand.webp" unoptimized width={44} height={26} alt="" />
        {label}
      </div>
      <div className="loading-lines" aria-hidden="true" />
    </div>
  );
}
