import { BoardOverlay } from "./board/boardOverlay.tsx";
import { CabinetScreen } from "./cabinet/cabinetScreen.tsx";
import { NoteSheet } from "./board/noteSheet.tsx";
import { ConnectScreen } from "./connect/connectScreen.tsx";
import { FightScreen } from "./fight/fightScreen.tsx";
import { HelpScreen } from "./help/helpScreen.tsx";
import { Hud } from "./hud/hud.tsx";
import { LogbookScreen } from "./logbook/logbookScreen.tsx";
import { MeetingScreen } from "./meeting/meetingScreen.tsx";
import { useOffice } from "./office.ts";
import { RadioScreen } from "./radio/radioScreen.tsx";
import { ShopScreen } from "./shop/shopScreen.tsx";
import { TalkScreen } from "./talk/talkScreen.tsx";
import { TimerScreen } from "./timer/timerScreen.tsx";

/** Everything that lies over the room. The board itself hangs in the room, see BoardScreen. */
export function App() {
  const { value } = useOffice().focus;
  switch (value.on) {
    case "room":
      return <Hud />;
    case "board":
      return <BoardOverlay />;
    case "cabinet":
      return <CabinetScreen />;
    case "logbook":
      return <LogbookScreen />;
    case "meeting":
      return <MeetingScreen />;
    case "radio":
      return <RadioScreen />;
    case "fight":
      return <FightScreen />;
    case "connect":
    case "free-desk":
      return <ConnectScreen />;
    case "timer":
      return <TimerScreen />;
    case "note":
      return <NoteSheet />;
    case "shop":
      return <ShopScreen />;
    case "help":
      return <HelpScreen />;
    case "talk":
      return <TalkScreen key={value.leadId} leadId={value.leadId} />;
  }
}
