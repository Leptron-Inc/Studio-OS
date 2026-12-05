import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ProjectHeader } from "@/features/projects/components/ProjectHeader";
import { ProjectTabs } from "@/features/projects/components/ProjectTabs";
import { getProject } from "@/features/projects/queries";

export async function generateMetadata({ params }: LayoutProps<"/app/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = z.uuid().safeParse(id).success ? await getProject(id) : null;
  return { title: data?.project.name ?? "Project" };
}

/** Header + section tabs; each tab is its own route so later days just fill one in. */
export default async function ProjectLayout({ params, children }: LayoutProps<"/app/projects/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const data = await getProject(id);
  if (!data) notFound();

  return (
    <>
      <ProjectHeader data={data} />
      <ProjectTabs id={id} money={data.money} />
      {children}
    </>
  );
}
