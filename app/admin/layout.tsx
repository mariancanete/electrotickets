import type { Viewport } from "next";
import "./admin.css";

/** El panel es claro: la barra del navegador tiene que acompañar y no quedar negra. */
export const viewport: Viewport = {
  themeColor: "#f5f5f7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="adm">{children}</div>;
}
