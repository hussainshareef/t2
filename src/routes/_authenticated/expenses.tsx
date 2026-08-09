import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  fetchCategories,
  fetchTransactions,
  createTransaction,
  deleteTransaction,
  getCurrentMonthYear,
} from "@/lib/expense";
import { TransactionForm, TransactionList } from "@/components/ExpenseTracker";
import { type Transaction } from "@/lib/expense";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({ meta: [{ title: "Expenses · T2" }] }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthYear());

  const monthKey = `${selectedMonth.year}-${String(selectedMonth.month).padStart(2, "0")}`;

  // ---- Queries ----
  const categoriesQuery = useQuery({
    queryKey: ["categories", user?.id],
    queryFn: () => fetchCategories(user!.id),
    enabled: !!user,
  });

  const transactionsQuery = useQuery({
    queryKey: [
      "transactions",
      user?.id,
      selectedMonth.year,
      selectedMonth.month,
    ],
    queryFn: () =>
      fetchTransactions(user!.id, {
        startDate: `${monthKey}-01`,
        endDate: `${monthKey}-${new Date(selectedMonth.year, selectedMonth.month, 0).getDate()}`,
      }),
    enabled: !!user,
  });

  // ---- Mutations ----
  const addMutation = useMutation({
    mutationFn: (
      tx: Omit<Transaction, "id" | "user_id" | "created_at" | "updated_at">,
    ) => createTransaction(user!.id, tx),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.id] });
      toast.success("Expense added");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Failed to add expense"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.id] });
      toast.success("Expense deleted");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Failed to delete expense"),
  });

  const monthStr = new Date(
    selectedMonth.year,
    selectedMonth.month - 1,
  ).toLocaleString("default", { month: "long", year: "numeric" });

  const isLoading = categoriesQuery.isLoading || transactionsQuery.isLoading;
  const categories = categoriesQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8">
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
          · Monthly tracking
        </div>
        <h1 className="mt-2 font-display text-4xl font-black sm:text-5xl">
          Expenses
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Track your monthly spending with category breakdown.
        </p>
      </div>

      {/* Month selector */}
      <div className="mb-8 flex gap-4 items-center">
        <button
          onClick={() => {
            const prev = new Date(selectedMonth.year, selectedMonth.month - 2);
            setSelectedMonth({
              year: prev.getFullYear(),
              month: prev.getMonth() + 1,
            });
          }}
          className="px-4 py-2 rounded-lg border-2 border-foreground bg-muted hover:bg-muted/80 transition"
        >
          ← Prev
        </button>
        <span className="font-display text-lg font-bold min-w-[150px] text-center">
          {monthStr}
        </span>
        <button
          onClick={() => {
            const next = new Date(selectedMonth.year, selectedMonth.month);
            setSelectedMonth({
              year: next.getFullYear(),
              month: next.getMonth() + 1,
            });
          }}
          className="px-4 py-2 rounded-lg border-2 border-foreground bg-muted hover:bg-muted/80 transition"
        >
          Next →
        </button>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading expenses…</div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <TransactionForm
              categories={categories}
              onSubmit={(tx) => addMutation.mutate(tx)}
              loading={addMutation.isPending}
            />
          </div>
          <div>
            <TransactionList
              transactions={transactions}
              categories={new Map(categories.map((c) => [c.id, c]))}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
