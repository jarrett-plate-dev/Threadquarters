import { useOffice } from "../office.ts";

/** They are still sitting there. */
export function MeetingBadge() {
  const { meeting, focus } = useOffice();
  const { length } = meeting.people.value;
  if (length === 0) return null;
  return (
    <button type="button" title="It ends when you walk away" onClick={() => (focus.value = { on: "meeting" })}>
      In a meeting with {length}
    </button>
  );
}

/** While you talk to one of them, the others wait. */
export function BackToMeeting() {
  const { focus } = useOffice();
  return (
    <button type="button" onClick={() => (focus.value = { on: "meeting" })}>
      Back to the table
    </button>
  );
}
