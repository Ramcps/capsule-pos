import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Package, AlertTriangle, Pencil, Trash2, Link } from "lucide-react";

const InventoryManagement = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("g");
  const [stock, setStock] = useState(0);
  const [threshold, setThreshold] = useState(10);
  const [recipeDialog, setRecipeDialog] = useState<string | null>(null);
  const [recipeItemId, setRecipeItemId] = useState("");
  const [recipeQty, setRecipeQty] = useState(1);

  const { data: ingredients = [] } = useQuery({
    queryKey: ["ingredients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ingredients").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: menuItems = [] } = useQuery({
    queryKey: ["menu_items"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_items").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: recipes = [] } = useQuery({
    queryKey: ["menu_item_ingredients"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_item_ingredients").select("*");
      if (error) throw error;
      return data;
    },
  });

  const saveIngredient = useMutation({
    mutationFn: async () => {
      if (editId) {
        const { error } = await supabase.from("ingredients").update({ name, unit, current_stock: stock, low_stock_threshold: threshold }).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ingredients").insert({ name, unit, current_stock: stock, low_stock_threshold: threshold });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingredients"] });
      resetForm();
      toast({ title: editId ? "Ingredient updated!" : "Ingredient added!" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteIngredient = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ingredients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ingredients"] });
      toast({ title: "Ingredient deleted" });
    },
  });

  const addRecipe = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("menu_item_ingredients").insert({
        menu_item_id: recipeItemId,
        ingredient_id: recipeDialog!,
        quantity_used: recipeQty,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_item_ingredients"] });
      setRecipeItemId("");
      setRecipeQty(1);
      toast({ title: "Recipe link added!" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteRecipe = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_item_ingredients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_item_ingredients"] });
      toast({ title: "Recipe link removed" });
    },
  });

  const resetForm = () => {
    setShowAdd(false);
    setEditId(null);
    setName("");
    setUnit("g");
    setStock(0);
    setThreshold(10);
  };

  const startEdit = (ing: any) => {
    setEditId(ing.id);
    setName(ing.name);
    setUnit(ing.unit);
    setStock(ing.current_stock);
    setThreshold(ing.low_stock_threshold);
    setShowAdd(true);
  };

  const lowStockItems = ingredients.filter((i) => Number(i.current_stock) <= Number(i.low_stock_threshold));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Inventory</h1>
          <p className="text-muted-foreground text-sm">Track ingredients & raw materials</p>
        </div>
        <Button onClick={() => { resetForm(); setShowAdd(true); }}>
          <Plus className="h-4 w-4 mr-1" /> Add Ingredient
        </Button>
      </div>

      {lowStockItems.length > 0 && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="font-semibold text-destructive">Low Stock Alert</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStockItems.map((i) => (
                <Badge key={i.id} variant="destructive">
                  {i.name}: {Number(i.current_stock).toFixed(1)} {i.unit}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ingredients.map((ing) => {
          const isLow = Number(ing.current_stock) <= Number(ing.low_stock_threshold);
          const linkedRecipes = recipes.filter((r) => r.ingredient_id === ing.id);
          return (
            <Card key={ing.id} className={isLow ? "border-destructive/30" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="font-semibold">{ing.name}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setRecipeDialog(ing.id)}>
                      <Link className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(ing)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteIngredient.mutate(ing.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="mt-2">
                  <span className={`text-2xl font-bold ${isLow ? "text-destructive" : ""}`}>
                    {Number(ing.current_stock).toFixed(1)}
                  </span>
                  <span className="text-muted-foreground ml-1">{ing.unit}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Low stock at: {Number(ing.low_stock_threshold)} {ing.unit}</p>
                {linkedRecipes.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {linkedRecipes.map((r) => {
                      const item = menuItems.find((m) => m.id === r.menu_item_id);
                      return item ? (
                        <Badge key={r.id} variant="secondary" className="text-xs">
                          {item.name} ({Number(r.quantity_used)}{ing.unit})
                        </Badge>
                      ) : null;
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
        {ingredients.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-full">No ingredients yet. Add your first ingredient.</p>
        )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showAdd} onOpenChange={() => resetForm()}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? "Edit" : "Add"} Ingredient</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Ingredient name" value={name} onChange={(e) => setName(e.target.value)} />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs text-muted-foreground">Unit</label>
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  <option value="g">grams (g)</option>
                  <option value="kg">kg</option>
                  <option value="ml">ml</option>
                  <option value="L">litres (L)</option>
                  <option value="pcs">pieces</option>
                  <option value="pkt">packets</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Current Stock</label>
                <Input type="number" value={stock} onChange={(e) => setStock(Number(e.target.value))} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Low Threshold</label>
                <Input type="number" value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => saveIngredient.mutate()} disabled={!name.trim()}>
              {editId ? "Update" : "Add"} Ingredient
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recipe Link Dialog */}
      <Dialog open={!!recipeDialog} onOpenChange={() => setRecipeDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link to Menu Items</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Specify how much of <strong>{ingredients.find((i) => i.id === recipeDialog)?.name}</strong> is used per menu item.
          </p>
          {recipeDialog && (
            <>
              <div className="space-y-2">
                {recipes.filter((r) => r.ingredient_id === recipeDialog).map((r) => {
                  const item = menuItems.find((m) => m.id === r.menu_item_id);
                  return (
                    <div key={r.id} className="flex items-center justify-between p-2 rounded border text-sm">
                      <span>{item?.name || "Unknown"} — {Number(r.quantity_used)} {ingredients.find((i) => i.id === recipeDialog)?.unit}/serving</span>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => deleteRecipe.mutate(r.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground">Menu Item</label>
                  <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={recipeItemId} onChange={(e) => setRecipeItemId(e.target.value)}>
                    <option value="">Select item...</option>
                    {menuItems.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
                <div className="w-24">
                  <label className="text-xs text-muted-foreground">Qty per serving</label>
                  <Input type="number" value={recipeQty} onChange={(e) => setRecipeQty(Number(e.target.value))} />
                </div>
                <Button onClick={() => addRecipe.mutate()} disabled={!recipeItemId}>Add</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default InventoryManagement;
