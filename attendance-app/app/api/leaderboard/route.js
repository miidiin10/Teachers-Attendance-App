import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { todayInLagos, currentMonthInLagos, formatTimeInLagos, minutesSinceMidnightLagos } from "../../../lib/dates";

export const dynamic = "force-dynamic";

function nextMonthStart(month) {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

function minutesToClock(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "daily";
    const date = searchParams.get("date") || todayInLagos(); // YYYY-MM-DD
    const month = searchParams.get("month") || date.slice(0, 7); // YYYY-MM

    // 1. Fetch ALL records for the current month (Bulletproof, no pagination bugs)
    const startDate = `${month}-01`;
    const endDate = nextMonthStart(month);

    const { data: rawData, error } = await supabaseAdmin
      .from("attendance")
      .select("teacher_id, checkin_date, checkin_time, teachers(name)")
      .gte("checkin_date", startDate)
      .lt("checkin_date", endDate);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // 2. Filter in JS to ensure perfect date matching (bypasses Supabase timestamp quirks)
    const monthlyData = (rawData || []).filter(row => {
      const dateStr = String(row.checkin_date).split("T")[0];
      return dateStr.startsWith(month);
    });

    // 3. Sort chronologically (localeCompare is safe for ISO timestamp strings)
    monthlyData.sort((a, b) => String(a.checkin_time).localeCompare(String(b.checkin_time)));

    // --- DAILY VIEW ---
    if (type === "daily") {
      const dailyRows = monthlyData
        .filter(row => String(row.checkin_date).split("T")[0] === date)
        .map((row, i) => ({
          rank: i + 1,
          name: row.teachers?.name || "Unknown",
          time: formatTimeInLagos(row.checkin_time),
        }));

      return NextResponse.json(
        { date, rows: dailyRows },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } }
      );
    }

    // --- MONTHLY VIEW ---
    if (type === "monthly") {
      const byDay = {};
      for (const row of monthlyData) {
        const dateStr = String(row.checkin_date).split("T")[0];
        if (!byDay[dateStr]) byDay[dateStr] = [];
        byDay[dateStr].push(row);
      }

      const stats = {};
      for (const day of Object.keys(byDay)) {
        const dayRows = byDay[day];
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
          avgMinutes: s.daysPresent > 0 ? s.totalMinutes / s.daysPresent : 0,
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
  } catch (err) {
    console.error("Leaderboard API crashed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
