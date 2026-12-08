/**
 * The fake data for "Demo Studio". Pure data, no database calls, so it can be unit tested.
 * Every name is a placeholder surname (Sample / Example / Demo / Testcase / Placeholder), every
 * email is @example.com and every phone is a fictional US 555-01xx number. Offsets are days from
 * today (IST): negative = past, positive = future.
 */

export type DayType = "full" | "half";
export type Slot = { role: string; member: string | null; day: DayType };
export type Kind = "prewedding" | "haldi" | "mehendi" | "sangeet" | "engagement" | "wedding" | "reception" | "session";
export type Assign = "full" | "partial" | "none";
export type Ev = { name: string; off: number; kind: Kind; venue: string; city: string; start: string; end: string; slots: Slot[] };

export const ROLE_RATES: Record<string, { full: number; half: number }> = {
  "Candid Photographer": { full: 15000, half: 9000 },
  "Traditional Photographer": { full: 12000, half: 7000 },
  Cinematographer: { full: 18000, half: 11000 },
  "Traditional Videographer": { full: 12000, half: 7000 },
  "Drone Operator": { full: 8000, half: 5000 },
  Assistant: { full: 4000, half: 2500 },
};

export const SERVICE_PRICES: Record<string, number> = { "LED Screen": 20000, "Live Streaming": 35000, "Pre-wedding Shoot": 60000 };
export const DELIVERABLE_PRICES: Record<string, number> = { "Edited Photos": 30000, "Highlight Film": 45000, "Teaser / Reel": 15000, "Documentary Film": 90000, Album: 35000 };

export type MemberSpec = {
  name: string; title: string; type: "in_house" | "freelancer"; role: string; dayRate: number | null;
  phone: string; priority: number; login?: "crew1" | "crew2"; deactivate?: boolean;
};

export const MEMBERS: MemberSpec[] = [
  { name: "Kiran Demo", title: "Lead Candid Photographer", type: "in_house", role: "Candid Photographer", dayRate: 9000, phone: "+12025550111", priority: 0, login: "crew1" },
  { name: "Mohan Sample", title: "Cinematographer", type: "in_house", role: "Cinematographer", dayRate: 11000, phone: "+12025550112", priority: 0, login: "crew2" },
  { name: "Sanjay Example", title: "Traditional Photographer", type: "in_house", role: "Traditional Photographer", dayRate: 8000, phone: "+12025550113", priority: 0 },
  { name: "Leela Testcase", title: "Assistant and Editor", type: "in_house", role: "Assistant", dayRate: 4500, phone: "+12025550114", priority: 0 },
  { name: "Farhan Placeholder", title: "Freelance Candid", type: "freelancer", role: "Candid Photographer", dayRate: 7500, phone: "+12025550115", priority: 1 },
  { name: "Gita Sample", title: "Freelance Cinematographer and Editor", type: "freelancer", role: "Cinematographer", dayRate: 9500, phone: "+12025550116", priority: 2 },
  { name: "Harsh Example", title: "Drone Pilot", type: "freelancer", role: "Drone Operator", dayRate: 6000, phone: "+12025550117", priority: 3 },
  { name: "Ira Demo", title: "Freelance Videographer", type: "freelancer", role: "Traditional Videographer", dayRate: 7000, phone: "+12025550118", priority: 4 },
  { name: "Jay Retired", title: "Former freelancer", type: "freelancer", role: "Candid Photographer", dayRate: null, phone: "+12025550119", priority: 5, deactivate: true },
];

const TIMES: Record<Kind, [string, string]> = {
  prewedding: ["10:00:00", "16:00:00"], haldi: ["10:00:00", "13:00:00"], mehendi: ["14:00:00", "18:00:00"],
  sangeet: ["18:00:00", "23:00:00"], engagement: ["18:00:00", "22:00:00"], wedding: ["07:00:00", "14:00:00"],
  reception: ["19:00:00", "23:30:00"], session: ["10:00:00", "12:00:00"],
};

