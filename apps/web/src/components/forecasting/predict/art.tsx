import type { Code } from "@/components/research/math";
import type { Model } from "./records";
const lines = {
  choose:
    "M9 8H26V25H9ZM33 8H50V25H33ZM9 32H26V49H9ZM32 36L52 43L44 46L41 55Z M13 16L16 20L22 13",
  explore:
    "M8 15H27M36 15H52M8 30H15M24 30H52M8 45H36M45 45H52M27 10H36V20H27ZM15 25H24V35H15ZM36 40H45V50H36Z",
  compare:
    "M7 10H53V50H7ZM7 21H53M22 10V50M37 10V50M7 35H53M26 27L29 31L34 25M41 41L44 45L49 39",
  sarima:
    "M6 12H54V51H6ZM6 22H54M16 7V17M44 7V17M13 29H21V37H13ZM37 29H45V37H37ZM25 42H33",
  arima: "M5 38L16 22L28 35L41 12L54 25M5 47L16 37L28 44L41 35L54 40M41 18V29",
  ets: "M6 48H54M10 43V36H17V43ZM26 43V26H33V43ZM42 43V12H49V43Z",
  drift: "M5 48L16 38L24 40L38 25L54 11M40 11H54V25",
  rf: "M11 8L3 23H19ZM30 6L22 21H38ZM49 8L41 23H57ZM11 23V31L30 45L49 31V23M30 21V52",
  xgboost: "M4 39H14V20H24V34H34V25H44V29H55M4 47H55M39 9L49 16L55 9",
  snaive: "M10 30A20 20 0 1 1 17 45M5 20L10 31L20 24M30 17V30L40 36",
  naive: "M6 30H54M6 22V38M54 22V38",
};
export function Glyph({
  name,
}: {
  name: Model | "choose" | "explore" | "compare";
}) {
  return (
    <svg
      className="fpGlyph"
      aria-hidden="true"
      viewBox="0 0 60 60"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={lines[name]} />
    </svg>
  );
}
export function Art({ code }: { code: Code }) {
  return (
    <svg
      className="fpArt"
      aria-hidden="true"
      viewBox="0 0 160 118"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <ellipse
        cx="80"
        cy="62"
        rx="66"
        ry="50"
        fill="currentColor"
        fillOpacity=".065"
        stroke="none"
      />
      <path d="M12 102H148M35 109H112" opacity=".55" />
      {code === "cpi" ? (
        <>
          <path
            fill="var(--surface)"
            d="M35 58V31L43 17H61L68 31V58ZM35 31H68M43 17L52 31V55M41 39H47M41 44H47"
          />
          <path
            fill="var(--soft)"
            d="M73 58Q62 32 81 35Q95 29 96 55ZM81 35Q75 14 96 14Q95 30 81 35ZM106 60L102 35H118L122 60M107 35V25H115V35M103 25H121"
          />
          <path
            fill="var(--surface)"
            d="M21 54H137V63H21ZM25 63L36 101H119L133 63ZM50 73L54 91M69 73L70 91M88 73L86 91M107 73L103 91"
          />
          <g className="fpTag" stroke="var(--target)" fill="var(--surface)">
            <path d="M118 64L141 75L130 96L107 85L105 70Z" />
            <circle cx="113" cy="73" r="2" />
            <path d="M123 76L132 80M121 81L130 85" />
          </g>
        </>
      ) : code === "wpi" ? (
        <>
          <path
            fill="var(--surface)"
            d="M13 100V42L61 15L109 42V100ZM7 43L61 11L115 43M24 100V45H98V100M25 72H97M49 32H73"
          />
          <path
            fill="var(--soft)"
            d="M30 71V52H53V71ZM41 52V60M59 71V52H83V71ZM71 52V60M35 100V80H58V100M47 80V87"
          />
          <g className="fpTag" stroke="var(--target)" fill="var(--surface)">
            <path d="M72 94V64H121V94ZM121 74H138L149 87V94H121ZM128 75V85H146M85 71H108M85 78H103M85 85H95" />
            <circle cx="86" cy="96" r="6" />
            <circle cx="136" cy="96" r="6" />
          </g>
        </>
      ) : code === "iip" ? (
        <>
          <path
            fill="var(--surface)"
            d="M15 101V46L44 32V46L73 32V46H87L89 14H103L108 101ZM26 57H40V69H26ZM50 57H64V69H50ZM26 101V80H51V101M89 23H102"
          />
          <g className="fpTag" stroke="var(--target)" fill="var(--surface)">
            <rect x="62" y="84" width="88" height="16" rx="8" />
            <path d="M76 84V66H97V84M86 66V73M111 84V61H133V84M122 61V70" />
            {[73, 95, 117, 139].map((x) => (
              <circle key={x} cx={x} cy="92" r="3" />
            ))}
          </g>
        </>
      ) : (
        <>
          <path
            fill="var(--surface)"
            d="M48 101V47L77 31V48H86V16H121V101ZM98 28H108M98 39H108M98 50H108M59 60H72V72H59ZM59 101V85H72V101"
          />
          <path
            stroke="var(--target)"
            d="M29 100V32M29 58Q8 54 10 36Q29 42 29 58M29 78Q47 70 44 55Q29 59 29 78M15 94Q31 85 43 94"
          />
          <path
            fill="var(--soft)"
            d="M91 101V71H146V101ZM86 71L118 55L151 71ZM102 78V94M118 78V94M135 78V94"
          />
        </>
      )}
    </svg>
  );
}
