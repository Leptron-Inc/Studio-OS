/**
 * The fake model used by the local tests. Chosen only by providerMode() === "mock". It returns what the test
 * asks for, so the validator and the form can be exercised without any network call.
 *   text contains MOCK_FAIL      -> throws (as if the API were down)
 *   text contains MOCK_BADJSON   -> a reply that is not JSON
 *   text contains MOCK_JSON: {…} -> that object, verbatim (to feed hostile output to the validator)
 *   anything else                -> a plausible record
 */
export function mockModelReply(chat: string): string {
  if (chat.includes("MOCK_FAIL")) throw new Error("mock model down");
  if (chat.includes("MOCK_BADJSON")) return "Sure! Here is the enquiry: name is Asha.";
  const m = /MOCK_JSON:\s*(\{[\s\S]*\})/.exec(chat);
  if (m?.[1]) return m[1];
  return JSON.stringify({
    name: "Meera Iyer",
    partner_name: "Karan Shah",
    phone: "98200 55555",
    email: null,
    city: "Udaipur",
    wedding_date: "2027-02-20",
    budget_rupees: 450000,
    events_note: "Sangeet 19 Feb, Wedding 20 Feb",
    notes: "Wants candid photos and a short film.",
    uncertain: ["wedding_date", "budget_rupees"],
  });
}
