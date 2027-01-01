import { Suspense } from "react";
import { connection } from "next/server";
import { load } from "@/components/intelligence/story/load";
import { Experience } from "@/components/intelligence/story/experience";
import "../story.css";
export const metadata = { title: "India’s Economic Story" };
async function Readings() {
  await connection();
  return <Experience data={await load()} />;
}
export default function Page() {
  return (
    <div className="econ">
      <h1>India’s Economic Story</h1>
      <p>
        See how India is growing, how prices are changing and what it means for
        your money.
      </p>
      <Suspense
        fallback={
          <div className="econLoad" role="status">
            Loading economic readings…
          </div>
        }
      >
        <Readings />
      </Suspense>
    </div>
  );
}
