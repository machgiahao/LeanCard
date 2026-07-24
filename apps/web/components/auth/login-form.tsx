"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, Loader2, Lock, Mail } from "lucide-react";
import Link from "next/link";

import { loginSchema, type LoginDto } from "@/lib/validations/auth-schema";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordToggle } from "@/components/auth/password-toggle";
import { OAuthDivider } from "@/components/auth/oauth-divider";
import { GoogleButton } from "@/components/auth/google-button";

export function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginDto) {
    setServerError(null);
    try {
      // TODO: replace with apiClient.post("/auth/login", values) → store access token → router.push("/dashboard")
      console.log(values);
    } catch {
      setServerError("Invalid email or password.");
    }
  }

  const { isSubmitting } = form.formState;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <div className="flex items-center justify-center size-9 rounded-lg bg-primary shadow-sm">
          <BookOpen className="size-5 text-primary-foreground" />
        </div>
        <span className="font-bold text-lg tracking-tight">LeanCard</span>
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-bold tracking-tight">Sign in to your account</h2>
        <p className="text-sm text-muted-foreground">Start your daily language sprint.</p>
      </div>

      {serverError && (
        <p className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
          {serverError}
        </p>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email Address</FormLabel>
                <FormControl>
                  <div className="relative group">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      type="email"
                      className="pl-10 h-11"
                      placeholder="name@company.com"
                      autoComplete="email"
                      {...field}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between">
                  <FormLabel>Password</FormLabel>
                  <Link
                    href="/auth/forgot-password"
                    tabIndex={-1}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <FormControl>
                  <div className="relative group">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
                    <Input
                      type={showPassword ? "text" : "password"}
                      className="pl-10 pr-10 h-11"
                      placeholder="••••••••"
                      autoComplete="current-password"
                      {...field}
                    />
                    <PasswordToggle
                      visible={showPassword}
                      onToggle={() => setShowPassword((v) => !v)}
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full h-11 font-semibold" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in →"
            )}
          </Button>
        </form>
      </Form>

      <OAuthDivider />
      <GoogleButton label="Sign in with Google" />

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/auth/register" className="font-medium text-primary hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
