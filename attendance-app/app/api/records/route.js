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

    // Fetch ALL attendance records (no date filter - we'll filter in JS)
    let allRecords = [];
    const pageSize = 1000;
    let page = 0;
    let keepFetching = true;

    while (keepFetching) {
      const from = page * pageSize;
      const to = from + pageSize - 1;

      const { data, error } = await supabaseAdmin
        .from("attendance")
        .select("teacher_id, checkin_date, checkin_time")
        .range(from, to)
        .order("checkin_date", { ascending: false }); // Newest first

      if (error) {
        console.error(`Pagination error on page ${page}:`, error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      if (!data || data.length === 0) {
        keepFetching = false;
      } else {
        allRecords = allRecords.concat(data);
        
        if (data.length < pageSize) {
          keepFetching = false;
        }
        
        page++;
        
        // Safety limit
        if (page > 100) {
          keepFetching = false;
        }
      }
    }

    console.log(`Total records fetched from DB: ${allRecords.length}`);

    // Filter in JavaScript for the requested month
    const records = {};
    const dayCounts = {};
    let monthRecordCount = 0;

    for (const row of allRecords) {
      // Extract date string robustly
      let dateStr = String(row.checkin_date);
      
      if (dateStr.includes("T")) {
        dateStr = dateStr.split("T")[0];
      } else if (dateStr.includes(" ")) {
        dateStr = dateStr.split(" ")[0];
      }

      // Check if this record is for the requested month
      if (dateStr.startsWith(month)) {
        monthRecordCount++;
        
        // Extract day number
        const day = parseInt(dateStr.slice(-2), 10);
        
        if (day >= 1 && day <= daysInMonth) {
          if (!records[row.teacher_id]) records[row.teacher_id] = {};
          records[row.teacher_id][day] = formatTimeInLagos(row.checkin_time);
          
          dayCounts[day] = (dayCounts[day] || 0) + 1;
        }
      }
    }

    console.log(`Records for ${month}: ${monthRecordCount}`);
    console.log(`Day counts:`, dayCounts);

    return NextResponse.json(
      { 
        month, 
        daysInMonth, 
        teachers, 
        records,
        debug: {
          totalRecordsFromDB: allRecords.length,
          recordsForMonth: monthRecordCount,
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
