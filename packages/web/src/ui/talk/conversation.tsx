import { picturesInWords, type Conversation as Talk, type Utterance, type Voice } from "@office/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { describeActivity } from "../../shared/activityWords.ts";
import { passagesOf } from "../../shared/alongTheWay.ts";
import { Markdown } from "../shared/markdown.tsx";
import { clock } from "../shared/time.ts";

const LONG = 1400;
/** This close to the end counts as reading along. */
const AT_THE_END = 80;
/** The beginning of a picture's address, while somebody is still writing it. */
const HALF_A_PICTURE = /!\[[^\]\n]*(\](\([^)\n]*)?)?$/;

interface ConversationParts {
  talk: Talk | null;
  /** Who gives the orders here. They are on the left, whoever answers on the right. */
  asker: Voice;
  answerer: Voice;
  nameOf: (voice: Voice) => string;
}

/** What two of them say to each other: you and an agent, or an agent and its helper. */
export function Conversation({ talk, asker, answerer, nameOf }: ConversationParts) {
  const list = useRef<HTMLDivElement>(null);
  const isReadingAlong = useRef(true);
  const lastTop = useRef(0);
  const yourLast = talk?.utterances.findLast(({ from }) => from === "you");
  useLayoutEffect(() => {
    // Whatever you were reading, you want to see that your message arrived.
    isReadingAlong.current = true;
  }, [yourLast?.id]);
  const readAlong = () => {
    if (list.current && isReadingAlong.current) list.current.scrollTop = list.current.scrollHeight;
  };
  useLayoutEffect(readAlong, [talk]);
  /** You opened something to read it, so you stay with it. */
  const stayHere = () => {
    isReadingAlong.current = false;
  };

  const roleOf = (voice: Voice): string => (voice === asker ? "asker" : voice === answerer ? "answerer" : "office");
  const words = (utterance: Utterance) => <Words key={utterance.id} utterance={utterance} by={roleOf(utterance.from)} from={nameOf(utterance.from)} onUnfold={stayHere} />;
  return (
    <div class="conversation-frame">
      <div
        class="panel-body conversation"
        ref={list}
        // A picture only takes its place once it is here.
        onLoadCapture={readAlong}
        onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
          // The first move up lets go, or you would be pulled back with every word they write.
          const isGoingUp = scrollTop < lastTop.current;
          lastTop.current = scrollTop;
          isReadingAlong.current = scrollHeight - scrollTop - clientHeight < (isGoingUp ? 1 : AT_THE_END);
        }}
      >
        {talk === null && <p class="empty">Listening…</p>}
        {talk?.utterances.length === 0 && <p class="empty">Nobody has said anything yet.</p>}
        {passagesOf(talk?.utterances ?? []).map((passage) =>
          passage.kind === "words" ? (
            words(passage.utterance)
          ) : (
            <AlongTheWay key={`after ${passage.after}`} utterances={passage.utterances} onUnfold={stayHere}>
              {words}
            </AlongTheWay>
          ),
        )}
        {talk?.now && <p class="talk-now">{describeActivity(talk.now)}</p>}
      </div>
      {yourLast && <YourLast key={yourLast.id} utterance={yourLast} onGoBack={stayHere} />}
    </div>
  );
}

/** One line for everything they mentioned before they came to their answer. */
function AlongTheWay({ utterances, onUnfold, children }: { utterances: Utterance[]; onUnfold: () => void; children: (utterance: Utterance) => preact.ComponentChildren }) {
  const [isOpen, setOpen] = useState(false);
  const toggle = () => {
    if (!isOpen) onUnfold();
    setOpen(!isOpen);
  };
  return (
    <>
      <button type="button" class="along-the-way" aria-expanded={isOpen} onClick={toggle}>
        {isOpen ? "Hide" : "Show"} {utterances.length === 1 ? "one earlier update" : `${utterances.length} earlier updates`}
      </button>
      {isOpen && utterances.map(children)}
    </>
  );
}

/** Up to the last paragraph that fits. */
function beginningOf(text: string): string {
  const end = text.lastIndexOf("\n\n", LONG);
  return end > 0 ? text.slice(0, end) : `${text.slice(0, LONG).replace(HALF_A_PICTURE, "")}…`;
}

function Words({ utterance: { id, at, text, streaming }, by, from, onUnfold }: { utterance: Utterance; by: string; from: string; onUnfold: () => void }) {
  // What you saw them write doesn't fold up when they are done.
  const [isWhole, setWhole] = useState(streaming);
  const isCut = !isWhole && !streaming && text.length > LONG;
  const unfold = () => {
    onUnfold();
    setWhole(true);
  };
  return (
    <article class={`words by-${by} ${streaming ? "is-streaming" : ""}`} data-utterance={id}>
      <header>
        <strong>{from}</strong> <time dateTime={at}>{clock(at)}</time>
      </header>
      <Markdown text={isCut ? beginningOf(text) : streaming ? text.replace(HALF_A_PICTURE, "") : text} />
      {isCut && (
        <button type="button" class="link" onClick={unfold}>
          Show all of it
        </button>
      )}
    </article>
  );
}

/** Holds on to your last message once a long answer has pushed it out of sight. Takes you back to it. */
function YourLast({ utterance: { id, at, text }, onGoBack }: { utterance: Utterance; onGoBack: () => void }) {
  const [isPassed, setPassed] = useState(false);
  const words = () => document.querySelector(`[data-utterance="${CSS.escape(id)}"]`);
  useEffect(() => {
    const message = words();
    if (!message) return;
    const watch = new IntersectionObserver(([seen]) => setPassed(!seen!.isIntersecting && seen!.boundingClientRect.top < seen!.rootBounds!.top), { root: message.parentElement });
    watch.observe(message);
    return () => watch.disconnect();
  }, []);
  if (!isPassed) return null;
  const goBack = () => {
    onGoBack();
    words()?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <button type="button" class="your-last" title="Go back to your last message" onClick={goBack}>
      <strong>You</strong> <time dateTime={at}>{clock(at)}</time> <span>{picturesInWords(text)}</span>
    </button>
  );
}
