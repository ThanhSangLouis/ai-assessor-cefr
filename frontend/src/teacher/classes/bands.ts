// The bands each student studies, grouped by the band they aim for (D074).
import { BANDS } from "../catalog";
import type { Member } from "../types";

export interface BandGroup {
  target: string;
  from: string;
  people: Member[];
}

const rank = (band: string) => (BANDS as readonly string[]).indexOf(band);

/** One group per target band, the lowest starting band of its people, in band order. */
export function groupsOf(members: Member[]): BandGroup[] {
  const groups: Record<string, BandGroup> = {};
  for (const m of members) {
    if (!m.bands?.band_to) continue;
    const g = (groups[m.bands.band_to] ??= { target: m.bands.band_to, from: m.bands.band_from, people: [] });
    if (rank(m.bands.band_from) < rank(g.from)) g.from = m.bands.band_from;
    g.people.push(m);
  }
  return BANDS.flatMap((b) => {
    const g = groups[b];
    return g ? [g] : [];
  });
}

/** SCRUM-182: the students who chose no band are a group too, so a teacher can give them a path. */
export const NO_BAND = "none";

/** The groups by target band, then the students with no band when there are any. */
export function groupsWithNone(members: Member[]): BandGroup[] {
  const none = members.filter((m) => !m.bands);
  return none.length ? [...groupsOf(members), { target: NO_BAND, from: "", people: none }] : groupsOf(members);
}
