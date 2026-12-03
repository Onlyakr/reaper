import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      theme="system"
      position="bottom-center"
      toastOptions={{
        className:
          "!rounded-panel !border-border !bg-surface !text-fg !text-body !backdrop-blur-xl",
      }}
    />
  );
}
