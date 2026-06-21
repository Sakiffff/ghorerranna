import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Minimal Apple-style toast: translucent amber glass, blurred backdrop,
 * subtle border, no loud green/red. Tap anywhere on a toast to dismiss it.
 * Auto-dismisses after ~3.5s if untouched.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <div
      onClick={() => toast.dismiss()}
      onTouchStart={() => toast.dismiss()}
      className="contents"
      data-testid="toaster-dismiss-wrapper"
    >
      <Sonner
        className="toaster group"
        duration={3500}
        toastOptions={{
          classNames: {
            toast:
              "group toast cursor-pointer select-none rounded-2xl border px-4 py-3 text-[13px] font-medium backdrop-blur-xl shadow-[0_10px_30px_-12px_rgba(120,80,0,0.25)] " +
              "bg-[color-mix(in_oklab,var(--turmeric)_22%,white_78%)]/80 " +
              "text-cocoa border-[color-mix(in_oklab,var(--turmeric)_45%,transparent)]",
            title: "font-semibold tracking-tight",
            description: "text-cocoa/70 text-[12px] mt-0.5",
            actionButton:
              "bg-cocoa text-cream rounded-full px-3 py-1 text-xs font-semibold",
            cancelButton:
              "bg-cocoa/10 text-cocoa rounded-full px-3 py-1 text-xs font-semibold",
            success: "",
            error:
              "bg-[color-mix(in_oklab,#e2563f_18%,white_82%)]/85 text-cocoa border-[color-mix(in_oklab,#e2563f_45%,transparent)]",
            warning: "",
            info: "",
          },
        }}
        {...props}
      />
    </div>
  );
};

export { Toaster };
