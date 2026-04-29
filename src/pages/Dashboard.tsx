import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, BookOpen, ClipboardCheck, Trophy } from "lucide-react";
import PageHeader from "@/components/PageHeader";

interface Stats {
  students: number;
  subjects: number;
  attendanceToday: number;
  marksRecords: number;
}

const cards = [
  { key: "students" as const, label: "Total Students", icon: Users, color: "bg-gradient-primary" },
  { key: "subjects" as const, label: "Subjects", icon: BookOpen, color: "bg-gradient-accent" },
  { key: "attendanceToday" as const, label: "Attendance Today", icon: ClipboardCheck, color: "bg-success" },
  { key: "marksRecords" as const, label: "Marks Recorded", icon: Trophy, color: "bg-warning" },
];

export default function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    students: 0,
    subjects: 0,
    attendanceToday: 0,
    marksRecords: 0,
  });

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    (async () => {
      const [s, sub, att, m] = await Promise.all([
        supabase.from("students").select("*", { count: "exact", head: true }),
        supabase.from("subjects").select("*", { count: "exact", head: true }),
        supabase.from("attendance").select("*", { count: "exact", head: true }).eq("date", today),
        supabase.from("marks").select("*", { count: "exact", head: true }),
      ]);
      setStats({
        students: s.count ?? 0,
        subjects: sub.count ?? 0,
        attendanceToday: att.count ?? 0,
        marksRecords: m.count ?? 0,
      });
    })();
  }, []);

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Overview of your institution at a glance"
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ key, label, icon: Icon, color }) => (
          <Card key={key} className="shadow-elegant border-border/60 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {label}
              </CardTitle>
              <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${color}`}>
                <Icon className="h-4 w-4 text-primary-foreground" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats[key]}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-6 shadow-elegant border-border/60">
        <CardHeader>
          <CardTitle>Welcome to EduTrack</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Use the sidebar to manage students, subjects, attendance and results.</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Students</strong> — add, edit and remove student records.</li>
            <li><strong>Subjects</strong> — create subjects and assign them to students.</li>
            <li><strong>Attendance</strong> — mark daily present/absent per student.</li>
            <li><strong>Results</strong> — enter marks, see totals, percentages and pass/fail.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
