import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Star, Plus, Minus, Printer, Banknote, Smartphone, CreditCard,
  IndianRupee, Receipt, XCircle, Search, UtensilsCrossed, ShoppingBag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

const screenLabels = ["Screen 1", "Screen 2", "Screen 3"];

const FavouriteOrders = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeScreen, setActiveScreen] = useState(1);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [taxRate, setTaxRate] = useState(5);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMode, setPaymentMode] = useState("cash");
  const [customerName, setCustomerName] = useState("");
  const [manageMode, setManageMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [orderType, setOrderType] = useState<"dinein" | "takeaway">("takeaway");

  const today = format(new Date(), "yyyy-MM-dd");
  const dayStart = new Date(today + "T00:00:00").toISOString();
  const dayEnd = new Date(today + "T23:59:59.999").toISOString();

  const { data: menuItems = [] } = useQuery({
    queryKey: ["menu_items"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_items").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["menu_categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("menu_categories").select("*").order("name");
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

  const completedToday = todayOrders.filter((o) => o.status === "completed");
  const cancelledToday = todayOrders.filter((o) => o.status === "cancelled");
  const todayRevenue = completedToday.reduce((s, o) => s + Number(o.total), 0);
  const activeToday = todayOrders.filter((o) => o.status === "active");

  // Filter favourites with search & category
  const favourites = menuItems.filter((i) => {
    if (!i.is_available) return false;
    if (!i.is_favourite || i.favourite_screen !== activeScreen) return false;
    if (selectedCategory && i.category_id !== selectedCategory) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const cat = categories.find((c) => c.id === i.category_id);
      return i.name.toLowerCase().includes(q) || cat?.name.toLowerCase().includes(q);
    }
    return true;
  });

  const toggleFavourite = useMutation({
    mutationFn: async ({ itemId, screen }: { itemId: string; screen: number | null }) => {
      const item = menuItems.find((i) => i.id === itemId);
      if (!item) return;
      const isFav = item.is_favourite && item.favourite_screen === activeScreen;
      const { error } = await supabase.from("menu_items").update({
        is_favourite: !isFav,
        favourite_screen: isFav ? null : screen,
      }).eq("id", itemId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["menu_items"] }),
  });

  const addToCart = (item: { id: string; name: string; price: number }) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) return prev.map((c) => c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => prev.map((c) => c.id === id ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c).filter((c) => c.quantity > 0));
  };

  const subtotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);
  const discountAmount = subtotal * (discountPercent / 100);
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = taxableAmount * (taxRate / 100);
  const total = taxableAmount + taxAmount;
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);

  const shopName = localStorage.getItem("pos_header_text") || localStorage.getItem("pos_shop_name") || "RestoPOS";

  const placeAndPrint = useMutation({
    mutationFn: async () => {
      const { data: order, error: orderError } = await supabase.from("orders").insert({
        subtotal,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        discount_percent: discountPercent,
        discount_amount: discountAmount,
        total,
        payment_mode: paymentMode,
        customer_name: customerName || null,
        status: "completed",
        completed_at: new Date().toISOString(),
      } as any).select().single();
      if (orderError) throw orderError;

      const items = cart.map((c) => ({
        order_id: order.id,
        menu_item_id: c.id,
        item_name: c.name,
        quantity: c.quantity,
        unit_price: c.price,
        total_price: c.price * c.quantity,
      }));
      const { error } = await supabase.from("order_items").insert(items);
      if (error) throw error;
      return { order, items };
    },
    onSuccess: ({ order, items }) => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orders_today"] });
      const footerText = localStorage.getItem("pos_footer_text") || "Thank you!";
      const paperWidth = localStorage.getItem("pos_paper_width") || "80";
      const width = paperWidth === "58" ? 200 : 280;
      const win = window.open("", "_blank", `width=${width + 40},height=600`);
      if (win) {
        win.document.write(`<!DOCTYPE html><html><head><title>Receipt</title>
          <style>
            body { font-family: 'Courier New', monospace; width: ${width}px; margin: 0 auto; padding: 16px; font-size: 12px; }
            .center { text-align: center; } .bold { font-weight: bold; }
            .line { border-top: 1px dashed #000; margin: 8px 0; }
            .row { display: flex; justify-content: space-between; }
            h2 { margin: 4px 0; font-size: 16px; }
            @media print { body { margin: 0; } }
          </style></head><body>
          <div class="center"><h2>${shopName}</h2>
          <p>Bill #${order.id.slice(0, 8).toUpperCase()}</p>
          <p>${orderType === "takeaway" ? "TAKEAWAY" : "DINE-IN"}</p>
          ${customerName ? `<p>${customerName}</p>` : ""}
          <p>${new Date(order.created_at).toLocaleString()}</p></div>
          <div class="line"></div>
          ${items.map((i: any) => `<div class="row"><span>${i.quantity}x ${i.item_name}</span><span>₹${Number(i.total_price).toFixed(2)}</span></div>`).join("")}
          <div class="line"></div>
          <div class="row"><span>Subtotal</span><span>₹${subtotal.toFixed(2)}</span></div>
          ${discountAmount > 0 ? `<div class="row"><span>Disc (${discountPercent}%)</span><span>-₹${discountAmount.toFixed(2)}</span></div>` : ""}
          <div class="row"><span>Tax (${taxRate}%)</span><span>₹${taxAmount.toFixed(2)}</span></div>
          <div class="line"></div>
          <div class="row bold"><span>TOTAL</span><span>₹${total.toFixed(2)}</span></div>
          <div class="row"><span>Payment</span><span>${paymentMode.toUpperCase()}</span></div>
          <div class="line"></div>
          <div class="center"><p>${footerText}</p></div>
          <script>window.onload = function() { window.print(); }</script>
          </body></html>`);
        win.document.close();
      }
      setCart([]);
      setCustomerName("");
      setDiscountPercent(0);
      setPaymentMode("cash");
      toast({ title: "Quick order billed & printed!" });
    },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const dayStats = [
    { label: "Revenue", value: `₹${todayRevenue.toFixed(0)}`, icon: IndianRupee, color: "text-green-600" },
    { label: "Bills", value: completedToday.length, icon: Receipt, color: "text-primary" },
    { label: "Active", value: activeToday.length, icon: CreditCard, color: "text-blue-600" },
    { label: "Cancelled", value: cancelledToday.length, icon: XCircle, color: "text-destructive" },
  ];

  return (
    <div className="space-y-3">
      {/* Stats Header */}
      <div className="grid grid-cols-4 gap-1.5 md:gap-2">
        {dayStats.map((s) => (
          <div key={s.label} className="bg-card rounded-lg border p-2 flex items-center gap-1.5">
            <div className={`w-7 h-7 rounded-lg bg-muted flex items-center justify-center ${s.color}`}>
              <s.icon className="h-3.5 w-3.5" />
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">{s.label}</p>
              <p className="text-sm font-display font-bold">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg md:text-xl font-display font-bold">Quick Orders</h1>
          <p className="text-muted-foreground text-[10px]">Tap items, adjust qty, pay & print</p>
        </div>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setManageMode(!manageMode)}>
          <Star className="h-3.5 w-3.5 mr-1" /> {manageMode ? "Done" : "Manage"}
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search items by name or category..."
          className="pl-8 h-8 text-xs"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <Button size="sm" variant={!selectedCategory ? "default" : "outline"} className="h-7 text-xs shrink-0" onClick={() => setSelectedCategory(null)}>All</Button>
        {categories.map((c) => (
          <Button key={c.id} size="sm" variant={selectedCategory === c.id ? "default" : "outline"} className="h-7 text-xs shrink-0" onClick={() => setSelectedCategory(c.id)}>{c.name}</Button>
        ))}
      </div>

      {/* Screen Tabs */}
      <div className="flex gap-1.5">
        {[1, 2, 3].map((screen) => (
          <Button key={screen} variant={activeScreen === screen ? "default" : "outline"} size="sm" onClick={() => setActiveScreen(screen)} className="flex-1 h-7 text-xs">
            <Star className={cn("h-3 w-3 mr-1", activeScreen === screen ? "fill-current" : "")} />
            {screenLabels[screen - 1]}
          </Button>
        ))}
      </div>

      {/* Items Grid */}
      {!manageMode ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
          {favourites.map((item) => {
            const inCart = cart.find((c) => c.id === item.id);
            const category = categories.find((c) => c.id === item.category_id);
            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-lg border p-2.5 transition-all",
                  inCart ? "border-primary bg-primary/5 shadow-sm" : "bg-card hover:border-primary/30"
                )}
              >
                <button className="w-full text-left" onClick={() => addToCart({ id: item.id, name: item.name, price: Number(item.price) })}>
                  <p className="font-medium text-xs md:text-sm truncate">{item.name}</p>
                  {category && <p className="text-[10px] text-muted-foreground truncate">{category.name}</p>}
                  <p className="text-primary font-bold text-sm">₹{Number(item.price).toFixed(0)}</p>
                </button>
                {inCart ? (
                  <div className="flex items-center justify-between mt-1.5">
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(item.id, -1)}><Minus className="h-3 w-3" /></Button>
                      <span className="text-xs font-bold w-5 text-center">{inCart.quantity}</span>
                      <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => updateQty(item.id, 1)}><Plus className="h-3 w-3" /></Button>
                    </div>
                    <span className="text-xs font-bold text-primary">₹{(inCart.price * inCart.quantity).toFixed(0)}</span>
                  </div>
                ) : (
                  <Button size="sm" variant="ghost" className="w-full h-6 mt-1.5 text-[10px]" onClick={() => addToCart({ id: item.id, name: item.name, price: Number(item.price) })}>
                    <Plus className="h-3 w-3 mr-0.5" /> Add
                  </Button>
                )}
              </div>
            );
          })}
          {favourites.length === 0 && (
            <p className="text-xs text-muted-foreground col-span-full py-6 text-center">
              {searchQuery || selectedCategory ? "No items match your search." : "No favourites on this screen. Click \"Manage\" to add items."}
            </p>
          )}
        </div>
      ) : (
        <div>
          <p className="text-xs text-muted-foreground mb-2">Tap to add/remove from Screen {activeScreen}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {menuItems.filter((i) => i.is_available).map((item) => {
              const isFav = item.is_favourite && item.favourite_screen === activeScreen;
              return (
                <button
                  key={item.id}
                  onClick={() => toggleFavourite.mutate({ itemId: item.id, screen: activeScreen })}
                  className={cn(
                    "p-2.5 rounded-lg border text-left text-xs transition-all",
                    isFav ? "border-primary bg-primary/10" : "bg-card hover:bg-muted/50"
                  )}
                >
                  <div className="flex items-center gap-1">
                    <Star className={cn("h-3 w-3", isFav ? "fill-primary text-primary" : "text-muted-foreground")} />
                    <span className="font-medium truncate">{item.name}</span>
                  </div>
                  <p className="text-primary font-bold mt-0.5">₹{Number(item.price).toFixed(0)}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sticky Billing Bar */}
      {cartCount > 0 && (
        <div className="sticky bottom-0 md:bottom-0 bg-card border rounded-xl p-3 shadow-lg space-y-2 z-30">
          {/* Order Type Toggle */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5">
              <Button size="sm" variant={orderType === "dinein" ? "default" : "ghost"} className="h-6 text-[10px] px-2" onClick={() => setOrderType("dinein")}>
                <UtensilsCrossed className="h-3 w-3 mr-0.5" /> Dine-in
              </Button>
              <Button size="sm" variant={orderType === "takeaway" ? "default" : "ghost"} className="h-6 text-[10px] px-2" onClick={() => setOrderType("takeaway")}>
                <ShoppingBag className="h-3 w-3 mr-0.5" /> Takeaway
              </Button>
            </div>
            <Input placeholder="Customer name" className="flex-1 h-7 text-xs" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </div>

          <div className="flex items-center gap-1 text-xs">
            <span className="text-muted-foreground">Disc:</span>
            <Input type="number" className="w-12 h-6 text-xs px-1" value={discountPercent} onChange={(e) => setDiscountPercent(Math.max(0, Math.min(100, Number(e.target.value))))} />
            <span className="text-muted-foreground">Tax:</span>
            <Input type="number" className="w-12 h-6 text-xs px-1" value={taxRate} onChange={(e) => setTaxRate(Math.max(0, Number(e.target.value)))} />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span>{cartCount} items</span>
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

          <Button className="w-full h-9 text-xs" onClick={() => placeAndPrint.mutate()} disabled={cart.length === 0}>
            <Printer className="h-3.5 w-3.5 mr-1" /> Pay & Print (₹{total.toFixed(0)})
          </Button>
        </div>
      )}
    </div>
  );
};

export default FavouriteOrders;
