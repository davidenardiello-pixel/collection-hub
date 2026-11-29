import { isAutomatedExpense } from "./automation";
import { getPeriodFromDate } from "./calculations";
import { FISCAL_YEAR } from "./constants";
import type { Booking, Expense } from "./types";

function isRentOrKrossAuto(expense: Expense): boolean {
  return (
    isAutomatedExpense(expense) &&
    Boolean(
      expense.automationId?.includes(":rent:") ||
        expense.automationId?.includes(":kross:"),
    )
  );
}

/**
 * Primo mese FY con attività reale (check-in o spesa manuale).
 * Se non c'è storico, ritorna null (nessun affitto auto retroattivo).
 */
export function getPropertyFirstFiscalActivityMonth(
  propertyId: string,
  bookings: Booking[],
  expenses: Expense[],
): number | null {
  let first: number | null = null;

  for (const booking of bookings) {
    if (booking.propertyId !== propertyId) {
      continue;
    }

    const period = getPeriodFromDate(booking.checkIn);
    if (period.year !== FISCAL_YEAR) {
      continue;
    }

    if (first === null || period.month < first) {
      first = period.month;
    }
  }

  for (const expense of expenses) {
    if (expense.propertyId !== propertyId || isRentOrKrossAuto(expense)) {
      continue;
    }

    const period = getPeriodFromDate(expense.date);
    if (period.year !== FISCAL_YEAR) {
      continue;
    }

    if (first === null || period.month < first) {
      first = period.month;
    }
  }

  return first;
}

/** Il mese aveva check-in o almeno una spesa non-auto (storico reale). */
export function propertyHadActivityInMonth(
  propertyId: string,
  month: number,
  bookings: Booking[],
  expenses: Expense[],
): boolean {
  for (const booking of bookings) {
    if (booking.propertyId !== propertyId) {
      continue;
    }
    if (getPeriodFromDate(booking.checkIn).month === month) {
      return true;
    }
  }

  for (const expense of expenses) {
    if (expense.propertyId !== propertyId || isRentOrKrossAuto(expense)) {
      continue;
    }
    if (getPeriodFromDate(expense.date).month === month) {
      return true;
    }
  }

  return false;
}