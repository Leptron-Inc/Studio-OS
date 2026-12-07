"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/app/FormField";
import { OptionSelect } from "@/components/app/OptionSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createDeliverable } from "../actions";

const NONE = "none";

/** Add a deliverable to a project by hand (quotes and packages add theirs automatically). */
export function AddDeliverableDialog({ projectId, types, label = "Add deliverable" }: { projectId: string; types: { id: string; name: string }[]; label?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [spec, setSpec] = useState("");
  const [due, setDue] = useState("");
  const [type, setType] = useState(NONE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await createDeliverable({ project_id: projectId, name, spec, due_date: due === "" ? null : due, deliverable_type_id: type === NONE ? null : type });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.success("Deliverable added");
    setOpen(false);
    setName("");
    setSpec("");
    setDue("");
    setType(NONE);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus /> {label}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a deliverable</DialogTitle>
          <DialogDescription>What the couple receives, for example Highlight film.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <FormField label="Name" htmlFor="dlv-name" required>
            <Input id="dlv-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus />
          </FormField>
          <FormField label="Spec" htmlFor="dlv-spec" hint="Optional, for example 500 photos or 4-5 minutes.">
            <Input id="dlv-spec" value={spec} onChange={(e) => setSpec(e.target.value)} maxLength={2000} />
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Due date" htmlFor="dlv-due">
              <Input id="dlv-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </FormField>
            <FormField label="Type" htmlFor="dlv-type">
              <OptionSelect id="dlv-type" value={type} onChange={setType} options={[{ value: NONE, label: "None" }, ...types.map((t) => ({ value: t.id, label: t.name }))]} alignItemWithTrigger={false} />
            </FormField>
          </div>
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
          <Button onClick={() => void save()} disabled={saving || name.trim() === ""}>
            {saving && <Loader2 className="animate-spin" />}
            Add
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
