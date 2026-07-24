import type { ReactNode } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import "./auth.css";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left panel — branding + hero */}
      <div className="auth-hero-panel relative hidden lg:flex flex-col items-center justify-center overflow-hidden text-white">
        {/* Background decorative blobs */}
        <div className="absolute -top-20 -left-16 size-80 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -right-10 size-96 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 right-12 size-48 rounded-full bg-blue-300/10 blur-2xl pointer-events-none" />

        {/* Inner content — centered, max-width constrained */}
        <div className="relative z-10 flex flex-col justify-between w-full h-full max-w-sm mx-auto py-12">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center size-9 rounded-lg bg-white/20 backdrop-blur-sm border border-white/30">
              <BookOpen className="size-5" />
            </div>
            <span className="font-semibold text-lg tracking-tight">LeanCard</span>
          </div>

          {/* Hero */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-xs font-medium">
              <Sparkles className="size-3.5" />
              Powered by AI Spaced Repetition
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-bold leading-tight tracking-tight">
                Start mastering your
                <br />
                vocabulary today.
              </h1>
              <p className="text-base text-white/75 leading-relaxed">
                Unlock the power of spaced repetition to learn faster and remember
                longer. LeanCard helps you focus on what matters most.
              </p>
            </div>

            {/* Floating example flashcard */}
            <div className="card-float relative mt-8 w-56">
              <div className="glass-card rounded-2xl p-5 shadow-2xl">
                <p className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-3">
                  Example card
                </p>
                <p className="text-xl font-bold mb-1">Ephemeral</p>
                <p className="text-sm text-white/70 italic leading-relaxed">
                  /ɪˈfem.ər.əl/
                  <br />
                  <span className="not-italic">Lasting for a very short time.</span>
                </p>
                <div className="mt-4 pt-3 border-t border-white/20">
                  <p className="text-xs text-white/55">
                    &quot;Fame is ephemeral, but experience is lasting.&quot;
                  </p>
                </div>
              </div>
              <div className="glass-card-shadow absolute -bottom-2 -right-2 -z-10 w-full h-full rounded-2xl" />
            </div>
          </div>

          {/* Footer */}
          <p className="text-xs text-white/40">
            &copy; {new Date().getFullYear()} LeanCard. Built for serious learners.
          </p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex items-center justify-center min-h-screen px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
