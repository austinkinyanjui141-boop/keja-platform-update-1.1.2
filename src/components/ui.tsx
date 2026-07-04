import { Slot } from "@radix-ui/react-slot";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../lib/utils";

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean; variant?: "primary" | "outline" | "ghost" }>(({ className, variant = "primary", asChild, ...props }, ref) => {
  const Component = asChild ? Slot : "button";
  return <Component ref={ref} className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 disabled:opacity-50", variant === "primary" && "bg-coral text-white hover:bg-[#dc583b]", variant === "outline" && "border border-ink/15 bg-white/70 text-ink hover:bg-white", variant === "ghost" && "text-ink hover:bg-ink/5", className)} {...props} />;
});
Button.displayName = "Button";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) =>
  <input ref={ref} className={cn("h-12 w-full rounded-xl border border-ink/10 bg-white px-4 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-leaf focus:ring-2 focus:ring-leaf/15 dark:bg-white/10 dark:text-white", className)} {...props} />
);
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) =>
  <textarea ref={ref} className={cn("min-h-28 w-full resize-y rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink outline-none transition placeholder:text-ink/40 focus:border-leaf focus:ring-2 focus:ring-leaf/15 dark:bg-white/10 dark:text-white", className)} {...props} />
);
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) =>
  <select ref={ref} className={cn("h-12 w-full rounded-xl border border-ink/10 bg-white px-4 text-sm text-ink outline-none transition focus:border-leaf focus:ring-2 focus:ring-leaf/15 dark:bg-[#20332b] dark:text-white", className)} {...props} />
);
Select.displayName = "Select";

export function Dialog({ open, onOpenChange, title, description, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children: ReactNode;
}) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-ink/60 backdrop-blur-sm data-[state=open]:animate-in"/>
      <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-[80] max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl bg-cream p-6 shadow-lift outline-none dark:bg-[#20332b] sm:p-8">
        <DialogPrimitive.Title className="font-display text-3xl">{title}</DialogPrimitive.Title>
        {description && <DialogPrimitive.Description className="mt-2 text-sm leading-6 text-ink/55 dark:text-white/55">{description}</DialogPrimitive.Description>}
        <DialogPrimitive.Close className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full hover:bg-ink/5" aria-label="Close"><X size={19}/></DialogPrimitive.Close>
        <div className="mt-6">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}
