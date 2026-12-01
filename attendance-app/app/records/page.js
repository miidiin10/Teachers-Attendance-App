"use client";
import { useEffect, useState } from "react";

export default function RecordsPage() {
  const [data, setData] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  });

  useEffect(() => {
    const timestamp = new Date().getTime();
    fetch(`/api/records?month=${currentMonth}&t=${timestamp}`, { 
      cache: "no-store",
      headers: {
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    })
      .then((r) => r.json())
      .then((d) => {
        console.log("Records API response:", d);
        setData(d);
      })
      .catch(err => console.error("Fetch error:", err));
  }, [currentMonth]);

  if (!data) {
    return (
      <main className="pt-10">
        <p className="text-center text-sm text-slate-400">Loading...</p>
      </main>
    );
  }

  const days = Array.from({ length: data.daysInMonth }, (_, i) => i + 1);
  const monthLabel = new Date(`${data.month}-01T00:00:00`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  function goToPreviousMonth() {
    const [year, month] = currentMonth.split("-").map(Number);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    setCurrentMonth(`${prevYear}-${String(prevMonth).padStart(2, "0")}`);
  }

  function goToNextMonth() {
    const [year, month] = currentMonth.split("-").map(Number);
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    setCurrentMonth(`${nextYear}-${String(nextMonth).padStart(2, "0")}`);
  }

  function goToCurrentMonth() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    setCurrentMonth(`${year}-${month}`);
  }

  return (
    <main className="pt-10 space-y-4 pb-10">
      <h1 className="text-xl font-bold text-center">Daily Record</h1>
      
      {/* Month Navigation */}
      <div className="flex items-center justify-center gap-2">
        <button 
          onClick={goToPreviousMonth}
          className="bg-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg text-sm font-medium"
        >
          ← Previous
        </button>
        <button 
          onClick={goToCurrentMonth}
          className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-1 rounded-lg text-sm font-medium"
        >
          Current Month
        </button>
        <button 
          onClick={goToNextMonth}
          className="bg-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg text-sm font-medium"
        >
          Next →
        </button>
      </div>

      <p className="text-center text-sm text-slate-500">{monthLabel}</p>

      {data.teachers.length === 0 ? (
        <p className="text-center text-sm text-slate-400 pt-4">No teachers added yet.</p>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 bg-white text-left font-medium text-slate-600 p-2 border-b border-r border-slate-100 whitespace-nowrap">
                  Teacher
                </th>
                {days.map((d) => (
                  <th
                    key={d}
                    className="font-medium text-slate-500 p-2 border-b border-slate-100 text-center min-w-[46px]"
                  >
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.teachers.map((t) => (
                <tr key={t.id}>
                  <td className="sticky left-0 bg-white font-medium text-slate-700 p-2 border-r border-b border-slate-50 whitespace-nowrap">
                    {t.name}
                  </td>
                  {days.map((d) => {
                    const time = data.records[t.id]?.[d];
                    return (
                      <td
                        key={d}
                        className={`p-2 border-b border-slate-50 text-center whitespace-nowrap ${
                          time ? "text-slate-700" : "text-slate-300"
                        }`}
                      >
                        {time ? time.slice(0, 5) : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-center text-xs text-slate-400">
        Scroll sideways to see every day. Use the navigation buttons above to view past or future months.
      </p>
    </main>
  );
}
