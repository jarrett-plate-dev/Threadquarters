import { HALVES, type ConnectGuide, type Half, type OfficeAction, type SourceStatus } from "@office/core";
import { useState } from "preact/hooks";
import { ROOM_FOCUS } from "../../simulation/focus.ts";
import { useAction, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";
import { whatToConnect } from "./whatToConnect.ts";

/** Lets a team in, or back in when the office's key has run out. The one on the office's own computer needs a click, the others a link. */
export function ConnectScreen() {
  const { store } = useOffice();
  const guide = store.connectGuide.value;
  const teams = store.sources.value;
  if (!guide) return null;

  const isHere = ({ source }: SourceStatus) => source === guide.here.source;
  const lost = teams.filter(({ needsConnecting }) => needsConnecting);
  const again = lost.map((team) =>
    isHere(team) ? <OwnComputer key={team.source} guide={guide} isLost /> : <OtherComputer key={team.source} guide={guide} lost={team} />,
  );
  return (
    <Panel title={lost[0] ? `Connect ${lost[0].place} again` : `Connect ${whatToConnect(store)}`} about={<p>{aboutIt(teams, lost)}</p>}>
      <div class="panel-body connect">
        {again}
        {!teams.some(isHere) && <OwnComputer guide={guide} isLost={false} />}
        <OtherComputer guide={guide} lost={null} />
      </div>
    </Panel>
  );
}

function aboutIt(teams: readonly SourceStatus[], lost: readonly SourceStatus[]): string {
  if (lost.length > 0) return "The office needs a new key. Its agents are back as soon as there is one.";
  if (teams.length === 0) return "Your agents come in through the door and sit down to work.";
  if (HALVES.every((half) => teams.some((team) => team.half === half))) return "Both sides of the room are taken, so its agents share the left one.";
  return "Its agents come in through a door of their own and get their own side of the room.";
}

/** Runs it for the side where you stand, and takes you back to the room to see them come in. */
function useConnecting() {
  const { focus } = useOffice();
  const { run, isBusy, problem } = useAction();
  const connect = async (action: (half: Half | null) => OfficeAction): Promise<boolean> => {
    const from = focus.value;
    const isDone = await run(action("half" in from ? from.half : null));
    // It can take a while. You may be somewhere else by then.
    if (isDone && focus.value === from) focus.value = ROOM_FOCUS;
    return isDone;
  };
  return { connect, isBusy, problem };
}

function OwnComputer({ guide: { tool, here }, isLost }: { guide: ConnectGuide; isLost: boolean }) {
  const { connect, isBusy, problem } = useConnecting();
  return (
    <section>
      <h2>{here.place}, where this office runs</h2>
      <p>{here.about}</p>
      <button type="button" class="main" disabled={isBusy} onClick={() => connect((half) => ({ do: "connect-this-computer", half }))}>
        {isBusy ? "One moment…" : isLost ? "Connect again" : `Connect ${tool} on ${here.place}`}
      </button>
      <Problem text={problem} />
    </section>
  );
}

function OtherComputer({ guide, lost }: { guide: ConnectGuide; lost: SourceStatus | null }) {
  const { connect, isBusy, problem } = useConnecting();
  const place = useDraft(`${lost?.source ?? "new"} place`, lost?.place ?? "");
  const link = useDraft(`${lost?.source ?? "new"} link`, "");
  const submit = async (event: Event) => {
    event.preventDefault();
    if (!(await connect((half) => ({ do: "connect-computer", place: place.text.trim(), link: link.text.trim(), half })))) return;
    place.forget();
    link.forget();
  };
  return (
    <form onSubmit={submit}>
      <h2>{lost ? lost.place : "Another computer"}</h2>
      <p class="empty">{guide.needs}</p>
      <ol>
        <li>
          Run this in the terminal of {lost ? lost.place : "the other computer"}:
          <Command text={guide.command} />
        </li>
        <li>
          <label>
            Paste the link it prints. It works once, and only for a few minutes.
            <input type="text" autocomplete="off" spellcheck={false} required value={link.text} onInput={({ currentTarget }) => link.write(currentTarget.value)} />
          </label>
        </li>
        {!lost && (
          <li>
            <label>
              Give that computer a name for the sign over the door.
              <input type="text" autocomplete="off" required maxLength={30} placeholder="Mac" value={place.text} onInput={({ currentTarget }) => place.write(currentTarget.value)} />
            </label>
          </li>
        )}
      </ol>
      <button type="submit" class="main" disabled={isBusy || !place.text.trim() || !link.text.trim()}>
        {isBusy ? "One moment…" : lost ? "Connect again" : "Let them in"}
      </button>
      <Problem text={problem} />
    </form>
  );
}

/** What you typed is still there when you come back, because fetching the link takes you away from here. */
function useDraft(name: string, atFirst: string) {
  const { drafts } = useOffice();
  const key = `connect ${name}`;
  const [text, setText] = useState(drafts.get(key) ?? atFirst);
  const write = (value: string) => {
    setText(value);
    drafts.set(key, value);
  };
  const forget = () => {
    setText(atFirst);
    drafts.delete(key);
  };
  return { text, write, forget };
}

function Command({ text }: { text: string }) {
  const [isCopied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false));
  return (
    <span class="connect-command">
      <code>{text}</code>
      <button type="button" onClick={copy}>
        {isCopied ? "Copied" : "Copy"}
      </button>
    </span>
  );
}
