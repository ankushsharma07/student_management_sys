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
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/PageHeader";

interface Student { id: string; name: string; roll_number: string; }
interface AttRow { id: string; student_id: string; date: string; status: "present" | "absent"; }

export default function Attendance() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttRow[]>([]);
  const [history, setHistory] = useState<AttRow[]>([]);

  const load = async () => {
    const [stu, today, all] = await Promise.all([
      supabase.from("students").select("id,name,roll_number").order("roll_number"),
      supabase.from("attendance").select("*").eq("date", date),
      supabase.from("attendance").select("*").order("date", { ascending: false }).limit(200),
    ]);
    if (stu.error) toast.error(stu.error.message);
    setStudents(stu.data ?? []);
    setRecords((today.data ?? []) as AttRow[]);
    setHistory((all.data ?? []) as AttRow[]);
  };

  useEffect(() => { load(); }, [date]);

  const statusFor = (studentId: string) =>
    records.find((r) => r.student_id === studentId)?.status;

  const mark = async (studentId: string, status: "present" | "absent") => {
    const existing = records.find((r) => r.student_id === studentId);
    const { error } = existing
      ? await supabase.from("attendance").update({ status }).eq("id", existing.id)
      : await supabase.from("attendance").insert({ student_id: studentId, date, status });
    if (error) return toast.error(error.message);
    load();
  };

  const summary = useMemo(() => {
    const map = new Map<string, { p: number; a: number }>();
    for (const r of history) {
      const e = map.get(r.student_id) ?? { p: 0, a: 0 };
      if (r.status === "present") e.p++; else e.a++;
      map.set(r.student_id, e);
    }
    return map;
  }, [history]);

  const presentCount = records.filter((r) => r.status === "present").length;
  const absentCount = records.filter((r) => r.status === "absent").length;

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Mark daily attendance and view history"
      />

      <div className="grid gap-4 md:grid-cols-3 mb-4">
        <Card className="shadow-elegant border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Date</CardTitle></CardHeader>
          <CardContent>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </CardContent>
        </Card>
        <Card className="shadow-elegant border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Present</CardTitle></CardHeader>
          <CardContent><div className="text-3xl font-bold text-success">{presentCount}</div></CardContent>
        </Card>
        <Card className="shadow-elegant border-border/60">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Absent</CardTitle></CardHeader>
          <CardContent><div className="text-3xl font-bold text-destructive">{absentCount}</div></CardContent>
        </Card>
      </div>

      <Card className="shadow-elegant border-border/60 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Roll No.</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Lifetime P / A</TableHead>
              <TableHead className="text-right">Mark</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No students yet.</TableCell></TableRow>
            ) : students.map((s) => {
              const status = statusFor(s.id);
              const sum = summary.get(s.id) ?? { p: 0, a: 0 };
              return (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.roll_number}</TableCell>
                  <TableCell>{s.name}</TableCell>
                  <TableCell>
                    {status === "present" ? <Badge className="bg-success text-success-foreground">Present</Badge>
                      : status === "absent" ? <Badge variant="destructive">Absent</Badge>
                      : <Badge variant="outline">Not marked</Badge>}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                    {sum.p} / {sum.a}
                  </TableCell>
                  <TableCell className="text-right space-x-2">
                    <Button size="sm" variant={status === "present" ? "default" : "outline"}
                      onClick={() => mark(s.id, "present")}
                      className={status === "present" ? "bg-success hover:bg-success/90" : ""}>
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant={status === "absent" ? "destructive" : "outline"}
                      onClick={() => mark(s.id, "absent")}>
                      <X className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
