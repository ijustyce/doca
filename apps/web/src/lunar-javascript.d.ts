declare module "lunar-javascript" {
  export class Lunar {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getYearInGanZhi(): string;
    getYearShengXiao(): string;
    getMonthInGanZhi(): string;
    getDayInGanZhi(): string;
    /** Returns the solar term name for the day, or an empty string. */
    getJieQi(): string;
    getFestivals(): string[];
    getOtherFestivals(): string[];
    getDayYi(): string[];
    getDayJi(): string[];
  }
  export class Solar {
    static fromDate(date: Date): Solar;
    static fromYmd(year: number, month: number, day: number): Solar;
    getYear(): number;
    /** 1-12 */
    getMonth(): number;
    getDay(): number;
    /** 0 (Sunday) to 6 (Saturday) */
    getWeek(): number;
    toYmd(): string;
    getWeekInChinese(): string;
    getFestivals(): string[];
    getOtherFestivals(): string[];
    getLunar(): Lunar;
    next(days: number): Solar;
  }
  export class SolarWeek {
    static fromYmd(year: number, month: number, day: number, start?: number): SolarWeek;
    getYear(): number;
    getMonth(): number;
    getDays(): Solar[];
    getFirstDay(): Solar;
    next(count: number, isNextToday?: boolean): SolarWeek;
  }
  export class SolarMonth {
    static fromYm(year: number, month: number): SolarMonth;
    /** Weeks of the month; `start` is the first weekday, 0 (Sunday) to 6 (Saturday). */
    getWeeks(start?: number): SolarWeek[];
  }
  export class Holiday {
    getName(): string;
    getTarget(): string;
    isWork(): boolean;
  }
  export const HolidayUtil: {
    getHoliday(ymd: string): Holiday | null;
    getHolidays(year: number): Holiday[];
  };
}