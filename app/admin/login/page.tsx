import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Admin"
};

export default function AdminLoginPage() {
  return (
    <main className="adm-login">
      <LoginForm />
    </main>
  );
}
