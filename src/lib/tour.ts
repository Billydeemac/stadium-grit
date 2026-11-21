export type TourShow = { iso: string; city: string; state: string; venue: string; guest: string };
const N = (d: string, tz: string) => `2027-${d}T19:00:00${tz}`;
export const TOUR_NAME = "Last Time I Checked Tour";
export const TOUR_SHOWS: TourShow[] = [
  { iso: N("06-11", "-04:00"), city: "TAMPA", state: "FL", venue: "Raymond James Stadium", guest: "HARDY" },
  { iso: N("06-12", "-04:00"), city: "TAMPA", state: "FL", venue: "Raymond James Stadium", guest: "Brooks & Dunn" },
  { iso: N("06-25", "-04:00"), city: "FOXBOROUGH", state: "MA", venue: "Gillette Stadium", guest: "Thomas Rhett" },
  { iso: N("06-26", "-04:00"), city: "FOXBOROUGH", state: "MA", venue: "Gillette Stadium", guest: "Brooks & Dunn" },
  { iso: N("07-16", "-04:00"), city: "ATHENS", state: "GA", venue: "Sanford Stadium", guest: "Thomas Rhett" },
  { iso: N("07-17", "-04:00"), city: "ATHENS", state: "GA", venue: "Sanford Stadium", guest: "Brooks & Dunn" },
  { iso: N("07-23", "-04:00"), city: "ORCHARD PARK", state: "NY", venue: "Highmark Stadium", guest: "Thomas Rhett" },
  { iso: N("07-24", "-04:00"), city: "ORCHARD PARK", state: "NY", venue: "Highmark Stadium", guest: "Brooks & Dunn" },
  { iso: N("08-06", "-04:00"), city: "COLUMBUS", state: "OH", venue: "Ohio Stadium", guest: "Thomas Rhett" },
  { iso: N("08-07", "-04:00"), city: "COLUMBUS", state: "OH", venue: "Ohio Stadium", guest: "Brooks & Dunn" },
  { iso: N("08-13", "-05:00"), city: "ARLINGTON", state: "TX", venue: "AT&T Stadium", guest: "HARDY" },
  { iso: N("08-14", "-05:00"), city: "ARLINGTON", state: "TX", venue: "AT&T Stadium", guest: "Brooks & Dunn" },
  { iso: N("08-27", "-05:00"), city: "NASHVILLE", state: "TN", venue: "Nissan Stadium", guest: "HARDY" },
  { iso: N("08-28", "-05:00"), city: "NASHVILLE", state: "TN", venue: "Nissan Stadium", guest: "Brooks & Dunn" },
];
export const TOUR_CITIES = Array.from(new Set(TOUR_SHOWS.map((s) => `${s.city}, ${s.state}`)));