const s = (role: string, member: string | null, day: DayType = "full"): Slot => ({ role, member, day });
const TEMPLATES: Record<Kind, Slot[]> = {
  wedding: [s("Candid Photographer", "Kiran Demo"), s("Candid Photographer", "Farhan Placeholder"), s("Traditional Photographer", "Sanjay Example"), s("Cinematographer", "Mohan Sample"), s("Traditional Videographer", "Ira Demo"), s("Drone Operator", "Harsh Example", "half")],
  reception: [s("Candid Photographer", "Kiran Demo"), s("Cinematographer", "Mohan Sample"), s("Assistant", "Leela Testcase", "half")],
  haldi: [s("Candid Photographer", "Kiran Demo", "half"), s("Cinematographer", "Mohan Sample", "half")],
  mehendi: [s("Candid Photographer", "Kiran Demo", "half"), s("Cinematographer", "Mohan Sample", "half")],
  sangeet: [s("Candid Photographer", "Kiran Demo"), s("Cinematographer", "Mohan Sample"), s("Assistant", "Leela Testcase", "half")],
  engagement: [s("Candid Photographer", "Farhan Placeholder"), s("Cinematographer", "Mohan Sample")],
  prewedding: [s("Candid Photographer", "Kiran Demo"), s("Drone Operator", "Harsh Example", "half")],
  session: [s("Candid Photographer", "Kiran Demo", "half")],
};

/** Builds an event with its crew slots. "partial" keeps only the first two slots assigned; "none" leaves all open. */
export function ev(name: string, off: number, kind: Kind, venue: string, city: string, opts: { assign?: Assign; slots?: Slot[]; start?: string; end?: string } = {}): Ev {
  const base = opts.slots ?? TEMPLATES[kind];
  const assign = opts.assign ?? "full";
  const slots = base.map((x, i) => ({ ...x, member: assign === "full" ? x.member : assign === "partial" && i < 2 ? x.member : null }));
  const [start, end] = TIMES[kind];
  return { name, off, kind, venue, city, start: opts.start ?? start, end: opts.end ?? end, slots };
}

export type PayState = "none" | "adv-part" | "adv" | "adv+mid-part" | "adv+mid" | "all";
export type DelStatus = "not_started" | "in_progress" | "review" | "done";
export type ProjectStatus = "active" | "completed" | "archived" | "cancelled";

export type ProjectSpec = {
  key: string; name: string; client: string; partner: string; city: string; type: string;
  status: ProjectStatus; price: number; booked: number; events: Ev[];
  pay: PayState; voidDemo?: boolean;
  quote?: boolean;                // an accepted quote (and a won lead) sits behind it
  expenses: [category: string, amount: number, off: number, note: string][];
  payouts: "none" | "pending" | "paid" | "mixed";
  dels: string[];                 // deliverable type names
  delStatus?: Record<string, DelStatus>;
  delDue?: Record<string, number>;      // due date as days from today (overrides the type's turnaround)
  delAssign?: Record<string, string>;   // team member name (default: the two editors, alternating)
  delHidden?: string[];                 // not visible to the client
  unpaidAdvanceDue?: boolean;
};

const PALACE = "Example Palace Resort";
const GARDEN = "Sample Garden Lawns";

