import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { todayInLagos, currentMonthInLagos, formatTimeInLagos, minutesSinceMidnightLagos } from "../../../lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "daily";

  if (type === "daily") {
    const date = searchParams.get("date") || todayInLagos();
    
    // Calculate the next day for a robust range query (handles date/timestamp columns perfectly)
    const startDate = date;
    const endDate = new Date(new Date(date).getTime() + 86400000).toISOString().split('T')[0];

    const { data, error } = await supabaseAdmin
      .from("attendance")
      .select("teacher_id, checkin_date, checkin_time, teachers(name)") // Added teacher_id!
      .gte("checkin_date", startDate)
      .lt("checkin_date", endDate)
      .order("checkin_time", { ascending: true });

    if (error) {
      console.error("Leaderboard daily fetch error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = (data || []).map((row, i) => ({
      rank: i + 1,
      name: row.teachers?.name || "Unknown",
      time: formatTimeInLagos(row.checkin_time),
    }));

    return NextResponse.json(
      { date, rows },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } }
    );
  }

  if (type === "monthly") {
    const month = searchParams.get("month") || currentMonthInLagos();
    const [year, mon] = month.split("-").map(Number);
    const startDate = `${month}-01`;
    const endDate = mon === 12 ? `${year + 1}-01-01` : `${year}-${String(mon + 1).padStart(2, "0")}-01`;

    const { data: rawData, error } = await supabaseAdmin
      .from("attendance")
      .select("teacher_id, checkin_date, checkin_time, teachers(name)")
      .gte("checkin_date", startDate)
      .lt("checkin_date", endDate)
      .order("checkin_date", { ascending: true })
      .order("checkin_time", { ascending: true });

    if (error) {
      console.error("Leaderboard monthly fetch error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const byDay = {};
    for (const row of (rawData || [])) {
      if (!byDay[row.checkin_date]) byDay[row.checkin_date] = [];
      byDay[row.checkin_date].push(row);
    }

    const stats = {};
    for (const dateKey of Object.keys(byDay)) {
      const dayRows = byDay[dateKey];
      dayRows.forEach((row, i) => {
        const id = row.teacher_id;
        if (!stats[id]) {
          stats[id] = { name: row.teachers?.name || "Unknown", firstPlaceDays: 0, daysPresent: 0, totalMinutes: 0 };
        }
        stats[id].daysPresent += 1;
        stats[id].totalMinutes += minutesSinceMidnightLagos(row.checkin_time);
        if (i === 0) stats[id].firstPlaceDays += 1;
      });
    }

    const ranked = Object.entries(stats)
      .map(([id, s]) => ({
        teacherId: id,
        name: s.name,
        firstPlaceDays: s.firstPlaceDays,
        daysPresent: s.daysPresent,
        avgMinutes: s.totalMinutes / s.daysPresent,
      }))
      .sort((a, b) => b.firstPlaceDays - a.firstPlaceDays || a.avgMinutes - b.avgMinutes)
      .map((s, i) => ({
        ...s,
        rank: i + 1,
        avgTime: minutesToClock(s.avgMinutes),
      }));

    return NextResponse.json(
      { month, rows: ranked, winner: ranked[0] || null },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } }
    );
  }

  return NextResponse.json({ error: "Unknown type" }, { status: 400 });
}

function minutesToClock(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${hh}:${mm}`;
}
