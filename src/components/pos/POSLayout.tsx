import { useState } from "react";
import { UtensilsCrossed, ClipboardList, LayoutGrid, ChefHat, BarChart3, LogOut, Star, Settings, Menu, X, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import MenuManagement from "./MenuManagement";
import TableTracking from "./TableTracking";
import OrderBilling from "./OrderBilling";
import SalesReports from "./SalesReports";
import FavouriteOrders from "./FavouriteOrders";
import PrinterSettings from "./PrinterSettings";
import InventoryManagement from "./InventoryManagement";

const tabs = [
  { id: "favourites", label: "Quick Orders", icon: Star },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "tables", label: "Tables", icon: LayoutGrid },
  { id: "menu", label: "Menu", icon: ChefHat },
  { id: "inventory", label: "Inventory", icon: Package },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

type TabId = (typeof tabs)[number]["id"];

interface POSLayoutProps {
  onSignOut: () => void;
}

const POSLayout = ({ onSignOut }: POSLayoutProps) => {
  const [activeTab, setActiveTab] = useState<TabId>("favourites");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const shopName = localStorage.getItem("pos_shop_name") || "RestoPOS";

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile Header */}
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between bg-sidebar border-b border-sidebar-border p-3 md:hidden">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center">
            <UtensilsCrossed className="h-4 w-4 text-sidebar-primary-foreground" />
          </div>
          <span className="text-sm font-display font-bold text-sidebar-foreground">{shopName}</span>
        </div>
        <Button variant="ghost" size="icon" className="text-sidebar-foreground" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Navigation Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div className="absolute top-14 left-0 right-0 bg-sidebar border-b border-sidebar-border p-2" onClick={(e) => e.stopPropagation()}>
            <nav className="grid grid-cols-3 gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false); }}
                  className={cn(
                    "flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg text-xs font-medium transition-colors",
                    activeTab === tab.id
                      ? "bg-sidebar-accent text-sidebar-primary"
                      : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                  )}
                >
                  <tab.icon className="h-5 w-5" />
                  {tab.label}
                </button>
              ))}
            </nav>
            <Button variant="ghost" onClick={onSignOut} className="w-full mt-1 text-sidebar-foreground/60 hover:text-sidebar-foreground text-xs">
              <LogOut className="h-4 w-4 mr-1" /> Sign Out
            </Button>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-16 lg:w-56 bg-sidebar flex-col border-r border-sidebar-border shrink-0">
        <div className="flex items-center gap-2 p-3 lg:px-4 border-b border-sidebar-border">
          <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
            <UtensilsCrossed className="h-4 w-4 text-sidebar-primary-foreground" />
          </div>
          <span className="hidden lg:block text-sm font-display font-bold text-sidebar-foreground truncate">{shopName}</span>
        </div>

        <nav className="flex-1 p-1.5 lg:p-2 space-y-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors",
                activeTab === tab.id
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
              )}
            >
              <tab.icon className="h-4 w-4 shrink-0" />
              <span className="hidden lg:block">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-1.5 lg:p-2 border-t border-sidebar-border">
          <Button
            variant="ghost"
            onClick={onSignOut}
            className="w-full justify-start gap-2.5 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 text-sm"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className="hidden lg:block">Sign Out</span>
          </Button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-sidebar border-t border-sidebar-border md:hidden">
        <nav className="flex justify-around py-1.5">
          {tabs.slice(0, 5).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium transition-colors",
                activeTab === tab.id
                  ? "text-sidebar-primary"
                  : "text-sidebar-foreground/50"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium text-sidebar-foreground/50"
          >
            <Menu className="h-4 w-4" />
            More
          </button>
        </nav>
      </div>

      <main className="flex-1 overflow-auto pt-14 pb-16 md:pt-0 md:pb-0 p-3 md:p-4 lg:p-5">
        {activeTab === "favourites" && <FavouriteOrders />}
        {activeTab === "orders" && <OrderBilling />}
        {activeTab === "tables" && <TableTracking />}
        {activeTab === "menu" && <MenuManagement />}
        {activeTab === "inventory" && <InventoryManagement />}
        {activeTab === "reports" && <SalesReports />}
        {activeTab === "settings" && <PrinterSettings />}
      </main>
    </div>
  );
};

export default POSLayout;
