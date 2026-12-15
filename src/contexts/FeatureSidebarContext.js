import { createContext, useCallback, useContext, useMemo, useState } from "react";
import FeatureSidebar from "../components/FeatureSidebar";

const SidebarContext = createContext(null);

export function FeatureSidebarProvider({ children }) {
  const [visible, setVisible] = useState(false);
  const openSidebar = useCallback(() => setVisible(true), []);
  const closeSidebar = useCallback(() => setVisible(false), []);
  const value = useMemo(() => ({ openSidebar, closeSidebar }), [openSidebar, closeSidebar]);
  return <SidebarContext.Provider value={value}>
    {children}
    <FeatureSidebar visible={visible} onClose={closeSidebar} />
  </SidebarContext.Provider>;
}

export function useFeatureSidebar() {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useFeatureSidebar must be used within FeatureSidebarProvider.");
  return context;
}
