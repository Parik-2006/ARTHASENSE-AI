import { useState } from "react";
import photos from "./trade.json";

const steps = [
  [
    "Where biscuits begin",
    "Flour milled from wheat goes into the dough. A poor harvest can raise the flour bill.",
    "A bowl of all-purpose flour",
  ],
  [
    "Inside the bakery",
    "Bakers portion the dough and heat the ovens. Larger production lines also pay for energy and machinery.",
    "Individual portions of biscuit dough ready for baking",
  ],
  [
    "From oven to van",
    "Packets travel in cartons. Fuel costs can affect delivery charges.",
    "Forklift loading a container. The contents are not visible.",
  ],
  [
    "Buying biscuits in bulk",
    "Distributors sort boxed biscuits for smaller orders. Storage and handling add costs.",
    "Boxes of biscuits grouped in a tray at a bakery",
  ],
  [
    "On the biscuit shelf",
    "A shop sells individual packets. Its selling price can reflect rent and a retail margin.",
    "Label on a packaged biscuit product",
  ],
  [
    "At snack time",
    "A household pays the consumer price for the packet it takes home.",
    "A person eating a biscuit at home",
  ],
  [
    "Picking cotton",
    "Harvested cotton is spun into yarn. The cost of fibre affects the price of cloth.",
    "Cotton being picked in Andhra Pradesh",
  ],
  [
    "Stitching a shirt",
    "A garment line cuts fabric and stitches seams. Labour and electricity are part of the factory cost.",
    "Workers on a garment production line in Bangladesh",
  ],
  [
    "Dispatching garments",
    "Finished shirts are bundled for delivery. Larger loads can spread the freight bill over more shirts.",
    "Wrapped garment bundles in Bangladesh",
  ],
  [
    "Textiles in bulk",
    "Traders compare grades of fabric and handle large orders. Stock bought earlier can carry a different cost.",
    "Lengths of fabric on sale in a Chennai market",
  ],
  [
    "Trying on a shirt",
    "Shops display cuts and sizes. Selling prices cover the cost of serving customers.",
    "Shirts and clothing displayed in a shop",
  ],
  [
    "Wearing the shirt",
    "The consumer price is what the buyer pays after any discounts.",
    "A performer wearing a white shirt",
  ],
  [
    "Growing paddy",
    "Farmers grow paddy before it becomes rice. Water and fertiliser affect cultivation costs.",
    "Ripe paddy in India",
  ],
  [
    "At the rice mill",
    "Millers remove the husk and sort grains. Power and labour add to processing costs.",
    "Workers inside a rice mill",
  ],
  [
    "Loading sacks",
    "Trucks carry packed sacks from mills to trading centres. Distance affects the fuel bill.",
    "A truck loaded with sacks on New Yamuna Bridge. Contents unverified.",
  ],
  [
    "At the grain market",
    "Grain traders handle bulk lots. Storage and demand can influence the price offered.",
    "Traders and goods at a grain market",
  ],
  [
    "Choosing a variety",
    "Retailers display different grains and grades. Packing smaller quantities adds expense.",
    "Rice bags in a market shop",
  ],
  [
    "Rice at the table",
    "The household buys rice at the retail price and cooks it at home.",
    "Cooked rice served with a South Indian meal",
  ],
  [
    "Where shoes begin",
    "Leather, textiles or rubber go into a pair. Material choices affect its starting cost.",
    "Stacked sheets of dyed leather",
  ],
  [
    "Making a pair",
    "Workers cut uppers and attach soles. Labour, tools and power are production costs.",
    "Artisans making footwear in a workshop",
  ],
  [
    "Boxed for delivery",
    "Finished pairs travel in shoe boxes. Packing and freight add to the cost.",
    "A pair of trainers with its shoe box",
  ],
  [
    "Sorting by size",
    "Distributors and stockrooms organise boxed pairs by style and size before sale.",
    "Archival photograph of boxed footwear in shop storage",
  ],
  [
    "At the showroom",
    "Retailers display pairs for fitting. Rent and retail margins can affect the price.",
    "Footwear on illuminated showroom shelves",
  ],
  [
    "On your feet",
    "The shopper pays a consumer price for the pair they wear.",
    "Looking down at two different shoes being worn",
  ],
];
export function Trade({ index }: { index: number }) {
  const [failed, set] = useState(false);
  const p = photos[index],
    [heading, explanation, alt] = steps[index];
  const src = (ext: string) =>
    p.widths
      .map(
        (w) =>
          "/images/economic-story/trade/" +
          index +
          "-" +
          w +
          "." +
          ext +
          " " +
          w +
          "w",
      )
      .join(", ");
  const sizes = "(max-width: 1000px) 88vw, 640px";
  return (
    <>
      <div className="journeyPhoto">
        {failed ? (
          <span role="status">Photo unavailable · {alt}</span>
        ) : (
          <picture>
            <source type="image/avif" srcSet={src("avif")} sizes={sizes} />
            <img
              src={"/images/economic-story/trade/" + index + "-480.webp"}
              srcSet={src("webp")}
              sizes={sizes}
              width={p.width}
              height={p.height}
              alt={alt}
              decoding="async"
              loading="lazy"
              onError={() => set(true)}
            />
          </picture>
        )}
      </div>
      <div className="explain" role="status">
        <strong>
          0{(index % 6) + 1}/06 · {heading}
        </strong>
        <p>{explanation}</p>
      </div>
      <details>
        <summary>Photo and WPI method</summary>
        <p>
          {alt} ·{" "}
          <a target="_blank" rel="noreferrer" href={p.source}>
            {p.author}
          </a>{" "}
          · {p.terms ? <a href={p.terms}>{p.licence}</a> : p.licence} · Cropped
          and resized.
        </p>
        <p>
          Illustrative journey. The photograph shows a related product or
          process. WPI measures wholesale goods prices. It does not price each
          stage or tell us why a particular price changed.{" "}
          <a href="https://www.eaindustry.nic.in/uploaded_files/wpi/WPI_PPI_Manual.pdf">
            OEA methodology ↗
          </a>
        </p>
      </details>
    </>
  );
}
