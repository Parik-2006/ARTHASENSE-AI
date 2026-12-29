import { Suspense } from "react";
import { catalogue } from "@/lib/ask/load";
import { Conversation } from "@/components/ask/conversation";
import "./ask.css";
export const metadata = { title: "Ask ArthaSense · Local economic answers" };
async function Desk() {
  return <Conversation data={await catalogue()} />;
}
export default function Ask() {
  return (
    <div className="ask">
      <header>
        <div className="kicker">Ask ArthaSense · Local economic answers</div>
        <h1>
          What would you like to <em>understand?</em>
        </h1>
        <p>Explore India’s prices, production and growth. Open the evidence behind each reading.</p>
      </header>
      <Suspense fallback={<p role="status">Checking the four public series…</p>}>
        <Desk />
      </Suspense>
    </div>
  );
}
