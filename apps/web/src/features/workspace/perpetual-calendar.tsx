import { useMemo, useState } from "react";
import { HolidayUtil, Solar, SolarMonth, type SolarWeek } from "lunar-javascript";
import { useI18n } from "@web/shared/i18n.js";
import { htmlLang } from "@doca/i18n";
import "./perpetual-calendar.css";

type Day = {
  month: number;
  day: number;
  lunarDay: string;
  lunarMonth: string;
  yearGanZhi: string;
  yearShengXiao: string;
  monthGanZhi: string;
  dayGanZhi: string;
  ymd: string;
  desc: string;
  isToday: boolean;
  isSelected: boolean;
  isRest: boolean;
  isHoliday: boolean;
  festivals: string[];
  yi: string[];
  ji: string[];
};

type Holiday = { name: string; month: number };

function buildDay(d: Solar, selectedYmd: string, todayYmd: string): Day {
  const ymd = d.toYmd();
  const lunar = d.getLunar();
  const solarFestivals = d.getFestivals();
  const festivals = [
    ...solarFestivals,
    ...d.getOtherFestivals(),
    ...lunar.getFestivals(),
    ...lunar.getOtherFestivals(),
  ];
  let rest = d.getWeek() === 6 || d.getWeek() === 0;
  const holiday = HolidayUtil.getHoliday(ymd);
  if (holiday) rest = !holiday.isWork();
  let desc = lunar.getDayInChinese();
  const jieQi = lunar.getJieQi();
  const solarFestival = solarFestivals[0];
  if (jieQi) {
    desc = jieQi;
  } else if (lunar.getDay() === 1) {
    desc = `${lunar.getMonthInChinese()}月`;
  } else if (solarFestival !== undefined && solarFestival.length < 4) {
    desc = solarFestival;
  }
  return {
    month: d.getMonth(),
    day: d.getDay(),
    lunarDay: lunar.getDayInChinese(),
    lunarMonth: lunar.getMonthInChinese(),
    yearGanZhi: lunar.getYearInGanZhi(),
    yearShengXiao: lunar.getYearShengXiao(),
    monthGanZhi: lunar.getMonthInGanZhi(),
    dayGanZhi: lunar.getDayInGanZhi(),
    ymd,
    desc,
    isToday: ymd === todayYmd,
    isSelected: ymd === selectedYmd,
    isRest: rest,
    isHoliday: holiday !== null,
    festivals,
    yi: lunar.getDayYi(),
    ji: lunar.getDayJi(),
  };
}

function buildHolidays(year: number): Holiday[] {
  const holidays: Holiday[] = [];
  for (const h of HolidayUtil.getHolidays(year)) {
    const name = h.getName();
    if (holidays.some((a) => a.name === name)) continue;
    holidays.push({ name, month: parseInt(h.getTarget().substring(5, 7), 10) });
  }
  return holidays;
}

