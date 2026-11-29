// All arrival-time logic is anchored to Lagos time (WAT, UTC+1),
// regardless of what timezone the server or the teacher's phone is in.
const TZ = "Africa/Lagos";

export function todayInLagos() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
}

export function currentMonthInLagos() {
  const d = todayInLagos();
  return d.slice(0, 7); // YYYY-MM
}

export function formatTimeInLagos(isoString) {
  if (!isoString) return "";
  // If it's already a simple time string like "08:30:00", return it as-is
  if (/^\d{2}:\d{2}:\d{2}$/.test(isoString)) {
    return isoString;
  }
  // Otherwise, format the full ISO string to Lagos time
  return new Date(isoString).toLocaleTimeString("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

// Minutes since midnight (Lagos time) - used to average arrival times.
export function minutesSinceMidnightLagos(isoString) {
  if (!isoString) return 0;
  
  let timeStr = isoString;
  // If it's a full ISO string, convert to Lagos time first
  if (!/^\d{2}:\d{2}:\d{2}$/.test(isoString)) {
    timeStr = new Date(isoString).toLocaleTimeString("en-GB", {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  }
  
  const [h, m, s] = timeStr.split(":").map(Number);
  return h * 60 + m + (s || 0) / 60;
}

// "HH:MM" -> minutes since midnight. Used for the school-hours window.
export function parseHHMM(str) {
  const [h, m] = str.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function currentMinutesInLagos() {
  const now = new Date();
  const lagosTime = now.toLocaleTimeString("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const [h, m] = lagosTime.split(":").map(Number);
  return h * 60 + m;
}