export const PROJECTS: ProjectSpec[] = [
  { key: "p1", name: "Asha & Ravi Sample Wedding", client: "Asha Sample", partner: "Ravi Sample", city: "Jaipur", type: "wedding", status: "active", price: 480000, booked: -40, quote: true, pay: "adv+mid", voidDemo: true,
    events: [ev("Mehendi", 0, "mehendi", GARDEN, "Jaipur"), ev("Haldi", 1, "haldi", GARDEN, "Jaipur"), ev("Sangeet", 2, "sangeet", PALACE, "Jaipur"), ev("Wedding", 3, "wedding", PALACE, "Jaipur"), ev("Reception", 3, "reception", PALACE, "Jaipur")],
    expenses: [], payouts: "none", dels: ["Edited Photos", "Highlight Film", "Teaser / Reel", "Album"],
    delStatus: { "Teaser / Reel": "in_progress" }, delDue: { "Teaser / Reel": 12, "Edited Photos": 30 }, delAssign: { "Teaser / Reel": "Mohan Sample" } },
  { key: "p2", name: "Meera & Karan Example Wedding", client: "Meera Example", partner: "Karan Example", city: "Udaipur", type: "wedding", status: "active", price: 390000, booked: -30, pay: "adv",
    events: [ev("Haldi", 2, "haldi", "Demo Lake View Hotel", "Udaipur"), ev("Wedding", 41, "wedding", "Demo Lake View Hotel", "Udaipur"), ev("Reception", 41, "reception", "Demo Lake View Hotel", "Udaipur")],
    expenses: [], payouts: "none", dels: ["Edited Photos", "Highlight Film", "Album"] },
  { key: "p3", name: "Neha & Sameer Testcase Wedding", client: "Neha Testcase", partner: "Sameer Testcase", city: "Goa", type: "wedding", status: "active", price: 560000, booked: -20, quote: true, pay: "adv",
    events: [ev("Pre-wedding Shoot", 22, "prewedding", "Demo Beach Cove", "Goa"), ev("Wedding", 60, "wedding", "Demo Beach Resort", "Goa", { start: "16:00:00", end: "23:00:00" }), ev("Reception", 61, "reception", "Demo Beach Resort", "Goa")],
    expenses: [["travel", 18000, -6, "Flights for the recce (demo)"]], payouts: "none", dels: ["Edited Photos", "Highlight Film", "Teaser / Reel", "Album"] },
  { key: "p4", name: "Isha & Dev Placeholder Wedding", client: "Isha Placeholder", partner: "Dev Placeholder", city: "Mumbai", type: "wedding", status: "active", price: 320000, booked: -15, pay: "adv",
    events: [ev("Engagement", 60, "engagement", "Demo Sea Face Club", "Mumbai", { slots: [s("Candid Photographer", "Farhan Placeholder"), s("Cinematographer", "Mohan Sample")] }), ev("Wedding", 96, "wedding", "Demo Sea Face Club", "Mumbai"), ev("Reception", 96, "reception", "Demo Sea Face Club", "Mumbai")],
    expenses: [], payouts: "none", dels: ["Edited Photos", "Highlight Film", "Album"] },
  { key: "p5", name: "Tara & Vikram Demo Wedding", client: "Tara Demo", partner: "Vikram Demo", city: "Delhi", type: "wedding", status: "active", price: 625000, booked: -12, pay: "adv-part",
    events: [ev("Mehendi", 129, "mehendi", "Example Farmhouse", "Delhi", { assign: "partial" }), ev("Wedding", 131, "wedding", "Example Farmhouse", "Delhi", { assign: "partial" }), ev("Reception", 131, "reception", "Example Farmhouse", "Delhi", { assign: "partial" })],
    expenses: [], payouts: "none", dels: ["Edited Photos", "Highlight Film", "Documentary Film", "Album"] },
  { key: "p6", name: "Pooja & Arjun Sample Wedding", client: "Pooja Sample", partner: "Arjun Sample", city: "Pushkar", type: "wedding", status: "active", price: 275000, booked: -3, pay: "none", unpaidAdvanceDue: true,
    events: [ev("Wedding", 168, "wedding", "Demo Desert Camp", "Pushkar", { assign: "none" })],
    expenses: [], payouts: "none", dels: ["Edited Photos", "Highlight Film"] },
  { key: "p7", name: "Lata & Nikhil Example Wedding", client: "Lata Example", partner: "Nikhil Example", city: "Jaipur", type: "wedding", status: "active", price: 410000, booked: -90, quote: true, pay: "adv+mid-part",
    events: [ev("Pre-wedding Shoot", -26, "prewedding", "Demo Fort Grounds", "Jaipur"), ev("Haldi", -20, "haldi", GARDEN, "Jaipur"), ev("Wedding", -19, "wedding", PALACE, "Jaipur"), ev("Reception", -19, "reception", PALACE, "Jaipur")],
    expenses: [["travel", 14500, -26, "Cab and fuel (demo)"], ["food", 6200, -19, "Crew meals (demo)"], ["equipment", 9800, -21, "Battery rental (demo)"]],
    payouts: "pending", dels: ["Edited Photos", "Highlight Film", "Teaser / Reel", "Album"],
    delStatus: { "Teaser / Reel": "in_progress", "Edited Photos": "in_progress", "Highlight Film": "review", Album: "not_started" },
    delDue: { "Edited Photos": -3, "Teaser / Reel": 0, "Highlight Film": 5, Album: 40 },
    delAssign: { "Edited Photos": "Kiran Demo", "Teaser / Reel": "Mohan Sample" }, delHidden: ["Album"] },
  { key: "p8", name: "Sana & Imran Testcase Wedding", client: "Sana Testcase", partner: "Imran Testcase", city: "Mumbai", type: "wedding", status: "completed", price: 510000, booked: -150, quote: true, pay: "all", voidDemo: true,
    events: [ev("Pre-wedding Shoot", -76, "prewedding", "Demo Marine Drive", "Mumbai"), ev("Mehendi", -71, "mehendi", "Sample Banquet Hall", "Mumbai"), ev("Sangeet", -70, "sangeet", "Sample Banquet Hall", "Mumbai"), ev("Wedding", -69, "wedding", "Sample Banquet Hall", "Mumbai"), ev("Reception", -69, "reception", "Sample Banquet Hall", "Mumbai")],
    expenses: [["travel", 12000, -76, "Locations scouting (demo)"], ["album", 22000, -30, "Album printing (demo)"], ["food", 8400, -69, "Crew meals (demo)"]],
    payouts: "paid", dels: ["Edited Photos", "Highlight Film", "Teaser / Reel", "Album"] },
  { key: "p9", name: "Rhea & Aditya Placeholder Wedding", client: "Rhea Placeholder", partner: "Aditya Placeholder", city: "Jaipur", type: "wedding", status: "archived", price: 360000, booked: -390, pay: "all",
    events: [ev("Wedding", -300, "wedding", PALACE, "Jaipur", { slots: [s("Candid Photographer", "Jay Retired"), s("Candid Photographer", "Farhan Placeholder"), s("Cinematographer", "Mohan Sample"), s("Traditional Photographer", "Sanjay Example")] }), ev("Reception", -299, "reception", PALACE, "Jaipur")],
    expenses: [["album", 18000, -250, "Album printing (demo)"], ["travel", 9000, -300, "Cab (demo)"]], payouts: "paid", dels: ["Edited Photos", "Highlight Film", "Album"] },
  { key: "p10", name: "Zoya & Faizan Example Wedding", client: "Zoya Example", partner: "Faizan Example", city: "Hyderabad", type: "wedding", status: "completed", price: 440000, booked: -240, pay: "all",
    events: [ev("Wedding", -150, "wedding", "Demo Pearl Gardens", "Hyderabad"), ev("Reception", -149, "reception", "Demo Pearl Gardens", "Hyderabad")],
    expenses: [["travel", 21000, -152, "Flights and hotel (demo)"], ["album", 20000, -105, "Album printing (demo)"]], payouts: "paid", dels: ["Edited Photos", "Highlight Film", "Album"] },
  { key: "p11", name: "Anya & Rohit Example Wedding", client: "Anya Example", partner: "Rohit Example", city: "Hyderabad", type: "wedding", status: "cancelled", price: 300000, booked: -50, pay: "adv",
    events: [ev("Wedding", 1, "wedding", "Demo Pearl Gardens", "Hyderabad"), ev("Reception", 1, "reception", "Demo Pearl Gardens", "Hyderabad")],
    expenses: [], payouts: "none", dels: [] },
  { key: "p12", name: "Kabir & Anya Sample Wedding", client: "Kabir Sample", partner: "Anya Sample", city: "Pune", type: "wedding", status: "completed", price: 290000, booked: -120, pay: "adv+mid", voidDemo: true,
    events: [ev("Wedding", -45, "wedding", GARDEN, "Pune"), ev("Reception", -44, "reception", GARDEN, "Pune")],
    expenses: [["travel", 7600, -45, "Cab (demo)"], ["food", 4100, -45, "Crew meals (demo)"]], payouts: "paid", dels: ["Edited Photos", "Highlight Film", "Album"] },
  { key: "p13", name: "Rohit & Sneha Demo Engagement", client: "Sneha Demo", partner: "Rohit Demo", city: "Pune", type: "engagement", status: "active", price: 85000, booked: -30, pay: "adv",
    events: [ev("Engagement", -8, "engagement", "Example Rooftop Lounge", "Pune")],
    expenses: [["food", 2500, -8, "Crew meals (demo)"]], payouts: "pending", dels: ["Edited Photos", "Teaser / Reel"],
    delStatus: { "Teaser / Reel": "in_progress", "Edited Photos": "not_started" },
    delDue: { "Edited Photos": -2, "Teaser / Reel": 4 }, delAssign: { "Edited Photos": "Kiran Demo" } },
  { key: "p14", name: "Nisha & Sunil Placeholder Wedding", client: "Nisha Placeholder", partner: "Sunil Placeholder", city: "Delhi", type: "wedding", status: "completed", price: 310000, booked: -330, pay: "all",
    events: [ev("Wedding", -215, "wedding", GARDEN, "Delhi"), ev("Reception", -214, "reception", GARDEN, "Delhi")],
    expenses: [["equipment", 15000, -216, "Lighting rental (demo)"], ["food", 5200, -215, "Crew meals (demo)"]], payouts: "paid", dels: ["Edited Photos", "Highlight Film"] },
  { key: "p15", name: "Priya Example Baby Shoot Series", client: "Priya Example", partner: "", city: "Mumbai", type: "other", status: "active", price: 60000, booked: -70, pay: "adv+mid",
    events: [ev("Session 1", -63, "session", "Demo Studio Floor", "Mumbai"), ev("Session 2", -56, "session", "Demo Studio Floor", "Mumbai"), ev("Session 3", -33, "session", "Demo Studio Floor", "Mumbai"), ev("Session 4", -27, "session", "Demo Studio Floor", "Mumbai"), ev("Session 5", -14, "session", "Demo Studio Floor", "Mumbai"), ev("Session 6", -5, "session", "Demo Studio Floor", "Mumbai")],
    expenses: [["other", 3500, -33, "Props (demo)"]], payouts: "mixed", dels: ["Edited Photos", "Album"], delStatus: { "Edited Photos": "in_progress", Album: "not_started" }, delDue: { "Edited Photos": -6, Album: 20 } },
];

