import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

@Injectable()
export class MondayFirstNativeDateAdapter extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return 1;
  }

  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value !== 'string') {
      return super.parse(value, parseFormat);
    }

    const text = value.trim();
    if (!text) return null;

    const germanDate = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
    const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
    const parts = germanDate
      ? [germanDate[3], germanDate[2], germanDate[1]]
      : isoDate?.slice(1);
    if (!parts) {
      return super.parse(value, parseFormat);
    }

    const [year, month, day] = parts.map(Number);
    const date = new Date(0);
    date.setFullYear(year, month - 1, day);
    date.setHours(0, 0, 0, 0);

    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : this.invalid();
  }
}
