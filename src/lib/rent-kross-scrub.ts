import {
  buildAutomationId,
  isAutomatedExpense,
} from "./automation";
import { getElapsedFiscalMonth, getPeriodFromDate } from "./calculations";
import { FISCAL_YEAR } from "./constants";
import { resolveRentKrossAutomationId } from "./expense-removal";
import {
  getPropertyFirstFiscalActivityMonth,
  propertyHadActivityInMonth,
} from "./property-activity";
import type { DashboardData, Expense } from "./types";

function isRentOrKrossAuto(expense: Expense): boolean {
  return (
    isAutomatedExpense(expense) &&
    Boolean(
      expense.automationId?.includes(":rent:") ||
        expense.automationId?.includes(":kross:"),
    )
  );
}

function expenseMonth(expense: Expense): number {
  const match = expense.automationId?.match(/:(\d{4})-(\d{2})$/);
  if (match) {
    return Number(match[2]);
  }

  return getPeriodFromDate(expense.date).month;
}

function appendSuppressed(list: string[], automationId: string): string[] {
  if (list.includes(automationId)) {
    return list;
  }

  return [...list, automationId];
}

/**
 * Rimuove affitti/Kross auto creati per mesi senza attività (backfill errato).
 * Non tocca il mese corrente (si elimina con Elimina in tab Spese).
 */
export function scrubPhantomRentKrossAutomation(
  data: DashboardData,
  referenceDate = new Date(),
): { data: DashboardData; removed: number } {
  const currentMonth = getElapsedFiscalMonth(referenceDate);
  let removed = 0;
  let rentKrossAutomationSuppressed = data.rentKrossAutomationSuppressed ?? [];

  const expenses = data.expenses.filter((expense) => {
    if (!isRentOrKrossAuto(expense)) {
      return true;
    }

    const month = expenseMonth(expense);
    if (month === currentMonth) {
      return true;
    }

    const first = getPropertyFirstFiscalActivityMonth(
      expense.propertyId,
      data.bookings,
      data.expenses,
    );

    const beforeOperations =
      first !== null && month < first && getPeriodFromDate(expense.date).year === FISCAL_YEAR;

    const noActivity =
      getPeriodFromDate(expense.date).year === FISCAL_YEAR &&
      !propertyHadActivityInMonth(
        expense.propertyId,
        month,
        data.bookings,
        data.expenses,
      );

    if (!beforeOperations && !noActivity) {
      return true;
    }

    const automationId =
      resolveRentKrossAutomationId(expense) ??
      buildAutomationId(
        expense.categoryId === "krossbooking" ? "kross" : "rent",
        expense.propertyId,
        FISCAL_YEAR,
        month,
      );

    rentKrossAutomationSuppressed = appendSuppressed(
      rentKrossAutomationSuppressed,
      automationId,
    );
    removed += 1;
    return false;
  });

  return {
    removed,
    data: {
      ...data,
      expenses,
      rentKrossAutomationSuppressed,
    },
  };
}