import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-center"
      toastOptions={{
        className:
          "!gap-2 !rounded-panel !border-border !bg-popover !px-4 !py-3 !text-body !text-fg",
      }}
    />
  );
}