export type LeadStatus = "new" | "contacted" | "quoted" | "won" | "lost";
export type LeadSpec = {
  name: string; partner: string; city: string; ageDays: number; status: LeadStatus; source: string;
  weddingOff: number | null; budget: number | null; eventsNote: string; phone: string; email: string;
  followUpOff?: number; lostReason?: string; rawMessage?: string; project?: string; quote?: "draft" | "sent" | "viewed" | "changes_requested" | "expired";
};

/** 15 leads across all stages. The 4 "won" ones belong to projects with accepted quotes. */
export const LEADS: LeadSpec[] = [
  { name: "Divya Sample", partner: "Manoj Sample", city: "Jaipur", ageDays: 2, status: "new", source: "ai_paste", weddingOff: 200, budget: 450000, eventsNote: "Haldi, Sangeet, Wedding", phone: "+12025550131", email: "divya.sample@example.com",
    rawMessage: "Hi! This is Divya (sample). We are getting married in Jaipur around June. Need photo + film for Haldi, Sangeet and Wedding. Budget about 4.5 lakh. Please share packages. (demo text)" },
  { name: "Esha Example", partner: "Nitin Example", city: "Delhi", ageDays: 4, status: "new", source: "enquiry_form", weddingOff: 150, budget: 600000, eventsNote: "Mehendi, Wedding, Reception", phone: "+12025550132", email: "esha.example@example.com" },
  { name: "Falak Demo", partner: "Zubin Demo", city: "Mumbai", ageDays: 9, status: "new", source: "instagram", weddingOff: 240, budget: null, eventsNote: "Wedding only", phone: "+12025550133", email: "falak.demo@example.com" },
  { name: "Gauri Testcase", partner: "Hemant Testcase", city: "Udaipur", ageDays: 12, status: "contacted", source: "referral", weddingOff: 120, budget: 350000, eventsNote: "Haldi, Wedding", phone: "+12025550134", email: "gauri.testcase@example.com", followUpOff: -2, quote: "draft" },
  { name: "Heena Placeholder", partner: "Ishaan Placeholder", city: "Goa", ageDays: 18, status: "contacted", source: "manual", weddingOff: 180, budget: 500000, eventsNote: "Pre-wedding, Wedding", phone: "+12025550135", email: "heena.placeholder@example.com", followUpOff: 3 },
  { name: "Jiya Sample", partner: "Kunal Sample", city: "Pune", ageDays: 26, status: "contacted", source: "enquiry_form", weddingOff: 90, budget: 280000, eventsNote: "Wedding, Reception", phone: "+12025550136", email: "jiya.sample@example.com", followUpOff: 1 },
  { name: "Kavya Example", partner: "Lakshay Example", city: "Jaipur", ageDays: 30, status: "quoted", source: "referral", weddingOff: 110, budget: 420000, eventsNote: "Haldi, Sangeet, Wedding", phone: "+12025550137", email: "kavya.example@example.com", quote: "sent", followUpOff: 2 },
  { name: "Mitali Demo", partner: "Naveen Demo", city: "Delhi", ageDays: 38, status: "quoted", source: "instagram", weddingOff: 140, budget: 380000, eventsNote: "Wedding, Reception", phone: "+12025550138", email: "mitali.demo@example.com", quote: "changes_requested" },
  { name: "Ojas Testcase", partner: "Pari Testcase", city: "Mumbai", ageDays: 55, status: "quoted", source: "manual", weddingOff: 75, budget: 330000, eventsNote: "Engagement, Wedding", phone: "+12025550139", email: "ojas.testcase@example.com", quote: "expired" },
  { name: "Asha Sample", partner: "Ravi Sample", city: "Jaipur", ageDays: 75, status: "won", source: "referral", weddingOff: 3, budget: 480000, eventsNote: "Haldi, Sangeet, Wedding, Reception", phone: "+12025550101", email: "asha.sample@example.com", project: "p1" },
  { name: "Neha Testcase", partner: "Sameer Testcase", city: "Goa", ageDays: 110, status: "won", source: "instagram", weddingOff: 60, budget: 560000, eventsNote: "Pre-wedding, Wedding, Reception", phone: "+12025550103", email: "neha.testcase@example.com", project: "p3" },
  { name: "Lata Example", partner: "Nikhil Example", city: "Jaipur", ageDays: 130, status: "won", source: "enquiry_form", weddingOff: -19, budget: 410000, eventsNote: "Pre-wedding, Haldi, Wedding", phone: "+12025550107", email: "lata.example@example.com", project: "p7" },
  { name: "Sana Testcase", partner: "Imran Testcase", city: "Mumbai", ageDays: 190, status: "won", source: "referral", weddingOff: -69, budget: 510000, eventsNote: "Full wedding week", phone: "+12025550108", email: "sana.testcase@example.com", project: "p8" },
  { name: "Qadir Sample", partner: "Rubina Sample", city: "Lucknow", ageDays: 95, status: "lost", source: "enquiry_form", weddingOff: 40, budget: 200000, eventsNote: "Wedding", phone: "+12025550140", email: "qadir.sample@example.com", lostReason: "Went with another studio (demo)" },
  { name: "Tanvi Demo", partner: "Uday Demo", city: "Kochi", ageDays: 160, status: "lost", source: "other", weddingOff: -10, budget: 150000, eventsNote: "Wedding", phone: "+12025550141", email: "tanvi.demo@example.com", lostReason: "Budget too low (demo)" },
];

