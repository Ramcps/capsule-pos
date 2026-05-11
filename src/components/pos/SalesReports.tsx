import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { IndianRupee, ShoppingCart, TrendingUp, XCircle, Printer, Share2, Download, Search, FileSpreadsheet } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const SalesReports = () => {
  const { toast } = useToast();
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [dateFrom, setDateFrom] = useState(format(new Date(), "yyyy-MM-dd"));
  const [dateTo, setDateTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("daily");
  const [viewBill, setViewBill] = useState<any | null>(null);

  const shopName = localStorage.getItem("pos_shop_name") || "RestoPOS";

  // Daily data
  const dayStart = new Date(date + "T00:00:00").toISOString();
  const dayEnd = new Date(date + "T23:59:59.999").toISOString();

  const { data: orders = [] } = useQuery({
    queryKey: ["sales_orders", date],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").gte("created_at", dayStart).lte("created_at", dayEnd).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Range data
  const rangeStart = new Date(dateFrom + "T00:00:00").toISOString();
  const rangeEnd = new Date(dateTo + "T23:59:59.999").toISOString();

  const { data: rangeOrders = [] } = useQuery({
    queryKey: ["sales_orders_range", dateFrom, dateTo],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").gte("created_at", rangeStart).lte("created_at", rangeEnd).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: activeTab === "range" || activeTab === "export",
  });

  // Bills history - all completed/cancelled
  const { data: historyOrders = [] } = useQuery({
    queryKey: ["bills_history", dateFrom, dateTo],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").gte("created_at", rangeStart).lte("created_at", rangeEnd).neq("status", "active").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: activeTab === "history",
  });

  const orderIds = orders.map((o) => o.id);
  const { data: orderItems = [] } = useQuery({
    queryKey: ["sales_order_items", date, orderIds.length],
    queryFn: async () => {
      if (orderIds.length === 0) return [];
      const { data, error } = await supabase.from("order_items").select("*").in("order_id", orderIds);
      if (error) throw error;
      return data;
    },
    enabled: orderIds.length > 0,
  });

  const rangeOrderIds = rangeOrders.map((o) => o.id);
  const { data: rangeOrderItems = [] } = useQuery({
    queryKey: ["sales_order_items_range", dateFrom, dateTo, rangeOrderIds.length],
    queryFn: async () => {
      if (rangeOrderIds.length === 0) return [];
      const { data, error } = await supabase.from("order_items").select("*").in("order_id", rangeOrderIds);
      if (error) throw error;
      return data;
    },
    enabled: rangeOrderIds.length > 0 && (activeTab === "range" || activeTab === "export"),
  });

  // Bill view items
  const { data: billItems = [] } = useQuery({
    queryKey: ["bill_items", viewBill?.id],
    queryFn: async () => {
      if (!viewBill) return [];
      const { data, error } = await supabase.from("order_items").select("*").eq("order_id", viewBill.id);
      if (error) throw error;
      return data;
    },
    enabled: !!viewBill,
  });

  // Daily stats
  const completedOrders = orders.filter((o) => o.status === "completed");
  const cancelledOrders = orders.filter((o) => o.status === "cancelled");
  const totalRevenue = completedOrders.reduce((sum, o) => sum + Number(o.total), 0);
  const totalTax = completedOrders.reduce((sum, o) => sum + Number(o.tax_amount), 0);
  const totalDiscount = completedOrders.reduce((sum, o) => sum + Number(o.discount_amount), 0);
  const avgOrderValue = completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;

  // Top items
  const itemMap: Record<string, { name: string; qty: number; revenue: number }> = {};
  const completedOrderIds = new Set(completedOrders.map((o) => o.id));
  orderItems.filter((i) => completedOrderIds.has(i.order_id)).forEach((i) => {
    if (!itemMap[i.item_name]) itemMap[i.item_name] = { name: i.item_name, qty: 0, revenue: 0 };
    itemMap[i.item_name].qty += i.quantity;
    itemMap[i.item_name].revenue += Number(i.total_price);
  });
  const topItems = Object.values(itemMap).sort((a, b) => b.qty - a.qty).slice(0, 10);

  // Payment breakdown
  const paymentBreakdown = completedOrders.reduce((acc, o) => {
    const mode = (o as any).payment_mode || "cash";
    acc[mode] = (acc[mode] || 0) + Number(o.total);
    return acc;
  }, {} as Record<string, number>);

  const stats = [
    { label: "Revenue", value: `₹${totalRevenue.toFixed(0)}`, icon: IndianRupee, color: "text-success" },
    { label: "Orders", value: completedOrders.length, icon: ShoppingCart, color: "text-primary" },
    { label: "Avg Order", value: `₹${avgOrderValue.toFixed(0)}`, icon: TrendingUp, color: "text-primary" },
    { label: "Cancelled", value: cancelledOrders.length, icon: XCircle, color: "text-destructive" },
  ];

  // Print sales report (not screen)
  const printSalesReport = (reportOrders: any[], reportItems: any[], periodLabel: string) => {
    const completed = reportOrders.filter((o: any) => o.status === "completed");
    const rev = completed.reduce((s: number, o: any) => s + Number(o.total), 0);
    const tax = completed.reduce((s: number, o: any) => s + Number(o.tax_amount), 0);
    const disc = completed.reduce((s: number, o: any) => s + Number(o.discount_amount), 0);
    const pBreak = completed.reduce((acc: any, o: any) => {
      const m = o.payment_mode || "cash";
      acc[m] = (acc[m] || 0) + Number(o.total);
      return acc;
    }, {} as Record<string, number>);

    const iMap: Record<string, { name: string; qty: number; rev: number }> = {};
    const cIds = new Set(completed.map((o: any) => o.id));
    reportItems.filter((i: any) => cIds.has(i.order_id)).forEach((i: any) => {
      if (!iMap[i.item_name]) iMap[i.item_name] = { name: i.item_name, qty: 0, rev: 0 };
      iMap[i.item_name].qty += i.quantity;
      iMap[i.item_name].rev += Number(i.total_price);
    });
    const sortedItems = Object.values(iMap).sort((a, b) => b.qty - a.qty);

    const win = window.open("", "_blank", "width=420,height=700");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Sales Report</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 380px; margin: 0 auto; padding: 20px; font-size: 12px; }
        h1 { font-size: 18px; text-align: center; margin: 0; }
        h2 { font-size: 14px; margin: 16px 0 8px; border-bottom: 1px solid #333; padding-bottom: 4px; }
        .center { text-align: center; }
        .row { display: flex; justify-content: space-between; padding: 2px 0; }
        .bold { font-weight: bold; }
        .line { border-top: 2px solid #000; margin: 8px 0; }
        .dashed { border-top: 1px dashed #999; margin: 6px 0; }
        table { width: 100%; border-collapse: collapse; margin: 4px 0; }
        th, td { text-align: left; padding: 3px 4px; font-size: 11px; }
        th { border-bottom: 1px solid #333; font-weight: bold; }
        .right { text-align: right; }
        @media print { body { margin: 0; padding: 10px; } }
      </style></head><body>
      <h1>${shopName}</h1>
      <p class="center">Sales Report - ${periodLabel}</p>
      <p class="center" style="font-size:10px;">${new Date().toLocaleString()}</p>
      <div class="line"></div>
      
      <h2>Sales Summary</h2>
      <div class="row bold"><span>Total Revenue</span><span>₹${rev.toFixed(2)}</span></div>
      <div class="row"><span>Gross Sales</span><span>₹${completed.reduce((s: number, o: any) => s + Number(o.subtotal), 0).toFixed(2)}</span></div>
      <div class="row"><span>Total Discount</span><span>-₹${disc.toFixed(2)}</span></div>
      <div class="row"><span>Tax Collected</span><span>₹${tax.toFixed(2)}</span></div>
      <div class="row"><span>Completed Orders</span><span>${completed.length}</span></div>
      <div class="row"><span>Cancelled Orders</span><span>${reportOrders.filter((o: any) => o.status === "cancelled").length}</span></div>
      
      <h2>Payment Breakdown</h2>
      ${Object.entries(pBreak).map(([k, v]) => `<div class="row"><span>${(k as string).toUpperCase()}</span><span>₹${(v as number).toFixed(2)}</span></div>`).join("")}
      
      <h2>Top Selling Items</h2>
      <table>
        <tr><th>#</th><th>Item</th><th class="right">Qty</th><th class="right">Revenue</th></tr>
        ${sortedItems.slice(0, 15).map((item, i) => `<tr><td>${i + 1}</td><td>${item.name}</td><td class="right">${item.qty}</td><td class="right">₹${item.rev.toFixed(2)}</td></tr>`).join("")}
      </table>
      
      <div class="line"></div>
      <p class="center" style="font-size:10px;">Generated by ${shopName}</p>
      <script>window.onload = function() { window.print(); }</script>
      </body></html>`);
    win.document.close();
  };

  const handleShareWhatsApp = () => {
    const text = `${shopName} Sales Report - ${date}%0ARevenue: ₹${totalRevenue.toFixed(2)}%0AOrders: ${completedOrders.length}%0AAvg: ₹${avgOrderValue.toFixed(2)}`;
    window.open(`https://wa.me/?text=${text}`, "_blank");
  };

  const handleShareEmail = () => {
    const subject = `${shopName} Sales Report ${date}`;
    const body = `Sales Report - ${date}\nRevenue: ₹${totalRevenue.toFixed(2)}\nOrders: ${completedOrders.length}\nAvg: ₹${avgOrderValue.toFixed(2)}\n\nPayment:\n${Object.entries(paymentBreakdown).map(([k, v]) => `${k.toUpperCase()}: ₹${v.toFixed(2)}`).join("\n")}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, "_blank");
  };

  const printBillReceipt = (order: any) => {
    const items = billItems;
    const sName = shopName;
    const footerText = localStorage.getItem("pos_footer_text") || "Thank you!";
    const paperWidth = localStorage.getItem("pos_paper_width") || "80";
    const width = paperWidth === "58" ? 200 : 280;
    const win = window.open("", "_blank", `width=${width + 40},height=600`);
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Receipt</title>
      <style>
        body { font-family: 'Courier New', monospace; width: ${width}px; margin: 0 auto; padding: 16px; font-size: 12px; }
        .center { text-align: center; } .bold { font-weight: bold; }
        .line { border-top: 1px dashed #000; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; }
        h2 { margin: 4px 0; font-size: 16px; }
        @media print { body { margin: 0; } }
      </style></head><body>
      <div class="center"><h2>${sName}</h2>
      <p>Bill #${order.id.slice(0, 8).toUpperCase()}</p>
      ${order.customer_name ? `<p>${order.customer_name}</p>` : ""}
      <p>${new Date(order.created_at).toLocaleString()}</p></div>
      <div class="line"></div>
      ${items.map((i: any) => `<div class="row"><span>${i.quantity}x ${i.item_name}</span><span>₹${Number(i.total_price).toFixed(2)}</span></div>`).join("")}
      <div class="line"></div>
      <div class="row"><span>Subtotal</span><span>₹${Number(order.subtotal).toFixed(2)}</span></div>
      ${Number(order.discount_amount) > 0 ? `<div class="row"><span>Disc (${order.discount_percent}%)</span><span>-₹${Number(order.discount_amount).toFixed(2)}</span></div>` : ""}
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

  const exportExcel = () => {
    const sourceOrders = rangeOrders.length > 0 ? rangeOrders : orders;
    const sourceCompleted = sourceOrders.filter((o) => o.status === "completed");
    const sourceItems = rangeOrderItems.length > 0 ? rangeOrderItems : orderItems;

    const rev = sourceCompleted.reduce((s, o) => s + Number(o.total), 0);
    const tax = sourceCompleted.reduce((s, o) => s + Number(o.tax_amount), 0);
    const disc = sourceCompleted.reduce((s, o) => s + Number(o.discount_amount), 0);
    const payBreak = sourceCompleted.reduce((acc, o) => {
      const m = (o as any).payment_mode || "cash";
      acc[m] = (acc[m] || 0) + Number(o.total);
      return acc;
    }, {} as Record<string, number>);

    const iMap: Record<string, { name: string; qty: number; revenue: number }> = {};
    const compIds = new Set(sourceCompleted.map((o) => o.id));
    sourceItems.filter((i) => compIds.has(i.order_id)).forEach((i) => {
      if (!iMap[i.item_name]) iMap[i.item_name] = { name: i.item_name, qty: 0, revenue: 0 };
      iMap[i.item_name].qty += i.quantity;
      iMap[i.item_name].revenue += Number(i.total_price);
    });
    const sortedItems = Object.values(iMap).sort((a, b) => b.qty - a.qty);

    let csv1 = `${shopName} - SALES REPORT\n`;
    csv1 += `Period,${dateFrom} to ${dateTo}\n\n`;
    csv1 += `SALES SUMMARY\n`;
    csv1 += `Total Revenue,${rev.toFixed(2)}\nTotal Tax,${tax.toFixed(2)}\nTotal Discount,${disc.toFixed(2)}\n`;
    csv1 += `Completed Orders,${sourceCompleted.length}\nCancelled Orders,${sourceOrders.filter((o) => o.status === "cancelled").length}\n\n`;
    csv1 += "PAYMENT BREAKDOWN\nMode,Amount,Bills\n";
    Object.entries(payBreak).forEach(([k, v]) => {
      csv1 += `${k.toUpperCase()},${v.toFixed(2)},${sourceCompleted.filter((o) => ((o as any).payment_mode || "cash") === k).length}\n`;
    });
    csv1 += "\nTOP SELLING ITEMS\nItem,Qty Sold,Revenue\n";
    sortedItems.forEach((i) => { csv1 += `${i.name},${i.qty},${i.revenue.toFixed(2)}\n`; });

    let csv2 = "\n\nALL BILLS\n";
    csv2 += "Bill#,Date,Time,Customer,Status,Payment,Subtotal,Discount,Tax,Total\n";
    sourceOrders.forEach((o) => {
      csv2 += `${o.id.slice(0, 8)},${format(new Date(o.created_at), "dd/MM/yyyy")},${new Date(o.created_at).toLocaleTimeString()},${o.customer_name || ""},${o.status},${(o as any).payment_mode || "cash"},${Number(o.subtotal).toFixed(2)},${Number(o.discount_amount).toFixed(2)},${Number(o.tax_amount).toFixed(2)},${Number(o.total).toFixed(2)}\n`;
    });

    const blob = new Blob([csv1 + csv2], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${shopName.replace(/\s+/g, "_")}_report_${dateFrom}_to_${dateTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Report exported!" });
  };

  // Filter bills history
  const filteredHistory = (historyOrders.length > 0 ? historyOrders : orders.filter(o => o.status !== "active")).filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return o.id.toLowerCase().includes(q) || (o.customer_name || "").toLowerCase().includes(q) || new Date(o.created_at).toLocaleTimeString().includes(q) || format(new Date(o.created_at), "dd/MM/yyyy").includes(q);
  });

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl md:text-2xl font-display font-bold">Reports</h1>
        <p className="text-muted-foreground text-xs">Sales analytics, bill history & exports</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-8 text-xs">
          <TabsTrigger value="daily" className="text-xs">Daily</TabsTrigger>
          <TabsTrigger value="history" className="text-xs">Bills History</TabsTrigger>
          <TabsTrigger value="range" className="text-xs">Date Range</TabsTrigger>
          <TabsTrigger value="export" className="text-xs">Export</TabsTrigger>
        </TabsList>

        {/* DAILY REPORT */}
        <TabsContent value="daily" className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Input type="date" className="w-auto h-8 text-xs" value={date} onChange={(e) => setDate(e.target.value)} />
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => printSalesReport(orders, orderItems, date)}>
              <Printer className="h-3.5 w-3.5 mr-1" /> Print Report
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleShareWhatsApp}>
              <Share2 className="h-3.5 w-3.5 mr-1" /> WhatsApp
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleShareEmail}>
              <Share2 className="h-3.5 w-3.5 mr-1" /> Email
            </Button>
          </div>

          <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="bg-card rounded-lg border p-3 flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg bg-muted flex items-center justify-center ${s.color}`}>
                  <s.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] md:text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-sm md:text-lg font-display font-bold">{s.value}</p>
                </div>
              </div>
            ))}
          </div>

          {Object.keys(paymentBreakdown).length > 0 && (
            <Card>
              <CardHeader className="py-3 px-4"><CardTitle className="text-sm">Payment Breakdown</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3">
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(paymentBreakdown).map(([mode, amount]) => (
                    <div key={mode} className="p-2 rounded-lg border text-center">
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">{mode}</p>
                      <p className="text-sm font-bold text-primary">₹{amount.toFixed(0)}</p>
                      <p className="text-[10px] text-muted-foreground">{completedOrders.filter((o) => ((o as any).payment_mode || "cash") === mode).length} bills</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {topItems.length > 0 && (
            <Card>
              <CardHeader className="py-3 px-4"><CardTitle className="text-sm">🔥 Top Items</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3">
                <div className="space-y-1">
                  {topItems.map((item, i) => (
                    <div key={item.name} className="flex items-center justify-between p-1.5 rounded border text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">{i + 1}</span>
                        <span className="font-medium">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="text-[10px] px-1.5">{item.qty} sold</Badge>
                        <span className="font-bold text-success">₹{item.revenue.toFixed(0)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {totalRevenue > 0 && (
            <Card>
              <CardHeader className="py-3 px-4"><CardTitle className="text-sm">Revenue Breakdown</CardTitle></CardHeader>
              <CardContent className="px-4 pb-3 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">Gross Sales</span><span>₹{completedOrders.reduce((s, o) => s + Number(o.subtotal), 0).toFixed(2)}</span></div>
                <div className="flex justify-between text-destructive"><span>Discounts</span><span>-₹{totalDiscount.toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>₹{totalTax.toFixed(2)}</span></div>
                <div className="flex justify-between font-bold text-sm border-t pt-1.5"><span>Net Revenue</span><span>₹{totalRevenue.toFixed(2)}</span></div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* BILLS HISTORY */}
        <TabsContent value="history" className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Input type="date" className="w-auto h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" className="w-auto h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input className="pl-8 h-8 text-xs" placeholder="Bill#, customer, date, time..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            </div>
          </div>

          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm">Bills ({filteredHistory.length})</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              {filteredHistory.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No bills found</p>
              ) : (
                <div className="space-y-1">
                  {filteredHistory.map((o) => (
                    <div key={o.id} className="flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setViewBill(o)}>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold">#{o.id.slice(0, 6)}</span>
                        {o.customer_name && <span className="truncate max-w-[100px]">{o.customer_name}</span>}
                        <span className="text-muted-foreground">{format(new Date(o.created_at), "dd/MM")} {new Date(o.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] ${o.status === "completed" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{o.status}</span>
                        <Badge variant="outline" className="text-[10px] px-1">{(o as any).payment_mode?.toUpperCase() || "CASH"}</Badge>
                        <span className="font-bold w-16 text-right">₹{Number(o.total).toFixed(0)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* DATE RANGE */}
        <TabsContent value="range" className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Input type="date" className="w-auto h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <span className="text-xs">to</span>
            <Input type="date" className="w-auto h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => printSalesReport(rangeOrders, rangeOrderItems, `${dateFrom} to ${dateTo}`)}>
              <Printer className="h-3.5 w-3.5 mr-1" /> Print
            </Button>
          </div>

          {(() => {
            const rc = rangeOrders.filter((o) => o.status === "completed");
            const rev = rc.reduce((s, o) => s + Number(o.total), 0);
            const tax = rc.reduce((s, o) => s + Number(o.tax_amount), 0);
            const disc = rc.reduce((s, o) => s + Number(o.discount_amount), 0);
            const pBreak = rc.reduce((acc, o) => {
              const m = (o as any).payment_mode || "cash";
              acc[m] = (acc[m] || 0) + Number(o.total);
              return acc;
            }, {} as Record<string, number>);

            const rItemMap: Record<string, { name: string; qty: number; revenue: number }> = {};
            const rCompIds = new Set(rc.map((o) => o.id));
            rangeOrderItems.filter((i) => rCompIds.has(i.order_id)).forEach((i) => {
              if (!rItemMap[i.item_name]) rItemMap[i.item_name] = { name: i.item_name, qty: 0, revenue: 0 };
              rItemMap[i.item_name].qty += i.quantity;
              rItemMap[i.item_name].revenue += Number(i.total_price);
            });
            const rTopItems = Object.values(rItemMap).sort((a, b) => b.qty - a.qty).slice(0, 10);

            return (
              <>
                <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
                  <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Revenue</p><p className="text-lg font-bold text-success">₹{rev.toFixed(0)}</p></CardContent></Card>
                  <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Orders</p><p className="text-lg font-bold">{rc.length}</p></CardContent></Card>
                  <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Tax</p><p className="text-lg font-bold">₹{tax.toFixed(0)}</p></CardContent></Card>
                  <Card><CardContent className="p-3"><p className="text-xs text-muted-foreground">Discounts</p><p className="text-lg font-bold text-destructive">₹{disc.toFixed(0)}</p></CardContent></Card>
                </div>

                {Object.keys(pBreak).length > 0 && (
                  <Card>
                    <CardHeader className="py-3 px-4"><CardTitle className="text-sm">Payment Breakdown</CardTitle></CardHeader>
                    <CardContent className="px-4 pb-3">
                      <div className="grid grid-cols-3 gap-2">
                        {Object.entries(pBreak).map(([mode, amount]) => (
                          <div key={mode} className="p-2 rounded-lg border text-center">
                            <p className="text-[10px] text-muted-foreground uppercase">{mode}</p>
                            <p className="text-sm font-bold text-primary">₹{amount.toFixed(0)}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {rTopItems.length > 0 && (
                  <Card>
                    <CardHeader className="py-3 px-4"><CardTitle className="text-sm">🔥 Top Items</CardTitle></CardHeader>
                    <CardContent className="px-4 pb-3 space-y-1">
                      {rTopItems.map((item, i) => (
                        <div key={item.name} className="flex items-center justify-between p-1.5 rounded border text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold">{i + 1}</span>
                            <span className="font-medium">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <Badge variant="secondary" className="text-[10px] px-1.5">{item.qty}</Badge>
                            <span className="font-bold text-success">₹{item.revenue.toFixed(0)}</span>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}
              </>
            );
          })()}
        </TabsContent>

        {/* EXPORT */}
        <TabsContent value="export" className="space-y-3">
          <Card>
            <CardHeader className="py-3 px-4"><CardTitle className="text-sm">📊 Export Reports</CardTitle></CardHeader>
            <CardContent className="px-4 pb-3 space-y-3">
              <p className="text-xs text-muted-foreground">Generate period reports as CSV/Excel with sales summary, item analysis, and all bills.</p>
              <div className="flex items-center gap-2 flex-wrap">
                <Input type="date" className="w-auto h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                <span className="text-xs">to</span>
                <Input type="date" className="w-auto h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
              <div className="p-3 rounded-lg border bg-muted/30 space-y-1 text-xs">
                <p className="font-medium">Includes:</p>
                <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                  <li><strong>Sheet 1:</strong> Sales summary, revenue, payment breakdown (UPI/Cash/Card), top items</li>
                  <li><strong>Sheet 2:</strong> All bills with date, customer, status, payment, amounts</li>
                </ul>
              </div>
              <Button onClick={exportExcel} size="sm" className="h-9">
                <FileSpreadsheet className="h-4 w-4 mr-1" /> Export CSV/Excel
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* View Bill Dialog */}
      <Dialog open={!!viewBill} onOpenChange={() => setViewBill(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-sm">Bill #{viewBill?.id.slice(0, 6)}</DialogTitle></DialogHeader>
          {viewBill && (
            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{format(new Date(viewBill.created_at), "dd/MM/yyyy HH:mm")}</span></div>
                {viewBill.customer_name && <div className="flex justify-between"><span className="text-muted-foreground">Customer</span><span>{viewBill.customer_name}</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Status</span><Badge variant={viewBill.status === "completed" ? "secondary" : "destructive"} className="text-[10px]">{viewBill.status}</Badge></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Payment</span><Badge variant="outline" className="text-[10px]">{(viewBill.payment_mode || "cash").toUpperCase()}</Badge></div>
              </div>
              <div className="border-t pt-2 space-y-1">
                {billItems.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>{item.quantity}x {item.item_name}</span>
                    <span>₹{Number(item.total_price).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t pt-2 space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(viewBill.subtotal).toFixed(2)}</span></div>
                {Number(viewBill.discount_amount) > 0 && <div className="flex justify-between text-destructive"><span>Discount ({viewBill.discount_percent}%)</span><span>-₹{Number(viewBill.discount_amount).toFixed(2)}</span></div>}
                <div className="flex justify-between"><span>Tax ({viewBill.tax_rate}%)</span><span>₹{Number(viewBill.tax_amount).toFixed(2)}</span></div>
                <div className="flex justify-between font-bold text-sm"><span>Total</span><span>₹{Number(viewBill.total).toFixed(2)}</span></div>
              </div>
              <DialogFooter>
                <Button size="sm" variant="outline" onClick={() => printBillReceipt(viewBill)}>
                  <Printer className="h-3.5 w-3.5 mr-1" /> Print Receipt
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SalesReports;
