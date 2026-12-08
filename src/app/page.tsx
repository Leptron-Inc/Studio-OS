import { redirect } from "next/navigation";

// The marketing site (landing, pricing) lives on the separate Leptron website, not in this app.
// Anyone who lands here goes to sign-in; signed-in users are sent on to /app from there.
export default function Home() {
  redirect("/login");
}
