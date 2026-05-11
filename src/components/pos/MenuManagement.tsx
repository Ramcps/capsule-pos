import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, ChefHat } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Category = Tables<"menu_categories">;
type MenuItem = Tables<"menu_items">;

const MenuManagement = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [catDialog, setCatDialog] = useState(false);
  const [itemDialog, setItemDialog] = useState(false);
  const [catName, setCatName] = useState("");
  const [editCat, setEditCat] = useState<Category | null>(null);
  const [itemForm, setItemForm] = useState({ name: "", price: "", category_id: "" });
  const [editItem, setEditItem] = useState<MenuItem | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ["menu_categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_categories").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: items = [] } = useQuery({
    queryKey: ["menu_items"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_items").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const saveCat = useMutation({
    mutationFn: async () => {
      if (editCat) {
        const { error } = await supabase.from("menu_categories").update({ name: catName }).eq("id", editCat.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("menu_categories").insert({ name: catName });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_categories"] });
      setCatDialog(false);
      setCatName("");
      setEditCat(null);
      toast({ title: editCat ? "Category updated" : "Category added" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteCat = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_categories"] });
      qc.invalidateQueries({ queryKey: ["menu_items"] });
      toast({ title: "Category deleted" });
    },
  });

  const saveItem = useMutation({
    mutationFn: async () => {
      const payload = {
        name: itemForm.name,
        price: parseFloat(itemForm.price),
        category_id: itemForm.category_id,
      };
      if (editItem) {
        const { error } = await supabase.from("menu_items").update(payload).eq("id", editItem.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("menu_items").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_items"] });
      setItemDialog(false);
      setItemForm({ name: "", price: "", category_id: "" });
      setEditItem(null);
      toast({ title: editItem ? "Item updated" : "Item added" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["menu_items"] });
      toast({ title: "Item deleted" });
    },
  });

  const toggleAvailability = useMutation({
    mutationFn: async (item: MenuItem) => {
      const { error } = await supabase.from("menu_items").update({ is_available: !item.is_available }).eq("id", item.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["menu_items"] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Menu Management</h1>
          <p className="text-muted-foreground text-sm">Manage your categories and items</p>
        </div>
      </div>

      {/* Categories */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Categories</CardTitle>
          <Button size="sm" onClick={() => { setEditCat(null); setCatName(""); setCatDialog(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Add Category
          </Button>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <Badge key={c.id} variant="secondary" className="px-3 py-1.5 text-sm gap-2">
                {c.name}
                <button onClick={() => { setEditCat(c); setCatName(c.name); setCatDialog(true); }}><Pencil className="h-3 w-3" /></button>
                <button onClick={() => deleteCat.mutate(c.id)}><Trash2 className="h-3 w-3 text-destructive" /></button>
              </Badge>
            ))}
            {categories.length === 0 && <p className="text-muted-foreground text-sm">No categories yet</p>}
          </div>
        </CardContent>
      </Card>

      {/* Menu Items */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Menu Items</CardTitle>
          <Button size="sm" onClick={() => { setEditItem(null); setItemForm({ name: "", price: "", category_id: categories[0]?.id || "" }); setItemDialog(true); }} disabled={categories.length === 0}>
            <Plus className="h-4 w-4 mr-1" /> Add Item
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg border bg-background">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <ChefHat className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item.name}</p>
                  <p className="text-sm text-muted-foreground">
                    ₹{Number(item.price).toFixed(2)} · {categories.find((c) => c.id === item.category_id)?.name}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="icon" variant={item.is_available ? "outline" : "destructive"} className="h-8 w-8" onClick={() => toggleAvailability.mutate(item)}>
                    <span className="text-xs">{item.is_available ? "ON" : "OFF"}</span>
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditItem(item); setItemForm({ name: item.name, price: String(item.price), category_id: item.category_id }); setItemDialog(true); }}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteItem.mutate(item.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
            {items.length === 0 && <p className="text-muted-foreground text-sm col-span-full">No items yet. Add a category first, then add items.</p>}
          </div>
        </CardContent>
      </Card>

      {/* Category Dialog */}
      <Dialog open={catDialog} onOpenChange={setCatDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editCat ? "Edit Category" : "Add Category"}</DialogTitle></DialogHeader>
          <Input placeholder="Category name" value={catName} onChange={(e) => setCatName(e.target.value)} />
          <DialogFooter>
            <Button onClick={() => saveCat.mutate()} disabled={!catName.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item Dialog */}
      <Dialog open={itemDialog} onOpenChange={setItemDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editItem ? "Edit Item" : "Add Item"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Item name" value={itemForm.name} onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))} />
            <Input type="number" step="0.01" placeholder="Price" value={itemForm.price} onChange={(e) => setItemForm((p) => ({ ...p, price: e.target.value }))} />
            <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={itemForm.category_id} onChange={(e) => setItemForm((p) => ({ ...p, category_id: e.target.value }))}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <DialogFooter>
            <Button onClick={() => saveItem.mutate()} disabled={!itemForm.name.trim() || !itemForm.price || !itemForm.category_id}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MenuManagement;