export function PerpetualCalendar() {
  const { t, locale } = useI18n();
  const today = useMemo(() => Solar.fromDate(new Date()), []);
  const todayYmd = today.toYmd();
  const [yearText, setYearText] = useState(String(today.getYear()));
  const [year, setYear] = useState(today.getYear());
  const [month, setMonth] = useState(today.getMonth());
  const [holidayMonth, setHolidayMonth] = useState(0);
  const [selected, setSelected] = useState<Day | null>(null);
  const selectedYmd = selected?.ymd ?? todayYmd;
  const { heads, weeks } = useMemo(() => {
    const solarWeeks: SolarWeek[] = SolarMonth.fromYm(year, month).getWeeks(1);
    while (solarWeeks.length < 6) {
      const last = solarWeeks[solarWeeks.length - 1];
      if (!last) break;
      solarWeeks.push(last.next(1, false));
    }
    return {
      heads: solarWeeks[0]?.getDays().map((d) => d.getWeekInChinese()) ?? [],
      weeks: solarWeeks.map((w) =>
        w.getDays().map((d) => buildDay(d, selectedYmd, todayYmd)),
      ),
    };
  }, [year, month, selectedYmd, todayYmd]);
  const holidays = useMemo(() => buildHolidays(year), [year]);
  const selectedDay = useMemo(() => {
    if (selected) return selected;
    for (const week of weeks) {
      const hit = week.find((d) => d.isToday);
      if (hit) return hit;
    }
    return null;
  }, [selected, weeks]);
  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat(htmlLang(locale), { month: "short" }),
    [locale],
  );
  const onSelect = (day: Day) => setSelected(day);
  const onBack = () => {
    setHolidayMonth(0);
    setYearText(String(today.getYear()));
    setYear(today.getYear());
    setMonth(today.getMonth());
    setSelected(null);
  };
  const onYearInput = (value: string) => {
    setYearText(value);
    const parsed = parseInt(value, 10);
    if (value && Number.isFinite(parsed)) setYear(parsed);
  };
  const onHolidayMonth = (value: number) => {
    setHolidayMonth(value);
    if (value > 0) setMonth(value);
  };
  return (
    <div className="perpetual-calendar">
      <div className="container">
        <div className="bar">
          <div>
            <input
              value={yearText}
              onChange={(e) => onYearInput(e.target.value)}
              aria-label={t("calendar.year")}
              inputMode="numeric"
            />
          </div>
          <div>
            <select
              value={month}
              onChange={(e) => setMonth(parseInt(e.target.value, 10))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {monthLabel.format(new Date(2000, m - 1, 1))}
                </option>
              ))}
            </select>
          </div>
          <div>
            <select
              value={holidayMonth}
              onChange={(e) => onHolidayMonth(parseInt(e.target.value, 10))}
            >
              <option value={0}>{t("calendar.holidayPlaceholder")}</option>
              {holidays.map((h) => (
                <option key={h.name} value={h.month}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <button type="button" className="button" onClick={onBack}>
              {t("calendar.backToToday")}
            </button>
          </div>
        </div>
        <ul className="head">
          {heads.map((head, i) => (
            <li key={`${head}-${i}`}>{head}</li>
          ))}
        </ul>
        <ul className="body">
          {weeks.map((week, wi) => (
            <li key={wi}>
              <ol>
                {week.map((day) => (
                  <li
                    key={day.ymd}
                    onClick={() => onSelect(day)}
                    className={
                      [
                        day.isToday ? "today" : "",
                        day.isSelected ? "selected" : "",
                        day.month !== month ? "other" : "",
                        day.isRest ? "rest" : "",
                        day.isHoliday ? "holiday" : "",
                      ]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                  >
                    <div className="inner">
                      <b>{day.day}</b>
                      <i>{day.desc}</i>
                      {day.isHoliday && <u>{day.isRest ? "休" : "班"}</u>}
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      </div>
      <div className="side">
        <div className="ymd">{selectedDay?.ymd}</div>
        <div className="day">{selectedDay?.day}</div>
        <div className="lunar">
          <div>
            {selectedDay ? `${selectedDay.lunarMonth}月 ${selectedDay.lunarDay}` : ""}
          </div>
          <div>
            {selectedDay
              ? `${selectedDay.yearGanZhi}年 ${selectedDay.yearShengXiao}`
              : ""}
          </div>
          <div>
            {selectedDay
              ? `${selectedDay.monthGanZhi}月 ${selectedDay.dayGanZhi}日`
              : ""}
          </div>
        </div>
        {selectedDay?.festivals.map((f, i) => (
          <div className="festival" key={`${f}-${i}`}>
            {f}
          </div>
        ))}
        <div className="yiji">
          <div className="yi">
            <b>宜</b>
            {selectedDay?.yi.map((item, i) => (
              <div key={`${item}-${i}`}>{item}</div>
            ))}
          </div>
          <div className="ji">
            <b>忌</b>
            {selectedDay?.ji.map((item, i) => (
              <div key={`${item}-${i}`}>{item}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}