export const CLIENT_REQUESTS: { project: string; category: "photos" | "video" | "album" | "other"; text: string; status: "pending" | "done"; source: "studio" | "portal"; ageDays: number; assignee: string | null }[] = [
  { project: "p7", category: "album", text: "Please add the grandparents' family photo to the album (demo request).", status: "pending", source: "portal", ageDays: 3, assignee: "Kiran Demo" },
  { project: "p7", category: "photos", text: "Could we get the haldi photos first? (demo request)", status: "done", source: "portal", ageDays: 9, assignee: "Kiran Demo" },
  { project: "p1", category: "video", text: "Add our song to the teaser, link to follow (demo request).", status: "pending", source: "studio", ageDays: 1, assignee: "Mohan Sample" },
  { project: "p8", category: "photos", text: "Need 20 extra edited photos for the in-laws (demo request).", status: "done", source: "portal", ageDays: 48, assignee: "Leela Testcase" },
  { project: "p13", category: "album", text: "Can the album cover be blue instead of green? (demo request)", status: "pending", source: "portal", ageDays: 2, assignee: null },
  { project: "p15", category: "other", text: "Please send the print sizes for the wall frames (demo request).", status: "pending", source: "studio", ageDays: 5, assignee: "Leela Testcase" },
  { project: "p12", category: "video", text: "Trim the highlight film to three minutes (demo request).", status: "done", source: "studio", ageDays: 30, assignee: "Gita Sample" },
];

