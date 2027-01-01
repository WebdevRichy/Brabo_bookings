import React, { useMemo, useState } from "react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function getTodayISO() {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth(), now.getDate());
}

export function toISO(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(
    day
  ).padStart(2, "0")}`;
}

export function addDaysISO(isoStr, days) {
  const [y, m, d] = String(isoStr).split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return toISO(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function formatShortDate(isoStr) {
  if (!isoStr) return "";
  const [y, m, d] = String(isoStr).split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function isNightBooked(isoStr, bookedRanges = []) {
  return bookedRanges.some(
    (range) => isoStr >= range.checkIn && isoStr < range.checkOut
  );
}

export function rangeHasConflict(startISO, endISO, bookedRanges = []) {
  if (!startISO || !endISO || endISO <= startISO) return false;
  return bookedRanges.some(
    (range) => range.checkIn < endISO && range.checkOut > startISO
  );
}

export function findNextAvailableRange(
  bookedRanges = [],
  desiredNights = 2,
  startISO = getTodayISO()
) {
  const span = Math.max(1, Number(desiredNights) || 1);
  let cursor = startISO;
  for (let i = 0; i < 180; i++) {
    const candidateEnd = addDaysISO(cursor, span);
    if (!rangeHasConflict(cursor, candidateEnd, bookedRanges)) {
      return { checkIn: cursor, checkOut: candidateEnd };
    }
    cursor = addDaysISO(cursor, 1);
  }
  return null;
}

function buildMonthGrid(year, monthIndex) {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      iso: toISO(year, monthIndex, day),
    });
  }
  return cells;
}

export default function AvailabilityCalendar({
  checkIn,
  checkOut,
  bookedRanges = [],
  loading = false,
  onSelectRange,
}) {
  const todayISO = useMemo(() => getTodayISO(), []);
  const initialDate = useMemo(() => {
    if (checkIn && checkIn >= todayISO) {
      const [y, m] = checkIn.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, []);

  const [viewMonth, setViewMonth] = useState(initialDate);
  const [draftCheckIn, setDraftCheckIn] = useState(null);
  const [hoverISO, setHoverISO] = useState(null);
  const [hint, setHint] = useState("");

  const now = new Date();
  const isAtMinMonth =
    viewMonth.year === now.getFullYear() && viewMonth.month === now.getMonth();

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const monthsToRender = useMemo(() => {
    const first = { year: viewMonth.year, month: viewMonth.month };
    const nextDate = new Date(viewMonth.year, viewMonth.month + 1, 1);
    const second = { year: nextDate.getFullYear(), month: nextDate.getMonth() };
    return [first, second];
  }, [viewMonth]);

  const activeStart = draftCheckIn || checkIn;
  const activeEnd = draftCheckIn ? null : checkOut;

  const handleDayClick = (iso) => {
    if (iso < todayISO) return;
    setHint("");

    // Step 2: picking check-out after draftCheckIn
    if (draftCheckIn) {
      if (iso <= draftCheckIn) {
        if (isNightBooked(iso, bookedRanges)) return;
        setDraftCheckIn(iso);
        return;
      }

      // Allow valid check-out (including same-day morning turnover onto a booked check-in)
      if (!rangeHasConflict(draftCheckIn, iso, bookedRanges)) {
        onSelectRange(draftCheckIn, iso);
        setDraftCheckIn(null);
        setHoverISO(null);
        return;
      }

      // If user clicked past a booked block onto a later open date, smoothly switch check-in there
      if (!isNightBooked(iso, bookedRanges)) {
        setDraftCheckIn(iso);
        setHint(
          `Range crossed a booked date — switched check-in to ${formatShortDate(
            iso
          )}. Now choose check-out.`
        );
      }
      return;
    }

    // Step 1: start a new range
    if (isNightBooked(iso, bookedRanges)) return;
    setDraftCheckIn(iso);
  };

  return (
    <div className="brabo-cal-wrapper">
      <div className="brabo-cal-header">
        <div>
          <h2 className="detail-block-heading" style={{ marginBottom: "0.2rem" }}>
            Live Availability
          </h2>
          <p className="brabo-cal-subtitle">
            {draftCheckIn
              ? `Check-in: ${formatShortDate(
                  draftCheckIn
                )} · Now select your check-out date`
              : checkIn && checkOut
              ? `Selected: ${formatShortDate(checkIn)} → ${formatShortDate(
                  checkOut
                )}`
              : "Select your check-in and check-out dates"}
          </p>
        </div>

        <div className="brabo-cal-nav">
          {draftCheckIn && (
            <button
              type="button"
              className="btn-ghost brabo-cal-reset-btn"
              onClick={() => {
                setDraftCheckIn(null);
                setHoverISO(null);
                setHint("");
              }}
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            className="brabo-cal-arrow"
            onClick={() => shiftMonth(-1)}
            disabled={isAtMinMonth}
            aria-label="Previous month"
          >
            ←
          </button>
          <button
            type="button"
            className="brabo-cal-arrow"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            →
          </button>
        </div>
      </div>

      {hint && <p className="brabo-cal-hint">{hint}</p>}

      <div className={`brabo-cal-months ${loading ? "is-loading" : ""}`}>
        {monthsToRender.map(({ year, month }, idx) => {
          const cells = buildMonthGrid(year, month);
          return (
            <div
              key={`${year}-${month}`}
              className={`brabo-cal-month ${idx === 1 ? "second-month" : ""}`}
            >
              <div className="brabo-cal-month-title">
                {MONTH_NAMES[month]} {year}
              </div>

              <div className="brabo-cal-weekdays">
                {WEEKDAYS.map((wd) => (
                  <span key={wd}>{wd}</span>
                ))}
              </div>

              <div className="brabo-cal-grid">
                {cells.map((cell, cellIdx) => {
                  if (!cell) {
                    return <span key={`empty-${cellIdx}`} className="brabo-cal-empty" />;
                  }

                  const { day, iso } = cell;
                  const isPast = iso < todayISO;
                  const bookedNight = isNightBooked(iso, bookedRanges);

                  // Same-day turnover: a booked check-in day is still selectable as check-out!
                  const canBeCheckoutOnly =
                    Boolean(draftCheckIn) &&
                    iso > draftCheckIn &&
                    bookedNight &&
                    !rangeHasConflict(draftCheckIn, iso, bookedRanges);

                  const isDisabled =
                    isPast || (bookedNight && !canBeCheckoutOnly);

                  const isStart = activeStart === iso;
                  const isEnd = activeEnd === iso;

                  const previewEnd =
                    draftCheckIn &&
                    hoverISO &&
                    hoverISO > draftCheckIn &&
                    !rangeHasConflict(draftCheckIn, hoverISO, bookedRanges)
                      ? hoverISO
                      : activeEnd;

                  const isInRange =
                    Boolean(activeStart && previewEnd) &&
                    iso > activeStart &&
                    iso < previewEnd;

                  const isToday = iso === todayISO;

                  const classes = [
                    "brabo-cal-day",
                    isPast ? "is-past" : "",
                    bookedNight && !canBeCheckoutOnly ? "is-booked" : "",
                    canBeCheckoutOnly ? "is-checkout-only" : "",
                    isStart || isEnd ? "is-selected" : "",
                    isInRange ? "is-in-range" : "",
                    isToday ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={isDisabled}
                      className={classes}
                      onClick={() => handleDayClick(iso)}
                      onMouseEnter={() => {
                        if (draftCheckIn && !isDisabled) setHoverISO(iso);
                      }}
                      onMouseLeave={() => {
                        if (draftCheckIn) setHoverISO(null);
                      }}
                      title={
                        canBeCheckoutOnly
                          ? "Check-out only (next guest checks in this afternoon)"
                          : bookedNight
                          ? "Unavailable (booked or held)"
                          : iso
                      }
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="brabo-cal-legend">
        <span>
          <i className="dot available" /> Available
        </span>
        <span>
          <i className="dot selected" /> Your Stay
        </span>
        <span>
          <i className="dot booked" /> Booked / Held
        </span>
      </div>
    </div>
  );
}