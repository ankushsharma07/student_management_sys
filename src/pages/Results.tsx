import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import PageHeader from "@/components/PageHeader";

interface Student { id: string; name: string; roll_number: string; }
interface Subject { id: string; name: string; code: string; max_marks: number; pass_marks: number; }
interface Assignment { student_id: string; subject_id: string; }
interface Mark { id: string; student_id: string; subject_id: string; marks_obtained: number; }

export default function Results() {
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [draft, setDraft] = useState<Record<string, string>>({});

  const load = async () => {
    const [stu, sub, asg, mk] = await Promise.all([
      supabase.from("students").select("id,name,roll_number").order("roll_number"),
      supabase.from("subjects").select("*").order("name"),
      supabase.from("student_subjects").select("student_id,subject_id"),
      supabase.from("marks").select("*"),
    ]);
    setStudents(stu.data ?? []);
    setSubjects(sub.data ?? []);
    setAssignments(asg.data ?? []);
    setMarks((mk.data ?? []) as Mark[]);
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selected) return;
    const next: Record<string, string> = {};
    for (const m of marks.filter((m) => m.student_id === selected)) {
      next[m.subject_id] = String(m.marks_obtained);
    }
    setDraft(next);
  }, [selected, marks]);

  const subjectsForStudent = useMemo(() => {
    if (!selected) return [];
    const ids = new Set(assignments.filter((a) => a.student_id === selected).map((a) => a.subject_id));
    return subjects.filter((s) => ids.has(s.id));
  }, [selected, subjects, assignments]);

  const saveMark = async (subjectId: string) => {
    if (!selected) return;
    const value = Number(draft[subjectId] ?? 0);
    const subj = subjects.find((s) => s.id === subjectId);
    if (!subj) return;
    if (isNaN(value) || value < 0 || value > subj.max_marks) {
      return toast.error(`Marks must be between 0 and ${subj.max_marks}`);
    }
    const existing = marks.find((m) => m.student_id === selected && m.subject_id === subjectId);
    const { error } = existing
      ? await supabase.from("marks").update({ marks_obtained: value }).eq("id", existing.id)
      : await supabase.from("marks").insert({ student_id: selected, subject_id: subjectId, marks_obtained: value });
    if (error) return toast.error(error.message);
    toast.success("Marks saved");
    load();
  };

  const summary = useMemo(() => {
    if (!selected) return null;
    const rows = subjectsForStudent.map((s) => {
      const m = marks.find((x) => x.student_id === selected && x.subject_id === s.id);
      const obtained = m ? Number(m.marks_obtained) : null;
      const passed = obtained !== null ? obtained >= s.pass_marks : null;
      return { subject: s, obtained, passed };
    });
    const totalMax = rows.reduce((a, r) => a + r.subject.max_marks, 0);
    const totalObtained = rows.reduce((a, r) => a + (r.obtained ?? 0), 0);
    const allEntered = rows.length > 0 && rows.every((r) => r.obtained !== null);
    const percentage = totalMax ? (totalObtained / totalMax) * 100 : 0;
    const overallPass = allEntered && rows.every((r) => r.passed);
    return { rows, totalMax, totalObtained, percentage, allEntered, overallPass };
  }, [selected, subjectsForStudent, marks]);

  const allResults = useMemo(() => {
    return students.map((stu) => {
      const stuSubjectIds = assignments.filter((a) => a.student_id === stu.id).map((a) => a.subject_id);
      const stuSubjects = subjects.filter((s) => stuSubjectIds.includes(s.id));
      const stuMarks = marks.filter((m) => m.student_id === stu.id);
      const totalMax = stuSubjects.reduce((a, s) => a + s.max_marks, 0);
      const totalObt = stuMarks.reduce((a, m) => a + Number(m.marks_obtained), 0);
      const allEntered = stuSubjects.length > 0 && stuSubjects.every((s) => stuMarks.some((m) => m.subject_id === s.id));
      const pass = allEntered && stuSubjects.every((s) => {
        const m = stuMarks.find((x) => x.subject_id === s.id);
        return m && Number(m.marks_obtained) >= s.pass_marks;
      });
      return {
        student: stu,
        subjects: stuSubjects.length,
        totalMax,
        totalObt,
        percentage: totalMax ? (totalObt / totalMax) * 100 : 0,
        status: stuSubjects.length === 0 ? "no-subjects" : !allEntered ? "incomplete" : pass ? "pass" : "fail",
      };
    });
  }, [students, subjects, assignments, marks]);

  return (
    <div>
      <PageHeader title="Results" description="Enter marks and view computed results" />

      <Card className="shadow-elegant border-border/60 mb-6">
        <CardHeader>
          <CardTitle className="text-base">Enter / update marks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5 max-w-sm">
            <Label>Student</Label>
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger><SelectValue placeholder="Select a student" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name} · {s.roll_number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selected && subjectsForStudent.length === 0 && (
            <p className="text-sm text-muted-foreground">No subjects assigned to this student. Assign subjects first.</p>
          )}

          {subjectsForStudent.length > 0 && (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Subject</TableHead>
                    <TableHead>Max</TableHead>
                    <TableHead>Pass</TableHead>
                    <TableHead>Obtained</TableHead>
                    <TableHead className="text-right">Save</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subjectsForStudent.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell className="font-medium">{sub.name} <span className="text-muted-foreground">({sub.code})</span></TableCell>
                      <TableCell>{sub.max_marks}</TableCell>
                      <TableCell>{sub.pass_marks}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          className="w-24"
                          value={draft[sub.id] ?? ""}
                          onChange={(e) => setDraft({ ...draft, [sub.id]: e.target.value })}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" onClick={() => saveMark(sub.id)} className="bg-gradient-primary">Save</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {summary && summary.rows.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-4 pt-2">
              <Stat label="Total" value={`${summary.totalObtained} / ${summary.totalMax}`} />
              <Stat label="Percentage" value={`${summary.percentage.toFixed(2)}%`} />
              <Stat
                label="Result"
                value={!summary.allEntered ? "Incomplete" : summary.overallPass ? "PASS" : "FAIL"}
                tone={!summary.allEntered ? "muted" : summary.overallPass ? "success" : "destructive"}
              />
              <Stat label="Subjects" value={String(summary.rows.length)} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-elegant border-border/60 overflow-hidden">
        <CardHeader><CardTitle className="text-base">Result Summary — All Students</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Roll No.</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Subjects</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Percentage</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allResults.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No students yet.</TableCell></TableRow>
              )}
              {allResults.map((r) => (
                <TableRow key={r.student.id}>
                  <TableCell className="font-medium">{r.student.roll_number}</TableCell>
                  <TableCell>{r.student.name}</TableCell>
                  <TableCell>{r.subjects}</TableCell>
                  <TableCell>{r.totalObt} / {r.totalMax}</TableCell>
                  <TableCell>{r.percentage.toFixed(2)}%</TableCell>
                  <TableCell>
                    {r.status === "pass" && <Badge className="bg-success text-success-foreground">PASS</Badge>}
                    {r.status === "fail" && <Badge variant="destructive">FAIL</Badge>}
                    {r.status === "incomplete" && <Badge variant="outline">Incomplete</Badge>}
                    {r.status === "no-subjects" && <Badge variant="secondary">No subjects</Badge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "success" | "destructive" | "muted" }) {
  const color =
    tone === "success" ? "text-success"
      : tone === "destructive" ? "text-destructive"
      : tone === "muted" ? "text-muted-foreground"
      : "text-foreground";
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}
