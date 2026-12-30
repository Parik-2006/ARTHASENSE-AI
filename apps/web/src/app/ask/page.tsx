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
          Let’s make sense of <em>the economy.</em>
        </h1>
        <p>Ask about India’s prices, growth, forecasts or your money.</p>
      </header>
      <Suspense
        fallback={
          <p className="ask-loading" role="status">
            Checking the four public series…
          </p>
        }
      >
        <Desk />
      </Suspense>
    </div>
  );
}
