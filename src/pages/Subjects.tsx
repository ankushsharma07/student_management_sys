import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Link2 } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/PageHeader";

interface Subject {
  id: string;
  name: string;
  code: string;
  max_marks: number;
  pass_marks: number;
}
interface Student { id: string; name: string; roll_number: string; }
interface Assignment { id: string; student_id: string; subject_id: string; }

const emptySubject = { name: "", code: "", max_marks: 100, pass_marks: 40 };

export default function Subjects() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...emptySubject });
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignSubject, setAssignSubject] = useState<string>("");
  const [assignStudent, setAssignStudent] = useState<string>("");

  const load = async () => {
    const [subRes, stuRes, asgRes] = await Promise.all([
      supabase.from("subjects").select("*").order("name"),
      supabase.from("students").select("id,name,roll_number").order("name"),
      supabase.from("student_subjects").select("*"),
    ]);
    if (subRes.error) toast.error(subRes.error.message);
    setSubjects(subRes.data ?? []);
    setStudents(stuRes.data ?? []);
    setAssignments(asgRes.data ?? []);
  };

  useEffect(() => { load(); }, []);

  const addSubject = async () => {
    if (!form.name || !form.code) return toast.error("Name and code required");
    const { error } = await supabase.from("subjects").insert({
      name: form.name,
      code: form.code,
      max_marks: Number(form.max_marks),
      pass_marks: Number(form.pass_marks),
    });
    if (error) return toast.error(error.message);
    toast.success("Subject added");
    setOpen(false);
    setForm({ ...emptySubject });
    load();
  };

  const deleteSubject = async (id: string) => {
    if (!confirm("Delete this subject?")) return;
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Subject deleted");
    load();
  };

  const assign = async () => {
    if (!assignStudent || !assignSubject) return;
    const { error } = await supabase
      .from("student_subjects")
      .insert({ student_id: assignStudent, subject_id: assignSubject });
    if (error) return toast.error(error.message);
    toast.success("Assigned");
    setAssignStudent("");
    load();
  };

  const unassign = async (id: string) => {
    const { error } = await supabase.from("student_subjects").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  };

  const studentsForSubject = (subjectId: string) =>
    assignments
      .filter((a) => a.subject_id === subjectId)
      .map((a) => ({ ...a, student: students.find((s) => s.id === a.student_id) }))
      .filter((a) => a.student);

  return (
    <div>
      <PageHeader
        title="Subjects"
        description="Create subjects and assign them to students"
        actions={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(true)}>
              <Link2 className="h-4 w-4 mr-2" /> Assign
            </Button>
            <Button onClick={() => setOpen(true)} className="bg-gradient-primary shadow-elegant">
              <Plus className="h-4 w-4 mr-2" /> Add Subject
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {subjects.length === 0 && (
          <Card className="shadow-elegant border-border/60 col-span-full">
            <CardContent className="py-8 text-center text-muted-foreground">
              No subjects yet.
            </CardContent>
          </Card>
        )}
        {subjects.map((sub) => {
          const enrolled = studentsForSubject(sub.id);
          return (
            <Card key={sub.id} className="shadow-elegant border-border/60">
              <CardHeader className="flex flex-row items-start justify-between pb-3">
                <div>
                  <CardTitle className="text-lg">{sub.name}</CardTitle>
                  <div className="flex gap-2 mt-1">
                    <Badge variant="secondary">{sub.code}</Badge>
                    <Badge variant="outline">Max {sub.max_marks}</Badge>
                    <Badge variant="outline">Pass {sub.pass_marks}</Badge>
                  </div>
                </div>
                <Button size="icon" variant="ghost" onClick={() => deleteSubject(sub.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </CardHeader>
              <CardContent>
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  ENROLLED ({enrolled.length})
                </p>
                {enrolled.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No students assigned</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {enrolled.map((a) => (
                      <Badge
                        key={a.id}
                        variant="secondary"
                        className="cursor-pointer hover:bg-destructive/10"
                        onClick={() => unassign(a.id)}
                      >
                        {a.student!.name} · {a.student!.roll_number} ✕
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add subject dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Subject</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Code</Label>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Max marks</Label>
              <Input type="number" value={form.max_marks} onChange={(e) => setForm({ ...form, max_marks: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Pass marks</Label>
              <Input type="number" value={form.pass_marks} onChange={(e) => setForm({ ...form, pass_marks: Number(e.target.value) })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={addSubject} className="bg-gradient-primary">Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Assign Subject to Student</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select value={assignSubject} onValueChange={setAssignSubject}>
                <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name} ({s.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Student</Label>
              <Select value={assignStudent} onValueChange={setAssignStudent}>
                <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name} · {s.roll_number}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Close</Button>
            <Button onClick={assign} className="bg-gradient-primary">Assign</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
