"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { createRequest } from "../actions";
import { REQUEST_CATEGORIES, REQUEST_CATEGORY_LABELS, type RequestCategory } from "../constants";

const NONE = "none";

/** "Log a request": add one by hand (a call or WhatsApp message from the couple). Day 11's portal form uses the same fields. */
export function LogRequestDialog({
  projects, people, projectId, label = "Log a request",
}: {
  projects: { id: string; name: string }[];
  people: { id: string; name: string; active: boolean }[];
  /** Fixed project (project tab). Otherwise the dialog asks for one. */
  projectId?: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [project, setProject] = useState<string | null>(projectId ?? null);
  const [category, setCategory] = useState<string>("photos");
  const [description, setDescription] = useState("");
  const [assignee, setAssignee] = useState(NONE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!project) {
      setError("Choose a project.");
      return;
    }
    setSaving(true);
    setError(null);
    const res = await createRequest({ project_id: project, category: category as RequestCategory, description, assigned_to: assignee === NONE ? null : assignee });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success("Request logged");
    setOpen(false);
    setDescription("");
    setAssignee(NONE);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus /> {label}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log a request</DialogTitle>
          <DialogDescription>Something the couple asked for, so nothing gets lost.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {!projectId && (
            <FormField label="Project" htmlFor="req-project" required>
              <OptionSelect id="req-project" value={project} onChange={setProject} options={projects.map((p) => ({ value: p.id, label: p.name }))} placeholder="Choose a project" alignItemWithTrigger={false} />
            </FormField>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Category" htmlFor="req-category">
              <OptionSelect id="req-category" value={category} onChange={setCategory} options={REQUEST_CATEGORIES.map((c) => ({ value: c, label: REQUEST_CATEGORY_LABELS[c] }))} alignItemWithTrigger={false} />
            </FormField>
            <FormField label="Assign to" htmlFor="req-assignee">
              <OptionSelect
                id="req-assignee"
                value={assignee}
                onChange={setAssignee}
                options={[{ value: NONE, label: "Unassigned" }, ...people.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name }))]}
                alignItemWithTrigger={false}
              />
            </FormField>
          </div>
          <FormField label="What did they ask for?" htmlFor="req-description" required>
            <Textarea id="req-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={4000} />
          </FormField>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving || description.trim() === ""}>
            {saving && <Loader2 className="animate-spin" />}
            Log request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