export const PACKAGES = [
  { name: "Silver", description: "One-day coverage (demo package)", events: [{ name: "Wedding", crew: [["Candid Photographer", 1, "full"], ["Cinematographer", 1, "full"]] }], services: [] as string[], deliverables: ["Edited Photos", "Teaser / Reel"] },
  { name: "Gold", description: "Three-event coverage with film (demo package)", events: [{ name: "Haldi", crew: [["Candid Photographer", 1, "half"]] }, { name: "Wedding", crew: [["Candid Photographer", 2, "full"], ["Cinematographer", 1, "full"], ["Drone Operator", 1, "half"]] }, { name: "Reception", crew: [["Candid Photographer", 1, "full"], ["Cinematographer", 1, "full"]] }], services: ["LED Screen"], deliverables: ["Edited Photos", "Highlight Film", "Album"] },
];

/** Whole-rupee instalments: 50 / 40 / rest, like the studio's default payment split. */
export function splitInstalments(price: number): [number, number, number] {
  const a = Math.round((price * 0.5) / 100) * 100;
  const m = Math.round((price * 0.4) / 100) * 100;
  return [a, m, price - a - m];
}

export function slotRate(role: string, day: DayType): number {
  const r = ROLE_RATES[role];
  if (!r) throw new Error(`unknown role ${role}`);
  return r[day];
}

/** Which demo project has its client page switched off (the "this link doesn't work" case). */
export const PORTAL_OFF = "p9";

/** What each demo client page shows, for `npm run demo:portal`. */
export const PORTAL_NOTES: Record<string, string> = {
  p1: "adv + middle paid, one receipt voided, next instalment to pay",
  p5: "advance part-paid: UPI amount is the part still owing",
  p6: "nothing paid, advance overdue (red)",
  p7: "partial middle payment, hidden deliverable, portal requests",
  p8: "everything paid, completed",
  p9: "client page switched OFF: friendly not-found",
  p11: "cancelled project: friendly not-found",
};

/** A second studio with no UPI ID (own slug, no members), for the portal's "ask for payment details" fallback. */
export const NO_UPI_STUDIO = { name: "Plain Studio (demo)", slug: "plain-studio-demo" };
export const NO_UPI_PROJECT = "Zara & Omar Nopay Wedding";
