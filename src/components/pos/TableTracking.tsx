import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type RestaurantTable = Tables<"restaurant_tables">;

const statusColors: Record<string, string> = {
  available: "border-success/50 bg-success/5",
  occupied: "border-primary/50 bg-primary/5",
  reserved: "border-warning/50 bg-warning/5",
};

const statusDot: Record<string, string> = {
  available: "bg-success",
  occupied: "bg-primary",
  reserved: "bg-warning",
};

const TableTracking = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState(false);
  const [form, setForm] = useState({ table_number: "", capacity: "4" });

  const { data: tables = [] } = useQuery({
    queryKey: ["restaurant_tables"],
    queryFn: async () => {
      const { data, error } = await supabase.from("restaurant_tables").select("*").order("table_number");
      if (error) throw error;
      return data;
    },
  });

  const addTable = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("restaurant_tables").insert({
        table_number: parseInt(form.table_number),
        capacity: parseInt(form.capacity),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      setDialog(false);
      setForm({ table_number: "", capacity: "4" });
      toast({ title: "Table added" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("restaurant_tables").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["restaurant_tables"] }),
  });

  const deleteTable = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("restaurant_tables").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      toast({ title: "Table removed" });
    },
  });

  const nextStatus = (current: string) => {
    const cycle = ["available", "occupied", "reserved"];
    return cycle[(cycle.indexOf(current) + 1) % cycle.length];
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Table Tracking</h1>
          <p className="text-muted-foreground text-sm">Click a table to cycle its status</p>
        </div>
        <Button size="sm" onClick={() => setDialog(true)}>
          <Plus className="h-4 w-4 mr-1" /> Add Table
        </Button>
      </div>

      <div className="flex gap-3 text-sm">
        {Object.entries(statusDot).map(([status, color]) => (
          <div key={status} className="flex items-center gap-1.5">
            <div className={cn("w-2.5 h-2.5 rounded-full", color)} />
            <span className="capitalize text-muted-foreground">{status}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {tables.map((t) => (
          <div
            key={t.id}
            onClick={() => updateStatus.mutate({ id: t.id, status: nextStatus(t.status) })}
            className={cn(
              "relative cursor-pointer rounded-xl border-2 p-4 text-center transition-all hover:scale-[1.02] active:scale-[0.98]",
              statusColors[t.status]
            )}
          >
            <button
              onClick={(e) => { e.stopPropagation(); deleteTable.mutate(t.id); }}
              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 hover:opacity-100 text-destructive"
              style={{ opacity: undefined }}
            >
              <Trash2 className="h-3.5 w-3.5 opacity-40 hover:opacity-100 transition-opacity" />
            </button>
            <p className="text-2xl font-display font-bold">{t.table_number}</p>
            <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground mt-1">
              <Users className="h-3 w-3" /> {t.capacity}
            </div>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <div className={cn("w-2 h-2 rounded-full", statusDot[t.status])} />
              <span className="text-xs capitalize font-medium">{t.status}</span>
            </div>
          </div>
        ))}
        {tables.length === 0 && <p className="text-muted-foreground text-sm col-span-full">No tables yet. Add one to get started.</p>}
      </div>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Table</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input type="number" placeholder="Table number" value={form.table_number} onChange={(e) => setForm((p) => ({ ...p, table_number: e.target.value }))} />
            <Input type="number" placeholder="Capacity" value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} />
          </div>
          <DialogFooter>
            <Button onClick={() => addTable.mutate()} disabled={!form.table_number}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TableTracking;
