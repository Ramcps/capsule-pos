import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Minus, Receipt, Printer, IndianRupee, XCircle, CreditCard, Banknote, Smartphone, Search, UtensilsCrossed, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type MenuItem = Tables<"menu_items">;
type Order = Tables<"orders">;

interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

const OrderBilling = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [taxRate, setTaxRate] = useState(5);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMode, setPaymentMode] = useState<string>("cash");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [viewOrder, setViewOrder] = useState<Order | null>(null);
  const [completePaymentMode, setCompletePaymentMode] = useState("cash");
  const [searchQuery, setSearchQuery] = useState("");
  const [orderType, setOrderType] = useState<"dinein" | "takeaway">("takeaway");

  const today = format(new Date(), "yyyy-MM-dd");
  const dayStart = new Date(today + "T00:00:00").toISOString();
  const dayEnd = new Date(today + "T23:59:59.999").toISOString();

  const { data: categories = [] } = useQuery({
    queryKey: ["menu_categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_categories").select("*").order("name");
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

  const { data: tables = [] } = useQuery({
    queryKey: ["restaurant_tables"],
    queryFn: async () => {
      const { data, error } = await supabase.from("restaurant_tables").select("*").order("table_number");
      if (error) throw error;
      return data;
    },
  });

  const { data: activeOrders = [] } = useQuery({
    queryKey: ["orders", "active"],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").eq("status", "active").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: todayOrders = [] } = useQuery({
    queryKey: ["orders_today", today],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").gte("created_at", dayStart).lte("created_at", dayEnd);
      if (error) throw error;
      return data;
    },
  });

  const { data: viewOrderItems = [] } = useQuery({
    queryKey: ["order_items", viewOrder?.id],
    queryFn: async () => {
      if (!viewOrder) return [];
      const { data, error } = await supabase.from("order_items").select("*").eq("order_id", viewOrder.id);
      if (error) throw error;
      return data;
    },
    enabled: !!viewOrder,
  });

  const completedToday = todayOrders.filter((o) => o.status === "completed");
  const cancelledToday = todayOrders.filter((o) => o.status === "cancelled");
  const todayRevenue = completedToday.reduce((s, o) => s + Number(o.total), 0);

  const availableItems = menuItems.filter((i) => {
    if (!i.is_available) return false;
    if (selectedCategory && i.category_id !== selectedCategory) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const cat = categories.find((c) => c.id === i.category_id);
      return i.name.toLowerCase().includes(q) || cat?.name.toLowerCase().includes(q);
    }
    return true;
  });

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === item.id);
      if (existing) return prev.map((c) => c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { menuItem: item, quantity: 1 }];
    });
  };

  const updateQty = (itemId: string, delta: number) => {
    setCart((prev) => prev.map((c) => c.menuItem.id === itemId ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c).filter((c) => c.quantity > 0));
  };

  const subtotal = cart.reduce((sum, c) => sum + Number(c.menuItem.price) * c.quantity, 0);
  const discountAmount = subtotal * (discountPercent / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = taxableAmount * (taxRate / 100);
  const total = taxableAmount + taxAmount;

  const shopName = localStorage.getItem("pos_header_text") || localStorage.getItem("pos_shop_name") || "RestoPOS";

  const placeAndPrint = useMutation({
    mutationFn: async () => {
      const { data: order, error: orderError } = await supabase.from("orders").insert({
        table_id: selectedTable || null,
        customer_name: customerName || null,
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        discount_percent: discountPercent,
        discount_amount: discountAmount,
        total,
        payment_mode: paymentMode,
        status: "completed",
        completed_at: new Date().toISOString(),
      } as any).select().single();
      if (orderError) throw orderError;

      const orderItems = cart.map((c) => ({
        order_id: order.id,
        menu_item_id: c.menuItem.id,
        item_name: c.menuItem.name,
        quantity: c.quantity,
        unit_price: Number(c.menuItem.price),
        total_price: Number(c.menuItem.price) * c.quantity,
      }));
      const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
      if (itemsError) throw itemsError;

      if (selectedTable) {
        await supabase.from("restaurant_tables").update({ status: "available" }).eq("id", selectedTable);
      }
      return { order, items: orderItems };
    },
    onSuccess: ({ order, items }) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orders_today"] });
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      printReceipt(order, items);
      setCart([]);
      setSelectedTable("");
      setCustomerName("");
      setDiscountPercent(0);
      setPaymentMode("cash");
      toast({ title: "Order billed & printed!" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const placeActiveOrder = useMutation({
    mutationFn: async () => {
      const { data: order, error: orderError } = await supabase.from("orders").insert({
        table_id: selectedTable || null,
        customer_name: customerName || null,
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        discount_percent: discountPercent,
        discount_amount: discountAmount,
        total,
        payment_mode: paymentMode,
        status: "active",
      } as any).select().single();
      if (orderError) throw orderError;

      const orderItems = cart.map((c) => ({
        order_id: order.id,
        menu_item_id: c.menuItem.id,
        item_name: c.menuItem.name,
        quantity: c.quantity,
        unit_price: Number(c.menuItem.price),
        total_price: Number(c.menuItem.price) * c.quantity,
      }));
      const { error } = await supabase.from("order_items").insert(orderItems);
      if (error) throw error;

      if (selectedTable) {
        await supabase.from("restaurant_tables").update({ status: "occupied" }).eq("id", selectedTable);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orders_today"] });
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      setCart([]);
      setSelectedTable("");
      setCustomerName("");
      setDiscountPercent(0);
      setPaymentMode("cash");
      toast({ title: "Order placed as active!" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const completeOrder = useMutation({
    mutationFn: async ({ order, mode }: { order: Order; mode: string }) => {
      const { error } = await supabase.from("orders").update({ status: "completed", completed_at: new Date().toISOString(), payment_mode: mode } as any).eq("id", order.id);
      if (error) throw error;
      if (order.table_id) {
        await supabase.from("restaurant_tables").update({ status: "available" }).eq("id", order.table_id);
      }
    },
    onSuccess: (_, { order }) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orders_today"] });
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      toast({ title: "Order completed!" });
      printReceipt(order);
      setViewOrder(null);
    },
  });

  const printReceipt = (order: any, items?: any[]) => {
    const orderItems = items || viewOrderItems;
    const tableNum = order.table_id ? tables.find((t) => t.id === order.table_id)?.table_number : null;
    const name = order.customer_name;
    const paperWidth = localStorage.getItem("pos_paper_width") || "80";
    const footerText = localStorage.getItem("pos_footer_text") || "Thank you!";
    const width = paperWidth === "58" ? 200 : 280;
    const win = window.open("", "_blank", `width=${width + 40},height=600`);
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Receipt</title>
      <style>
        body { font-family: 'Courier New', monospace; width: ${width}px; margin: 0 auto; padding: 16px; font-size: 12px; }
        .center { text-align: center; }
        .bold { font-weight: bold; }
        .line { border-top: 1px dashed #000; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; }
        .items { margin: 8px 0; }
        h2 { margin: 4px 0; font-size: 16px; }
        @media print { body { margin: 0; } }
      </style></head><body>
      <div class="center">
        <h2>${shopName}</h2>
        <p>Bill #${order.id.slice(0, 8).toUpperCase()}</p>
        ${name ? `<p>Customer: ${name}</p>` : ""}
        <p>${new Date(order.created_at).toLocaleString()}</p>
        <p>${tableNum ? `Table ${tableNum}` : "Takeaway"}</p>
      </div>
      <div class="line"></div>
      <div class="items">
        ${orderItems.map((i: any) => `<div class="row"><span>${i.quantity}x ${i.item_name}</span><span>₹${Number(i.total_price).toFixed(2)}</span></div>`).join("")}
      </div>
      <div class="line"></div>
      <div class="row"><span>Subtotal</span><span>₹${Number(order.subtotal).toFixed(2)}</span></div>
      ${Number(order.discount_amount) > 0 ? `<div class="row"><span>Discount (${order.discount_percent}%)</span><span>-₹${Number(order.discount_amount).toFixed(2)}</span></div>` : ""}
      <div class="row"><span>Tax (${order.tax_rate}%)</span><span>₹${Number(order.tax_amount).toFixed(2)}</span></div>
      <div class="line"></div>
      <div class="row bold"><span>TOTAL</span><span>₹${Number(order.total).toFixed(2)}</span></div>
      <div class="row"><span>Payment</span><span>${(order.payment_mode || "cash").toUpperCase()}</span></div>
      <div class="line"></div>
      <div class="center"><p>${footerText}</p></div>
      <script>window.onload = function() { window.print(); }</script>
      </body></html>`);
    win.document.close();
  };

  const cancelOrder = useMutation({
    mutationFn: async (order: Order) => {
      const { error } = await supabase.from("orders").update({ status: "cancelled", completed_at: new Date().toISOString() }).eq("id", order.id);
      if (error) throw error;
      if (order.table_id) {
        await supabase.from("restaurant_tables").update({ status: "available" }).eq("id", order.table_id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orders_today"] });
      qc.invalidateQueries({ queryKey: ["restaurant_tables"] });
      setViewOrder(null);
      toast({ title: "Order cancelled" });
    },
  });

  const dayStats = [
    { label: "Revenue", value: `₹${todayRevenue.toFixed(0)}`, icon: IndianRupee, color: "text-success" },
    { label: "Bills", value: completedToday.length, icon: Receipt, color: "text-primary" },
    { label: "Active", value: activeOrders.length, icon: CreditCard, color: "text-primary" },
    { label: "Cancelled", value: cancelledToday.length, icon: XCircle, color: "text-destructive" },
  ];

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="space-y-3">
      {/* Stats Header */}
      <div className="grid grid-cols-4 gap-2">
        {dayStats.map((s) => (
          <div key={s.label} className="bg-card rounded-lg border p-2 md:p-3 flex items-center gap-2">
            <div className={`w-7 h-7 md:w-8 md:h-8 rounded-lg bg-muted flex items-center justify-center ${s.color}`}>
              <s.icon className="h-3.5 w-3.5 md:h-4 md:w-4" />
            </div>
            <div>
              <p className="text-[10px] md:text-xs text-muted-foreground">{s.label}</p>
              <p className="text-sm md:text-lg font-display font-bold">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Search + Category Tabs + Order Info */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search items by name or category..."
            className="pl-8 h-8 text-xs"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Button size="sm" variant={!selectedCategory ? "default" : "outline"} className="h-7 text-xs shrink-0" onClick={() => setSelectedCategory(null)}>All</Button>
          {categories.map((c) => (
            <Button key={c.id} size="sm" variant={selectedCategory === c.id ? "default" : "outline"} className="h-7 text-xs shrink-0" onClick={() => setSelectedCategory(c.id)}>{c.name}</Button>
          ))}
        </div>
        <div className="flex gap-2 items-center">
          <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5 shrink-0">
            <Button size="sm" variant={orderType === "dinein" ? "default" : "ghost"} className="h-7 text-xs px-2" onClick={() => setOrderType("dinein")}>
              <UtensilsCrossed className="h-3 w-3 mr-0.5" /> Dine-in
            </Button>
            <Button size="sm" variant={orderType === "takeaway" ? "default" : "ghost"} className="h-7 text-xs px-2" onClick={() => setOrderType("takeaway")}>
              <ShoppingBag className="h-3 w-3 mr-0.5" /> Takeaway
            </Button>
          </div>
          {orderType === "dinein" && (
            <select className="flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-xs" value={selectedTable} onChange={(e) => setSelectedTable(e.target.value)}>
              <option value="">Select Table</option>
              {tables.map((t) => <option key={t.id} value={t.id}>Table {t.table_number}</option>)}
            </select>
          )}
          <Input placeholder="Customer name" className="flex-1 h-8 text-xs" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
        </div>
      </div>

      {/* Menu Items Grid with inline +/- */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
        {availableItems.map((item) => {
          const inCart = cart.find((c) => c.menuItem.id === item.id);
          return (
            <div
              key={item.id}
              className={cn(
                "rounded-lg border p-2.5 transition-all",
                inCart ? "border-primary bg-primary/5 shadow-sm" : "bg-card hover:border-primary/30"
              )}
            >
              <button className="w-full text-left" onClick={() => addToCart(item)}>
                <p className="font-medium text-xs md:text-sm truncate">{item.name}</p>
                <p className="text-primary font-bold text-sm">₹{Number(item.price).toFixed(0)}</p>
              </button>
              {inCart ? (
                <div className="flex items-center justify-between mt-1.5">
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(item.id, -1)}><Minus className="h-3 w-3" /></Button>
                    <span className="text-xs font-bold w-5 text-center">{inCart.quantity}</span>
                    <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(item.id, 1)}><Plus className="h-3 w-3" /></Button>
                  </div>
                  <span className="text-xs font-bold text-primary">₹{(Number(item.price) * inCart.quantity).toFixed(0)}</span>
                </div>
              ) : (
                <Button size="sm" variant="ghost" className="w-full h-6 mt-1.5 text-[10px]" onClick={() => addToCart(item)}>
                  <Plus className="h-3 w-3 mr-0.5" /> Add
                </Button>
              )}
            </div>
          );
        })}
        {availableItems.length === 0 && <p className="text-xs text-muted-foreground col-span-full py-4 text-center">No items available.</p>}
      </div>

      {/* Sticky Bottom Billing Bar */}
      {cartCount > 0 && (
        <div className="sticky bottom-0 md:bottom-0 bg-card border rounded-xl p-3 shadow-lg space-y-2 z-30">
          <div className="flex items-center justify-between">
            <span className="text-sm font-display font-semibold">{cartCount} items</span>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Disc:</span>
              <Input type="number" className="w-14 h-6 text-xs px-1" value={discountPercent} onChange={(e) => setDiscountPercent(Math.max(0, Math.min(100, Number(e.target.value))))} />
              <span className="text-muted-foreground">Tax:</span>
              <Input type="number" className="w-14 h-6 text-xs px-1" value={taxRate} onChange={(e) => setTaxRate(Math.max(0, Number(e.target.value)))} />
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span>₹{subtotal.toFixed(0)}</span>
            {discountAmount > 0 && <span className="text-destructive">-₹{discountAmount.toFixed(0)}</span>}
            <span>+₹{taxAmount.toFixed(0)} tax</span>
            <span className="ml-auto text-base font-bold">₹{total.toFixed(0)}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground shrink-0">Pay:</span>
            {[
              { id: "cash", icon: Banknote, label: "Cash" },
              { id: "upi", icon: Smartphone, label: "UPI" },
              { id: "card", icon: CreditCard, label: "Card" },
            ].map((m) => (
              <Button key={m.id} size="sm" variant={paymentMode === m.id ? "default" : "outline"} className="h-7 text-xs flex-1" onClick={() => setPaymentMode(m.id)}>
                <m.icon className="h-3 w-3 mr-1" />{m.label}
              </Button>
            ))}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1 h-9 text-xs" onClick={() => placeActiveOrder.mutate()}>
              Save as Active
            </Button>
            <Button className="flex-[2] h-9 text-xs" onClick={() => placeAndPrint.mutate()}>
              <Printer className="h-3.5 w-3.5 mr-1" /> Pay & Print (₹{total.toFixed(0)})
            </Button>
          </div>
        </div>
      )}

      {/* Active Orders */}
      {activeOrders.length > 0 && (
        <div>
          <h2 className="text-sm font-display font-semibold mb-2">Active Orders ({activeOrders.length})</h2>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {activeOrders.map((order) => (
              <Card key={order.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setViewOrder(order)}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-display font-bold text-xs">#{order.id.slice(0, 6)}</span>
                    <Badge className="bg-primary/10 text-primary border-0 text-[10px] px-1.5">Active</Badge>
                  </div>
                  {order.customer_name && <p className="text-xs font-medium truncate">{order.customer_name}</p>}
                  <p className="text-[10px] text-muted-foreground">
                    {order.table_id ? `Table ${tables.find((t) => t.id === order.table_id)?.table_number || "?"}` : "Takeaway"} · {new Date(order.created_at).toLocaleTimeString()}
                  </p>
                  <p className="text-sm font-bold mt-0.5">₹{Number(order.total).toFixed(0)}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* View Order Dialog */}
      <Dialog open={!!viewOrder} onOpenChange={() => setViewOrder(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Bill #{viewOrder?.id.slice(0, 6)}</DialogTitle>
          </DialogHeader>
          {viewOrder && (
            <div className="space-y-2 text-sm">
              {viewOrder.customer_name && (
                <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span className="font-medium">{viewOrder.customer_name}</span></div>
              )}
              <div className="flex justify-between"><span className="text-muted-foreground">Table</span><span>{viewOrder.table_id ? `Table ${tables.find((t) => t.id === viewOrder.table_id)?.table_number}` : "Takeaway"}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Payment</span><Badge variant="outline" className="text-xs">{(viewOrder as any).payment_mode?.toUpperCase() || "CASH"}</Badge></div>
              <div className="border-t pt-2 space-y-1">
                {viewOrderItems.map((item) => (
                  <div key={item.id} className="flex justify-between text-xs">
                    <span>{item.quantity}x {item.item_name}</span>
                    <span>₹{Number(item.total_price).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-2 space-y-1 text-xs">
                <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(viewOrder.subtotal).toFixed(2)}</span></div>
                {Number(viewOrder.discount_amount) > 0 && <div className="flex justify-between text-destructive"><span>Discount ({viewOrder.discount_percent}%)</span><span>-₹{Number(viewOrder.discount_amount).toFixed(2)}</span></div>}
                <div className="flex justify-between"><span>Tax ({viewOrder.tax_rate}%)</span><span>₹{Number(viewOrder.tax_amount).toFixed(2)}</span></div>
                <div className="flex justify-between font-bold text-sm"><span>Total</span><span>₹{Number(viewOrder.total).toFixed(2)}</span></div>
              </div>
              {viewOrder.status === "active" && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium">Pay:</span>
                    {["cash", "upi", "card"].map((m) => (
                      <Button key={m} size="sm" variant={completePaymentMode === m ? "default" : "outline"} className="text-xs h-7 flex-1" onClick={() => setCompletePaymentMode(m)}>{m.toUpperCase()}</Button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" className="flex-1" onClick={() => cancelOrder.mutate(viewOrder)}>Cancel</Button>
                    <Button size="sm" variant="outline" onClick={() => printReceipt(viewOrder)}><Printer className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" className="flex-1" onClick={() => completeOrder.mutate({ order: viewOrder, mode: completePaymentMode })}>Complete & Print</Button>
                  </div>
                </div>
              )}
              {viewOrder.status !== "active" && (
                <DialogFooter>
                  <Button size="sm" variant="outline" onClick={() => printReceipt(viewOrder)}><Printer className="h-3.5 w-3.5 mr-1" /> Print</Button>
                </DialogFooter>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default OrderBilling;
