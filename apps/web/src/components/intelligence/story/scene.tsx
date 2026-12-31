const drawings = {
  basket: [
    "M9 41Q21 29 17 19L14 12H39L35 19Q48 39 44 48Q26 54 9 48ZM18 20H36M26 30V45M21 34L26 38L33 31",
    "M17 5H37V14L43 25V51H11V25L17 14ZM11 25H43M17 14H37M11 43H43M17 5V14",
    "M8 15Q24 8 33 20L15 51Z M23 12L24 1M29 15L40 5M16 25L23 27M25 33L19 31M38 22Q55 30 39 50L28 46Z",
    "M20 4H34V15L42 22V50H12V22L20 15ZM20 11H34M12 25H42M28 29Q14 45 28 45Q40 45 28 29Z",
    "M4 29H51Q42 58 16 49ZM9 29Q12 16 20 22Q23 10 31 18Q41 10 46 29ZM15 36H40",
    "M26 19C-1 2 2 59 26 49C54 59 55 4 26 19ZM26 19Q27 7 21 4M27 14Q28 2 44 4Q40 16 27 14",
  ],
  road: [
    "M4 30L25 10L47 30V51H6ZM17 51V33H33V51M40 14V5",
    "M5 50V23L19 13V23L32 13V23H38V3H46V50ZM13 31V39H20V31ZM28 31V39H35V31Z",
    "M2 20L27 5L52 20V51H2ZM10 50V24H44V50M10 31H44M10 38H44",
    "M6 24V51H48V24M2 23L8 8H45L52 23ZM15 9L12 23M27 9V23M39 9L42 23M12 51V32H25V51M32 32H42V41H32Z",
    "M2 26L27 4L52 26M8 22V51H46V22M21 51V31H33V51",
  ],
  city: [
    "M4 50L23 13L47 50ZM18 11L27 5L44 11M24 8L40 35",
    "M26 1L7 30H23L18 53L47 19H31L38 1Z",
  ],
  land: [
    "M3 50Q20 20 51 26M12 50Q26 30 51 32M22 50Q40 35 51 40M15 30V5M3 9L15 19L25 11M5 19L15 26L25 19",
    "M4 50V10H29V50M10 16H16V22H10ZM34 50V26H50V50M7 6H42V22M38 16L42 22L46 16",
    "M4 50H50M5 44H49M4 17L27 3L50 17ZM11 21V41M22 21V41M33 21V41M44 21V41",
    "M4 8H50V39H4ZM27 39V49M14 49H40M20 18L13 24L20 30M34 18L41 24L34 30",
    "M4 41V14H35V24H45L52 33V41H43M14 41H34M35 24V40M14 41A5 5 0 1 1 13 41M44 41A5 5 0 1 1 43 41",
    "M4 51V20H14V6H40V20H50V51ZM21 51V34H33V51M21 19H33M27 13V25",
  ],
};
export function Scene({
  kind,
  active,
}: {
  kind: keyof typeof drawings | "market" | "car";
  active: number;
}) {
  const car = kind === "car",
    road = kind === "road";
  const icons =
    kind === "market"
      ? drawings.road.slice(2, 4)
      : kind === "city"
        ? [drawings.road[1], ...drawings.city]
        : kind === "land"
          ? [
              drawings.land[0],
              drawings.road[1],
              ...drawings.land.slice(1, 4),
              drawings.road[3],
              ...drawings.land.slice(4),
            ]
          : car
            ? []
            : drawings[kind];
  const w = icons.length * 75;
  return (
    <svg
      className="scene"
      aria-hidden="true"
      viewBox={car ? "0 0 300 115" : "0 0 " + w + " " + (road ? 109 : 90)}
      stroke="currentColor"
      fill="none"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {car ? (
        <g>
          <path d="M50 86H250M55 80H245" />
          {active >= 1 && (
            <path
              d="M47 80V54L78 48L116 18H184L213 48L253 56V80Z"
              fill="currentColor"
              fillOpacity=".16"
            />
          )}
          {active >= 2 &&
            [90, 212].map((x) => (
              <circle
                key={x}
                cx={x}
                cy="84"
                r="16"
                strokeWidth="7"
                fill="var(--surface)"
              />
            ))}
          {active >= 3 && (
            <path d="M125 57H172V77H125ZM133 67H141M137 63V71M157 67H165" />
          )}
          {active >= 4 && (
            <path d="M92 47L120 24H180L203 47ZM148 24V47M225 59H249" />
          )}
          {active === 5 && (
            <path
              strokeWidth="4"
              d="M17 27L5 51H20L10 72L37 41H22L32 27ZM258 22L275 10M267 34H292"
            />
          )}
        </g>
      ) : (
        <>
          <path d={"M2 65H" + (w - 2)} opacity=".45" />
          {icons.map((d, j) => (
            <g
              key={j}
              transform={"translate(" + (j * 75 + 10) + " 12)"}
              opacity={
                kind === "market" || kind === "basket" || active === j
                  ? 1
                  : 0.46
              }
            >
              <circle
                cx="27"
                cy="26"
                r="32"
                fill="currentColor"
                opacity={active === j ? ".15" : ".05"}
                stroke="none"
              />
              <path d={d} fill="currentColor" fillOpacity=".12" />
              {kind === "basket" && (
                <text
                  x="27"
                  y="70"
                  textAnchor="middle"
                  fontSize="11"
                  stroke="none"
                  fill="currentColor"
                >
                  {["Rice", "Milk", "Vegetables", "Oil", "Pulses", "Fruit"][j]}
                </text>
              )}
            </g>
          ))}
          {road && (
            <g style={{ transform: "translateX(" + active * 75 + "px)" }}>
              <path d="M11 95V72H43V80H55L63 90V95ZM43 80V95" />
              <circle cx="23" cy="98" r="5" />
              <circle cx="51" cy="98" r="5" />
            </g>
          )}
        </>
      )}
    </svg>
  );
}
