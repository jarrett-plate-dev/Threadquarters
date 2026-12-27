import { useOffice } from "../office.ts";

/** Whose it is: "Mac". Nothing while there is only one team, or when it is nobody's. */
export function TeamTag({ source }: { source: string | null }) {
  const { marks } = useOffice();
  const mark = marks.value.get(source ?? "");
  return mark ? (
    <span class="team-tag" style={{ borderLeftColor: mark.color }}>
      {mark.place}
    </span>
  ) : null;
}
