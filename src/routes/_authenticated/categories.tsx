import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "@/lib/expense";
import { CategoryManager } from "@/components/CategoryManager";
import { type Category } from "@/lib/expense";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/categories")({
  head: () => ({ meta: [{ title: "Categories · T2" }] }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["categories", user?.id],
    queryFn: () => fetchCategories(user!.id),
    enabled: !!user,
  });

  const addMutation = useMutation({
    mutationFn: (
      cat: Omit<Category, "id" | "user_id" | "created_at" | "updated_at">,
    ) => createCategory(user!.id, cat),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      toast.success("Category created");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Failed to create category"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Category> }) =>
      updateCategory(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      toast.success("Category updated");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Failed to update category"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.id] });
      toast.success("Category deleted");
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "Failed to delete category"),
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="mb-8">
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-muted-foreground">
          · Organization
        </div>
        <h1 className="mt-2 font-display text-4xl font-black sm:text-5xl">
          Categories
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Organize expenses by category and set monthly budgets.
        </p>
      </div>

      {query.isLoading ? (
        <div className="text-sm text-muted-foreground">Loading categories…</div>
      ) : (
        <CategoryManager
          categories={query.data ?? []}
          onAddCategory={(cat) => addMutation.mutate(cat)}
          onUpdateCategory={(id, patch) => updateMutation.mutate({ id, patch })}
          onDeleteCategory={(id) => deleteMutation.mutate(id)}
          loading={addMutation.isPending}
        />
      )}
    </div>
  );
}
