interface OAuthDividerProps {
  label?: string;
}

export function OAuthDivider({ label = "OR" }: OAuthDividerProps) {
  return (
    <div className="relative">
      <div className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center text-xs">
        <span className="bg-background px-3 text-muted-foreground uppercase tracking-wider">
          {label}
        </span>
      </div>
    </div>
  );
}
