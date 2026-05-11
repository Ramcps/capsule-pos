import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Printer, Bluetooth, Usb, TestTube, Settings2, Store, Save, ShoppingBag } from "lucide-react";

interface PrinterConfig {
  name: string;
  type: "bluetooth" | "usb" | "network";
  address: string;
  connected: boolean;
}

const PrinterSettings = () => {
  const { toast } = useToast();
  const [printers, setPrinters] = useState<PrinterConfig[]>(() => {
    const saved = localStorage.getItem("pos_printers");
    return saved ? JSON.parse(saved) : [];
  });
  const [paperWidth, setPaperWidth] = useState(() => localStorage.getItem("pos_paper_width") || "80");
  const [showHeader, setShowHeader] = useState(() => localStorage.getItem("pos_receipt_header") !== "false");
  const [headerText, setHeaderText] = useState(() => localStorage.getItem("pos_header_text") || "RestoPOS");
  const [footerText, setFooterText] = useState(() => localStorage.getItem("pos_footer_text") || "Thank you!");
  const [shopName, setShopName] = useState(() => localStorage.getItem("pos_shop_name") || "RestoPOS");
  const [shopAddress, setShopAddress] = useState(() => localStorage.getItem("pos_shop_address") || "");
  const [shopPhone, setShopPhone] = useState(() => localStorage.getItem("pos_shop_phone") || "");
  const [shopGST, setShopGST] = useState(() => localStorage.getItem("pos_shop_gst") || "");
  const [takeawayTaxRate, setTakeawayTaxRate] = useState(() => localStorage.getItem("pos_takeaway_tax") || "5");
  const [takeawayDiscount, setTakeawayDiscount] = useState(() => localStorage.getItem("pos_takeaway_discount") || "0");
  const [defaultTaxRate, setDefaultTaxRate] = useState(() => localStorage.getItem("pos_default_tax") || "5");

  const saveShopDetails = () => {
    localStorage.setItem("pos_shop_name", shopName);
    localStorage.setItem("pos_shop_address", shopAddress);
    localStorage.setItem("pos_shop_phone", shopPhone);
    localStorage.setItem("pos_shop_gst", shopGST);
    localStorage.setItem("pos_takeaway_tax", takeawayTaxRate);
    localStorage.setItem("pos_takeaway_discount", takeawayDiscount);
    localStorage.setItem("pos_default_tax", defaultTaxRate);
    toast({ title: "Shop details saved!" });
  };

  const savePrintConfig = () => {
    localStorage.setItem("pos_paper_width", paperWidth);
    localStorage.setItem("pos_receipt_header", String(showHeader));
    localStorage.setItem("pos_header_text", headerText);
    localStorage.setItem("pos_footer_text", footerText);
    toast({ title: "Print configuration saved!" });
  };

  const pairBluetooth = async () => {
    try {
      const nav = navigator as any;
      if (!nav.bluetooth) {
        toast({ title: "Bluetooth not supported", description: "Your browser doesn't support Web Bluetooth API", variant: "destructive" });
        return;
      }
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ["00001101-0000-1000-8000-00805f9b34fb"],
      });
      const newPrinter: PrinterConfig = {
        name: device.name || "Unknown Printer",
        type: "bluetooth",
        address: device.id,
        connected: true,
      };
      const updated = [...printers, newPrinter];
      setPrinters(updated);
      localStorage.setItem("pos_printers", JSON.stringify(updated));
      toast({ title: `Paired with ${newPrinter.name}` });
    } catch (e: any) {
      if (e.name !== "NotFoundError") {
        toast({ title: "Pairing failed", description: e.message, variant: "destructive" });
      }
    }
  };

  const testPrint = () => {
    const win = window.open("", "_blank", `width=${paperWidth === "58" ? 240 : 320},height=400`);
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Test Print</title>
      <style>
        body { font-family: 'Courier New', monospace; width: ${paperWidth === "58" ? 200 : 280}px; margin: 0 auto; padding: 16px; font-size: 12px; text-align: center; }
        .line { border-top: 1px dashed #000; margin: 8px 0; }
        @media print { body { margin: 0; } }
      </style></head><body>
      <h2>${headerText || shopName}</h2>
      ${shopAddress ? `<p style="font-size:10px">${shopAddress}</p>` : ""}
      ${shopPhone ? `<p style="font-size:10px">Ph: ${shopPhone}</p>` : ""}
      <div class="line"></div>
      <p>*** TEST PRINT ***</p>
      <p>Paper: ${paperWidth}mm</p>
      <p>${new Date().toLocaleString()}</p>
      <div class="line"></div>
      <p>1234567890</p>
      <p>ABCDEFGHIJ</p>
      <div class="line"></div>
      <p>${footerText}</p>
      <script>window.onload = function() { window.print(); }</script>
      </body></html>`);
    win.document.close();
    toast({ title: "Test print sent!" });
  };

  const removePrinter = (index: number) => {
    const updated = printers.filter((_, i) => i !== index);
    setPrinters(updated);
    localStorage.setItem("pos_printers", JSON.stringify(updated));
    toast({ title: "Printer removed" });
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl md:text-2xl font-display font-bold">Settings</h1>
        <p className="text-muted-foreground text-xs">Shop details, printer & print configuration</p>
      </div>

      {/* Shop Details */}
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm flex items-center gap-2"><Store className="h-4 w-4" /> Shop Details</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Shop Name</label>
              <Input className="mt-1 h-8 text-sm" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Your shop name" />
            </div>
            <div>
              <label className="text-xs font-medium">Phone</label>
              <Input className="mt-1 h-8 text-sm" value={shopPhone} onChange={(e) => setShopPhone(e.target.value)} placeholder="Phone number" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">Address</label>
            <Input className="mt-1 h-8 text-sm" value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} placeholder="Shop address" />
          </div>
          <div>
            <label className="text-xs font-medium">GST Number</label>
            <Input className="mt-1 h-8 text-sm" value={shopGST} onChange={(e) => setShopGST(e.target.value)} placeholder="GST number (optional)" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-medium">Default Tax %</label>
              <Input className="mt-1 h-8 text-sm" type="number" value={defaultTaxRate} onChange={(e) => setDefaultTaxRate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium">Takeaway Tax %</label>
              <Input className="mt-1 h-8 text-sm" type="number" value={takeawayTaxRate} onChange={(e) => setTakeawayTaxRate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium">Takeaway Discount %</label>
              <Input className="mt-1 h-8 text-sm" type="number" value={takeawayDiscount} onChange={(e) => setTakeawayDiscount(e.target.value)} />
            </div>
          </div>
          <Button size="sm" onClick={saveShopDetails}><Save className="h-3.5 w-3.5 mr-1" /> Save Shop Details</Button>
        </CardContent>
      </Card>

      {/* Paired Printers */}
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm flex items-center gap-2"><Printer className="h-4 w-4" /> Paired Printers</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-2">
          {printers.length === 0 ? (
            <p className="text-xs text-muted-foreground">No printers paired yet</p>
          ) : (
            printers.map((p, i) => (
              <div key={i} className="flex items-center justify-between p-2 rounded-lg border text-xs">
                <div className="flex items-center gap-2">
                  {p.type === "bluetooth" ? <Bluetooth className="h-3.5 w-3.5 text-primary" /> : <Usb className="h-3.5 w-3.5 text-primary" />}
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-[10px] text-muted-foreground">{p.type} · {p.address.slice(0, 12)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={p.connected ? "default" : "secondary"} className="text-[10px]">{p.connected ? "Connected" : "Off"}</Badge>
                  <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => removePrinter(i)}>Remove</Button>
                </div>
              </div>
            ))
          )}
          <Button size="sm" onClick={pairBluetooth} className="h-8">
            <Bluetooth className="h-3.5 w-3.5 mr-1" /> Pair Bluetooth
          </Button>
        </CardContent>
      </Card>

      {/* Print Configuration */}
      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm flex items-center gap-2"><Settings2 className="h-4 w-4" /> Print Configuration</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Paper Width</label>
              <select className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={paperWidth} onChange={(e) => setPaperWidth(e.target.value)}>
                <option value="58">58mm (Small)</option>
                <option value="80">80mm (Standard)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Show Header</label>
              <select className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" value={String(showHeader)} onChange={(e) => setShowHeader(e.target.value === "true")}>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">Receipt Header Text</label>
            <Input className="mt-1 h-8 text-sm" value={headerText} onChange={(e) => setHeaderText(e.target.value)} placeholder="Restaurant name" />
          </div>
          <div>
            <label className="text-xs font-medium">Receipt Footer Text</label>
            <Input className="mt-1 h-8 text-sm" value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="Thank you message" />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={savePrintConfig}><Save className="h-3.5 w-3.5 mr-1" /> Save Config</Button>
            <Button size="sm" variant="outline" onClick={testPrint}><TestTube className="h-3.5 w-3.5 mr-1" /> Test Print</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PrinterSettings;
