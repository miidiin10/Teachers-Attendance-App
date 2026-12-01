import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { currentMonthInLagos, formatTimeInLagos } from "../../../lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month") || currentMonthInLagos(); // YYYY-MM

    const [year, mon] = month.split("-").map(Number);
    const daysInMonth = new Date(year, mon, 0).getDate();

    const { data: teacherRows, error: teacherErr } = await supabaseAdmin
      .from("teachers")
      .select("id, name");
    if (teacherErr) return NextResponse.json({ error: teacherErr.message }, { status: 500 });
    const teachers = [...teacherRows].sort((a, b) => a.name.localeCompare(b.name));

    const startDate = `${month}-01`;
    const endDate = mon === 12 ? `${year + 1}-01-01` : `${year}-${String(mon + 1).padStart(2, "0")}-01`;

    const { data: attendanceRows, error: attErr } = await supabaseAdmin
      .from("attendance")
      .select("teacher_id, checkin_date, checkin_time")
      .gte("checkin_date", startDate)
      .lt("checkin_date", endDate)
      .order("checkin_date", { ascending: true })
      .order("checkin_time", { ascending: true });

    if (attErr) {
      console.error("Attendance fetch error:", attErr);
      return NextResponse.json({ error: attErr.message }, { status: 500 });
    }

    console.log(`Fetched ${attendanceRows?.length || 0} records for ${month}`);

    const records = {};
    const dayCounts = {};
    
    if (attendanceRows) {
      for (const row of attendanceRows) {
        // Extract date string - handle multiple formats
        let dateStr = String(row.checkin_date);
        
        // Remove any time portion if present
        if (dateStr.includes("T")) {
          dateStr = dateStr.split("T")[0];
        } else if (dateStr.includes(" ")) {
          dateStr = dateStr.split(" ")[0];
        }
        
        // Extract the day number (last 2 characters of YYYY-MM-DD)
        const day = parseInt(dateStr.slice(-2), 10);
        
        console.log(`Processing row: checkin_date="${row.checkin_date}" -> dateStr="${dateStr}" -> day=${day}`);
        
        if (day >= 1 && day <= daysInMonth) {
          if (!records[row.teacher_id]) records[row.teacher_id] = {};
          records[row.teacher_id][day] = formatTimeInLagos(row.checkin_time);
          
          dayCounts[day] = (dayCounts[day] || 0) + 1;
        }
      }
    }

    console.log(`Day counts for ${month}:`, dayCounts);

    return NextResponse.json(
      { 
        month, 
        daysInMonth, 
        teachers, 
        records,
        debug: {
          recordsFetched: attendanceRows?.length || 0,
          dayCounts: dayCounts
        }
      },
      { 
        headers: { 
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0',
          'Pragma': 'no-cache',
          'Expires': '0',
          'Surrogate-Control': 'no-store'
        } 
      }
    );
  } catch (err) {
    console.error("API route crashed:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
