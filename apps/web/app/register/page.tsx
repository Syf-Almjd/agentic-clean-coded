// Route: thin. Composes features, holds no logic.
import { RegisterForm } from "@/features/register/register-form";

export default function RegisterPage() {
  return (
    <main>
      <h1>Create account</h1>
      <RegisterForm />
    </main>
  );
}
