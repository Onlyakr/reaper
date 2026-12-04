import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-center"
      toastOptions={{
        className: "!rounded-panel !border-border !bg-popover !text-fg !text-body",
      }}
    />
  );
}
