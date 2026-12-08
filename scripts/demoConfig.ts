/** Fixed demo identities. Everything here is obviously fake and only ever exists in the LOCAL stack. */
export const DEMO_SLUG = "demo-studio";
export const DEMO_STUDIO_NAME = "Demo Studio";
export const DEMO_PORT = 3200;

export type DemoRole = "owner" | "manager" | "crew1" | "crew2" | "fresh";

/** A second, EMPTY studio with its own owner login: the only place "Load demo wedding" can be tried. */
export const FRESH_STUDIO = { name: "Fresh Studio (demo)", slug: "fresh-studio-demo" };

export const LOGINS: Record<DemoRole, { email: string; password: string; fullName: string; studioRole: "owner" | "manager" | "crew" }> = {
  owner: { email: "owner@demo-studio.example.com", password: "demo-owner-pass", fullName: "Demo Owner", studioRole: "owner" },
  manager: { email: "manager@demo-studio.example.com", password: "demo-manager-pass", fullName: "Demo Manager", studioRole: "manager" },
  crew1: { email: "crew1@demo-studio.example.com", password: "demo-crew1-pass", fullName: "Kiran Demo", studioRole: "crew" },
  crew2: { email: "crew2@demo-studio.example.com", password: "demo-crew2-pass", fullName: "Mohan Sample", studioRole: "crew" },
  fresh: { email: "fresh@demo-studio.example.com", password: "demo-fresh-pass", fullName: "Fresh Owner", studioRole: "owner" },
};
