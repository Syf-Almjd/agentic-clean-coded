import { z } from "zod";

// ---- shared ----
export const ErrorBody = z.object({
  error: z.object({ code: z.string(), message: z.string(), requestId: z.string() }),
});
export type ErrorBody = z.infer<typeof ErrorBody>;

// ---- identity ----
export const RegisterRequest = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100),
});
export const User = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  createdAt: z.iso.datetime(),
});
export const LoginRequest = RegisterRequest.pick({ email: true, password: true });
export const LoginResponse = z.object({ token: z.string(), user: User });
export type RegisterRequest = z.infer<typeof RegisterRequest>;
export type User = z.infer<typeof User>;
export type LoginRequest = z.infer<typeof LoginRequest>;
export type LoginResponse = z.infer<typeof LoginResponse>;

// ---- notification ----
export const EmailTemplate = z.enum(["welcome"]);
export const SendEmailRequest = z.object({
  to: z.email(),
  template: EmailTemplate,
  data: z.record(z.string(), z.string()),
});
export const SendEmailResponse = z.object({ id: z.string(), status: z.enum(["sent"]) });
export type SendEmailRequest = z.infer<typeof SendEmailRequest>;
export type SendEmailResponse = z.infer<typeof SendEmailResponse>;

// ---- route registry: source for openapi.json and contract tests ----
export type Route = {
  service: "identity" | "notification";
  method: "GET" | "POST";
  path: string; // path inside the service; the gateway exposes it as /<service><path>
  request?: z.ZodType;
  response: z.ZodType;
  status: number;
};

export const routes: Route[] = [
  { service: "identity", method: "POST", path: "/register", request: RegisterRequest, response: User, status: 201 },
  { service: "identity", method: "POST", path: "/login", request: LoginRequest, response: LoginResponse, status: 200 },
  { service: "notification", method: "POST", path: "/emails", request: SendEmailRequest, response: SendEmailResponse, status: 202 },
];
